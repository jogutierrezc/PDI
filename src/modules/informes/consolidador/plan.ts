/* =============================================================================
   Consolidador de la Rectoría · del plan de Pilo a la orden de redacción (puro).
   La orden es texto corto que la persona puede corregir; las fichas que cita
   entre corchetes son las únicas que Pilo recibe al redactar esa sección.
   ========================================================================== */

import type { Ficha } from "./fichas";

export interface PlanSeccion {
  clave: string;
  enfoque: string;
  puntos: { idea: string; fichas: string[] }[];
  proyeccion: string;
  vacios: string[];
}

export function ordenDe(p: PlanSeccion): string {
  return [
    p.enfoque && `Enfoque: ${p.enfoque}`,
    ...p.puntos.map((x, i) => `${i + 1}. ${x.idea} [${x.fichas.join(", ")}]`),
    p.proyeccion && `Cierra con: ${p.proyeccion}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Las fichas citadas en la orden. Si no cita ninguna (la persona la reescribió), van todas. */
export function fichasDeOrden(orden: string, fichas: Ficha[]): Ficha[] {
  const citadas = new Set((orden.match(/\[[^\]]*\]/g) ?? []).flatMap((b) => b.match(/F\d+/g) ?? []));
  const dentro = fichas.filter((f) => citadas.has(f.id));
  return dentro.length ? dentro : fichas;
}
