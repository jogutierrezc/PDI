/* =============================================================================
   Trabajador de Pilo · ejecutar UNA tarea con la misma lógica de las funciones
   de borde (pedido, instrucciones y verificación de cifras), sin sus límites de
   tiempo. Y llevar el avance a la base mientras tanto. Puro: modelo y base se
   inyectan (pruebas en tests/trabajador/).
   ========================================================================== */

import { ErrorCompilador, generar as compilar } from "../supabase/functions/pilo-compilador/nucleo.ts";
import { leerPedido as leerCompilador } from "../supabase/functions/pilo-compilador/pedido.ts";
import type { Mensaje } from "../supabase/functions/pilo-compilador/prompt.ts";
import { ErrorConsolidador, generar as consolidar } from "../supabase/functions/pilo-consolidador/nucleo.ts";
import { leerPedido as leerConsolidador } from "../supabase/functions/pilo-consolidador/pedido.ts";
import { ErrorPlan, leerPedidoPlan, planear } from "../supabase/functions/pilo-consolidador/planear.ts";
import { ErrorValidacion, leerPedidoValidacion, validar } from "../supabase/functions/pilo-consolidador/validar.ts";
import { ErrorAstra } from "../supabase/functions/pilo-presentaciones/astra.ts";
import type { RespuestaOllama } from "./ollama.ts";

export const ETIQUETA = "Pilo Astra 1.0";

/** Cuánto puede razonar antes de escribir (en caracteres): en la Mac, unos 20 000 por minuto. */
export const PRESUPUESTO = { compleja: 20_000, investigacion: 60_000, consolidador: 40_000, validacion: 60_000, plan: 60_000 };

export interface Tarea {
  id: string;
  tipo: "compilador" | "consolidador" | "validacion";
  pedido: unknown;
}

export type Llamar = (
  mensajes: Mensaje[],
  o: { pensar: boolean; pensamientoMax?: number; signal: AbortSignal; onThinking?: (t: string) => void; onTexto?: (t: string) => void },
) => Promise<RespuestaOllama>;

type Emitir = (evento: string, datos: unknown) => void;

/** Si razonando no llega a escribir (presupuesto agotado o frase repetida), escribe directamente. */
function conSalida(llamar: Llamar, emitir: Emitir): Llamar {
  return async (mensajes, o) => {
    try {
      return await llamar(mensajes, o);
    } catch (e) {
      if (!o.pensar || !(e instanceof ErrorAstra) || e.code !== "bucle") throw e;
      emitir("step", { id: "escribir", label: "Ya razonó bastante: ahora escribe" });
      return llamar(mensajes, { ...o, pensar: false });
    }
  };
}

export async function ejecutar(t: Tarea, modelo: Llamar, emitir: Emitir, signal: AbortSignal, onTexto?: (t: string) => void): Promise<Record<string, unknown>> {
  const llamar = conSalida(modelo, emitir);
  if (t.tipo === "validacion") {
    const fichas = leerPedidoValidacion(t.pedido);
    const problemas = await validar({ emitir, llamar: (mensajes) => llamar(mensajes, { pensar: true, pensamientoMax: PRESUPUESTO.validacion, signal, onThinking: (x) => emitir("thinking", { text: x }) }) }, fichas);
    return { seccion: "validacion", texto: JSON.stringify({ problemas }), modelo: { id: "astra", label: ETIQUETA } };
  }
  if (t.tipo === "compilador") {
    const l = leerCompilador(t.pedido);
    if (!l.ok) throw new ErrorCompilador(l.error, l.code);
    const p = l.pedido;
    const r = await compilar(
      {
        emitir,
        llamar: (mensajes, onThinking, op) =>
          llamar(mensajes, { pensar: p.nivel !== "rapida" && !op?.corto, pensamientoMax: p.nivel === "investigacion" ? PRESUPUESTO.investigacion : PRESUPUESTO.compleja, signal, onThinking, onTexto }),
      },
      p,
    );
    return { seccion: p.datos.seccion.clave, fase: p.fase, ...r, modelo: { id: "astra", label: ETIQUETA } };
  }
  // El plan viaja como tarea del consolidador (modo «plan»): así la base no cambia.
  if ((t.pedido as { modo?: unknown } | null)?.modo === "plan") {
    const secciones = await planear({ emitir, llamar: (mensajes) => llamar(mensajes, { pensar: true, pensamientoMax: PRESUPUESTO.plan, signal, onThinking: (x) => emitir("thinking", { text: x }) }) }, leerPedidoPlan(t.pedido));
    return { seccion: "plan", texto: JSON.stringify({ secciones }), modelo: { id: "astra", label: ETIQUETA } };
  }
  const l = leerConsolidador(t.pedido);
  if (!l.ok) throw new ErrorConsolidador(l.error, l.code);
  const p = l.pedido;
  emitir("step", { id: "motor", label: ETIQUETA });
  const r = await consolidar({ emitir, llamar: (mensajes, onThinking) => llamar(mensajes, { pensar: true, pensamientoMax: PRESUPUESTO.consolidador, signal, onThinking, onTexto }) }, p);
  return { seccion: p.datos.seccion.clave, nivel: p.nivel, ...r, modelo: { id: "astra", label: ETIQUETA, automatico: false } };
}

export function comoError(e: unknown): { code: string; message: string; detalle?: string[] } {
  if (e instanceof ErrorValidacion || e instanceof ErrorPlan) return { code: e.code, message: e.message };
  if (e instanceof ErrorCompilador || e instanceof ErrorConsolidador) return { code: e.code, message: e.message, ...(e.detalle ? { detalle: e.detalle } : {}) };
  if (e instanceof ErrorAstra) return { code: e.code, message: e.message };
  return { code: "interno", message: e instanceof Error && e.message ? e.message.slice(0, 300) : "No se pudo redactar la sección." };
}

export interface Base {
  tomar: () => Promise<Tarea | null>;
  /** false: la tarea se canceló. */
  avance: (id: string, pasos: string[], pensamiento: string, pensamientoN: number, palabras: number) => Promise<boolean>;
  terminar: (id: string, resultado: unknown, error: unknown) => Promise<void>;
}

/** Corre una tarea de principio a fin, mandando el avance cada `cadaMs`. */
export async function atender(t: Tarea, base: Base, llamar: Llamar, cadaMs = 3000): Promise<void> {
  const control = new AbortController();
  let pasos: string[] = [];
  let pensamiento = "";
  let pensamientoN = 0;
  let texto = "";
  const emitir: Emitir = (evento, datos) => {
    const d = datos as { label?: string; text?: string };
    if (evento === "step" && d.label) pasos.push(d.label);
    if (evento === "thinking" && d.text) {
      pensamiento = (pensamiento + d.text).slice(-8000);
      pensamientoN += d.text.length;
    }
  };
  let enviando: Promise<void> = Promise.resolve();
  const enviar = () => {
    enviando = enviando.then(async () => {
      const lote = pasos;
      pasos = [];
      try {
        const sigue = await base.avance(t.id, lote, pensamiento, pensamientoN, texto.trim() ? texto.trim().split(/\s+/).length : 0);
        if (!sigue) control.abort();
      } catch {
        pasos = [...lote, ...pasos]; // sin red un momento: se manda en el siguiente latido
      }
    });
    return enviando;
  };
  const latido = setInterval(() => void enviar(), cadaMs);
  let resultado: unknown = null;
  let error: unknown = null;
  try {
    resultado = await ejecutar(t, llamar, emitir, control.signal, (x) => (texto += x));
  } catch (e) {
    error = comoError(e);
  } finally {
    clearInterval(latido);
  }
  await enviar();
  if (!control.signal.aborted) await base.terminar(t.id, resultado, error);
}
