/* =============================================================================
   El taller · cómo lee cada KPI su cifra.

   Por cada indicador del tablero, una de cuatro lecturas: promedio (la de
   siempre, por defecto), última cifra reportada, variación porcentual o la
   gráfica de evolución. La elección va en los ajustes del bloque
   (`settings.kpiModes`, por clave de indicador) y se guarda con la ficha:
   no hay migración. Elegir «promedio» borra la elección y deja el bloque
   como estaba.
   ========================================================================== */

import { SABER_NATIONAL } from "../../../datos-abiertos/data/saber-pro";
import {
  BREAKDOWN_MODES, BREAKDOWN_MODE_HINT, BREAKDOWN_MODE_LABEL, KPI_MODES, KPI_MODE_HINT, KPI_MODE_LABEL,
  BREAKDOWN_VIEWS, BREAKDOWN_VIEW_LABEL, breakdownModeOf, breakdownViewOf, kpiModeOf, withBreakdownMode, withBreakdownPair, withBreakdownView, withKpiMode,
} from "../../../datos-abiertos/data/kpi-options";
import type { BreakdownMode, BreakdownView, BreakdownViewPrefs, KpiMode } from "../../../datos-abiertos/data/kpi-options";

export interface KpiModePickerProps {
  options: { key: string; label: string }[];
  modes: Record<string, KpiMode> | undefined;
  disabled?: boolean;
  /** Las elecciones nuevas, ya limpias; undefined si todos vuelven al promedio. */
  onChange: (modes: Record<string, KpiMode> | undefined) => void;
}

export function KpiModePicker({ options, modes, disabled = false, onChange }: KpiModePickerProps) {
  if (!options.length) return null;
  const custom = options.filter((o) => kpiModeOf(modes, o.key) !== "promedio").length;
  return (
    <details className="odt-picker">
      <summary>
        Cómo se lee cada KPI: {custom ? `${custom} con lectura distinta del promedio` : "todos con el promedio"}
      </summary>
      <div className="odt-picker__body">
        {options.map((option) => {
          const mode = kpiModeOf(modes, option.key);
          const id = `odt-kpimode-${option.key}`;
          return (
            <label key={option.key} className="odt-field" htmlFor={id}>
              <span className="odt-field__label">{option.label}</span>
              <select id={id} value={mode} disabled={disabled} onChange={(e) => onChange(withKpiMode(modes, option.key, e.target.value as KpiMode))}>
                {KPI_MODES.map((m) => (
                  <option key={m} value={m}>{KPI_MODE_LABEL[m]}{m === "promedio" ? " (por defecto)" : ""}</option>
                ))}
              </select>
              <small className="odt-field__hint">{KPI_MODE_HINT[mode]}</small>
            </label>
          );
        })}
        <p className="odt-note">
          La variación y la gráfica parten de la primera cifra reportada y llegan a la última del rango que se ve. Un año sin
          reportar no cuenta como cero. Si la cifra inicial es cero, no hay base de comparación y se muestra «—».
        </p>
      </div>
    </details>
  );
}

export interface BreakdownModePickerProps {
  options: { key: string; label: string }[];
  modes: Record<string, BreakdownMode> | undefined;
  disabled?: boolean;
  /** Las elecciones nuevas, ya limpias; undefined si todos vuelven al promedio. */
  onChange: (modes: Record<string, BreakdownMode> | undefined) => void;
}

/** Cómo lee cada desglose su cifra de «todo el periodo»: `settings.breakdownModes`, por clave de desglose. */
export function BreakdownModePicker({ options, modes, disabled = false, onChange }: BreakdownModePickerProps) {
  if (!options.length) return null;
  const custom = options.filter((o) => breakdownModeOf(modes, o.key) !== "promedio").length;
  return (
    <details className="odt-picker">
      <summary>
        Cómo se lee cada desglose en «todo el periodo»: {custom ? `${custom} con lectura distinta del promedio` : "todos con el promedio"}
      </summary>
      <div className="odt-picker__body">
        {options.map((option) => {
          const mode = breakdownModeOf(modes, option.key);
          const id = `odt-bdmode-${option.key}`;
          return (
            <label key={option.key} className="odt-field" htmlFor={id}>
              <span className="odt-field__label">{option.label}</span>
              <select id={id} value={mode} disabled={disabled} onChange={(e) => onChange(withBreakdownMode(modes, option.key, e.target.value as BreakdownMode))}>
                {BREAKDOWN_MODES.map((m) => (
                  <option key={m} value={m}>{BREAKDOWN_MODE_LABEL[m]}{m === "promedio" ? " (por defecto)" : ""}</option>
                ))}
              </select>
              <small className="odt-field__hint">{BREAKDOWN_MODE_HINT[mode]}</small>
            </label>
          );
        })}
        <p className="odt-note">
          Solo cambia el corte «Todos» (portal y boletín); con un año o periodo elegido nada cambia. Un periodo sin reportar no
          cuenta como cero. En la variación, si la cifra inicial de una categoría es cero, se muestra «—».
        </p>
      </div>
    </details>
  );
}

export interface BreakdownViewPickerProps {
  /** `categories`: las del desglose, para elegir cuál va en barras y cuál en línea. */
  options: { key: string; label: string; categories?: string[] }[];
  prefs: BreakdownViewPrefs | undefined;
  disabled?: boolean;
  /** Las elecciones nuevas, ya limpias; undefined si todos vuelven a «todas las opciones». */
  onChange: (prefs: BreakdownViewPrefs | undefined) => void;
}

/**
 * Qué gráfica muestra cada desglose: todas las opciones (el lector elige) o una
 * elegida que puede quedar fija para los informes visibles. `settings.breakdownViews`.
 */
export function BreakdownViewPicker({ options, prefs, disabled = false, onChange }: BreakdownViewPickerProps) {
  if (!options.length) return null;
  const chosen = options.filter((o) => breakdownViewOf(prefs, o.key)).length;
  return (
    <details className="odt-picker">
      <summary>
        Qué gráfica muestra cada desglose: {chosen ? `${chosen} con gráfica elegida` : "todas las opciones disponibles"}
      </summary>
      <div className="odt-picker__body">
        {options.map((option) => {
          const pref = breakdownViewOf(prefs, option.key);
          const id = `odt-bdview-${option.key}`;
          return (
            <div key={option.key} className="odt-field">
              <label htmlFor={id} className="odt-field__label">{option.label}</label>
              <select id={id} value={pref?.view ?? ""} disabled={disabled} onChange={(e) => onChange(withBreakdownView(prefs, option.key, e.target.value as BreakdownView | "", pref?.fixed ?? false))}>
                <option value="">Todas las opciones (el lector elige)</option>
                {BREAKDOWN_VIEWS.map((v) => (
                  <option key={v} value={v}>{BREAKDOWN_VIEW_LABEL[v]}</option>
                ))}
              </select>
              {pref?.view === "comparar" && (option.categories?.length ?? 0) > 1 && (() => {
                const cats = option.categories!;
                const bar = pref.bar && cats.includes(pref.bar) ? pref.bar : cats[0];
                const line = pref.line && cats.includes(pref.line) ? pref.line : cats[1];
                return (
                  <div className="odt-field__pair">
                    <label>
                      <span>Va en barras</span>
                      <select value={bar} disabled={disabled} onChange={(e) => onChange(withBreakdownPair(prefs, option.key, e.target.value, line))}>
                        {cats.map((c) => <option key={c}>{c}</option>)}
                      </select>
                    </label>
                    <label>
                      <span>Va en línea</span>
                      <select value={line} disabled={disabled} onChange={(e) => onChange(withBreakdownPair(prefs, option.key, bar, e.target.value))}>
                        {cats.map((c) => <option key={c}>{c}</option>)}
                      </select>
                    </label>
                  </div>
                );
              })()}
              {pref && (
                <label className="odt-field__check">
                  <input type="checkbox" checked={Boolean(pref.fixed)} disabled={disabled} onChange={(e) => onChange(withBreakdownView(prefs, option.key, pref.view, e.target.checked))} />
                  <span>Dejarla fija: sin selector en el portal ni en el boletín</span>
                </label>
              )}
              <small className="odt-field__hint">
                {pref ? (pref.fixed ? "Los informes muestran solo esta gráfica." : "Abre con esta gráfica y el lector puede cambiarla.") : "El lector cambia entre circular, barras, composición, líneas y las combinadas."}
              </small>
            </div>
          );
        })}
        <p className="odt-note">
          Si una gráfica no aplica a los datos (circular o composición sin partes de un todo; líneas y barras sin periodos), se muestra la más cercana.
          El boletín en PDF dibuja circular y barras como barras, composición apilada y las demás como líneas.
        </p>
      </div>
    </details>
  );
}

/**
 * Qué sedes muestra un bloque de Saber PRO, en el portal y en el boletín.
 * Se guarda lo oculto: una sede que llegue en un corte nuevo se ve sin tocar nada.
 */
export function SaberSitesPicker({
  results,
  hidden,
  disabled,
  onChange,
}: {
  results: { scope: string; campus: string }[];
  hidden: string[];
  disabled?: boolean;
  onChange: (hidden: string[] | undefined) => void;
}) {
  const campuses = Array.from(new Set(results.filter((r) => r.scope === "programa" && r.campus).map((r) => r.campus))).sort((a, b) => a.localeCompare(b, "es"));
  const options = [
    ...campuses.map((c) => ({ key: c, label: c })),
    ...(results.some((r) => r.scope === "nacional") ? [{ key: SABER_NATIONAL, label: "Nivel nacional (comparación con el país)" }] : []),
  ];
  if (!options.length) return null;
  const toggle = (key: string, show: boolean) => {
    const next = show ? hidden.filter((k) => k !== key) : [...hidden, key];
    onChange(next.length ? next : undefined);
  };
  return (
    <fieldset className="odt-field" data-odt-draft>
      <legend>Qué se ve en el portal y en el PDF</legend>
      {options.map((o) => (
        <label key={o.key} style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={!hidden.includes(o.key)} disabled={disabled} onChange={(e) => toggle(o.key, e.target.checked)} />
          <span>{o.label}</span>
        </label>
      ))}
      <small>Ocultar una sede no cambia las cifras de «Toda la UDES».</small>
    </fieldset>
  );
}
