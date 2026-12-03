/* «Revisión antes de publicar»: los seis controles de data/review.ts como lista
   de lectura. Solo la ve el equipo de Planeación; el público no sabe que existe. */

import { useMemo } from "react";
import type { OpenDataCatalog, Report } from "../data/types";
import { reviewReport } from "../data/review";
import "./review-panel.css";

export function ReviewPanel({ report, data }: { report: Report; data: OpenDataCatalog }) {
  const checks = useMemo(() => reviewReport(report, data), [report, data]);
  const pending = checks.filter((c) => c.state === "warn").length;
  return (
    <section className="rv" aria-labelledby="od-revision">
      <div className="u-container">
        <header className="rv__head">
          <p className="rv__kick">Solo equipo de Planeación</p>
          <h2 id="od-revision">Revisión antes de publicar</h2>
          <p className="rv__sum" data-state={pending ? "warn" : "ok"}>
            {pending === 0 ? "Los seis controles pasan." : `${pending} de ${checks.length} controles piden revisión.`}
          </p>
        </header>
        <ul className="rv__list">
          {checks.map((check) => (
            <li key={check.id} className="rv__item" data-state={check.state}>
              <span className="rv__mark" aria-hidden="true">{check.state === "ok" ? "✓" : "!"}</span>
              <div>
                <h3>
                  {check.title} <span className="sr-only">{check.state === "ok" ? "— sin observaciones" : "— requiere revisión"}</span>
                </h3>
                <p>{check.detail}</p>
                {check.items.length > 0 && (
                  <ul className="rv__sets">
                    {check.items.slice(0, 6).map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                    {check.items.length > 6 && <li>y {check.items.length - 6} más</li>}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
