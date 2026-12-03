import { useEffect } from "react";

/**
 * Los encabezados y marcos que están bajo el pliegue esperan transparentes y
 * suben al entrar en pantalla (report-frame.css, [data-rv]). Lo que ya se ve al
 * cargar no se toca: nada parpadea. Sin IntersectionObserver o con movimiento
 * reducido, no hace nada y todo se ve desde el principio.
 */
export function useRevealOnScroll(scope: string, key: string) {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector(scope);
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-rv", "in");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    const waiting: Element[] = [];
    root.querySelectorAll(".od-section__head, .od-frame").forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.95) return;
      el.setAttribute("data-rv", "pre");
      observer.observe(el);
      waiting.push(el);
    });
    return () => {
      observer.disconnect();
      // Un elemento que quedó esperando no puede quedarse transparente.
      for (const el of waiting) el.removeAttribute("data-rv");
    };
  }, [scope, key]);
}
