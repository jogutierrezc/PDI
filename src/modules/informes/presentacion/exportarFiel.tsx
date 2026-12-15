/* =============================================================================
   Presentación con Pilo · PowerPoint «fiel al diseño».

   Cada lámina se dibuja con el mismo visor (HTML a 1920×1080), se fotografía y va como imagen de página
   completa en el .pptx, con sus notas del orador. Se ve idéntica a la pantalla; no se edita el texto.
   Para editar está «Descargar PPTX» (objetos nativos). `construirPptxFiel` es puro; las imágenes las
   produce `imagenesDeLaminas`, que necesita el navegador.
   ========================================================================== */

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type PptxGenJS from "pptxgenjs";
import { ALTO, ANCHO, Lamina } from "./Laminas";
import { DIAPOSITIVA } from "./exportarPptx";
import type { Presentacion } from "./modelo";
import { nombreArchivoPresentacion } from "./modelo";

/** Arma el .pptx con una imagen de página completa por diapositiva (`imagenes[i]` es «image/png;base64,…»). */
export function construirPptxFiel(pres: PptxGenJS, p: Presentacion, imagenes: string[]): void {
  pres.defineLayout({ name: "UDES_1920x1080", width: DIAPOSITIVA.w, height: DIAPOSITIVA.h });
  pres.layout = "UDES_1920x1080";
  pres.title = p.titulo;
  pres.author = "Pilo · Universidad de Santander";
  p.diapositivas.forEach((d, i) => {
    const s = pres.addSlide();
    if (imagenes[i]) s.addImage({ data: imagenes[i], x: 0, y: 0, w: DIAPOSITIVA.w, h: DIAPOSITIVA.h, altText: d.titulo });
    if (d.notas) s.addNotes(d.notas);
  });
}

const esperarImagenes = (raiz: HTMLElement) =>
  Promise.all([...raiz.querySelectorAll("img")].map((im) => (im.complete ? Promise.resolve() : new Promise<void>((ok) => { im.onload = im.onerror = () => ok(); }))));

/** Cada diapositiva como PNG de 1920×1080 («image/png;base64,…»). */
export async function imagenesDeLaminas(p: Presentacion, alAvanzar?: (hechas: number, total: number) => void): Promise<string[]> {
  const { toPng } = await import("html-to-image");
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `position:fixed;left:-30000px;top:0;width:${ANCHO}px;height:${ALTO}px;pointer-events:none;`;
  document.body.appendChild(host);
  const raiz = createRoot(host);
  const out: string[] = [];
  try {
    for (let i = 0; i < p.diapositivas.length; i++) {
      flushSync(() => raiz.render(<Lamina d={p.diapositivas[i]} />));
      await document.fonts?.ready;
      await esperarImagenes(host);
      // El contenido en flujo se vuelve a medir con la tipografía ya cargada: un cuadro de animación más.
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const url = await toPng(host.firstElementChild as HTMLElement, { width: ANCHO, height: ALTO, pixelRatio: 1, cacheBust: true });
      out.push(url.replace(/^data:/, ""));
      alAvanzar?.(i + 1, p.diapositivas.length);
    }
  } finally {
    raiz.unmount();
    host.remove();
  }
  return out;
}

export async function descargarPptxFiel(p: Presentacion, alAvanzar?: (hechas: number, total: number) => void): Promise<void> {
  const imagenes = await imagenesDeLaminas(p, alAvanzar);
  const { default: Pptx } = await import("pptxgenjs");
  const pres = new Pptx();
  construirPptxFiel(pres, p, imagenes);
  await pres.writeFile({ fileName: `${nombreArchivoPresentacion(p)} (fiel al diseño).pptx` });
}
