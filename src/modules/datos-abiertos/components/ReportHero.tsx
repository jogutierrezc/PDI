/* =============================================================================
   Portada de un informe.

   La fotografía del informe va de fondo, a todo el ancho, con un degradado del
   color de su línea (--od-line-N): sólido donde está el texto y casi
   transparente donde se ve la foto. El título se ajusta al ancho de su columna
   y nunca se recorta. Al cambiar de informe la foto, el color y el título se
   reescriben sin desmontar la página.

   Movimiento (GSAP): el título sube enmascarado, el resto entra en cascada y la
   foto se asienta. Con movimiento reducido, todo aparece ya puesto.
   ========================================================================== */

import { useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { Report } from "../data/types";
import "./report-hero.css";

gsap.registerPlugin(useGSAP);

const reduced = () => typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** Reduce el tamaño del título hasta que su palabra más larga cabe y no pasa de tres líneas. */
function useFitTitle(title: string) {
  const h1 = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const heading = h1.current;
    const text = heading?.querySelector<HTMLElement>(".rh__t");
    if (!heading || !text) return;
    // Mide el texto ya pintado (Range) y encoge hasta que cabe: nunca se recorta ni se parte una palabra.
    const fit = () => {
      const room = heading.clientWidth;
      if (!room) return;
      const range = document.createRange();
      range.selectNodeContents(text);
      let size = Math.min(132, Math.max(44, window.innerWidth * 0.095));
      heading.style.fontSize = `${size}px`;
      for (let pass = 0; pass < 6; pass += 1) {
        const width = range.getBoundingClientRect().width;
        if (width <= room * 0.97 || size <= 34) break;
        size = Math.max(34, (size * room * 0.95) / width);
        heading.style.fontSize = `${size}px`;
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(heading);
    void document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [title]);
  return h1;
}

export function ReportHero({
  report,
  position,
  total,
  sources,
  cutoff,
  illustrative,
  updated,
  coverage,
  actions,
}: {
  report: Report;
  /** Lugar del informe entre todos (1…n). */
  position: number;
  total: number;
  sources: string[];
  cutoff: string;
  illustrative?: boolean;
  updated?: string;
  coverage?: string;
  actions?: ReactNode;
}) {
  const root = useRef<HTMLElement>(null);
  const h1 = useFitTitle(report.name);
  const style = { "--c": `var(--od-line-${report.line})` } as CSSProperties;

  useGSAP(
    () => {
      if (reduced()) return;
      gsap
        .timeline({ defaults: { ease: "power4.out" } })
        .from(".rh__t", { yPercent: 106, duration: 0.95, clearProps: "transform" }, 0)
        .from(".rh__kick, .rh__lede, .rh__cta", { opacity: 0, y: 14, duration: 0.7, stagger: 0.1, clearProps: "transform,opacity" }, 0.1)
        .from(".rh__bg img", { scale: 1.1, opacity: 0, duration: 1.4, ease: "power3.out", clearProps: "transform,opacity" }, 0)
        .from(".rh__facts > div", { opacity: 0, y: 12, duration: 0.6, stagger: 0.08, clearProps: "transform,opacity" }, 0.35);
    },
    { scope: root, dependencies: [report.slug] },
  );

  return (
    <header ref={root} className="rh" style={style} aria-labelledby="od-informe">
      <div className="rh__bg">
        <img key={report.image.src} src={report.image.src} alt={report.image.alt} fetchPriority="high" decoding="async" />
      </div>
      <div className="rh__shade" aria-hidden="true" />
      <span className="rh__code" aria-hidden="true">
        {report.code}
      </span>
      <div className="u-container rh__in">
        <span className="rh__kick">
          <b>{report.code}</b> Informe {position} de {total}
        </span>
        <h1 id="od-informe" className="rh__h1" ref={h1}>
          <span className="rh__mask">
            <span className="rh__t">{report.name}</span>
          </span>
        </h1>
        <p className="rh__lede">{report.description}</p>
        {actions && <div className="rh__cta">{actions}</div>}
        <dl className="rh__facts">
          <div className="rh__src">
            <dt>Reportan</dt>
            <dd>{sources.filter((name) => name.trim()).join(" · ")}</dd>
          </div>
          <div>
            <dt>Corte publicado</dt>
            <dd>
              {cutoff}
              {illustrative && <span className="rh__stamp">Cifras ilustrativas</span>}
            </dd>
          </div>
          {updated && (
            <div>
              <dt>Última actualización</dt>
              <dd>{updated}</dd>
            </div>
          )}
          {coverage && (
            <div className="rh__cov">
              <dt>Cobertura</dt>
              <dd>{coverage}</dd>
            </div>
          )}
        </dl>
      </div>
      <p className="rh__credit">{report.image.credit}</p>
    </header>
  );
}
