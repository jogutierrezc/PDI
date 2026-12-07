/* =============================================================================
   Pilo consolidador · redactar una sección (puro: `llamar` se inyecta, así sirve igual con el modelo rápido
   que con Astra). Se verifica con las mismas reglas del compilador (tokens y cifras a mano) y, si falla,
   hay UN reintento con el error.
   ========================================================================== */

import type { PedidoConsolidador } from "./pedido.ts";
import { mensajeContinuar, mensajeReintento, mensajesSistema, mensajesUsuario } from "./prompt.ts";
import type { Mensaje } from "./prompt.ts";
import { verificarTexto, textoDeErrores } from "../pilo-compilador/verificar.ts";
import type { Indicador } from "../pilo-compilador/pedido.ts";

export const MAX_PARTES = 6;

export class ErrorConsolidador extends Error {
  constructor(message: string, readonly code: string, readonly detalle?: string[]) {
    super(message);
  }
}

export interface Respuesta {
  texto: string;
  finish: string;
}

export interface DepsGenerar {
  emitir: (evento: string, datos: unknown) => void;
  llamar: (mensajes: Mensaje[], onThinking?: (t: string) => void) => Promise<Respuesta>;
  ahora?: () => number;
}

const palabras = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

async function escribir(d: DepsGenerar, mensajes: Mensaje[]): Promise<{ texto: string; partes: number }> {
  let texto = "";
  let partes = 0;
  let actual = mensajes;
  for (let i = 0; i < MAX_PARTES; i++) {
    const r = await d.llamar(actual, (t) => d.emitir("thinking", { text: t }));
    partes++;
    texto = texto ? `${texto}${/\s$/.test(texto) || /^\s/.test(r.texto) ? "" : " "}${r.texto}` : r.texto;
    d.emitir("part", { n: partes, palabras: palabras(texto) });
    if (r.finish !== "length") break;
    actual = [...mensajes, { role: "assistant", content: texto }, { role: "user", content: mensajeContinuar() }];
  }
  return { texto: texto.trim(), partes };
}

/** Las cifras del pedido en la forma que entiende verificarTexto (solo usa clave, nombre, valor y conflicto). */
const comoIndicadores = (p: PedidoConsolidador): Indicador[] =>
  p.datos.cifras.map((c) => ({ clave: c.clave, nombre: c.nombre, criterio: c.funcion, unidad: c.unidad, valor: c.valor, meta: null, anterior: null, fuentePrimaria: "", reporto: [], conflicto: c.conflicto }));

export async function generar(d: DepsGenerar, p: PedidoConsolidador) {
  const ahora = d.ahora ?? Date.now;
  const t0 = ahora();
  const ds = p.datos;
  d.emitir("step", { id: "leer", label: `Leyendo ${ds.origenes.length} informes aprobados y ${ds.cifras.length} cifras consolidadas` });
  const base: Mensaje[] = [{ role: "system", content: mensajesSistema(ds, p.nivel, p.motor, p.instruccion) }, { role: "user", content: mensajesUsuario(ds) }];
  d.emitir("step", { id: "redactar", label: `Redactando «${ds.seccion.titulo}»` });
  let r = await escribir(d, base);
  const inds = comoIndicadores(p);
  let v = verificarTexto(r.texto, inds);
  let reintento = false;
  if (v.errores.length) {
    reintento = true;
    d.emitir("step", { id: "reintento", label: "Corrigiendo lo que no pasó la revisión" });
    r = await escribir(d, [...base, { role: "assistant", content: r.texto }, { role: "user", content: mensajeReintento(textoDeErrores(v)) }]);
    v = verificarTexto(r.texto, inds);
    if (v.errores.length) throw new ErrorConsolidador("Pilo no cumplió las reglas de cifras después de un reintento.", "verificacion", v.errores);
  }
  if (!r.texto) throw new ErrorConsolidador("Pilo no devolvió texto.", "vacio");
  // Procedencia: qué orígenes nombra el texto (para la insignia «fuentes citadas» de la pantalla).
  const citados = ds.origenes.filter((o) => r.texto.toLowerCase().includes(o.nombre.toLowerCase().replace(/^(rectoría de campus|facultad de|programa de)\s+/i, ""))).map((o) => o.id);
  d.emitir("step", { id: "listo", label: "Texto verificado" });
  return { texto: r.texto, partes: r.partes, palabras: palabras(r.texto), usados: v.usados, no_verificado: v.aMano.slice(0, 20), origenes_citados: citados, pensamiento_s: Math.round(((ahora() - t0) / 1000) * 10) / 10, reintento };
}
