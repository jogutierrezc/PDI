/* =============================================================================
   Presentación con Pilo · exportar a PowerPoint (.pptx).

   Cada tipo de diapositiva se dibuja con objetos propios de PowerPoint (cuadros de texto, tablas y
   gráficas nativas) sobre los mismos fondos de la plantilla «Bucaramanga 2026», de modo que se pueda
   editar todo en PowerPoint: textos, tablas y los datos de las gráficas. Las notas del orador pasan a
   las notas de cada diapositiva. El lienzo de la pantalla es de 1920×1080 px; 1 px = 1/144 pulgada.

   `construirPptx` es puro (recibe los fondos ya leídos); `descargarPptx` los lee de /presentaciones y
   baja el archivo. pptxgenjs se carga solo al exportar.
   ========================================================================== */

import type PptxGenJS from "pptxgenjs";
import { fondoDe } from "../../../../supabase/functions/pilo-presentaciones/esquema";
import type { Diapositiva, Presentacion } from "./modelo";
import { fondoUrl, nombreArchivoPresentacion } from "./modelo";

type Slide = ReturnType<PptxGenJS["addSlide"]>;
/** Los fondos de la plantilla, como «image/jpeg;base64,…», por número (1 a 6). */
export type Fondos = Partial<Record<number, string>>;

const FUENTE = "Arial";
const px = (v: number) => v / 144;
const pt = (v: number) => v / 2;
const C = { azul: "1B7FD0", marino: "072B63", tinta: "12233D", gris: "44556D", blanco: "FBFCFE", claro: "9FD4F5", linea: "D5E2F3", fondo: "EEF4FB", verde: "2E9E6B", ambar: "F4C542", rojo: "C8553D" };

/** Un recuadro en coordenadas del lienzo de 1920×1080. */
const caja = (x: number, y: number, w: number, h: number) => ({ x: px(x), y: px(y), w: px(w), h: px(h) });

const MAX_BANDA_TXT = 28;

export function construirPptx(pres: PptxGenJS, p: Presentacion, fondos: Fondos): void {
  pres.layout = "LAYOUT_16x9";
  pres.title = p.titulo;
  pres.author = "Pilo · Universidad de Santander";

  for (const d of p.diapositivas) {
    const s = pres.addSlide();
    const f = fondoDe(d);
    if (fondos[f]) s.background = { data: fondos[f] as string };
    else s.background = { color: f === 1 || f === 5 || f === 6 ? C.marino : "FBFCFE" };
    dibujar(pres, s, d);
    if (d.parte && d.parte.de > 1) s.addText(`Parte ${d.parte.n} de ${d.parte.de}`, { ...caja(150, 944, 600, 40), fontFace: FUENTE, fontSize: 12, bold: true, color: C.gris });
    if (d.notas) s.addNotes(d.notas);
  }
}

const banda = (s: Slide, d: { titulo: string }, corta: boolean) =>
  s.addText(d.titulo.slice(0, MAX_BANDA_TXT), { ...caja(72, 38, corta ? 440 : 820, 106), fontFace: FUENTE, fontSize: 23, bold: true, color: C.blanco, valign: "middle", fit: "shrink", margin: 0 });

/** Título grande de las láminas de fondo 2 (agenda y texto). */
const tituloGrande = (s: Slide, titulo: string, eyebrow?: string) => {
  if (eyebrow) s.addText(eyebrow, { ...caja(300, 100, 1420, 40), fontFace: FUENTE, fontSize: 13, bold: true, color: C.azul, margin: 0 });
  s.addText(titulo, { ...caja(300, 140, 1420, 130), fontFace: FUENTE, fontSize: 32, bold: true, color: C.marino, valign: "top", fit: "shrink", margin: 0 });
};

const AREA = { x: 150, y: 236, w: 1630, h: 654 };
const intro = (s: Slide, texto: string | undefined): number => {
  if (!texto) return AREA.y;
  s.addText(texto, { ...caja(AREA.x, AREA.y, AREA.w, 80), fontFace: FUENTE, fontSize: 16, color: C.gris, valign: "top", fit: "shrink", margin: 0 });
  return AREA.y + 90;
};
const nota = (s: Slide, texto: string | undefined) => {
  if (texto) s.addText(texto, { ...caja(AREA.x, 880, AREA.w, 50), fontFace: FUENTE, fontSize: 12, color: C.gris, valign: "top", fit: "shrink", margin: 0 });
};

function dibujar(pres: PptxGenJS, s: Slide, d: Diapositiva): void {
  switch (d.tipo) {
    case "portada":
      if (d.etiqueta) s.addText(d.etiqueta, { ...caja(120, 420, 700, 52), fontFace: FUENTE, fontSize: 14, bold: true, color: C.blanco, fill: { color: "1B9AE1" }, align: "center", valign: "middle", rectRadius: 0.2, shape: pres.ShapeType.roundRect, margin: 4 });
      s.addText(d.titulo, { ...caja(120, 490, 1320, 200), fontFace: FUENTE, fontSize: 34, bold: true, color: C.blanco, valign: "bottom", fit: "shrink", margin: 0 });
      s.addText(d.subtitulo, { ...caja(120, 700, 1320, 90), fontFace: FUENTE, fontSize: 18, bold: true, color: C.blanco, valign: "top", fit: "shrink", margin: 0 });
      return;
    case "seccion":
      s.addText([d.numero ? `${d.numero}  ` : "", d.kicker ?? ""].join("").trim() || " ", { ...caja(200, 290, 1150, 50), fontFace: FUENTE, fontSize: 16, bold: true, color: C.claro, margin: 0 });
      s.addText(d.titulo, { ...caja(200, 345, 1150, 300), fontFace: FUENTE, fontSize: 36, bold: true, color: C.blanco, valign: "top", fit: "shrink", margin: 0 });
      if (d.bajada) s.addText(d.bajada, { ...caja(200, 660, 1150, 220), fontFace: FUENTE, fontSize: 17, color: "E4EDFA", valign: "top", fit: "shrink", margin: 0 });
      return;
    case "cierre":
      s.addText(d.titulo, { ...caja(360, 672, 1200, 80), fontFace: FUENTE, fontSize: 32, bold: true, color: C.blanco, align: "center", valign: "middle", fit: "shrink", margin: 0 });
      if (d.contacto) s.addText(d.contacto, { ...caja(360, 758, 1200, 90), fontFace: FUENTE, fontSize: 15, bold: true, color: C.blanco, align: "center", valign: "top", fit: "shrink", margin: 0 });
      return;
    case "agenda": {
      tituloGrande(s, d.titulo);
      const runs: PptxGenJS.TextProps[] = [];
      d.items.forEach((it, i) => {
        runs.push({ text: `${i + 1}.  ${it.titulo}`, options: { bold: true, fontSize: 18, color: C.marino, breakLine: true } });
        if (it.detalle) runs.push({ text: it.detalle, options: { fontSize: 13, color: C.gris, indentLevel: 1, breakLine: true } });
      });
      s.addText(runs, { ...caja(300, 290, 1420, 590), fontFace: FUENTE, valign: "top", paraSpaceAfter: 6, fit: "shrink", margin: 0 });
      return;
    }
    case "texto": {
      tituloGrande(s, d.titulo, d.eyebrow);
      const runs: PptxGenJS.TextProps[] = [];
      for (const par of d.parrafos ?? []) runs.push({ text: par, options: { fontSize: 16, color: C.gris, breakLine: true, paraSpaceAfter: 10 } });
      for (const pt_ of d.puntos ?? []) runs.push({ text: pt_, options: { fontSize: 16, bold: true, color: C.tinta, bullet: { indent: 20 }, breakLine: true, paraSpaceAfter: 8 } });
      s.addText(runs.length ? runs : " ", { ...caja(300, 290, 1300, 590), fontFace: FUENTE, valign: "top", fit: "shrink", margin: 0 });
      return;
    }
    case "tabla": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = intro(s, d.intro);
      const cab = d.columnas.map((c) => ({ text: c, options: { bold: true, color: C.blanco, fill: { color: C.azul }, fontFace: FUENTE, fontSize: 12 } }));
      const cuerpo = d.filas.map((fila, i) => d.columnas.map((_, c) => ({ text: fila[c] ?? "", options: { fontFace: FUENTE, fontSize: 11, color: C.tinta, fill: { color: i % 2 ? "FFFFFF" : C.fondo } } })));
      s.addTable([cab, ...cuerpo], { ...caja(AREA.x, y, AREA.w, 300), colW: Array(d.columnas.length).fill(px(AREA.w) / Math.max(1, d.columnas.length)), border: { type: "solid", color: C.linea, pt: 0.75 }, valign: "middle", margin: 0.06 });
      nota(s, d.nota);
      return;
    }
    case "tarjetas": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = intro(s, d.intro);
      const n = d.tarjetas.length;
      const cols = n <= 2 ? n : 2;
      const filas = Math.ceil(n / Math.max(1, cols));
      const hueco = 24;
      const w = (AREA.w - hueco * (cols - 1)) / Math.max(1, cols);
      const alto = Math.min(280, (AREA.y + AREA.h - y - (d.destacado ? 90 : 0) - hueco * (filas - 1)) / Math.max(1, filas));
      d.tarjetas.forEach((t, i) => {
        const x = AREA.x + (i % cols) * (w + hueco);
        const yy = y + Math.floor(i / cols) * (alto + hueco);
        const runs: PptxGenJS.TextProps[] = [];
        if (t.cifra) runs.push({ text: t.cifra, options: { fontSize: 26, bold: true, color: C.azul, breakLine: true } });
        runs.push({ text: t.titulo, options: { fontSize: 14, bold: true, color: C.marino, breakLine: true } });
        runs.push({ text: t.texto, options: { fontSize: 11, color: C.gris, breakLine: !!t.pie } });
        if (t.pie) runs.push({ text: t.pie, options: { fontSize: 10, italic: true, color: C.gris } });
        s.addText(runs, { ...caja(x, yy, w, alto), fontFace: FUENTE, shape: pres.ShapeType.roundRect, rectRadius: 0.08, fill: { color: "FFFFFF" }, line: { color: C.linea, width: 1 }, valign: "top", fit: "shrink", margin: 0.12 });
      });
      if (d.destacado) s.addText([{ text: `${d.destacado.valor}  `, options: { bold: true, fontSize: 24, color: C.blanco } }, { text: d.destacado.etiqueta, options: { fontSize: 14, color: C.blanco } }], { ...caja(AREA.x, AREA.y + AREA.h - 70, AREA.w, 64), fontFace: FUENTE, fill: { color: C.azul }, valign: "middle", margin: 0.15 });
      return;
    }
    case "cifras": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = intro(s, d.intro);
      const n = Math.max(1, d.cifras.length);
      const hueco = 24;
      const w = (AREA.w - hueco * (n - 1)) / n;
      d.cifras.forEach((c, i) => {
        s.addText(
          [
            { text: c.valor, options: { fontSize: 34, bold: true, color: C.azul, breakLine: true } },
            { text: c.etiqueta, options: { fontSize: 14, bold: true, color: C.marino, breakLine: !!c.detalle } },
            ...(c.detalle ? [{ text: c.detalle, options: { fontSize: 11, color: C.gris } }] : []),
          ],
          { ...caja(AREA.x + i * (w + hueco), y + 20, w, 360), fontFace: FUENTE, shape: pres.ShapeType.roundRect, rectRadius: 0.08, fill: { color: C.fondo }, line: { color: C.linea, width: 1 }, valign: "top", fit: "shrink", margin: 0.15 },
        );
      });
      nota(s, d.nota);
      return;
    }
    case "cumplimiento": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = AREA.y;
      const etiquetas = d.filas.map((f) => f.dimension);
      s.addChart(
        pres.ChartType.bar,
        [
          { name: "Completadas", labels: etiquetas, values: d.filas.map((f) => f.completadas) },
          { name: "En proceso", labels: etiquetas, values: d.filas.map((f) => f.en_proceso) },
          { name: "Pendientes", labels: etiquetas, values: d.filas.map((f) => f.pendientes) },
        ],
        { ...caja(AREA.x, y, d.resumen?.length ? 1150 : AREA.w, 600), barDir: "bar", barGrouping: "stacked", chartColors: [C.verde, C.ambar, C.rojo], showLegend: true, legendPos: "b", legendFontSize: 11, catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, showValue: true, dataLabelFontSize: 10, dataLabelColor: "FFFFFF" },
      );
      if (d.resumen?.length) s.addText(d.resumen.flatMap((r) => [{ text: r.valor, options: { fontSize: 28, bold: true, color: C.azul, breakLine: true } }, { text: r.etiqueta, options: { fontSize: 12, color: C.gris, breakLine: true, paraSpaceAfter: 14 } }]), { ...caja(1340, y, 440, 600), fontFace: FUENTE, valign: "top", fit: "shrink", margin: 0.1 });
      nota(s, d.nota);
      return;
    }
    case "grafica": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = intro(s, d.intro);
      const etiquetas = d.series.map((x) => x.etiqueta);
      const valores = d.series.map((x) => x.valor);
      const area = caja(AREA.x, y, AREA.w, AREA.y + AREA.h - y - 20);
      const comun = { ...area, showLegend: d.forma === "dona" || d.forma === "progreso", legendPos: "b" as const, legendFontSize: 11, catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, showValue: true, dataLabelFontSize: 11, chartColors: [C.azul, C.ambar, C.verde, "7D8FA9", C.rojo, "1B9AE1", "5B6F86", "6AA84F"], showTitle: !!d.unidad, title: d.unidad ? `Unidad: ${d.unidad}` : undefined, titleFontSize: 12 };
      if (d.forma === "dona") s.addChart(pres.ChartType.doughnut, [{ name: d.titulo, labels: etiquetas, values: valores }], { ...comun, holeSize: 55, showPercent: true, showValue: false, legendPos: "r" });
      else if (d.forma === "progreso") s.addChart(pres.ChartType.bar, [{ name: "Valor", labels: etiquetas, values: valores }, { name: "Meta", labels: etiquetas, values: d.series.map((x) => x.meta ?? 0) }], { ...comun, barDir: "bar", barGrouping: "clustered", chartColors: [C.azul, "B8C7DD"] });
      else s.addChart(pres.ChartType.bar, [{ name: d.titulo, labels: etiquetas, values: valores }], { ...comun, barDir: d.forma === "columnas" ? "col" : "bar", showLegend: false });
      nota(s, d.nota);
      return;
    }
    case "logros": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = intro(s, d.intro);
      const runs: PptxGenJS.TextProps[] = [];
      d.logros.forEach((l) => {
        runs.push({ text: l.titulo, options: { bold: true, fontSize: 15, color: C.marino, breakLine: true } });
        runs.push({ text: l.resultado, options: { fontSize: 12, color: C.gris, breakLine: true } });
        if (l.evidencia) runs.push({ text: `Evidencia: ${l.evidencia}`, options: { fontSize: 10, italic: true, color: C.azul, breakLine: true } });
        runs.push({ text: " ", options: { fontSize: 6, breakLine: true } });
      });
      s.addText(runs.length ? runs : " ", { ...caja(AREA.x, y, AREA.w, AREA.y + AREA.h - y), fontFace: FUENTE, valign: "top", fit: "shrink", margin: 0 });
      return;
    }
    case "evidencias": {
      banda(s, d, d.titulo.trim().length <= 10);
      const cab = ["N.º", "Documento", "Descripción"].map((c) => ({ text: c, options: { bold: true, color: C.blanco, fill: { color: C.azul }, fontFace: FUENTE, fontSize: 12 } }));
      const filas = d.anexos.map((a, i) => [a.n, a.documento, a.descripcion ?? ""].map((t) => ({ text: t, options: { fontFace: FUENTE, fontSize: 11, color: C.tinta, fill: { color: i % 2 ? "FFFFFF" : C.fondo } } })));
      if (filas.length) s.addTable([cab, ...filas], { ...caja(AREA.x, AREA.y, AREA.w, 200), colW: [px(120), px(620), px(AREA.w - 740)], border: { type: "solid", color: C.linea, pt: 0.75 }, valign: "middle", margin: 0.06 });
      const resto: PptxGenJS.TextProps[] = [];
      if (d.fuentes.length) {
        resto.push({ text: "Fuentes", options: { bold: true, fontSize: 13, color: C.marino, breakLine: true } });
        for (const f of d.fuentes) resto.push({ text: f, options: { fontSize: 11, color: C.gris, bullet: { indent: 14 }, breakLine: true } });
      }
      for (const e of d.enlaces ?? []) resto.push({ text: e.texto, options: { fontSize: 11, color: C.azul, hyperlink: { url: e.url, tooltip: e.url }, breakLine: true } });
      if (resto.length) s.addText(resto, { ...caja(AREA.x, filas.length ? 600 : AREA.y, AREA.w, filas.length ? 290 : 654), fontFace: FUENTE, valign: "top", fit: "shrink", margin: 0 });
      return;
    }
  }
}

/** Lee un fondo de la plantilla como «image/jpeg;base64,…». Si no se puede, queda sin fondo (color liso). */
async function leerFondo(n: number): Promise<string | undefined> {
  try {
    const r = await fetch(fondoUrl(n));
    if (!r.ok) return undefined;
    const blob = await r.blob();
    const url = await new Promise<string>((ok, mal) => {
      const lector = new FileReader();
      lector.onload = () => ok(String(lector.result));
      lector.onerror = () => mal(lector.error);
      lector.readAsDataURL(blob);
    });
    return url.replace(/^data:/, "");
  } catch {
    return undefined;
  }
}

/** Genera y descarga el .pptx de la presentación. */
export async function descargarPptx(p: Presentacion): Promise<void> {
  const { default: Pptx } = await import("pptxgenjs");
  const pres = new Pptx();
  const usados = Array.from(new Set(p.diapositivas.map(fondoDe)));
  const fondos: Fondos = {};
  await Promise.all(usados.map(async (n) => void (fondos[n] = await leerFondo(n))));
  construirPptx(pres, p, fondos);
  await pres.writeFile({ fileName: `${nombreArchivoPresentacion(p)}.pptx` });
}
