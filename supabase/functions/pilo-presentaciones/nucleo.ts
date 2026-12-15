/* =============================================================================
   Pilo presentaciones · el recorrido de una presentación.

   leer el informe → organizar → redactar (Astra) → validar (esquema y
   anti-invención). Sin red ni base: el modelo y el emisor de eventos llegan por
   parámetro, así se prueba de punta a punta con un Astra falso. Si el JSON viene
   roto o fuera de esquema, UN reintento con el error; si falla, `presentacion_invalida`.
   ========================================================================== */

import { construirLibro } from "./cifras.ts";
import { leerJson, validarPresentacion } from "./esquema.ts";
import type { Presentacion } from "./esquema.ts";
import { PRESUPUESTO_INFORME, mensajesPresentacion, mensajesReintento } from "./prompt.ts";
import type { Plan } from "./secciones.ts";
import { conviertePorSecciones, dividirInforme, envolverSeccion, leerPlan, libroDeSeccion, mensajesPlan, mensajesSeccion, planDeRespaldo } from "./secciones.ts";
import type { Mensaje } from "./prompt.ts";
import type { Tono } from "./tonos.ts";
import { revisarPresentacion } from "./revision.ts";
import { verificarPresentacion } from "./verificar.ts";
import type { NoVerificado } from "./verificar.ts";

export class ErrorPresentacion extends Error {
  constructor(message: string, readonly code: string, readonly status: number, readonly detalle?: string[]) {
    super(message);
  }
}

export interface Dependencias {
  /** Una llamada al modelo: devuelve el texto y el razonamiento; avisa el razonamiento por el camino. */
  llamar: (mensajes: Mensaje[], onThinking: (t: string) => void) => Promise<{ texto: string; pensamiento: string }>;
  emitir: (evento: "step" | "thinking", datos: Record<string, unknown>) => void;
  ahora?: () => number;
}

export interface Pedido {
  tono: Tono;
  duracion_min?: number;
  enfoque?: string;
  informe: unknown;
}

export interface Resultado {
  presentacion: Presentacion;
  no_verificado: NoVerificado[];
  ajustes: string[];
  pensamiento_s: number;
  reintento: boolean;
}

export const PASOS = {
  leyendo: "Leyendo el informe",
  organizando: "Organizando las diapositivas",
  redactando: "Redactando con Pilo Astra 1.0",
  validando: "Revisando cifras y enlaces",
} as const;

/* -----------------------------------------------------------------------------
   Informe largo, por fases. Cada fase es UN pedido corto (el servidor corta las peticiones largas):
   «plan» (el hilo de la historia), «seccion» (una llamada a Astra por sección) y «armar» (el código
   une todo y verifica; no usa Astra). La web las encadena y lleva el estado entre pedidos.
   -------------------------------------------------------------------------- */

const LIM_AGENDA = 60;
const OMITIDA = (titulo: string) => `La sección «${titulo}» no se pudo redactar y no está en la presentación.`;

export type ResultadoPlan = { modo: "una" } | { modo: "secciones"; plan: Plan; secciones: { n: number; titulo: string }[]; ajustes: string[] };

/** ¿Va en una sola llamada o por secciones? Si es por secciones, pide a Astra el plan. */
export async function planearSecciones(d: Dependencias, p: Pedido): Promise<ResultadoPlan> {
  if (!conviertePorSecciones(p.informe, PRESUPUESTO_INFORME)) return { modo: "una" };
  const dividido = dividirInforme(p.informe);
  const libro = construirLibro(p.informe);
  const ajustes: string[] = [];
  d.emitir("step", { id: "leyendo", texto: PASOS.leyendo });
  d.emitir("step", { id: "organizando", texto: `Planeando el hilo de ${dividido.secciones.length} secciones` });
  let plan: Plan | null = null;
  try {
    const r = await d.llamar(mensajesPlan(p.tono, dividido, libro), (t) => d.emitir("thinking", { text: t }));
    const lectura = leerJson(r.texto);
    plan = lectura.ok ? leerPlan(lectura.valor, dividido) : null;
  } catch (e) {
    if (e instanceof ErrorPresentacion || (e && typeof e === "object" && "code" in e)) throw e;
  }
  if (!plan) {
    ajustes.push("No se pudo planear el hilo con Pilo; se usó un plan con los títulos del informe.");
    plan = planDeRespaldo(dividido);
  }
  return { modo: "secciones", plan, secciones: dividido.secciones.map((s) => ({ n: s.n, titulo: s.titulo })), ajustes };
}

export interface SeccionRedactada {
  n: number;
  diapositivas: unknown[];
  ajustes: string[];
  reintento: boolean;
}

/** Redacta UNA sección con Astra. Una sección que no se logra devuelve cero diapositivas y lo dice. */
export async function redactarSeccion(d: Dependencias, p: Pedido, n: number, planCrudo: unknown): Promise<SeccionRedactada> {
  const dividido = dividirInforme(p.informe);
  const s = dividido.secciones[n - 1];
  if (!s) throw new ErrorPresentacion("Esa sección no existe en el informe.", "pedido", 400);
  const plan = leerPlan(planCrudo, dividido) ?? planDeRespaldo(dividido);
  const libro = construirLibro(p.informe);
  const mensajes = mensajesSeccion(p.tono, s, dividido.secciones.length, plan.mensajes.find((m) => m.seccion === n)?.mensaje, libroDeSeccion(libro, s));
  d.emitir("step", { id: "redactando", texto: `Redactando «${s.titulo}» (${n} de ${dividido.secciones.length})` });
  const intentar = async (msgs: Mensaje[]) => {
    const r = await d.llamar(msgs, (t) => d.emitir("thinking", { text: t }));
    const lectura = leerJson(r.texto);
    if (!lectura.ok) return { ok: false as const, crudo: r.texto, errores: [lectura.error] };
    const v = validarPresentacion(envolverSeccion(lectura.valor), p.tono);
    if (!v.ok) return { ok: false as const, crudo: r.texto, errores: v.errores };
    return { ok: true as const, diapositivas: v.presentacion.diapositivas.slice(1, -1), ajustes: v.ajustes };
  };
  let reintento = false;
  try {
    let r = await intentar(mensajes);
    if (!r.ok) {
      reintento = true;
      r = await intentar(mensajesReintento(mensajes, r.crudo, r.errores));
    }
    if (!r.ok) return { n, diapositivas: [], ajustes: [OMITIDA(s.titulo)], reintento };
    return { n, diapositivas: r.diapositivas, ajustes: r.ajustes.map((a) => `«${s.titulo}»: ${a}`), reintento };
  } catch (e) {
    const code = e && typeof e === "object" && "code" in e ? String((e as { code: string }).code) : "";
    if (e instanceof ErrorPresentacion || code === "cancelado" || code === "tiempo") throw e;
    return { n, diapositivas: [], ajustes: [OMITIDA(s.titulo)], reintento };
  }
}

/** Une el plan y las secciones redactadas: portada, agenda, portadas de sección, contenido y cierre. Sin Astra. */
export function armarPorSecciones(p: Pedido, planCrudo: unknown, redactadas: { n: number; diapositivas: unknown[] }[], ajustesPrevios: string[], pensamientoS: number, reintento: boolean): Resultado {
  const dividido = dividirInforme(p.informe);
  const plan = leerPlan(planCrudo, dividido) ?? planDeRespaldo(dividido);
  const mensajeDe = (n: number) => plan.mensajes.find((m) => m.seccion === n)?.mensaje;
  const deLa = (n: number) => redactadas.find((r) => r.n === n)?.diapositivas ?? [];
  const conContenido = dividido.secciones.filter((s) => deLa(s.n).length);
  const agenda = conContenido.slice(0, 8).map((s) => ({ titulo: s.titulo.slice(0, LIM_AGENDA), ...(mensajeDe(s.n) ? { detalle: mensajeDe(s.n)!.slice(0, 130) } : {}) }));
  const crudo: unknown[] = [{ tipo: "portada", titulo: plan.titulo, subtitulo: plan.subtitulo, ...(plan.etiqueta ? { etiqueta: plan.etiqueta } : {}) }];
  if (agenda.length >= 2) crudo.push({ tipo: "agenda", titulo: "Recorrido", items: agenda });
  conContenido.forEach((s, i) => {
    crudo.push({ tipo: "seccion", numero: String(i + 1).padStart(2, "0"), titulo: s.titulo.slice(0, 90), ...(mensajeDe(s.n) ? { bajada: mensajeDe(s.n) } : {}) });
    crudo.push(...deLa(s.n));
  });
  crudo.push({ tipo: "cierre", titulo: "Gracias" });
  const v = validarPresentacion({ titulo: plan.titulo, diapositivas: crudo.slice(0, 200) }, p.tono);
  if (!v.ok) throw new ErrorPresentacion("Pilo no logró una presentación válida. Intente de nuevo o cambie el tono.", "presentacion_invalida", 422, v.errores);
  const { presentacion, no_verificado } = verificarPresentacion(v.presentacion, p.informe);
  if (presentacion.diapositivas.length < 3) throw new ErrorPresentacion("Tras quitar lo que el informe no respalda quedaron muy pocas diapositivas.", "presentacion_invalida", 422, ["Menos de 3 diapositivas tras la verificación."]);
  const revision = revisarPresentacion(presentacion, p.informe).map((a) => `Revisión: ${a}`);
  return { presentacion, no_verificado, ajustes: [...ajustesPrevios, ...v.ajustes, ...revision], pensamiento_s: pensamientoS, reintento };
}

export async function generar(d: Dependencias, p: Pedido): Promise<Resultado> {
  const ahora = d.ahora ?? Date.now;
  const t0 = ahora();
  const paso = (id: keyof typeof PASOS) => d.emitir("step", { id, texto: PASOS[id] });
  const pensar = (t: string) => d.emitir("thinking", { text: t });

  paso("leyendo");
  const mensajes = mensajesPresentacion(p.tono, { informe: p.informe, duracion_min: p.duracion_min, enfoque: p.enfoque });
  paso("organizando");
  paso("redactando");

  let r = await d.llamar(mensajes, pensar);
  let lectura = leerJson(r.texto);
  let v = lectura.ok ? validarPresentacion(lectura.valor, p.tono) : null;
  let errores = lectura.ok ? (v && !v.ok ? v.errores : []) : [lectura.error];
  let reintento = false;
  if (!lectura.ok || (v && !v.ok)) {
    reintento = true;
    r = await d.llamar(mensajesReintento(mensajes, r.texto, errores), pensar);
    lectura = leerJson(r.texto);
    v = lectura.ok ? validarPresentacion(lectura.valor, p.tono) : null;
    errores = lectura.ok ? (v && !v.ok ? v.errores : []) : [lectura.error];
  }
  if (!v || !v.ok) throw new ErrorPresentacion("Pilo no logró una presentación válida. Intente de nuevo o cambie el tono.", "presentacion_invalida", 422, errores);

  paso("validando");
  const { presentacion, no_verificado } = verificarPresentacion(v.presentacion, p.informe);
  if (presentacion.diapositivas.length < 3) throw new ErrorPresentacion("Tras quitar lo que el informe no respalda quedaron muy pocas diapositivas.", "presentacion_invalida", 422, ["Menos de 3 diapositivas tras la verificación."]);
  return { presentacion, no_verificado, ajustes: [...v.ajustes, ...revisarPresentacion(presentacion, p.informe).map((a) => `Revisión: ${a}`)], pensamiento_s: Math.round(Math.max(0, ahora() - t0) / 100) / 10, reintento };
}
