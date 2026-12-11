/* =============================================================================
   Trabajador de Pilo · la llamada a Ollama, en la misma Mac.

   Se usa la API nativa (/api/chat) porque permite pedir la memoria de lectura
   (num_ctx) en cada llamada; el modelo no se modifica. Sin tope de respuesta.
   Los límites son anchos y solo protegen de un modelo colgado: silencio total,
   techo por llamada, la misma frase repetida y un presupuesto de razonamiento
   (Astra puede redactar y volver a redactar «en la cabeza» sin entregar nunca).
   Se usa node:http y no fetch: fetch corta a los cinco minutos sin cabeceras.
   ========================================================================== */

import http from "node:http";
import { enBucle, ErrorAstra } from "../supabase/functions/pilo-presentaciones/astra.ts";
import type { Mensaje } from "../supabase/functions/pilo-compilador/prompt.ts";

export const MEMORIAS = [65_536, 131_072];
/** Lo que se deja libre para razonar y responder. */
const RESERVA = 20_000;

/** La memoria de lectura que necesita un pedido. En español, un token son unos tres caracteres. */
export function memoriaPara(mensajes: Mensaje[]): number {
  const tokens = Math.ceil(mensajes.reduce((s, m) => s + m.content.length, 0) / 3);
  const n = MEMORIAS.find((m) => m >= tokens + RESERVA);
  if (!n) throw new ErrorAstra("Hay demasiada información para leerla de una vez. Quite algunos informes o archivos.", "proveedor");
  return n;
}

export interface OpcionesOllama {
  base: string;
  modelo: string;
  mensajes: Mensaje[];
  pensar: boolean;
  /** Caracteres de razonamiento permitidos antes de haber escrito algo. */
  pensamientoMax?: number;
  signal?: AbortSignal;
  onThinking?: (t: string) => void;
  onTexto?: (t: string) => void;
  techoMs?: number;
  silencioMs?: number;
}

export interface RespuestaOllama {
  texto: string;
  pensamiento: string;
  finish: string;
}

export function llamarOllama(o: OpcionesOllama): Promise<RespuestaOllama> {
  const cuerpo = JSON.stringify({
    model: o.modelo,
    messages: o.mensajes,
    stream: true,
    think: o.pensar,
    keep_alive: "1h",
    options: { num_ctx: memoriaPara(o.mensajes), num_predict: -1, temperature: 0.3 },
  });
  const techoMs = o.techoMs ?? 45 * 60_000;
  const silencioMs = o.silencioMs ?? 15 * 60_000;

  return new Promise((resolve, reject) => {
    let texto = "";
    let pensamiento = "";
    let finish = "";
    let resto = "";
    let revisado = 0;
    let cerrado = false;
    let silencio: ReturnType<typeof setTimeout>;

    const terminar = (error?: ErrorAstra) => {
      if (cerrado) return;
      cerrado = true;
      clearTimeout(silencio);
      clearTimeout(techo);
      o.signal?.removeEventListener("abort", cancelar);
      pedido.destroy();
      if (error) reject(error);
      else if (!texto.trim()) reject(new ErrorAstra("Pilo no devolvió texto.", "vacio"));
      else resolve({ texto: texto.trim(), pensamiento, finish });
    };
    const cancelar = () => terminar(new ErrorAstra("Se canceló la redacción.", "cancelado"));
    const vigilar = () => {
      clearTimeout(silencio);
      silencio = setTimeout(() => terminar(new ErrorAstra("Pilo dejó de responder.", "tiempo")), silencioMs);
    };
    const techo = setTimeout(() => terminar(new ErrorAstra("Pilo superó el tiempo máximo de una sección.", "tiempo")), techoMs);

    const linea = (l: string) => {
      if (!l.trim()) return;
      let j: { error?: string; message?: { content?: string; thinking?: string }; done?: boolean; done_reason?: string };
      try {
        j = JSON.parse(l);
      } catch {
        return;
      }
      if (j.error) return terminar(new ErrorAstra(`El modelo respondió un error: ${j.error.slice(0, 200)}`, "proveedor"));
      if (j.message?.thinking) {
        pensamiento += j.message.thinking;
        o.onThinking?.(j.message.thinking);
      }
      if (j.message?.content) {
        texto += j.message.content;
        o.onTexto?.(j.message.content);
      }
      if (!texto && o.pensamientoMax && pensamiento.length > o.pensamientoMax) return terminar(new ErrorAstra("Pilo razonó demasiado sin escribir.", "bucle"));
      const largo = pensamiento.length + texto.length;
      if (largo - revisado > 600) {
        revisado = largo;
        if (enBucle((texto || pensamiento).slice(-4000))) return terminar(new ErrorAstra("Pilo se quedó repitiendo la misma frase.", "bucle"));
      }
      if (j.done) {
        finish = j.done_reason ?? "stop";
        terminar();
      }
    };

    const pedido = http.request(new URL("/api/chat", o.base), { method: "POST", headers: { "Content-Type": "application/json" } }, (r) => {
      r.setEncoding("utf8");
      r.on("data", (trozo: string) => {
        vigilar();
        resto += trozo;
        const lineas = resto.split("\n");
        resto = lineas.pop() ?? "";
        for (const l of lineas) if (!cerrado) linea(l);
      });
      r.on("end", () => {
        linea(resto);
        if ((r.statusCode ?? 0) >= 400) terminar(new ErrorAstra(`El modelo respondió ${r.statusCode}.`, "proveedor"));
        else terminar();
      });
      r.on("error", () => terminar(new ErrorAstra("Se cortó la conexión con el modelo.", "proveedor")));
    });
    pedido.on("error", () => terminar(new ErrorAstra("No pude conectarme con Ollama. ¿Está abierto?", "proveedor")));
    if (o.signal?.aborted) return cancelar();
    o.signal?.addEventListener("abort", cancelar);
    vigilar();
    pedido.end(cuerpo);
  });
}
