/* =============================================================================
   Índice de un archivo recibido: la «lectura simplificada» que Pilo usa para
   redactar.

   Antes, cada archivo pasaba por Astra para sacar notas de análisis. El modelo
   razonaba decenas de miles de caracteres, reescribía todo dentro de su
   razonamiento y a veces no llegaba a contestar. Esas notas eran una copia de
   las filas del Excel con ruido; copiar no necesita un modelo.

   Aquí se lee el archivo con código: cada hoja en líneas compactas con el texto
   literal de cada celda, las cifras sueltas con su hoja, fila y columna, y los
   faltantes señalados. Nada se resume ni se reescribe, así que lo que Pilo cite
   es lo que dijo el equipo. Es instantáneo, no gasta cupo de Astra y da siempre
   lo mismo para el mismo archivo.
   ========================================================================== */

import type { DatosParaPilo } from "./logica";

export interface IndiceArchivo {
  equipo: string;
  /** El texto que se manda a Pilo como «notas» de este archivo. */
  notas: string;
  hojas: number;
  filas: number;
  cifras: number;
  faltantes: number;
}

const VACIO = /^(|-|—|–|n\/?a|na|ninguno|ninguna|no aplica|sin dato|pendiente|por definir)$/i;
const esVacio = (celda: string) => VACIO.test(celda.trim());
const una = (celda: string) => celda.replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim();

/**
 * Cifras escritas con dígitos dentro de una celda, tal como vienen («12 %», «3 cursos», «1.250», «4,5»).
 * Se queda con el número, su unidad inmediata (% o la palabra que sigue) y descarta años sueltos y «N.º».
 */
export function cifrasDe(celda: string): string[] {
  const out: string[] = [];
  const re = /(?<![\w.,])(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)(\s?%|\s+[A-Za-zÁÉÍÓÚÑáéíóúñ]{3,})?/g;
  for (const m of celda.matchAll(re)) {
    const numero = m[1];
    const unidad = (m[2] ?? "").replace(/\s+/g, " ");
    const solo = !unidad.trim();
    if (solo && /^(19|20)\d{2}$/.test(numero)) continue; // un año
    out.push(`${numero}${unidad}`.trim());
  }
  return out;
}

export function indexarArchivo(d: DatosParaPilo, equipo: string): IndiceArchivo {
  const hojas = d.hojas.filter((h) => h.equipo === equipo);
  const info = d.equipos.find((e) => e.nombre === equipo);
  const cuerpo: string[] = [];
  const cifras: string[] = [];
  const faltantes: string[] = [];
  let filas = 0;

  for (const h of hojas) {
    cuerpo.push("", `HOJA «${h.hoja}» → sección «${h.destino}»`);
    h.filas.forEach((fila, i) => {
      filas++;
      const pares: string[] = [];
      h.encabezados.forEach((enc, c) => {
        const valor = una(fila[c] ?? "");
        if (esVacio(valor)) {
          if (h.encabezados.length > 1 && fila.some((x) => !esVacio(x ?? ""))) faltantes.push(`hoja «${h.hoja}», fila ${i + 1}, «${enc}»: sin dato`);
          return;
        }
        pares.push(`${enc}: ${valor}`);
        for (const cifra of cifrasDe(valor)) if (!/^(n\.?º|n°|no\.?)$/i.test(enc.trim()) && enc.trim().toLowerCase() !== "palabras") cifras.push(`${cifra} — ${enc}, fila ${i + 1} (hoja «${h.hoja}»)`);
      });
      if (pares.length) cuerpo.push(`- Fila ${i + 1} · ${pares.join(" | ")}`);
    });
  }

  const cabeza = `ARCHIVO «${equipo}»${info?.plantilla ? ` (plantilla ${info.plantilla})` : ""}: ${hojas.length} hojas, ${filas} filas, ${cifras.length} cifras con dígitos. Es una lectura literal: nada está resumido ni reescrito.`;
  const bloques = [cabeza, ...cuerpo];
  if (cifras.length) bloques.push("", "CIFRAS TAL COMO VIENEN (copiar sin cambiar, con su fuente):", ...cifras.map((c) => `- ${c}`));
  if (faltantes.length) bloques.push("", "CELDAS SIN DATO (anotar como «sin dato», no inventar):", ...faltantes.map((f) => `- ${f}`));
  return { equipo, notas: bloques.join("\n"), hojas: hojas.length, filas, cifras: cifras.length, faltantes: faltantes.length };
}
