/* =============================================================================
   Edge Function · pilo-privacidad
   Eliminar la cuenta de Pilo o sus datos, desde la web o desde la app (0312).

   Acciones (POST, JSON):
     Desde la web (/pilo-eliminar-cuenta), sin sesión:
       { action: "codigo",    email }                      → { ok, ttl, wait }
       { action: "verificar", email, code }                → { ok, ticket }
       { action: "eliminar",  email, ticket, alcance }     → { ok, radicado, estado, limite }
     Desde la app, con la sesión de la persona:
       { action: "eliminar_mia", alcance }                 → { ok, radicado, estado, limite }

   El código se envía a cualquier correo de la UDES, tenga cuenta o no: así la
   respuesta no revela quién usa Pilo. Solo se guardan huellas (correo_codigos).

   Lo pendiente (cuentas de la intranet) se avisa a PILO_HABEAS_CORREO
   (por defecto habeasdata@udes.edu.co).

   Despliegue: supabase/actualizar-pilo-privacidad.sh
   ========================================================================== */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";
import { comprobante, esAlcance, esDeIntranet, nuevoRadicado, plan, sumarHabiles } from "./logica.ts";
import type { Alcance, Perfil } from "./logica.ts";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (error: string, code: string, status: number) => json({ error, code }, status);

const PURPOSE = "pilo_eliminar";
const TTL = 600;
const WAIT = 60;

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (v: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v))));
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return fail("Método no permitido.", "datos", 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return fail("La función no está configurada.", "config", 500);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return fail("El pedido no es JSON.", "datos", 400);
  const action = String(body.action ?? "");
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const salt = Deno.env.get("PILO_VISITOR_SALT") || serviceKey;
  const hashOf = (...parts: string[]) => sha256(`otp|${salt}|${parts.join("|")}`);
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "sin-direccion";
  const limited = async (scope: string, limit: number): Promise<boolean> => {
    const start = Math.floor(Date.now() / 3600_000) * 3600_000;
    const visitor = (await sha256(`${salt}|${new Date().toISOString().slice(0, 10)}|privacidad:${scope}|${ip}`)).slice(0, 40);
    const { data, error } = await admin.rpc("pilo_visitor_hit", { p_visitor: visitor, p_window_start: new Date(start).toISOString() });
    return !error && Number(data ?? 0) > limit;
  };
  const tooFast = () => fail("Va muy rápido: espere un momento antes de volver a intentarlo.", "limite", 429);

  const origin = request.headers.get("Origin") ?? "";
  const sitio = /^https?:\/\/[^/]+$/.test(origin) ? origin : "";

  /** El texto lo arma esta función; `correos` solo lo envía. */
  const enviar = async (to: string, correo: { asunto: string; titulo: string; mensaje: string; nota: string }): Promise<boolean> => {
    try {
      const reply = await fetch(Deno.env.get("CORREOS_FUNCION_URL") || `${url.replace(/\/+$/, "")}/functions/v1/correos`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${serviceKey}`, apikey: serviceKey },
        body: JSON.stringify({ action: "soporte", to, sitio, ...correo }),
      });
      const out = (await reply.json().catch(() => null)) as { ok?: boolean } | null;
      return reply.ok && Boolean(out?.ok);
    } catch {
      return false;
    }
  };

  /** Anota la solicitud, borra lo que corresponda y envía el comprobante. */
  const atender = async (email: string, userId: string | null, alcance: Alcance, origen: "web" | "app") => {
    const pilo = userId
      ? await admin.from("pilo_users").select("id").eq("id", userId).maybeSingle()
      : await admin.from("pilo_users").select("id").eq("email", email).maybeSingle();
    if (pilo.error) return fail("No pude revisar su cuenta. Intente de nuevo.", "base", 500);
    const piloId = (pilo.data as { id: string } | null)?.id ?? null;
    const porId = piloId ?? userId;
    const prof = porId
      ? await admin.from("profiles").select("role, is_active").eq("id", porId).maybeSingle()
      : await admin.from("profiles").select("role, is_active").ilike("email", email.replace(/[%_\\]/g, "\\$&")).limit(1).maybeSingle();
    // Sin saber si es de la intranet no se borra nada.
    if (prof.error) return fail("No pude revisar su cuenta. Intente de nuevo.", "base", 500);
    const { borrado, estado } = plan(Boolean(piloId), esDeIntranet(prof.data as Perfil | null), alcance);

    const ahora = new Date();
    const radicado = nuevoRadicado(ahora, crypto.getRandomValues(new Uint8Array(4)));
    const limite = sumarHabiles(ahora);
    // La constancia va primero: si no se puede anotar, no se borra.
    const anotada = await admin.from("pilo_solicitudes_eliminacion").insert({ radicado, email, alcance, origen, limite, estado: "pendiente" });
    if (anotada.error) return fail("No pude registrar su solicitud. Escriba a habeasdata@udes.edu.co.", "base", 500);

    let hecho: { error: unknown } = { error: null };
    if (piloId && borrado === "usuario") hecho = await admin.auth.admin.deleteUser(piloId);
    else if (piloId && borrado === "solo_pilo") hecho = await admin.from("pilo_users").delete().eq("id", piloId);
    else if (piloId && borrado === "datos") {
      hecho = await admin.from("pilo_user_saved").delete().eq("user_id", piloId);
      // La fila del carnet se vacía y no se borra: guarda si el carnet está suspendido por pérdida.
      if (!hecho.error) {
        hecho = await admin
          .from("pilo_user_perfil")
          .update({ programa: null, semestre: null, jornada: null, facultad: null, vinculacion: null, dependencia: null, cargo: null, codigo: null, rh: null, contacto: null, show_codigo: false, show_rh: false })
          .eq("user_id", piloId);
      }
    }
    // Si el borrado falla, la solicitud queda pendiente y la atiende una persona.
    const final = hecho.error ? "pendiente" : estado;
    if (final !== "pendiente") await admin.from("pilo_solicitudes_eliminacion").update({ estado: final, atendida_en: new Date().toISOString() }).eq("radicado", radicado);

    await enviar(email, comprobante(radicado, alcance, final, limite));
    if (final === "pendiente") {
      await enviar(Deno.env.get("PILO_HABEAS_CORREO") || "habeasdata@udes.edu.co", {
        asunto: `Solicitud de eliminación pendiente ${radicado}`,
        titulo: "Hay una solicitud por atender",
        mensaje: `Correo: ${email}\nPedido: ${alcance === "cuenta" ? "eliminar la cuenta" : "borrar datos"}\nRadicado: ${radicado}\nResponder a más tardar: ${limite}`,
        nota: "Queda registrada en la tabla pilo_solicitudes_eliminacion.",
      });
    }
    return json({ ok: true, radicado, estado: final, limite });
  };

  try {
    if (action === "eliminar_mia") {
      if (!esAlcance(body.alcance)) return fail("Diga qué quiere eliminar.", "datos", 400);
      if (await limited("a", 10)) return tooFast();
      const authorization = request.headers.get("Authorization") ?? "";
      const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
      if (!token || token === anonKey) return fail("Entre de nuevo a su cuenta.", "sesion", 401);
      const who = await admin.auth.getUser(token);
      const user = who.data?.user;
      if (who.error || !user?.email) return fail("Entre de nuevo a su cuenta.", "sesion", 401);
      return await atender(user.email.toLowerCase(), user.id, body.alcance, "app");
    }

    const email = text(body.email, 160).toLowerCase();
    const udes = async () => Boolean((await admin.rpc("pilo_email_rule", { p_email: email })).data);

    if (action === "codigo") {
      if (await limited("o", 12)) return tooFast();
      if (!(await udes())) return fail("Use un correo de la UDES.", "correo", 400);
      const code = [...crypto.getRandomValues(new Uint32Array(6))].map((n) => String(n % 10)).join("");
      const emailHash = await hashOf(email);
      const issued = await admin.rpc("correo_codigo_emitir", { p_purpose: PURPOSE, p_email: emailHash, p_code: await hashOf(email, code), p_ttl: TTL, p_wait: WAIT, p_tries: 5, p_hourly: 6 });
      if (issued.error) return fail("No pude preparar el código.", "base", 500);
      const out = issued.data as { ok?: boolean; wait?: number } | null;
      if (!out?.ok) return fail(`Ya le enviamos un código. Espere ${Math.max(1, Number(out?.wait) || WAIT)} segundos para pedir otro.`, "espera", 429);
      const sent = await enviar(email, {
        asunto: "Su código para eliminar datos de Mr. Pilo",
        titulo: "Confirmemos que es usted",
        mensaje: `Su código es ${code}\nVale por 10 minutos y sirve una sola vez.`,
        nota: "Si usted no lo pidió, ignore este correo: sin el código no se borra nada.",
      });
      if (!sent) {
        await admin.from("correo_codigos").update({ used_at: new Date().toISOString() }).eq("purpose", PURPOSE).eq("email_hash", emailHash).is("used_at", null);
        return fail("No pudimos enviarle el código. Intente de nuevo o escriba a habeasdata@udes.edu.co.", "correos", 502);
      }
      return json({ ok: true, ttl: TTL, wait: WAIT });
    }

    if (action === "verificar") {
      if (await limited("v", 40)) return tooFast();
      const code = text(body.code, 12).replace(/\s/g, "");
      if (!/^[0-9]{6}$/.test(code)) return fail("Escriba el código de 6 cifras.", "codigo", 400);
      const ticket = hex(crypto.getRandomValues(new Uint8Array(24)));
      const checked = await admin.rpc("correo_codigo_verificar", { p_purpose: PURPOSE, p_email: await hashOf(email), p_code: await hashOf(email, code), p_ticket: await sha256(ticket) });
      if (checked.error) return fail("No pude comprobar el código.", "base", 500);
      const out = checked.data as { ok?: boolean; reason?: string; left?: number } | null;
      if (out?.ok) return json({ ok: true, ticket });
      if (out?.reason === "incorrecto") return fail(`No coincide. Intentos que le quedan: ${Number(out.left) || 0}.`, "codigo", 400);
      return fail("El código ya no sirve. Pida uno nuevo.", "codigo", 400);
    }

    if (action === "eliminar") {
      if (!esAlcance(body.alcance)) return fail("Diga qué quiere eliminar.", "datos", 400);
      if (await limited("e", 10)) return tooFast();
      // El tiquete se gasta aquí: sirve para una sola eliminación.
      const used = await admin.rpc("correo_codigo_ticket", { p_purpose: PURPOSE, p_email: await hashOf(email), p_ticket: await sha256(text(body.ticket, 80)), p_consume: true });
      if (used.error || used.data !== true) return fail("La verificación venció. Pida un código nuevo.", "vencido", 400);
      return await atender(email, null, body.alcance, "web");
    }

    return fail("Acción desconocida.", "datos", 400);
  } catch (error) {
    console.error("pilo-privacidad", error);
    return fail("Algo falló al atender el pedido. Intente de nuevo.", "interno", 500);
  }
});
