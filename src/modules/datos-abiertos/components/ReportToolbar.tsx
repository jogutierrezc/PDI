/* =============================================================================
   Barra de control de un informe.

   Una fila que se reparte el ancho: el informe, el corte (línea de tiempo de
   los años con dato + «Todos»), el periodo (A, B o el año), el campus y las
   acciones. Corte, periodo y campus siguen viviendo en la URL (useBoardFilters);
   esta barra solo los presenta de otra manera.

   Se adapta al ancho de su propio contenedor, no al de la ventana: ancho, una
   fila; medio, el informe y las acciones arriba y los selectores debajo, lado
   a lado; angosto, todo apilado.
   ========================================================================== */

import type { CSSProperties, ReactNode } from "react";
import type { CampusId, OpenDataCatalog, Report, Term } from "../data/types";
import { ALL_YEARS, cutLabel, termLabel } from "../data/terms";
import { Segmented } from "./BoardControls";
import "./report-toolbar.css";

/** Una marca por año con dato y una última para «Todos»: un solo control para elegir el corte. */
function CutTimeline({ years, year, onChange }: { years: number[]; year: number; onChange: (year: number) => void }) {
  const stops = [...years, ALL_YEARS];
  const last = Math.max(stops.length - 1, 1);
  const index = Math.max(0, stops.indexOf(year));
  const labelOf = (value: number) => (value === ALL_YEARS ? "Todos" : String(value));
  return (
    <div className="rt-line" style={{ "--n": stops.length } as CSSProperties}>
      <div className="rt-line__track" aria-hidden="true">
        <i style={{ width: `${(index / last) * 100}%` }} />
      </div>
      <input
        type="range"
        min={0}
        max={stops.length - 1}
        step={1}
        value={index}
        aria-label="Corte"
        aria-valuetext={year === ALL_YEARS ? "Todos los años" : `Año ${year}`}
        onChange={(event) => onChange(stops[Number(event.target.value)])}
      />
      <ul className="rt-line__ticks" aria-hidden="true">
        {stops.map((value, i) => (
          <li key={value} data-on={i <= index || undefined} data-current={value === year || undefined} style={{ left: `${(i / last) * 100}%` }}>
            {labelOf(value)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReportToolbar({
  data,
  report,
  year,
  term,
  campus,
  setYear,
  setTerm,
  setCampus,
  children,
}: {
  data: OpenDataCatalog;
  report: Report;
  year: number;
  term: Term | null;
  campus: CampusId;
  setYear: (year: number) => void;
  setTerm: (term: Term | null) => void;
  setCampus: (campus: CampusId) => void;
  /** Acciones de la derecha: generar informe, CSV. */
  children?: ReactNode;
}) {
  const summary = year === ALL_YEARS ? "Todos los años" : term ? `Periodo ${cutLabel(year, term)}` : `Año ${cutLabel(year, null)}`;
  return (
    <div className="rt" role="region" aria-label="Corte, periodo y campus">
      <div className="u-container rt__wrap">
        <div className="rt__in">
          <div className="rt__name" style={{ "--c": `var(--od-line-${report.line})` } as CSSProperties}>
            <i aria-hidden="true">{report.code}</i>
            <span>{report.name}</span>
          </div>

          <div className="rt__ctl">
            <span className="rt__label" aria-live="polite">
              Corte <b>{summary}</b>
            </span>
            <div className="rt__cut">
              <CutTimeline years={data.years} year={year} onChange={setYear} />
              {year !== ALL_YEARS && (
                <Segmented
                  className="rt-seg"
                  label="Periodo"
                  options={[
                    { value: "A", label: termLabel("A") },
                    { value: "B", label: termLabel("B") },
                    { value: "anual", label: "Año" },
                  ]}
                  value={term ?? "anual"}
                  onChange={(value) => setTerm(value === "anual" ? null : (value as Term))}
                />
              )}
            </div>
          </div>

          <div className="rt__ctl">
            <Segmented
              className="rt-seg"
              label="Campus"
              options={data.campuses.map((c) => ({ value: c.id, label: c.id === "todas" ? "Todos" : c.name }))}
              value={campus}
              onChange={setCampus}
            />
          </div>

          {children && <div className="rt__act">{children}</div>}
        </div>
      </div>
    </div>
  );
}
