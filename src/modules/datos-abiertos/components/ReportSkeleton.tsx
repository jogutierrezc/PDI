/* Esqueleto de la ficha mientras llega el catálogo: la misma forma que tendrá
   (portada, barra, indicadores, dos marcos), para que nada salte al cargar. */

import "./report-skeleton.css";

export function ReportSkeleton() {
  return (
    <div className="rs" role="status" aria-live="polite">
      <span className="sr-only">Cargando el informe…</span>
      <div className="rs__hero" aria-hidden="true">
        <div className="u-container rs__hero-in">
          <i className="rs__b rs__b--pill" />
          <i className="rs__b rs__b--title" />
          <i className="rs__b rs__b--line" />
          <i className="rs__b rs__b--line rs__b--short" />
          <span className="rs__row">
            <i className="rs__b rs__b--btn" />
            <i className="rs__b rs__b--btn" />
          </span>
        </div>
      </div>
      <div className="rs__bar" aria-hidden="true">
        <div className="u-container rs__bar-in">
          <i className="rs__b rs__b--chip" />
          <i className="rs__b rs__b--track" />
          <i className="rs__b rs__b--chip" />
        </div>
      </div>
      <div className="u-container rs__body" aria-hidden="true">
        <i className="rs__b rs__b--h2" />
        <div className="rs__kpis">
          {[0, 1, 2, 3].map((n) => (
            <i key={n} className="rs__b rs__b--kpi" />
          ))}
        </div>
        <i className="rs__b rs__b--frame" />
        <i className="rs__b rs__b--frame" />
      </div>
    </div>
  );
}
