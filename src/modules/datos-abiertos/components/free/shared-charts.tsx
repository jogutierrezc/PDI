/* Conjuntos libres con las mismas piezas que los desgloses: dona, barras con su
   parte del total, líneas y «barras y línea». Así la ficha habla un solo idioma
   visual, venga la cifra de un desglose o de una fuente libre.

   Lo que aquí devuelve `null` (apiladas, radar, mapa, cascada…) no tiene pieza
   equivalente y lo dibuja FreeCharts con la misma paleta. */

import type { ReactNode } from "react";
import { hasOwnOrder, sortByValue } from "../../data/breakdown-order";
import { categoryTotals, columnOf, freeYears, numberOf, textOf } from "../../data/free-sets";
import type { FreeColumn, FreeRow, FreeSet, FreeView } from "../../data/free-sets";
import { BarList } from "../Charts";
import { Donut } from "../Donut";
import { DualAxisChart } from "../DualAxisChart";
import { LineChart } from "../LineChart";

const color = (i: number) => `var(--od-cat-${(i % 12) + 1}, var(--od-cat-${(i % 6) + 1}))`;
const formatOf = (c: FreeColumn) => c.format ?? "decimal";
const sum = (values: (number | null)[]) => {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};

/** Una cifra por categoría, en el orden de los desgloses (o el que pida la vista). */
export function categoryItems(set: FreeSet, view: FreeView, rows: FreeRow[]) {
  const category = columnOf(set, view.category);
  const measure = columnOf(set, view.series?.[0]);
  if (!category || measure?.kind !== "cifra") return null;
  const items = categoryTotals(rows, category.key, [measure.key], view.sort ?? "fuente").map((d) => ({ label: d.label, value: d.values[measure.key] ?? null }));
  if (!items.some((i) => i.value !== null)) return null;
  const ranked = !view.sort && !hasOwnOrder(items.map((i) => i.label));
  return {
    items: ranked ? sortByValue(items) : items,
    measure,
    unit: measure.unit ?? "",
    format: formatOf(measure),
    /** Tiene sentido decir qué parte del total es cada una. */
    share: formatOf(measure) !== "porcentaje" && measure.unit !== "%" && items.every((i) => i.value === null || i.value >= 0),
  };
}

/** El eje de una serie: los años de una fuente anual o las categorías en su orden. */
function axis(set: FreeSet, view: FreeView, rows: FreeRow[]) {
  const columns = (view.series ?? []).map((key) => columnOf(set, key)).filter((c): c is FreeColumn => c?.kind === "cifra");
  const category = columnOf(set, view.category);
  if (!columns.length) return null;
  if (set.temporality === "anual") {
    const years = freeYears(set);
    const at = (year: number, key: string, only?: string) =>
      sum(set.rows.filter((r) => r.kind === "dato" && r.year === year && (!only || textOf(r.cells[category!.key]) === only)).map((r) => numberOf(r.cells[key])));
    const labels = years.map(String);
    // Con categoría, una línea por categoría de la primera cifra.
    const names = category ? Array.from(new Set(set.rows.map((r) => textOf(r.cells[category.key])).filter(Boolean))) : [];
    const series = category
      ? names.map((name) => ({ label: name, values: years.map((y) => at(y, columns[0].key, name)) }))
      : columns.map((c) => ({ label: c.label, values: years.map((y) => at(y, c.key)) }));
    return { labels, series, columns: category ? [columns[0]] : columns };
  }
  if (!category) return null;
  const totals = categoryTotals(rows, category.key, columns.map((c) => c.key), view.sort);
  return { labels: totals.map((d) => d.label), series: columns.map((c) => ({ label: c.label, values: totals.map((d) => d.values[c.key] ?? null) })), columns };
}

export function sharedChart(set: FreeSet, view: FreeView, rows: FreeRow[]): ReactNode | null {
  if (view.type === "circular" || view.type === "dona") {
    const data = categoryItems(set, view, rows);
    return data && <Donut label={view.title} items={data.items} format={data.format} unit={data.unit} />;
  }
  if (view.type === "barras" && view.series?.length === 1) {
    const data = categoryItems(set, view, rows);
    return data && <BarList label={view.title} items={data.items} format={data.format} unit={data.unit} share={data.share} />;
  }
  if (view.type !== "lineas" && view.type !== "barras_linea") return null;
  const data = axis(set, view, rows);
  // Un solo eje no puede escribir dos clases de cifra.
  if (!data || !data.series.length || new Set(data.columns.map((c) => `${formatOf(c)}|${c.unit ?? ""}`)).size > 1) return null;
  const format = formatOf(data.columns[0]);
  const unit = data.columns[0].unit ?? "";
  if (view.type === "barras_linea") {
    if (data.series.length !== 2) return null;
    const [bar, line] = data.series;
    return (
      <DualAxisChart
        label={view.title}
        points={data.labels.map((label, i) => ({ key: label, label, bar: bar.values[i], line: line.values[i] }))}
        barLabel={bar.label}
        lineLabel={line.label}
        format={format}
        unit={unit}
      />
    );
  }
  return (
    <LineChart
      label={view.title}
      years={data.labels.map((_, i) => i)}
      tickLabel={(i: number) => data.labels[i] ?? ""}
      series={data.series.map((s, i) => ({ id: s.label, label: s.label, color: color(i), values: s.values }))}
      format={format}
      unit={unit}
      selectedYear={-1}
      onSelectYear={() => {}}
    />
  );
}
