/* =============================================================================
   Pilo consolidador · el manejador del pedido, con dependencias por parámetro (sesión, acceso, motores,
   contador). index.ts lo conecta con Supabase; las pruebas, con dobles. Misma forma que pilo-compilador.

   Dos motores, a elección (o por defecto según la sección, ver motorPorDefecto en pedido.ts):
     · rapido: el modelo básico de Pilo (Mistral), en un solo disparo y sin razonamiento. Para contar lo ya calculado.
     · astra : Pilo Astra 1.0, razona. Para sintetizar y contrastar fuentes. Sujeto al cupo por hora de Astra.
   ========================================================================== */

import { ErrorAstra, llamarAstra } from "../pilo-presentaciones/astra.ts";
import type { DestinoAstra } from "../pilo-presentaciones/astra.ts";
import { revisarLimite } from "../pilo-presentaciones/limite.ts";
import { ErrorConsolidador, generar } from "./nucleo.ts";
import type { Respuesta } from "./nucleo.ts";
import { leerPedido, MAX_DATOS_BYTES } from "./pedido.ts";
import { ETIQUETA } from "./prompt.ts";
import type { Mensaje } from "./prompt.ts";

export const PENSAMIENTO_TOPE = 12_000;
export const TECHO_LLAMADA_MS = 100_000;

export interface ConfigAstra {
  habilitado: boolean;
  destino: DestinoAstra | null;
  esperaMs: number;
  limiteHora: number;
}

export interface DepsManejador {
  configurado: boolean;
  anonKey: string;
  sal: string;
  usuarioDe: (token: string) => Promise<string | null>;
  visible: (authorization: string, instanciaId: string) => Promise<boolean>;
  astra: () => Promise<ConfigAstra>;
  /** El modelo básico: un mensaje de texto de vuelta, o error. */
  rapido: (mensajes: Mensaje[], signal: AbortSignal) => Promise<Respuesta>;
  golpe: (huella: string, ventanaInicio: string) => Promise<number | null>;
  fetchFn?: typeof fetch;
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", ...extra } });
const frame = (evento: string, datos: unknown) => `event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`;

export function crearManejador(d: DepsManejador) {
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "POST") return json({ error: "Método no permitido." }, 405);
    if (!d.configurado) return json({ error: "La función no está configurada." }, 500);

    const authorization = request.headers.get("Authorization") ?? "";
    if (!authorization.startsWith("Bearer ") || authorization.slice(7) === d.anonKey) return json({ error: "Falta la sesión.", code: "sin_sesion" }, 401);
    const usuario = await d.usuarioDe(authorization.slice(7));
    if (!usuario) return json({ error: "Sesión inválida.", code: "sin_sesion" }, 401);

    const texto = await request.text();
    if (texto.length > MAX_DATOS_BYTES * 1.5) return json({ error: "El pedido es demasiado grande.", code: "datos_grandes" }, 413);
    let cuerpo: unknown;
    try {
      cuerpo = JSON.parse(texto || "{}");
    } catch {
      return json({ error: "Cuerpo inválido.", code: "pedido" }, 400);
    }
    const lectura = leerPedido(cuerpo);
    if (!lectura.ok) return json({ error: lectura.error, code: lectura.code }, lectura.status);
    const pedido = lectura.pedido;

    if (!(await d.visible(authorization, pedido.instancia_id))) return json({ error: "No tiene acceso a este informe.", code: "sin_acceso" }, 403);

    let astra: ConfigAstra | null = null;
    if (pedido.motor === "astra") {
      astra = await d.astra();
      if (!astra.habilitado || !astra.destino) return json({ error: `${ETIQUETA.astra} no está disponible: la administración debe encenderlo en Pilo Work. Puede redactar con el modelo rápido.`, code: "astra_apagado" }, 503);
      const lim = await revisarLimite({ usuario, limite: astra.limiteHora, sal: `${d.sal}|consolidador`, golpe: d.golpe });
      if (!lim.ok) return json({ error: `Llegó al límite de ${ETIQUETA.astra} por esta hora. Puede redactar con el modelo rápido o volver más tarde.`, code: "astra_limite", retry_after: lim.retry }, 429, { "Retry-After": String(lim.retry) });
    }

    const enc = new TextEncoder();
    const flujo = new ReadableStream<Uint8Array>({
      async start(controller) {
        const mandar = (e: string, datos: unknown) => {
          try {
            controller.enqueue(enc.encode(frame(e, datos)));
          } catch {
            /* la persona cerró la página */
          }
        };
        let terminado = false;
        const cerrar = (e: string, datos: unknown) => {
          terminado = true;
          mandar(e, datos);
        };
        const llamar = async (mensajes: Mensaje[], onThinking?: (t: string) => void): Promise<Respuesta> => {
          if (pedido.motor === "rapido") return await d.rapido(mensajes, request.signal);
          const cfg = astra!;
          const r = await llamarAstra({
            dest: cfg.destino!,
            mensajes,
            effort: pedido.nivel === "general" ? "medium" : "low",
            maxTokens: 0,
            esperaMs: cfg.esperaMs,
            signal: request.signal,
            pensamientoMaxChars: PENSAMIENTO_TOPE,
            techoMs: TECHO_LLAMADA_MS,
            onThinking,
            fetchFn: d.fetchFn,
          });
          return { texto: r.texto, finish: r.finish };
        };
        try {
          mandar("step", { id: "motor", label: `${ETIQUETA[pedido.motor]}${pedido.motorAutomatico ? " (elegido según la sección)" : ""}` });
          const r = await generar({ emitir: mandar, llamar }, pedido);
          cerrar("done", { seccion: pedido.datos.seccion.clave, nivel: pedido.nivel, ...r, modelo: { id: pedido.motor, label: ETIQUETA[pedido.motor], automatico: pedido.motorAutomatico } });
        } catch (e) {
          if (e instanceof ErrorConsolidador) cerrar("error", { code: e.code, message: e.message, ...(e.detalle ? { detalle: e.detalle } : {}) });
          else if (e instanceof ErrorAstra) cerrar("error", { code: e.code === "cancelado" || e.code === "tiempo" || e.code === "bucle" ? e.code : "proveedor", message: e.message });
          else cerrar("error", { code: "interno", message: e instanceof Error && e.message ? e.message : "No se pudo redactar la sección." });
        } finally {
          if (!terminado) mandar("error", { code: "tiempo", message: "Pilo no alcanzó a terminar. Intente de nuevo." });
          try {
            controller.close();
          } catch {
            /* ya cerrado */
          }
        }
      },
    });
    return new Response(flujo, { status: 200, headers: { ...CORS, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
  };
}
