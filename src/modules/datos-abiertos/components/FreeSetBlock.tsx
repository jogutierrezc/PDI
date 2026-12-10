/* =============================================================================
   Conjunto libre en la ficha.

   Una fuente con sus gráficas. Arriba, el título, lo que muestra y cómo se
   lee en el tiempo: "Dato sin fecha", "Periodo 2020–2025" o, en una fuente
   anual, el selector de año (las líneas y áreas recorren todos los años y no
   lo usan). Debajo, cada vista en su panel del tablero; las pequeñas
   (circular, dona, radar, histograma, caja, cifras) se emparejan en dos
   columnas y las anchas ocupan la fila.

   Una vista incompleta (le falta una columna) no se publica: la intranet lo
   avisa al armarla.

   Debajo de las gráficas, plegada, la tabla de origen: las filas tal como se
   cargaron. Sale una vez por conjunto (la ficha la pide en su último bloque)
   y no si el conjunto ya tiene su propia vista de tabla.

   El conjunto es un solo archivo, así que la acción «CSV» va una vez por
   bloque: junto a la tabla de origen cuando sale y, si no, en el pie de la
   primera vista. Nunca en todas.

   Bloque de tablas (`CustomTablesBlock`): varias tablas personalizadas, cada
   una de su conjunto, una tras otra bajo un mismo título. Usa el mismo panel
   que aquí dibuja una vista; cada tabla lleva su fuente y su «CSV».
   ========================================================================== */

import { useState } from "react";
import { CHART_TYPES, freeYears, viewProblems } from "../data/free-sets";
import type { FreeChartType, FreeSet, FreeView } from "../data/free-sets";
import { customViewOf, isCustomView } from "../data/custom-table";
import { freeAsBreakdown } from "../data/free-as-breakdown";
import type { Term } from "../data/types";
import { BreakdownChart } from "./BreakdownChart";
import { ChartFrame } from "./ChartFrame";
import { CsvAction } from "./CsvAction";
import type { CsvSource } from "./CsvAction";
import { FreeChart, hasOwnFrame } from "./free/FreeCharts";
import "./free-sets.css";

const NARROW: FreeChartType[] = ["circular", "dona", "radar", "histograma", "caja", "cifras"];
// Las barras comparadas necesitan la serie entera: con las filas de un
// solo año no hay dos periodos que poner al lado.
const USES_ALL_YEARS: FreeChartType[] = ["lineas", "area", "gantt", "barras_comparadas", "barras_linea"];

export function temporalityText(set: FreeSet, year: number | null) {
  if (set.temporality === "periodo") return set.periodLabel ? `Periodo ${set.periodLabel}` : "Dato del periodo";
  if (set.temporality === "sin_tiempo") return "Dato sin fecha";
  // Un conjunto libre anual no trae periodos 1 y 2 (0033): se dice, para que
  // nadie lea su cifra como la de un periodo académico.
  return year === null ? "Todos los años · dato anual" : `Año ${year} · dato anual`;
}

/** La tabla de origen: una vista de tabla que no se guarda, armada al vuelo. */
const SOURCE_VIEW: FreeView = { key: "__origen", title: "Datos de origen", type: "tabla" };

export function FreeSetBlock({
  set,
  viewKey,
  exclude = [],
  withSource = false,
  title,
  anchor,
  csv,
  ficha,
}: {
  set: FreeSet;
  viewKey?: string;
  /** Vistas que tienen su propio bloque en la ficha: aquí no se repiten. */
  exclude?: string[];
  /** Pone la tabla de origen, plegada, debajo de las gráficas. */
  withSource?: boolean;
  title?: string;
  anchor: string;
  /** Archivo del conjunto para el botón «CSV»; lo arma la ficha. */
  csv?: CsvSource;
  /** El corte de la ficha: lo necesitan las tablas del Word, que se dibujan como desgloses. */
  ficha?: { year: number; term: Term | null; years: number[]; setYear: (year: number) => void; setCut: (cut: { year: number; term: Term | null }) => void };
}) {
  const years = freeYears(set);
  const [year, setYear] = useState<number | null>(years.length ? years[years.length - 1] : null);
  const views = set.views.filter((v) => (viewKey ? v.key === viewKey : !exclude.includes(v.key)) && viewProblems(set, v).length === 0);
  if (!views.length || !set.rows.length) return null;
  const usesYear = set.temporality === "anual" && views.some((v) => !USES_ALL_YEARS.includes(v.type));
  // Un bloque que solo trae tablas personalizadas rotula con el corte que ellas escriben.
  const cuts = Array.from(new Set(views.map((v) => (isCustomView(v) ? v.table.cut.trim() : ""))));
  const ownCut = !usesYear && cuts.length === 1 && cuts[0] ? `Corte ${cuts[0]}` : null;
  const showSource = withSource && !set.views.some((v) => v.type === "tabla" && viewProblems(set, v).length === 0);
  // Una acción «CSV» por conjunto: en la tabla de origen si sale; si no, en la primera vista con marco.
  const csvView = showSource ? undefined : views.find((v) => !hasOwnFrame(v));

  return (
    <section className="od-section od-free" aria-labelledby={anchor}>
      <div className="u-container">
        <header className="od-section__head od-section__head--split">
          <div>
            <h2 id={anchor}>{title || (viewKey && views.length === 1 ? views[0].title : set.title)}</h2>
            {set.description && <p>{set.description}</p>}
          </div>
          <div className="od-free__when">
            {usesYear ? (
              <label className="od-select">
                <span>Año</span>
                <select value={year ?? ""} onChange={(e) => setYear(Number(e.target.value))}>
                  {[...years].reverse().map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span className="od-free__stamp">{ownCut ?? temporalityText(set, null)}</span>
            )}
          </div>
        </header>

        <div className="od-free__grid">
          {views.map((view) => {
            // Una vista del Word que el desglose sabe dibujar tal cual va con su diseño.
            const asBreakdown = ficha ? freeAsBreakdown(set, view.key) : null;
            if (asBreakdown && ficha) {
              const own = asBreakdown.breakdown.years!;
              return (
                <div className="od-free__cell od-breakdowns" data-span="full" key={view.key}>
                  <BreakdownChart
                    key={asBreakdown.pref.view}
                    breakdown={{ ...asBreakdown.breakdown, title: view.title }}
                    // La ficha puede estar en un año que esta tabla no trae: lee el último que sí.
                    year={own.includes(ficha.year) ? ficha.year : own[own.length - 1]}
                    term={ficha.term}
                    years={ficha.years}
                    setYear={ficha.setYear}
                    setCut={ficha.setCut}
                    pref={asBreakdown.pref}
                    hideAnnual={asBreakdown.onlyPeriods}
                    csv={view === csvView ? csv : undefined}
                  />
                </div>
              );
            }
            return (
              <FreeViewPanel
                key={view.key}
                set={set}
                view={view}
                year={set.temporality === "anual" && !USES_ALL_YEARS.includes(view.type) ? year : null}
                csv={view === csvView ? csv : undefined}
              />
            );
          })}
        </div>

        {showSource && (
          <details className="od-breakdown-table od-free__source">
            <summary>
              Ver datos de origen
              <small>{usesYear && year !== null ? ` · año ${year}` : ` · ${set.rows.length} ${set.rows.length === 1 ? "fila" : "filas"}`}</small>
            </summary>
            <FreeChart set={set} view={{ ...SOURCE_VIEW, title: `${set.title} · datos de origen` }} year={usesYear ? year : null} />
            {set.source && <p className="od-free__source-note">Fuente: {set.source}</p>}
            {csv && <CsvAction {...csv} />}
          </details>
        )}
      </div>
    </section>
  );
}

/**
 * Bloque de tablas: las tablas personalizadas que el bloque muestra, en su
 * orden. Una tabla sin filas o incompleta no se publica, como en su bloque
 * suelto; sin ninguna, el bloque no sale.
 */
export function CustomTablesBlock({
  sets,
  title,
  anchor,
  csvOf,
}: {
  /** Los conjuntos de las tablas, ya repartidos por la ficha (`blockPicks`). */
  sets: FreeSet[];
  title?: string;
  anchor: string;
  /** Archivo de cada tabla para su botón «CSV», por la clave del conjunto. */
  csvOf?: (setId: string) => CsvSource | undefined;
}) {
  const tables = sets.flatMap((set) => {
    const view = customViewOf(set);
    return view && set.rows.length > 0 && viewProblems(set, view).length === 0 ? [{ set, view }] : [];
  });
  if (!tables.length) return null;
  return (
    <section className="od-section od-free" aria-labelledby={anchor}>
      <div className="u-container">
        <header className="od-section__head">
          <h2 id={anchor}>{title || (tables.length === 1 ? tables[0].set.title : "Tablas")}</h2>
          {tables.length === 1 && tables[0].set.description && <p>{tables[0].set.description}</p>}
        </header>
        <div className="od-free__grid">
          {tables.map(({ set, view }) => {
            // Una tabla de un conjunto anual abre en su último año, como en su bloque suelto.
            const years = set.temporality === "anual" ? freeYears(set) : [];
            return <FreeViewPanel key={set.id} set={set} view={view} year={years.length ? years[years.length - 1] : null} csv={csvOf?.(set.id)} />;
          })}
        </div>
      </div>
    </section>
  );
}

function FreeViewPanel({ set, view, year, csv }: { set: FreeSet; view: FreeView; year: number | null; csv?: CsvSource }) {
  const span = NARROW.includes(view.type) ? "half" : "full";
  if (hasOwnFrame(view)) {
    return (
      <div className="od-free__cell" data-span={span}>
        <FreeChart set={set} view={view} year={year} />
      </div>
    );
  }
  // La tabla personalizada lleva su propio corte, escrito por quien la publica.
  const custom = isCustomView(view);
  const when = custom
    ? `Corte ${view.table.cut.trim()}`
    : set.temporality === "anual" && USES_ALL_YEARS.includes(view.type)
      ? "Todos los años"
      : temporalityText(set, year);
  return (
    <div className="od-free__cell" data-span={span}>
      <ChartFrame
        title={view.title}
        subtitle={[custom ? "Tabla" : CHART_TYPES[view.type].label, when, view.description].filter(Boolean).join(" · ")}
        source={set.source}
        exportName={`${set.title}-${view.title}`}
        csv={csv}
      >
        <FreeChart set={set} view={view} year={year} />
      </ChartFrame>
    </div>
  );
}
