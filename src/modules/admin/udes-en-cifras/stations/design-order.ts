/* Orden de los bloques de la ficha en Diseño visual.

   La ficha se guarda como una lista plana; un bloque «separador» abre una
   sección que dura hasta el próximo. Aquí se lee esa lista como secciones y se
   mueven bloques (uno o varios) o secciones enteras. Nada de esto renumera:
   `position` la pone quien guarda. */

export type Orderable = { tempId: string; kind: string };

/** La primera sección (sin separador) son los bloques de antes del primero; puede estar vacía. */
export type Section<T> = { header: T | null; items: T[] };

export type Target =
  /** Justo antes de ese bloque. */
  | { before: string }
  /** Dentro de una sección (`null`: la de antes del primer separador). */
  | { section: string | null; at: "start" | "end" };

const isHeader = (b: Orderable) => b.kind === "separador";

export function toSections<T extends Orderable>(list: T[]): Section<T>[] {
  const sections: Section<T>[] = [{ header: null, items: [] }];
  for (const block of list) {
    if (isHeader(block)) sections.push({ header: block, items: [] });
    else sections[sections.length - 1].items.push(block);
  }
  return sections;
}

const fromSections = <T,>(sections: Section<T>[]): T[] => sections.flatMap((s) => (s.header ? [s.header, ...s.items] : s.items));

function indexOfTarget(list: Orderable[], target: Target): number {
  if ("before" in target) return list.findIndex((b) => b.tempId === target.before);
  let start = 0;
  if (target.section !== null) {
    const header = list.findIndex((b) => b.tempId === target.section);
    if (header < 0) return -1;
    start = header + 1;
  }
  if (target.at === "start") return start;
  const next = list.findIndex((b, i) => i >= start && isHeader(b));
  return next < 0 ? list.length : next;
}

/** Lleva los bloques elegidos, juntos y en su orden, al destino. Los separadores no viajan así. */
export function moveBlocks<T extends Orderable>(list: T[], ids: ReadonlySet<string>, target: Target): T[] {
  const travels = (b: T) => ids.has(b.tempId) && !isHeader(b);
  const moving = list.filter(travels);
  const to = indexOfTarget(list, target);
  if (!moving.length || to < 0) return list;
  const before = list.slice(0, to).filter((b) => !travels(b));
  const after = list.slice(to).filter((b) => !travels(b));
  return [...before, ...moving, ...after];
}

/** Sube o baja un puesto cada bloque elegido; al cruzar un separador cambia de sección. */
export function stepBlocks<T extends Orderable>(list: T[], ids: ReadonlySet<string>, direction: -1 | 1): T[] {
  const next = [...list];
  const order = next.map((_, i) => i);
  if (direction === 1) order.reverse();
  for (const i of order) {
    const j = i + direction;
    if (j < 0 || j >= next.length) continue;
    if (!ids.has(next[i].tempId) || ids.has(next[j].tempId)) continue;
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

/** Pone una sección entera (separador y bloques) antes de otra; `null`: al final. */
export function placeSection<T extends Orderable>(list: T[], headerId: string, beforeHeaderId: string | null): T[] {
  if (headerId === beforeHeaderId) return list;
  const sections = toSections(list);
  const from = sections.findIndex((s) => s.header?.tempId === headerId);
  if (from < 0) return list;
  const [section] = sections.splice(from, 1);
  const to = beforeHeaderId === null ? -1 : sections.findIndex((s) => s.header?.tempId === beforeHeaderId);
  sections.splice(to < 0 ? sections.length : to, 0, section);
  return fromSections(sections);
}

/** Intercambia una sección con su vecina. La de antes del primer separador no se mueve. */
export function stepSection<T extends Orderable>(list: T[], headerId: string, direction: -1 | 1): T[] {
  const sections = toSections(list);
  const from = sections.findIndex((s) => s.header?.tempId === headerId);
  const to = from + direction;
  if (from < 1 || to < 1 || to >= sections.length) return list;
  [sections[from], sections[to]] = [sections[to], sections[from]];
  return fromSections(sections);
}
