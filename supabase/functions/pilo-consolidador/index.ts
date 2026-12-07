/* =============================================================================
   Edge Function · pilo-consolidador   (módulo aparte: no engorda pilo-compilador ni pilo-ia)

   Consolida los informes aprobados de un nivel y redacta UNA sección:
     · nivel «campus»  (plantilla C): lee programas y oficinas de su campus.
     · nivel «general» (plantilla D): lee las rectorías de campus (Bucaramanga = sede de la Rectoría General).
   Las vicerrectorías no son fuente de ninguno (origen_no_permitido).

     POST { instancia_id, nivel: campus|general, motor?: rapido|astra, investigacion?, instruccion?, datos }
     → SSE:  step · thinking · part · done {seccion,nivel,texto,partes,palabras,usados,no_verificado,origenes_citados,
             pensamiento_s,reintento,modelo:{id,label,automatico}} · error {code,message,detalle?}
     401 sin_sesion · 403 sin_acceso · 413 datos_grandes · 422 origen_no_permitido|sin_origenes · 429 astra_limite · 503 astra_apagado.

   Sin «motor», elige por la sección: modelo rápido para lo calculado, Astra para sintetizar o contrastar.
   Acceso: informe_instancia_visible con SU sesión. No guarda nada: la pantalla deja el texto en borrador.
   Lógica pura en pedido.ts, prompt.ts y nucleo.ts (pruebas en tests/consolidador/).
   ========================================================================== */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";
import { destinoAstra, leerConfig, leerProveedores, llamar } from "../pilo-work/proveedor.ts";
import { crearManejador } from "./handler.ts";
import type { Respuesta } from "./nucleo.ts";
import type { Mensaje } from "./prompt.ts";

const ENV = (n: string) => Deno.env.get(n) ?? "";
const TOPE_ESPERA_MS = 600_000;

const url = ENV("SUPABASE_URL");
const serviceKey = ENV("SUPABASE_SERVICE_ROLE_KEY");
const anonKey = ENV("SUPABASE_ANON_KEY");
const opciones = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = url && serviceKey ? createClient(url, serviceKey, opciones) : null;

/** El modelo básico por el enrutador de Pilo Work (Mistral primero, NVIDIA de apoyo); se lee el flujo completo. */
async function rapido(mensajes: Mensaje[], signal: AbortSignal): Promise<Respuesta> {
  const cfg = await leerConfig(admin);
  const destinos = await leerProveedores(admin, cfg);
  const r = await llamar(destinos, { messages: mensajes, temperature: 0.3, stream: true }, { signal, nivel: "rapido" });
  if (!r.response) throw new Error(r.error || "El modelo rápido no respondió.");
  let texto = "";
  let finish = "";
  const lector = r.response.body?.getReader();
  const dec = new TextDecoder();
  let resto = "";
  while (lector) {
    const { done, value } = await lector.read();
    if (done) break;
    resto += dec.decode(value, { stream: true });
    const lineas = resto.split("\n");
    resto = lineas.pop() ?? "";
    for (const l of lineas) {
      const m = /^data:\s?(.*)$/.exec(l.trim());
      if (!m || !m[1] || m[1] === "[DONE]") continue;
      try {
        const c = (JSON.parse(m[1]) as { choices?: { delta?: { content?: string }; finish_reason?: string | null }[] }).choices?.[0];
        if (c?.delta?.content) texto += c.delta.content;
        if (c?.finish_reason) finish = c.finish_reason;
      } catch {
        /* línea incompleta o de control */
      }
    }
  }
  return { texto: texto.trim(), finish };
}

Deno.serve(
  crearManejador({
    configurado: Boolean(admin && anonKey),
    anonKey,
    sal: ENV("PILO_VISITOR_SALT") || serviceKey,
    usuarioDe: async (token) => {
      const w = await admin!.auth.getUser(token);
      return w.error || !w.data.user ? null : w.data.user.id;
    },
    visible: async (authorization, instanciaId) => {
      const comoUsuario = createClient(url, anonKey, { ...opciones, global: { headers: { Authorization: authorization } } });
      const r = await comoUsuario.rpc("informe_instancia_visible", { inst: instanciaId });
      return !r.error && r.data === true;
    },
    astra: async () => {
      const pw = await leerConfig(admin);
      return {
        habilitado: pw.astra_habilitado,
        destino: pw.astra_habilitado ? await destinoAstra(admin, pw) : null,
        esperaMs: Math.min(TOPE_ESPERA_MS, Math.max(1, pw.astra_espera_s) * 1000),
        limiteHora: pw.astra_limite_hora,
      };
    },
    rapido,
    golpe: async (huella, inicio) => {
      const { data, error } = await admin!.rpc("pilo_visitor_hit", { p_visitor: huella, p_window_start: inicio });
      return error ? null : Number(data ?? 0);
    },
  }),
);
