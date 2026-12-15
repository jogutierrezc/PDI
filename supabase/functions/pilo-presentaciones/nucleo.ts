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
  /** Llamadas a Astra al mismo tiempo en la redacción por secciones (por defecto 3). */
  paralelo?: number;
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

/** Corre `f` sobre cada elemento con a lo sumo `n` a la vez, conservando el orden de los resultados. */
async function enLotes<T, R>(items: T[], n: number, f: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let siguiente = 0;
  const obreros = Array.from({ length: Math.max(1, Math.min(n, items.length)) }, async () => {
    while (siguiente < items.length) {
      const i = siguiente++;
      out[i] = await f(items[i], i);
    }
  });
  await Promise.all(obreros);
  return out;
}

/**
 * Informe largo: un plan con el hilo de la historia y una llamada por sección. Una sección que no se logra no tumba
 * la presentación: se omite y se dice en los ajustes.
 */
async function generarPorSecciones(d: Dependencias, p: Pedido, t0: number): Promise<Resultado> {
  const ahora = d.ahora ?? Date.now;
  const pensar = (t: string) => d.emitir("thinking", { text: t });
  const dividido = dividirInforme(p.informe);
  const libro = construirLibro(p.informe);
  const total = dividido.secciones.length;
  const ajustes: string[] = [];
  let reintento = false;

  d.emitir("step", { id: "organizando", texto: `Planeando el hilo de ${total} secciones` });
  let plan = null as ReturnType<typeof leerPlan>;
  try {
    const r = await d.llamar(mensajesPlan(p.tono, dividido, libro), pensar);
    const lectura = leerJson(r.texto);
    plan = lectura.ok ? leerPlan(lectura.valor, dividido) : null;
  } catch (e) {
    if (e instanceof ErrorPresentacion) throw e;
    plan = null;
  }
  if (!plan) {
    ajustes.push("No se pudo planear el hilo con Pilo; se usó un plan con los títulos del informe.");
    plan = planDeRespaldo(dividido);
  }
  const mensajeDe = (n: number) => plan!.mensajes.find((m) => m.seccion === n)?.mensaje;

  let hechas = 0;
  const redactadas = await enLotes(dividido.secciones, d.paralelo ?? 3, async (s) => {
    const mensajes = mensajesSeccion(p.tono, s, total, mensajeDe(s.n), libroDeSeccion(libro, s));
    const intentar = async (msgs: typeof mensajes) => {
      const r = await d.llamar(msgs, () => {});
      const lectura = leerJson(r.texto);
      if (!lectura.ok) return { ok: false as const, crudo: r.texto, errores: [lectura.error] };
      const v = validarPresentacion(envolverSeccion(lectura.valor), p.tono);
      if (!v.ok) return { ok: false as const, crudo: r.texto, errores: v.errores };
      return { ok: true as const, diapositivas: v.presentacion.diapositivas.slice(1, -1), ajustes: v.ajustes };
    };
    d.emitir("step", { id: "redactando", texto: `Redactando «${s.titulo}» (${++hechas} de ${total})` });
    try {
      let r = await intentar(mensajes);
      if (!r.ok) {
        reintento = true;
        r = await intentar(mensajesReintento(mensajes, r.crudo, r.errores));
      }
      if (!r.ok) {
        ajustes.push(`La sección «${s.titulo}» no se pudo redactar y no está en la presentación.`);
        return [];
      }
      ajustes.push(...r.ajustes.map((a) => `«${s.titulo}»: ${a}`));
      return r.diapositivas;
    } catch (e) {
      if (e instanceof ErrorPresentacion) throw e;
      if (e && typeof e === "object" && "code" in e && ((e as { code: string }).code === "cancelado" || (e as { code: string }).code === "tiempo")) throw e;
      ajustes.push(`La sección «${s.titulo}» no se pudo redactar y no está en la presentación.`);
      return [];
    }
  });

  // Armado por el código: portada, agenda, portada de cada sección con su mensaje, contenido y cierre.
  const conContenido = dividido.secciones.filter((_, i) => redactadas[i].length);
  const agenda = conContenido.slice(0, 8).map((s) => ({ titulo: s.titulo.slice(0, LIM_AGENDA), ...(mensajeDe(s.n) ? { detalle: mensajeDe(s.n)!.slice(0, 130) } : {}) }));
  const crudo: unknown[] = [{ tipo: "portada", titulo: plan.titulo, subtitulo: plan.subtitulo, ...(plan.etiqueta ? { etiqueta: plan.etiqueta } : {}) }];
  if (agenda.length >= 2) crudo.push({ tipo: "agenda", titulo: "Recorrido", items: agenda });
  dividido.secciones.forEach((s, i) => {
    if (!redactadas[i].length) return;
    crudo.push({ tipo: "seccion", numero: String(conContenido.indexOf(s) + 1).padStart(2, "0"), titulo: s.titulo.slice(0, 90), ...(mensajeDe(s.n) ? { bajada: mensajeDe(s.n) } : {}) });
    crudo.push(...redactadas[i]);
  });
  crudo.push({ tipo: "cierre", titulo: "Gracias" });

  d.emitir("step", { id: "validando", texto: PASOS.validando });
  const v = validarPresentacion({ titulo: plan.titulo, diapositivas: crudo.slice(0, 200) }, p.tono);
  if (!v.ok) throw new ErrorPresentacion("Pilo no logró una presentación válida. Intente de nuevo o cambie el tono.", "presentacion_invalida", 422, v.errores);
  const { presentacion, no_verificado } = verificarPresentacion(v.presentacion, p.informe);
  if (presentacion.diapositivas.length < 3) throw new ErrorPresentacion("Tras quitar lo que el informe no respalda quedaron muy pocas diapositivas.", "presentacion_invalida", 422, ["Menos de 3 diapositivas tras la verificación."]);
  const revision = revisarPresentacion(presentacion, p.informe).map((a) => `Revisión: ${a}`);
  return { presentacion, no_verificado, ajustes: [...ajustes, ...v.ajustes, ...revision], pensamiento_s: Math.round(Math.max(0, ahora() - t0) / 100) / 10, reintento };
}

const LIM_AGENDA = 60;

export async function generar(d: Dependencias, p: Pedido): Promise<Resultado> {
  const ahora = d.ahora ?? Date.now;
  const t0 = ahora();
  const paso = (id: keyof typeof PASOS) => d.emitir("step", { id, texto: PASOS[id] });
  const pensar = (t: string) => d.emitir("thinking", { text: t });

  if (conviertePorSecciones(p.informe, PRESUPUESTO_INFORME)) {
    paso("leyendo");
    return generarPorSecciones(d, p, t0);
  }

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
