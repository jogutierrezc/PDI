/* =============================================================================
   Boletín · reparto de las unidades en páginas (puro, sin DOM).

   Recibe las medidas ya tomadas (alto de cada hoja, variante compacta y filas
   de las tablas partibles) y devuelve las páginas. Reglas:
   · Un capítulo (breakBefore) siempre abre página; nada se pisa con el pie.
   · Si la hoja no cabe en lo que queda, entra su variante compacta si cabe.
   · Si no, y queda un hueco grande, se adelanta otra hoja del mismo capítulo y
     sección que sí quepa (mirando las próximas LOOKAHEAD).
   · Una continuación de tabla se parte por filas donde acaba la página y sigue
     en la siguiente: no deja huecos y una tabla más alta que la página ocupa
     páginas llenas en vez de achicarse.
   · Una apertura de sección no queda sola al pie.
   ========================================================================== */

/** Una unidad en una página: entera, en su variante compacta, reducida o solo con las filas [desde, hasta, total) de su tabla. */
export interface PageEntry {
  i: number;
  compact: boolean;
  zoom?: number;
  rows?: [number, number, number];
}

/** Medidas de una tabla partible, en mm relativos al borde superior de la unidad. */
export interface Split {
  tops: number[];
  bottoms: number[];
  pad: number;
}

export interface PageUnit {
  kind: string;
  tight?: boolean;
  breakBefore?: boolean;
  report?: unknown;
  section?: string;
}

export interface PaginateInput {
  units: PageUnit[];
  /** Alto de la hoja completa o compacta, en mm; null si no hay esa variante. */
  heightOf: (i: number, variant: "full" | "compact") => number | null;
  /** Filas medidas de una continuación de tabla; null si no se puede partir. */
  splitOf: (i: number) => Split | null;
  bodyH: number;
  gap: number;
  tightGap: number;
  fillMin: number;
  lookahead: number;
}

/** Al menos estas filas en cada trozo de una tabla partida, y no dejar menos de MIN_REST sueltas. */
export const MIN_ROWS = 4;
export const MIN_REST = 3;

export function paginate({ units, heightOf, splitOf, bodyH: BODY_H, gap: GAP, tightGap: TIGHT_GAP, fillMin: FILL_MIN, lookahead: LOOKAHEAD }: PaginateInput): PageEntry[][] {
  const next: PageEntry[][] = [];
  let current: PageEntry[] = [];
  let used = 0;
  // Lo que falta por colocar: una unidad entera o, tras partir una tabla, el resto de sus filas.
  type Part = { i: number; from?: number };
  const queue: Part[] = units.map((_, i) => ({ i }));

  /** Alto de las filas [a, b) con lo que hay sobre la primera (rótulo y encabezado de la tabla) y el borde de abajo. */
  const spanH = (sp: Split, a: number, b: number) => sp.tops[0] + (sp.bottoms[b - 1] - sp.tops[a]) + sp.pad;

  // Lo que entra en el hueco: la hoja completa o su compacta, si alguna cabe.
  const fitIn = (part: Part, room: number) => {
    const sp = part.from !== undefined ? splitOf(part.i) : null;
    if (sp) {
      const h = spanH(sp, part.from!, sp.tops.length);
      return h <= room ? { h, compact: false } : null;
    }
    const full = heightOf(part.i, "full") ?? 0;
    if (full <= room) return { h: full, compact: false };
    const small = heightOf(part.i, "compact");
    return small !== null && small <= room ? { h: small, compact: true } : null;
  };
  /** Cuántas filas desde `from` caben en `room`, sin dejar un cabo suelto de menos de MIN_REST filas. 0 si no vale la pena partir. */
  const rowsFitting = (sp: Split, from: number, room: number) => {
    const n = sp.tops.length;
    let k = 0;
    while (from + k < n && spanH(sp, from, from + k + 1) <= room) k += 1;
    if (from + k >= n) return n - from;
    if (n - (from + k) < MIN_REST) k = n - from - MIN_REST;
    return k >= MIN_ROWS ? k : 0;
  };
  // Una hoja se puede adelantar si es del mismo capítulo y sección, no abre
  // página, no es continuación y no arrastra continuaciones propias.
  const movable = (from: number, part: Part) => {
    const a = units[from];
    const b = units[part.i];
    return part.from === undefined && b.report === a.report && b.section === a.section && !b.breakBefore && !b.tight && !units[part.i + 1]?.tight;
  };
  while (queue.length) {
    const part = queue[0];
    const i = part.i;
    const unit = units[i];
    const gap = current.length ? (unit.tight ? TIGHT_GAP : GAP) : 0;
    const room = BODY_H - used - gap;
    const here = current.length && !unit.breakBefore ? fitIn(part, room) : null;
    const split = splitOf(i);
    const open = current.length > 0 && !unit.breakBefore;
    // La tabla no cabe entera: se parte donde acaba la página (o, si es más alta que una página, en páginas llenas).
    if (split && !fitIn(part, open ? room : BODY_H - 2)) {
      const from0 = part.from ?? 0;
      const avail = open ? room : BODY_H - 2;
      const k = rowsFitting(split, from0, avail);
      if (k > 0) {
        if (current.length && !open) {
          next.push(current);
          current = [];
          used = 0;
        }
        const to = from0 + k;
        used += (current.length ? gap : 0) + spanH(split, from0, to);
        current.push({ i, compact: false, rows: [from0, to, split.tops.length] });
        if (to >= split.tops.length) queue.shift();
        else queue[0] = { i, from: to };
        continue;
      }
    }
    if (current.length && !unit.breakBefore && !here && room >= FILL_MIN && !unit.tight) {
      // Hueco grande: se busca más adelante una hoja que lo llene.
      let filled = false;
      for (let k = 1; k < Math.min(queue.length, LOOKAHEAD + 1); k += 1) {
        const cand = queue[k];
        if (units[cand.i].breakBefore) break;
        if (!movable(i, cand)) continue;
        const fit = fitIn(cand, BODY_H - used - GAP);
        if (!fit) continue;
        used += GAP + fit.h;
        current.push({ i: cand.i, compact: fit.compact });
        queue.splice(k, 1);
        filled = true;
        break;
      }
      if (filled) continue;
    }
    const sp = part.from !== undefined ? splitOf(i) : null;
    const full = sp ? spanH(sp, part.from!, sp.tops.length) : heightOf(i, "full") ?? 0;
    const compact = Boolean(here?.compact);
    const h = here ? here.h : full;
    // Una apertura de sección no queda sola al pie: si tras ella no cabe su
    // primera hoja (ni en compacta), la sección pasa a la página siguiente.
    const orphan =
      unit.kind === "seccion" && here && queue.length > 1 && !fitIn(queue[1], BODY_H - used - gap - here.h - GAP);
    if (current.length && (unit.breakBefore || !here || orphan)) {
      next.push(current);
      current = [];
      used = 0;
      // Una tabla que no cabía se vuelve a mirar en la página nueva: puede partirse a su alto.
      if (split && !here) continue;
    }
    // Una hoja sola más alta que la página no se deja pisar el pie: se reduce
    // en proporción hasta caber (la tipografía se achica, nada se corta).
    // Deja 4 mm de aire sobre el pie: al ras se lee como si lo pisara.
    const zoom = h > BODY_H ? (BODY_H - 4) / h : undefined;
    used += (current.length ? gap : 0) + (zoom ? BODY_H : h);
    current.push({ i, compact, zoom, ...(sp ? { rows: [part.from!, sp.tops.length, sp.tops.length] as [number, number, number] } : {}) });
    queue.shift();
  }
  if (current.length) next.push(current);
  return next;
}
