/* Las tablas cargadas del informe Word (claves «w7-…», migración 0306) son
   conjuntos libres, pero casi todas tienen la forma de un desglose: cortes por
   año o periodo y unas categorías con su cifra. Aquí se leen como desglose para
   que la ficha y el boletín las dibujen con ese diseño. La base no cambia.

   Se quedan como conjunto libre las que no caben en esa forma: filas que no son
   años ni periodos, columnas con unidades distintas o solo tabla. */

import { columnOf, numberOf, textOf, viewProblems } from "./free-sets";
import type { FreeSet, FreeView } from "./free-sets";
import type { BreakdownViewPref } from "./kpi-options";
import type { Breakdown, BreakdownItem, Term } from "./types";

const FROM_WORD = /^w7-/;
const CHARTS = ["barras", "barras_apiladas", "barras_100", "barras_linea", "lineas"];
/** «2024», «2024-1», «2024 - 2», «2024-B». */
const CUT = /^((?:19|20)\d\d)(?:\s*[-–]\s*([12AB]))?$/i;

export interface FreeBreakdown {
  breakdown: Breakdown;
  /** La gráfica con la que abre, tomada de la que traía el Word. */
  pref: BreakdownViewPref;
  /** La vista que se dibuja como desglose; las demás del conjunto sobran. */
  viewKey: string;
  /** Todos los años llegan por periodo: no hay «cifra del año» que mostrar. */
  onlyPeriods: boolean;
}

export function freeAsBreakdown(set: FreeSet): FreeBreakdown | null {
  if (!FROM_WORD.test(set.id)) return null;
  const view: FreeView | undefined = set.views.find((v) => CHARTS.includes(v.type) && viewProblems(set, v).length === 0);
  if (!view?.category) return null;
  const columns = (view.series ?? []).flatMap((key) => {
    const column = columnOf(set, key);
    return column ? [column] : [];
  });
  if (!columns.length) return null;
  if (new Set(columns.map((c) => `${c.format ?? "decimal"}|${c.unit ?? ""}`)).size > 1) return null;

  const rows = set.rows.filter((r) => r.kind === "dato");
  const values: Record<number, BreakdownItem[]> = {};
  const terms: Record<number, Partial<Record<Term, BreakdownItem[]>>> = {};
  const years = new Set<number>();
  for (const row of rows) {
    const match = CUT.exec(textOf(row.cells[view.category]).trim());
    if (!match) return null;
    const year = Number(match[1]);
    const term: Term | null = match[2] ? (match[2] === "1" || match[2].toUpperCase() === "A" ? "A" : "B") : null;
    const items = columns.map((c) => ({ label: c.label, value: numberOf(row.cells[c.key]) }));
    years.add(year);
    if (term) (terms[year] ??= {})[term] = items;
    else values[year] = items;
  }
  if (!years.size) return null;
  const sorted = [...years].sort((a, b) => a - b);
  for (const year of sorted) values[year] ??= [];
  const byTerm = Object.keys(terms).length > 0;
  const stacked = view.type === "barras_apiladas" || view.type === "barras_100";
  const single = columns.length === 1;

  const chart: BreakdownViewPref["view"] = single
    ? byTerm ? "combinada" : "lineas"
    : stacked
      ? "composicion"
      : view.type === "lineas"
        ? "lineas"
        : view.type === "barras_linea" || columns.length === 2
          ? "comparar"
          : "barras";

  return {
    viewKey: view.key,
    // Con algún año reportado solo como año, su cifra tiene que verse en las tablas.
    onlyPeriods: sorted.every((y) => Boolean(terms[y])),
    pref: { view: chart, ...(view.type === "barras_linea" ? { bar: columns[0].label, line: columns[1]?.label } : {}) },
    breakdown: {
      id: set.id,
      uuid: set.uuid,
      title: set.title,
      unit: columns[0].unit ?? "",
      format: columns[0].format ?? "decimal",
      source: set.source,
      officeId: set.officeId,
      years: sorted,
      values,
      ...(byTerm ? { terms, reporting: "periodo" as const, annualRule: "reportado" as const } : { reporting: "anual" as const }),
      // Solo las apiladas del Word reparten un total; en las demás las columnas
      // pueden contener unas a otras y sumarlas contaría dos veces.
      partsOfWhole: stacked,
      showTotal: stacked,
    },
  };
}
