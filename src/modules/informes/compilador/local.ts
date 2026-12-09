/* =============================================================================
   Borrador sin Pilo: cuando Astra no alcanza a responder, la sección se arma con
   código a partir de lo ya organizado, para no frenar la construcción del informe.

   No redacta ni interpreta: junta lo que cada equipo escribió para esa sección
   (con su autor) y, si nadie escribió texto, deja las cifras clave enlazadas
   `[[clave]]` y un renglón para completar. Todo queda editable.
   ========================================================================== */

import type { DatosParaPilo } from "./logica";

const VACIO = /^(|-|—|–|n\/?a|na|ninguno|ninguna|no aplica|sin dato|pendiente|por definir)$/i;
const limpio = (s: string) => s.replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim();
const NO_TEXTO = /^(palabras|n\.?º|n°|no\.?|#)$/i;

const MAX_CIFRAS = 12;

/** Lo que los equipos escribieron para esta sección: un párrafo por equipo, con su nombre. */
export function textosDeEquipos(d: DatosParaPilo): { equipo: string; texto: string }[] {
  const propias = d.hojas.filter((h) => h.destino === d.seccion.titulo);
  const porEquipo = new Map<string, string[]>();
  for (const h of propias) {
    const lineas: string[] = [];
    for (const fila of h.filas) {
      const celdas = h.encabezados.map((enc, c) => ({ enc, v: limpio(fila[c] ?? "") })).filter((x) => !NO_TEXTO.test(x.enc.trim()) && !VACIO.test(x.v));
      if (!celdas.length) continue;
      // Un texto de sección (una sola columna de texto) va tal cual; una tabla se lee «columna: valor».
      lineas.push(celdas.length === 1 ? celdas[0].v : celdas.map((x) => `${x.enc}: ${x.v}`).join("; "));
    }
    if (lineas.length) porEquipo.set(h.equipo, [...(porEquipo.get(h.equipo) ?? []), ...lineas]);
  }
  return [...porEquipo].map(([equipo, lineas]) => ({ equipo, texto: lineas.join(" ") }));
}

/** El borrador de una sección sin pasar por Pilo. */
export function borradorSinPilo(d: DatosParaPilo): string {
  const partes: string[] = [];
  const equipos = textosDeEquipos(d);
  const varios = equipos.length > 1;
  for (const e of equipos) partes.push(varios ? `${e.equipo}: ${e.texto}` : e.texto);

  const cifras = d.indicadores.filter((i) => i.valor !== null && !i.conflicto).slice(0, MAX_CIFRAS);
  if (cifras.length && (!equipos.length || d.seccion.tipo !== "narr")) {
    partes.push(["Cifras clave:", ...cifras.map((i) => `- ${i.nombre}: [[${i.clave}]]`)].join("\n"));
  }
  if (!equipos.length) partes.push(`Escriba aquí el texto de «${d.seccion.titulo}» de ${d.unidad}, ${d.anio}. Los equipos no entregaron texto para esta sección.`);
  return partes.join("\n\n");
}
