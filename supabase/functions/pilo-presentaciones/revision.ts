/* =============================================================================
   Pilo presentaciones · revisión final (por el código, sin IA).

   Compara la presentación con el libro de cifras y avisa lo que se quedó fuera: indicadores con meta
   o estado que no aparecen en ninguna lámina, notas de la unidad perdidas y titulares repetidos.
   El resultado es una lista para la persona; no se corrige nada a escondidas.
   ========================================================================== */

import { construirLibro } from "./cifras.ts";
import type { Presentacion } from "./esquema.ts";

const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

function textosDe(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) for (const x of v) textosDe(x, out);
  else if (v && typeof v === "object") for (const x of Object.values(v as Record<string, unknown>)) textosDe(x, out);
  return out;
}

export function revisarPresentacion(p: Presentacion, informe: unknown): string[] {
  const avisos: string[] = [];
  const libro = construirLibro(informe);
  const todo = norm(textosDe(p.diapositivas).join(" \n "));

  const sinLamina = libro.cifras.filter((c) => (c.meta || c.estado) && !todo.includes(norm(c.nombre).slice(0, 48)));
  if (sinLamina.length) {
    const nombres = sinLamina.slice(0, 6).map((c) => `«${c.nombre}»`).join(", ");
    avisos.push(`${sinLamina.length} indicador(es) con meta o estado no aparecen en ninguna lámina: ${nombres}${sinLamina.length > 6 ? "…" : ""}.`);
  }

  const notasPerdidas = libro.cifras.filter((c) => c.nota.length >= 25 && todo.includes(norm(c.nombre).slice(0, 48)) && !todo.includes(norm(c.nota).slice(0, 30)));
  if (notasPerdidas.length) avisos.push(`La nota de la unidad no acompaña a ${notasPerdidas.length} indicador(es) que sí aparecen: ${notasPerdidas.slice(0, 4).map((c) => `«${c.nombre}»`).join(", ")}${notasPerdidas.length > 4 ? "…" : ""}.`);

  const vistos = new Map<string, number>();
  p.diapositivas.forEach((d, i) => {
    const t = (d as { titular?: string }).titular;
    if (!t) return;
    const k = norm(t);
    if (vistos.has(k)) avisos.push(`El titular de la lámina ${i + 1} repite el de la ${vistos.get(k)! + 1}.`);
    else vistos.set(k, i);
  });
  return avisos;
}
