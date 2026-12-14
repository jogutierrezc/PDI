/* =============================================================================
   Edge Function · pilo-contigo (0313)

   POST, JSON. Primero cada quien confirma su correo:
     { action: "codigo", email, rol }                → { ok }
     { action: "entrar", email, rol, code }          → { ok, token }
     { action: "salir", token }                      → { ok }

   La cuenta del acudiente (0315; cualquier correo):
     { action: "perfil", token }                     → { ok, correo, perfil | null }
     { action: "registrar", token, nombre, tipo_documento, documento, ciudad, barrio, acepta, version } → { ok }
     { action: "borrar", token }                     → { ok }   (cuenta, solicitudes y sesiones)

   El acudiente (token de rol «acudiente»):
     { action: "pedir", token, nombre, parentesco, estudiante }  → { ok }
     { action: "mias", token }                       → { ok, solicitudes[] }
     { action: "ver", token, id }                    → { ok, nombre, resumen?, consejo?, actualizado }

   El estudiante (token de rol «estudiante», confirmado en su correo UDES):
     { action: "quienes", token }                    → { ok, solicitudes[] }
     { action: "decidir", token, id, aprobar, comparte_estado, comparte_consejos }  → { ok }
     { action: "quitar", token, id }                 → { ok }

   El estado académico lo calcula Aluna (pilo-puente, acción estado_estudiante):
   aquí llega la palabra, nunca el promedio. Nada se comparte sin un vínculo
   aprobado y vigente, y nada de menores de edad.

   Variables: ALUNA_PUENTE_URL y PILO_PUENTE_SECRET (las mismas de pilo-roomy),
   PILO_CONTIGO_SITIO (por defecto https://planeacion.udes.edu.co).
   ========================================================================== */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";
import { DIAS_PARA_RESPONDER, TERMINOS_VERSION, correoEstudiante, correoValido, esParentesco, esRol, finDeSemestre, limpiarNombre, ocultar, resumen, validarRegistro, vigencia } from "./logica.ts";
import type { Fila, Nivel, Rol, Tendencia } from "./logica.ts";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fail = (error: string, code: string, status: number) => json({ error, code }, status);

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (v: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v))));
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

interface Vinculo extends Fila {
  id: string;
  acudiente_email: string;
  acudiente_nombre: string;
  parentesco: string;
  estudiante_email: string;
  comparte_estado: boolean;
  comparte_consejos: boolean;
  pedida_en: string;
  consultada_en: string | null;
}

interface EnAluna {
  encontrado: boolean;
  nombre?: string;
  menor?: boolean;
  nivel?: Nivel;
  tendencia?: Tendencia;
  actualizado?: string;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return fail("Método no permitido.", "datos", 405);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return fail("La función no está configurada.", "config", 500);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return fail("El pedido no es JSON.", "datos", 400);
  const action = String(body.action ?? "");
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const salt = Deno.env.get("PILO_VISITOR_SALT") || serviceKey;
  const hashOf = (...p: string[]) => sha256(`otp|${salt}|${p.join("|")}`);
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "sin-direccion";
  const limited = async (scope: string, limit: number) => {
    const start = Math.floor(Date.now() / 3600_000) * 3600_000;
    const visitor = (await sha256(`${salt}|${new Date().toISOString().slice(0, 10)}|contigo:${scope}|${ip}`)).slice(0, 40);
    const { data, error } = await admin.rpc("pilo_visitor_hit", { p_visitor: visitor, p_window_start: new Date(start).toISOString() });
    return !error && Number(data ?? 0) > limit;
  };
  const tooFast = () => fail("Va muy rápido: espere un momento antes de volver a intentarlo.", "limite", 429);
  const sitio = (Deno.env.get("PILO_CONTIGO_SITIO") || "https://planeacion.udes.edu.co").replace(/\/+$/, "");

  const enviar = async (to: string, correo: { asunto: string; titulo: string; mensaje: string; nota: string; enlace?: string; boton?: string }) => {
    try {
      const reply = await fetch(Deno.env.get("CORREOS_FUNCION_URL") || `${url.replace(/\/+$/, "")}/functions/v1/correos`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${serviceKey}`, apikey: serviceKey },
        body: JSON.stringify({ action: "soporte", to, sitio, ...correo }),
      });
      return reply.ok && Boolean(((await reply.json().catch(() => null)) as { ok?: boolean } | null)?.ok);
    } catch {
      return false;
    }
  };

  /** `null` si Aluna no está conectada o no responde. */
  const enAluna = async (correo: string): Promise<EnAluna | null> => {
    const puente = Deno.env.get("ALUNA_PUENTE_URL");
    const secreto = Deno.env.get("PILO_PUENTE_SECRET");
    if (!puente || !secreto) return null;
    try {
      const r = await fetch(puente, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-pilo-secret": secreto },
        body: JSON.stringify({ accion: "estado_estudiante", correo }),
        signal: AbortSignal.timeout(15_000),
      });
      const out = (await r.json().catch(() => null)) as (EnAluna & { ok?: boolean }) | null;
      return r.ok && out?.ok ? out : null;
    } catch {
      return null;
    }
  };

  /** De quién es el token y con qué rol entró. */
  const sesion = async (rol: Rol): Promise<string | null> => {
    const token = text(body.token, 80);
    if (!token) return null;
    const { data } = await admin.from("pilo_contigo_sesiones").select("email").eq("token_hash", await sha256(token)).eq("rol", rol).gt("expira", new Date().toISOString()).maybeSingle();
    return (data as { email: string } | null)?.email ?? null;
  };
  const sinSesion = () => fail("Confirme su correo otra vez.", "sesion", 401);

  try {
    if (action === "codigo" || action === "entrar") {
      const email = text(body.email, 160).toLowerCase();
      const rol = body.rol;
      if (!esRol(rol) || !correoValido(email)) return fail("Escriba un correo completo.", "correo", 400);
      if (rol === "estudiante" && !correoEstudiante(email)) return fail("Use su correo @mail.udes.edu.co.", "correo", 400);
      const purpose = `contigo_${rol}`;
      const emailHash = await hashOf(email);

      if (action === "codigo") {
        if (await limited("o", 12)) return tooFast();
        const code = [...crypto.getRandomValues(new Uint32Array(6))].map((n) => String(n % 10)).join("");
        const issued = await admin.rpc("correo_codigo_emitir", { p_purpose: purpose, p_email: emailHash, p_code: await hashOf(email, code), p_ttl: 600, p_wait: 60, p_tries: 5, p_hourly: 6 });
        if (issued.error) return fail("No pude preparar el código.", "base", 500);
        const out = issued.data as { ok?: boolean; wait?: number } | null;
        if (!out?.ok) return fail(`Ya le enviamos un código. Espere ${Math.max(1, Number(out?.wait) || 60)} segundos para pedir otro.`, "espera", 429);
        const sent = await enviar(email, {
          asunto: "Su código de Pilo contigo",
          titulo: "Confirmemos que es usted",
          mensaje: `Su código es ${code}\nVale por 10 minutos y sirve una sola vez.`,
          nota: "Si usted no lo pidió, ignore este correo.",
        });
        if (!sent) {
          await admin.from("correo_codigos").update({ used_at: new Date().toISOString() }).eq("purpose", purpose).eq("email_hash", emailHash).is("used_at", null);
          return fail("No pudimos enviarle el código. Intente de nuevo en un momento.", "correos", 502);
        }
        return json({ ok: true });
      }

      if (await limited("v", 40)) return tooFast();
      const code = text(body.code, 12).replace(/\s/g, "");
      if (!/^[0-9]{6}$/.test(code)) return fail("Escriba el código de 6 cifras.", "codigo", 400);
      const token = hex(crypto.getRandomValues(new Uint8Array(32)));
      const tokenHash = await sha256(token);
      const checked = await admin.rpc("correo_codigo_verificar", { p_purpose: purpose, p_email: emailHash, p_code: await hashOf(email, code), p_ticket: tokenHash });
      if (checked.error) return fail("No pude comprobar el código.", "base", 500);
      const out = checked.data as { ok?: boolean; reason?: string; left?: number } | null;
      if (!out?.ok) return fail(out?.reason === "incorrecto" ? `No coincide. Intentos que le quedan: ${Number(out.left) || 0}.` : "El código ya no sirve. Pida uno nuevo.", "codigo", 400);
      // El estudiante decide y se va (una hora); el acudiente vuelve a consultar (30 días).
      const horas = rol === "estudiante" ? 1 : 24 * 30;
      await admin.from("pilo_contigo_sesiones").delete().lt("expira", new Date().toISOString());
      const saved = await admin.from("pilo_contigo_sesiones").insert({ token_hash: tokenHash, email, rol, expira: new Date(Date.now() + horas * 3600_000).toISOString() });
      if (saved.error) return fail("No pude abrir la sesión.", "base", 500);
      return json({ ok: true, token });
    }

    if (action === "salir") {
      await admin.from("pilo_contigo_sesiones").delete().eq("token_hash", await sha256(text(body.token, 80)));
      return json({ ok: true });
    }

    if (action === "perfil" || action === "registrar" || action === "borrar") {
      const yo = await sesion("acudiente");
      if (!yo) return sinSesion();
      if (action === "perfil") {
        const r = await admin.from("pilo_contigo_acudientes").select("nombre, tipo_documento, documento, ciudad, barrio").eq("email", yo).maybeSingle();
        if (r.error) return fail("No pude leer su cuenta.", "base", 500);
        return json({ ok: true, correo: yo, perfil: r.data ?? null });
      }
      if (await limited("r", 10)) return tooFast();
      if (action === "registrar") {
        const v = validarRegistro(body);
        if (!v.ok) return fail(v.error, v.campo, 400);
        const ahora = new Date().toISOString();
        const g = await admin.from("pilo_contigo_acudientes").upsert({ email: yo, ...v.datos, terminos_version: TERMINOS_VERSION, aceptado_en: ahora, actualizado_en: ahora }, { onConflict: "email" });
        return g.error ? fail("No pude crear su cuenta. Intente de nuevo.", "base", 500) : json({ ok: true });
      }
      // Borrar: primero lo que depende de la cuenta; las sesiones al final, para poder reintentar.
      for (const [tabla, columna] of [["pilo_contigo_vinculos", "acudiente_email"], ["pilo_contigo_acudientes", "email"]]) {
        const d = await admin.from(tabla).delete().eq(columna, yo);
        if (d.error) return fail("No pude eliminar su cuenta. Intente de nuevo.", "base", 500);
      }
      await admin.from("pilo_contigo_sesiones").delete().eq("email", yo).eq("rol", "acudiente");
      return json({ ok: true });
    }

    if (action === "pedir") {
      const yo = await sesion("acudiente");
      if (!yo) return sinSesion();
      if (await limited("p", 6)) return tooFast();
      const nombre = limpiarNombre(body.nombre);
      const estudiante = text(body.estudiante, 160).toLowerCase();
      if (nombre.split(" ").length < 2) return fail("Escriba su nombre y apellido.", "nombre", 400);
      if (!esParentesco(body.parentesco)) return fail("Diga quién es usted para el estudiante.", "datos", 400);
      if (!correoEstudiante(estudiante)) return fail("El correo del estudiante termina en @mail.udes.edu.co.", "correo", 400);
      if (estudiante === yo) return fail("Escriba el correo de su hijo o hija, no el suyo.", "correo", 400);

      const previas = await admin.from("pilo_contigo_vinculos").select("*").eq("acudiente_email", yo);
      if (previas.error) return fail("No pude revisar sus solicitudes.", "base", 500);
      const filas = (previas.data ?? []) as Vinculo[];
      const anterior = filas.find((f) => f.estudiante_email === estudiante);
      if (!anterior && filas.length >= 5) return fail("Ya tiene el máximo de solicitudes.", "limite", 429);
      // Siempre la misma respuesta: no dice si ese correo es de un estudiante ni qué respondió antes.
      const ya = json({ ok: true });
      if (anterior && vigencia(anterior, new Date()) !== "inactiva") return ya;
      // Tras un «no», no se vuelve a escribir al estudiante en 30 días.
      if (anterior?.estado === "rechazado" || anterior?.estado === "revocado") {
        if (Date.now() - new Date(anterior.pedida_en).getTime() < 30 * 86400_000) return ya;
      }
      const ahora = new Date();
      const guardada = await admin.from("pilo_contigo_vinculos").upsert(
        {
          acudiente_email: yo,
          acudiente_nombre: nombre,
          parentesco: body.parentesco,
          estudiante_email: estudiante,
          estado: "pendiente",
          comparte_estado: false,
          comparte_consejos: false,
          pedida_en: ahora.toISOString(),
          responder_antes: new Date(ahora.getTime() + DIAS_PARA_RESPONDER * 86400_000).toISOString(),
          decidida_en: null,
          vence: null,
          consultada_en: null,
        },
        { onConflict: "acudiente_email,estudiante_email" },
      );
      if (guardada.error) return fail("No pude guardar la solicitud.", "base", 500);
      // Solo se escribe a quien es estudiante (si Aluna contesta); a un menor, tampoco.
      const e = await enAluna(estudiante);
      if (!e || (e.encontrado && !e.menor)) {
        await enviar(estudiante, {
          asunto: `${nombre} quiere saber cómo le va en la universidad`,
          titulo: "Usted decide",
          mensaje: `${nombre} (${ocultar(yo)}), que se identifica como su ${body.parentesco}, pide ver un resumen de cómo le va.\nNo verá sus notas. Si no responde en ${DIAS_PARA_RESPONDER} días, no se comparte nada.`,
          nota: "¿No conoce a esta persona? Abra la solicitud y rechácela.",
          enlace: `${sitio}/pilo-contigo/permiso`,
          boton: "Revisar la solicitud",
        });
      }
      return ya;
    }

    if (action === "mias") {
      const yo = await sesion("acudiente");
      if (!yo) return sinSesion();
      const r = await admin.from("pilo_contigo_vinculos").select("*").eq("acudiente_email", yo).order("pedida_en", { ascending: false });
      if (r.error) return fail("No pude leer sus solicitudes.", "base", 500);
      const ahora = new Date();
      // «rechazado», «revocado» y «vencido» se ven igual: «no está activa».
      return json({ ok: true, solicitudes: ((r.data ?? []) as Vinculo[]).map((f) => ({ id: f.id, estudiante: f.estudiante_email, estado: vigencia(f, ahora) })) });
    }

    if (action === "ver") {
      const yo = await sesion("acudiente");
      if (!yo) return sinSesion();
      const r = await admin.from("pilo_contigo_vinculos").select("*").eq("id", text(body.id, 40)).eq("acudiente_email", yo).maybeSingle();
      const f = r.data as Vinculo | null;
      if (!f || vigencia(f, new Date()) !== "aprobado") return fail("Esta solicitud no está activa.", "inactiva", 403);
      const e = await enAluna(f.estudiante_email);
      if (!e) return fail("Ahora no podemos consultar. Intente más tarde.", "aluna", 502);
      if (e.encontrado && e.menor) return fail("Pilo contigo, por ahora, es solo para estudiantes mayores de edad.", "menor", 403);
      const nombre = e.nombre || "el estudiante";
      const x = resumen(e.encontrado ? (e.nivel ?? "sin_datos") : "sin_datos", e.tendencia ?? "estable", nombre);
      await admin.from("pilo_contigo_vinculos").update({ consultada_en: new Date().toISOString() }).eq("id", f.id);
      return json({
        ok: true,
        nombre,
        estado: f.comparte_estado ? { nivel: x.nivel, titulo: x.titulo, texto: x.estado } : null,
        consejo: f.comparte_consejos ? x.consejo : null,
        actualizado: e.actualizado ?? null,
      });
    }

    if (action === "quienes" || action === "decidir" || action === "quitar") {
      const yo = await sesion("estudiante");
      if (!yo) return sinSesion();
      if (action === "quienes") {
        const r = await admin.from("pilo_contigo_vinculos").select("*").eq("estudiante_email", yo).order("pedida_en", { ascending: false });
        if (r.error) return fail("No pude leer las solicitudes.", "base", 500);
        const ahora = new Date();
        return json({
          ok: true,
          solicitudes: ((r.data ?? []) as Vinculo[])
            .map((f) => ({
              id: f.id,
              nombre: f.acudiente_nombre,
              parentesco: f.parentesco,
              correo: ocultar(f.acudiente_email),
              estado: vigencia(f, ahora),
              comparte_estado: f.comparte_estado,
              comparte_consejos: f.comparte_consejos,
              vence: f.vence,
              consultada_en: f.consultada_en,
            }))
            .filter((s) => s.estado !== "inactiva"),
        });
      }
      const r = await admin.from("pilo_contigo_vinculos").select("*").eq("id", text(body.id, 40)).eq("estudiante_email", yo).maybeSingle();
      const f = r.data as Vinculo | null;
      if (!f) return fail("Esa solicitud no existe.", "datos", 404);
      const ahora = new Date().toISOString();
      if (action === "quitar") {
        const u = await admin.from("pilo_contigo_vinculos").update({ estado: "revocado", comparte_estado: false, comparte_consejos: false, decidida_en: ahora, vence: null }).eq("id", f.id);
        return u.error ? fail("No pude quitar el permiso. Intente de nuevo.", "base", 500) : json({ ok: true });
      }
      // Decidir: una solicitud pendiente, o cambiar lo que ya se comparte.
      if (vigencia(f, new Date()) === "inactiva") return fail("Esta solicitud ya venció.", "inactiva", 400);
      const aprobar = body.aprobar === true;
      const estado = aprobar && body.comparte_estado === true;
      const consejos = aprobar && body.comparte_consejos === true;
      if (aprobar && !estado && !consejos) return fail("Marque al menos una opción, o elija no compartir.", "datos", 400);
      if (aprobar && (await enAluna(yo))?.menor) return fail("Pilo contigo, por ahora, es solo para estudiantes mayores de edad.", "menor", 403);
      const u = await admin
        .from("pilo_contigo_vinculos")
        .update({ estado: aprobar ? "aprobado" : "rechazado", comparte_estado: estado, comparte_consejos: consejos, decidida_en: ahora, vence: aprobar ? finDeSemestre(new Date()) : null })
        .eq("id", f.id);
      return u.error ? fail("No pude guardar su respuesta. Intente de nuevo.", "base", 500) : json({ ok: true });
    }

    return fail("Acción desconocida.", "datos", 400);
  } catch (error) {
    console.error("pilo-contigo", error);
    return fail("Algo falló al atender el pedido. Intente de nuevo.", "interno", 500);
  }
});
