/* =============================================================================
   Redactar en la Mac de Pilo (migración 0310): se anota la tarea, y su avance se
   lee cada dos segundos y se entrega con la misma forma del flujo de la función
   de borde, así las pantallas no cambian. Se puede cerrar el navegador: al pedir
   otra vez lo mismo se recibe lo que ya estaba hecho.
   ========================================================================== */

import { supabase } from "../../../lib/supabase";
import { consumirFlujo, ErrorRedaccion, mensajeDeCodigo, type ManejadoresRedaccion, type ResultadoRedaccion } from "./datos";

/** Razón con la que se aborta cuando la persona pulsa «Cancelar» (salir de la pantalla no cancela la tarea). */
export const CANCELADA_POR_LA_PERSONA = "usuario";

/** ¿Está encendido el proceso de la Mac? Si no (o falta la migración), se usa la función de borde. */
export async function trabajadorActivo(): Promise<boolean> {
  try {
    const r = await supabase.rpc("pilo_trabajador_activo");
    return !r.error && r.data === true;
  } catch {
    return false;
  }
}

export interface FilaTarea {
  estado: "pendiente" | "en_curso" | "lista" | "error" | "cancelada";
  pasos: string[];
  pensamiento: string;
  pensamiento_n: number;
  palabras: number;
  resultado: unknown;
  error: unknown;
}

const trama = (evento: string, datos: unknown) => `event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`;

const esperar = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((listo) => {
    const t = setTimeout(listo, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), listo()), { once: true });
  });

export async function* flujoDeTarea(leer: () => Promise<FilaTarea | null>, signal?: AbortSignal, cadaMs = 2000): AsyncGenerator<string> {
  let pasos = 0;
  let pensado = 0;
  let palabras = 0;
  let fallos = 0;
  let avisoEspera = false;
  while (!signal?.aborted) {
    const f = await leer().catch(() => null);
    if (!f) {
      if (++fallos > 30) throw new ErrorRedaccion("Perdí la conexión. La tarea sigue en marcha: vuelva a pedirla para recibir el resultado.", "red");
    } else {
      fallos = 0;
      if (f.estado === "pendiente" && !avisoEspera) {
        avisoEspera = true;
        yield trama("step", { id: "cola", label: "En espera: Pilo la toma apenas termine lo anterior" });
      }
      for (const label of f.pasos.slice(pasos)) yield trama("step", { id: "paso", label });
      pasos = Math.max(pasos, f.pasos.length);
      if (f.pensamiento_n > pensado) {
        yield trama("thinking", { text: f.pensamiento.slice(-(f.pensamiento_n - pensado)) });
        pensado = f.pensamiento_n;
      }
      if (f.palabras > palabras) {
        palabras = f.palabras;
        yield trama("part", { n: 1, palabras });
      }
      if (f.estado === "lista") return yield trama("done", f.resultado);
      if (f.estado === "error") return yield trama("error", f.error);
      if (f.estado === "cancelada") return yield trama("error", { code: "cancelado", message: mensajeDeCodigo("cancelado") });
    }
    await esperar(cadaMs, signal);
  }
  throw new ErrorRedaccion(mensajeDeCodigo("cancelado"), "cancelado");
}

export async function redactarEnMac(tipo: "compilador" | "consolidador" | "validacion", instancia: string, pedido: unknown, h: ManejadoresRedaccion = {}): Promise<ResultadoRedaccion> {
  const creada = await supabase.rpc("pilo_tarea_crear", { p_tipo: tipo, p_instancia: instancia, p_pedido: pedido });
  if (creada.error) throw new ErrorRedaccion(creada.error.message, "proveedor");
  const id = creada.data as string;
  const leer = async (): Promise<FilaTarea | null> => {
    const r = await supabase.from("pilo_tareas").select("estado, pasos, pensamiento, pensamiento_n, palabras, resultado, error").eq("id", id).maybeSingle();
    return r.error ? null : (r.data as FilaTarea | null);
  };
  const entregada = () => void supabase.rpc("pilo_tarea_entregada", { p_id: id }).then(() => {});
  try {
    const resultado = await consumirFlujo(flujoDeTarea(leer, h.signal), h);
    entregada();
    return resultado;
  } catch (e) {
    if (h.signal?.aborted) {
      if (h.signal.reason === CANCELADA_POR_LA_PERSONA) await supabase.rpc("pilo_tarea_cancelar", { p_id: id });
    } else if (!(e instanceof ErrorRedaccion && e.code === "red")) {
      entregada();
    }
    throw e;
  }
}
