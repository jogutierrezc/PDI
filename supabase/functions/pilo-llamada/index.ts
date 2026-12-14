/* =============================================================================
   Edge Function · pilo-llamada

   El cerebro de «Pilo al Servicio», la videollamada con Pilo de la app.
   POST, JSON:  { texto, historial?, caracter?, percepcion?, nombre?, idioma?, contigo? }
                → { ok, respuesta }          (con etiquetas [gesto:…] [emocion:…] o [consultar])

   Solo con sesión: la de Pilo (Authorization) o la de un acudiente de Pilo Contigo
   (contigo). Sin ella responde 401 y la app usa el chat de siempre.
   Aquí no llegan imágenes ni audio: el celular manda solo texto.
   No guarda la conversación.

   Usa el proveedor de IA que ya está configurado para Pilo (pilo-work/proveedor.ts),
   primero el modelo rápido del puente y, si no, el principal.
   ========================================================================== */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";
import { destinoSimple, leerConfig, leerProveedores, llamar, type Destinos } from "../pilo-work/proveedor.ts";
import { frenar, mensajes, respuesta } from "./logica.ts";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const marcas = new Map<string, number[]>();

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Método no permitido" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "La función no está configurada correctamente." }, 500);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  const body = await request.json().catch(() => null);
  if (!body || typeof body.texto !== "string" || !body.texto.trim()) return json({ error: "Falta el texto." }, 400);

  let quien = "";
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (token) quien = (await admin.auth.getUser(token)).data?.user?.id ?? "";
  if (!quien && typeof body.contigo === "string" && body.contigo) {
    const hash = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.contigo.slice(0, 80)))));
    const { data } = await admin.from("pilo_contigo_sesiones").select("email").eq("token_hash", hash).gt("expira", new Date().toISOString()).maybeSingle();
    quien = data?.email ?? "";
  }
  if (!quien) return json({ error: "Entre con su cuenta para hablar con Pilo.", code: "sesion" }, 401);
  if (frenar(marcas, quien, Date.now())) return json({ error: "Va muy rápido: espere un momento." }, 429);

  const cfg = await leerConfig(admin);
  const [simple, todos] = await Promise.all([destinoSimple(admin, cfg), leerProveedores(admin, cfg)]);
  const lista = [...(simple ? [simple] : []), ...todos.orden.rapido];
  const destinos: Destinos = { ...todos, orden: { rapido: lista, capacidad: [] } };
  const r = await llamar(destinos, { messages: mensajes(body), temperature: 0.6, max_tokens: 260 });
  if (!r.response) return json({ error: "Pilo no pudo contestar ahora." }, 502);
  const data = await r.response.json().catch(() => null);
  const texto = respuesta(data?.choices?.[0]?.message?.content);
  return texto ? json({ ok: true, respuesta: texto }) : json({ error: "Pilo no pudo contestar ahora." }, 502);
});
