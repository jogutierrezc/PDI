/* Desgloses de mayor a menor, igual en la ficha y en el boletín.

   · En un corte (barras, circular) las categorías van de la cifra más alta a la
     más baja; lo que no tiene cifra, al final.
   · En las series (composición, líneas, barras y línea) el eje del tiempo no
     se toca: se ordenan las categorías según su cifra más reciente, así la
     mayor va primero en la leyenda, en la base de la columna y en las barras.
   · Una lista que ya tiene orden propio (estratos, semestres, rangos de edad,
     meses) se deja como se capturó: reordenarla la volvería ilegible. */

const OWN_ORDER =
  /^(\d|(estrato|semestre|nivel|cohorte|grado|rango|corte|quintil|decil)\s*\d|q[1-4]\b|(menos|menor|más|mayor) (de|a|que)\b|entre \d|(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b)/i;
const NEUTRAL = /^(total|otr[oa]s?\b|sin |no |ningun)/i;

export function hasOwnOrder(labels: string[]): boolean {
  const meaningful = labels.map((l) => l.trim()).filter((l) => !NEUTRAL.test(l));
  return meaningful.length > 1 && meaningful.filter((l) => OWN_ORDER.test(l)).length / meaningful.length >= 0.6;
}

const descending = (a: number | null | undefined, b: number | null | undefined) => (b ?? -Infinity) - (a ?? -Infinity) || 0;

/** Las cifras de un corte, de mayor a menor. */
export function sortByValue<T extends { value: number | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => descending(a.value, b.value));
}

/**
 * Las categorías según su cifra en el corte más reciente. `cuts` va del más
 * antiguo al más nuevo; una categoría sin dato en el último usa el anterior.
 */
export function rankLabels(labels: string[], cuts: { label: string; value: number | null }[][]): string[] {
  const latest = new Map<string, number>();
  for (const items of cuts) for (const i of items) if (i.value !== null) latest.set(i.label, i.value);
  return [...labels].sort((a, b) => descending(latest.get(a), latest.get(b)));
}
