/* =============================================================================
   Presentación con Pilo · exportar a PowerPoint (.pptx).

   Cada tipo de diapositiva se dibuja con objetos propios de PowerPoint (cuadros de texto, tablas y
   gráficas nativas) sobre los mismos fondos de la plantilla «Bucaramanga 2026», de modo que se pueda
   editar todo en PowerPoint: textos, tablas y los datos de las gráficas. Las notas del orador pasan a
   las notas de cada diapositiva.

   El lienzo es el mismo de la pantalla: 1920×1080 px a 144 px por pulgada, es decir 13,333 × 7,5 in.
   La diapositiva se define con ese tamaño (antes se pedía 10 × 5,63 in y todo salía un 33 % más grande
   que la hoja). PowerPoint no ajusta el texto al abrir el archivo, así que cada cuadro lleva un tamaño de
   letra calculado aquí, midiendo el texto, y ningún título se recorta.

   `construirPptx` es puro (recibe los fondos ya leídos); `descargarPptx` los lee de /presentaciones y
   baja el archivo. pptxgenjs se carga solo al exportar.
   ========================================================================== */

import type PptxGenJS from "pptxgenjs";
import { fondoDe } from "../../../../supabase/functions/pilo-presentaciones/esquema";
import type { Diapositiva, Presentacion } from "./modelo";
import { anchosPareados, fondoUrl, lineasDe, medidasTabla, nombreArchivoPresentacion, partesDistribucion, porcentajeDe, textoValor, tonoEstado } from "./modelo";

type Slide = ReturnType<PptxGenJS["addSlide"]>;
/** Los fondos de la plantilla, como «image/jpeg;base64,…», por número (1 a 6). */
export type Fondos = Partial<Record<number, string>>;

/** Lienzo del visor y de la diapositiva. */
export const LIENZO = { ancho: 1920, alto: 1080, pxPorPulgada: 144 } as const;
export const DIAPOSITIVA = { w: LIENZO.ancho / LIENZO.pxPorPulgada, h: LIENZO.alto / LIENZO.pxPorPulgada } as const;
const NOMBRE_FORMATO = "UDES_1920x1080";

const FUENTE = "Arial";
const px = (v: number) => v / LIENZO.pxPorPulgada;
const C = { azul: "1B7FD0", marino: "072B63", tinta: "12233D", gris: "44556D", blanco: "FBFCFE", claro: "9FD4F5", linea: "D5E2F3", fondo: "EEF4FB", verde: "2E9E6B", ambar: "F4C542", arena: "C9A35A", rojo: "C8553D" };

/** Un recuadro en coordenadas del lienzo de 1920×1080. */
const caja = (x: number, y: number, w: number, h: number) => ({ x: px(x), y: px(y), w: px(w), h: px(h) });
const AREA = { x: 150, y: 236, w: 1630, h: 654 };

/* ---------- Medidas: el tamaño de letra se calcula, no se le pide a PowerPoint ---------- */

const INTERLINEADO = 1.25;
/** Los puntos de letra (1 pt = 2 px en este lienzo). */
const pxDe = (pt: number) => pt * 2;

/** El mayor tamaño (pt) con el que `texto` cabe en `ancho × alto` px; nunca menos de `min`. */
export function ajustarPt(texto: string, ancho: number, alto: number, max: number, min: number): number {
  for (let pt = max; pt > min; pt -= 1) {
    const cuerpo = pxDe(pt);
    if (lineasDe(texto.length, cuerpo, ancho) * cuerpo * INTERLINEADO <= alto) return pt;
  }
  return min;
}

interface Bloque {
  texto: string;
  pt: number;
  /** Espacio después, en px. */
  despues?: number;
}

/** El factor (≤ 1) por el que hay que multiplicar los tamaños de varios párrafos para que quepan juntos. */
export function escalaDeBloques(bloques: Bloque[], ancho: number, alto: number, minimo = 0.7): number {
  for (let k = 1; k >= minimo; k = Math.round((k - 0.05) * 100) / 100) {
    const total = bloques.reduce((a, b) => {
      const cuerpo = pxDe(b.pt * k);
      return a + lineasDe(b.texto.length, cuerpo, ancho) * cuerpo * INTERLINEADO + (b.despues ?? 0) * k;
    }, 0);
    if (total <= alto) return k;
  }
  return minimo;
}
const pt = (v: number, k = 1) => Math.max(8, Math.round(v * k * 2) / 2);

/* ---------- Piezas comunes ---------- */

/** La etiqueta de la banda azul: completa, con el tamaño que le cabe en una línea (la banda es de 820 px; la corta, de 440). */
const banda = (s: Slide, d: { titulo: string }, corta: boolean) => {
  const ancho = corta ? 440 : 820;
  s.addText(d.titulo, { ...caja(72, 38, ancho, 106), fontFace: FUENTE, fontSize: ajustarPt(d.titulo, ancho, 106, 23, 12), bold: true, color: C.blanco, valign: "middle", margin: 0 });
};

/** Título grande de las láminas de fondo 2 (agenda y texto). */
const tituloGrande = (s: Slide, titulo: string, eyebrow?: string) => {
  if (eyebrow) s.addText(eyebrow, { ...caja(300, 100, 1420, 40), fontFace: FUENTE, fontSize: 13, bold: true, color: C.azul, margin: 0 });
  s.addText(titulo, { ...caja(300, 140, 1420, 130), fontFace: FUENTE, fontSize: ajustarPt(titulo, 1420, 130, 32, 20), bold: true, color: C.marino, valign: "top", margin: 0 });
};

/** Titular (la conclusión) e introducción bajo la banda. Devuelve la y donde sigue el contenido. */
function cabecera(s: Slide, d: { titular?: string; intro?: string }): number {
  let y = AREA.y;
  if (d.titular) {
    const tam = ajustarPt(d.titular, AREA.w, 150, 26, 18);
    const cuerpo = pxDe(tam);
    const alto = Math.min(150, Math.ceil(lineasDe(d.titular.length, cuerpo, AREA.w) * cuerpo * 1.15));
    s.addText(d.titular, { ...caja(AREA.x, y, AREA.w, alto), fontFace: FUENTE, fontSize: tam, bold: true, color: C.marino, valign: "top", margin: 0 });
    y += alto + 18;
  }
  if (d.intro) {
    const tam = ajustarPt(d.intro, AREA.w, 80, 16, 12);
    const cuerpo = pxDe(tam);
    const alto = Math.min(90, Math.ceil(lineasDe(d.intro.length, cuerpo, AREA.w) * cuerpo * INTERLINEADO));
    s.addText(d.intro, { ...caja(AREA.x, y, AREA.w, alto), fontFace: FUENTE, fontSize: tam, color: C.gris, valign: "top", margin: 0 });
    y += alto + 14;
  }
  return y;
}
const nota = (s: Slide, texto: string | undefined) => {
  if (texto) s.addText(texto, { ...caja(AREA.x, 880, AREA.w, 50), fontFace: FUENTE, fontSize: ajustarPt(texto, AREA.w, 50, 12, 9), color: C.gris, valign: "top", margin: 0 });
};

export function construirPptx(pres: PptxGenJS, p: Presentacion, fondos: Fondos): void {
  pres.defineLayout({ name: NOMBRE_FORMATO, width: DIAPOSITIVA.w, height: DIAPOSITIVA.h });
  pres.layout = NOMBRE_FORMATO;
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

/** Tabla con los anchos del visor, el tamaño medido y las celdas con su alineación. */
function tabla(pres: PptxGenJS, s: Slide, columnas: string[], filas: string[][], y: number, alto: number, hueco = 0) {
  const { cuerpo, relleno, anchos } = medidasTabla(columnas, filas, AREA.w, alto - hueco);
  const suma = anchos.reduce((a, b) => a + b, 0) || 1;
  const colW = anchos.map((a) => px((a / suma) * AREA.w));
  const tam = cuerpo / 2;
  const margen: [number, number, number, number] = [px(relleno), 0.12, px(relleno), 0.12];
  const cab = columnas.map((c) => ({ text: c, options: { bold: true, color: C.blanco, fill: { color: "0A47A1" }, fontFace: FUENTE, fontSize: tam, margin: margen } }));
  const cuerpoFilas = filas.map((fila, i) => columnas.map((_, c) => ({ text: fila[c] ?? "", options: { fontFace: FUENTE, fontSize: tam, color: C.tinta, fill: { color: i % 2 ? "FFFFFF" : C.fondo }, margin: margen } })));
  s.addTable([cab, ...cuerpoFilas], { ...caja(AREA.x, y, AREA.w, 100), colW, border: { type: "solid", color: C.linea, pt: 0.75 }, valign: "middle" });
}

function dibujar(pres: PptxGenJS, s: Slide, d: Diapositiva): void {
  switch (d.tipo) {
    case "portada":
      if (d.etiqueta) s.addText(d.etiqueta, { ...caja(120, 420, 700, 52), fontFace: FUENTE, fontSize: 14, bold: true, color: C.blanco, fill: { color: "1B9AE1" }, align: "center", valign: "middle", rectRadius: 0.2, shape: pres.ShapeType.roundRect, margin: 4 });
      s.addText(d.titulo, { ...caja(120, 490, 1320, 200), fontFace: FUENTE, fontSize: ajustarPt(d.titulo, 1320, 200, 46, 24), bold: true, color: C.blanco, valign: "bottom", margin: 0 });
      s.addText(d.subtitulo, { ...caja(120, 700, 1320, 90), fontFace: FUENTE, fontSize: ajustarPt(d.subtitulo, 1320, 90, 20, 12), bold: true, color: C.blanco, valign: "top", margin: 0 });
      return;
    case "seccion":
      s.addText([d.numero ? `${d.numero}  ` : "", d.kicker ?? ""].join("").trim() || " ", { ...caja(200, 290, 1150, 50), fontFace: FUENTE, fontSize: 16, bold: true, color: C.claro, margin: 0 });
      s.addText(d.titulo, { ...caja(200, 345, 1150, 300), fontFace: FUENTE, fontSize: ajustarPt(d.titulo, 1150, 300, 40, 22), bold: true, color: C.blanco, valign: "top", margin: 0 });
      if (d.bajada) s.addText(d.bajada, { ...caja(200, 660, 1150, 220), fontFace: FUENTE, fontSize: ajustarPt(d.bajada, 1150, 220, 18, 12), color: "E4EDFA", valign: "top", margin: 0 });
      return;
    case "cierre":
      s.addText(d.titulo, { ...caja(360, 672, 1200, 80), fontFace: FUENTE, fontSize: ajustarPt(d.titulo, 1200, 80, 32, 18), bold: true, color: C.blanco, align: "center", valign: "middle", margin: 0 });
      if (d.contacto) s.addText(d.contacto, { ...caja(360, 758, 1200, 90), fontFace: FUENTE, fontSize: ajustarPt(d.contacto, 1200, 90, 15, 10), bold: true, color: C.blanco, align: "center", valign: "top", margin: 0 });
      return;
    case "agenda": {
      tituloGrande(s, d.titulo);
      const bloques: Bloque[] = d.items.flatMap((it, i) => [{ texto: `${i + 1}.  ${it.titulo}`, pt: 18, despues: 6 }, ...(it.detalle ? [{ texto: it.detalle, pt: 13, despues: 14 }] : [])]);
      const k = escalaDeBloques(bloques, 1420, 590);
      const runs: PptxGenJS.TextProps[] = [];
      d.items.forEach((it, i) => {
        runs.push({ text: `${i + 1}.  ${it.titulo}`, options: { bold: true, fontSize: pt(18, k), color: C.marino, breakLine: true } });
        if (it.detalle) runs.push({ text: it.detalle, options: { fontSize: pt(13, k), color: C.gris, indentLevel: 1, breakLine: true } });
      });
      s.addText(runs, { ...caja(300, 290, 1420, 590), fontFace: FUENTE, valign: "top", paraSpaceAfter: 6, margin: 0 });
      return;
    }
    case "texto": {
      tituloGrande(s, d.titulo, d.eyebrow);
      const bloques: Bloque[] = [...(d.parrafos ?? []).map((t) => ({ texto: t, pt: 16, despues: 20 })), ...(d.puntos ?? []).map((t) => ({ texto: t, pt: 16, despues: 16 }))];
      const k = escalaDeBloques(bloques, 1280, 590);
      // Los párrafos se justifican solo si la línea es larga: PowerPoint no parte palabras y en columna angosta deja «ríos» de blancos.
      const justificar = 1300 / (pxDe(16 * k) * 0.56) >= 62;
      const runs: PptxGenJS.TextProps[] = [];
      for (const par of d.parrafos ?? []) runs.push({ text: par, options: { fontSize: pt(16, k), color: C.gris, breakLine: true, paraSpaceAfter: 10, align: justificar ? "justify" : "left" } });
      for (const pt_ of d.puntos ?? []) runs.push({ text: pt_, options: { fontSize: pt(16, k), bold: true, color: C.tinta, bullet: { indent: 20 }, breakLine: true, paraSpaceAfter: 8 } });
      s.addText(runs.length ? runs : " ", { ...caja(300, 290, 1300, 590), fontFace: FUENTE, valign: "top", margin: 0 });
      return;
    }
    case "tabla": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = cabecera(s, d);
      tabla(pres, s, d.columnas, d.filas, y, AREA.y + AREA.h - y - (d.nota ? 50 : 0));
      nota(s, d.nota);
      return;
    }
    case "tarjetas": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = cabecera(s, d);
      const n = d.tarjetas.length;
      const cols = n <= 2 ? n : 2;
      const filas = Math.ceil(n / Math.max(1, cols));
      const hueco = 24;
      const w = (AREA.w - hueco * (cols - 1)) / Math.max(1, cols);
      const alto = Math.min(280, (AREA.y + AREA.h - y - (d.destacado ? 90 : 0) - hueco * (filas - 1)) / Math.max(1, filas));
      d.tarjetas.forEach((t, i) => {
        const x = AREA.x + (i % cols) * (w + hueco);
        const yy = y + Math.floor(i / cols) * (alto + hueco);
        const bloques: Bloque[] = [...(t.cifra ? [{ texto: t.cifra, pt: 26 }] : []), { texto: t.titulo, pt: 14 }, { texto: t.texto, pt: 11 }, ...(t.pie ? [{ texto: t.pie, pt: 10 }] : [])];
        const k = escalaDeBloques(bloques, w - 48, alto - 36, 0.65);
        const runs: PptxGenJS.TextProps[] = [];
        if (t.cifra) runs.push({ text: t.cifra, options: { fontSize: pt(26, k), bold: true, color: C.azul, breakLine: true } });
        runs.push({ text: t.titulo, options: { fontSize: pt(14, k), bold: true, color: C.marino, breakLine: true } });
        runs.push({ text: t.texto, options: { fontSize: pt(11, k), color: C.gris, breakLine: !!t.pie } });
        if (t.pie) runs.push({ text: t.pie, options: { fontSize: pt(10, k), italic: true, color: C.gris } });
        s.addText(runs, { ...caja(x, yy, w, alto), fontFace: FUENTE, shape: pres.ShapeType.roundRect, rectRadius: 0.08, fill: { color: "FFFFFF" }, line: { color: C.linea, width: 1 }, valign: "top", margin: 9 });
      });
      if (d.destacado) s.addText([{ text: `${d.destacado.valor}  `, options: { bold: true, fontSize: 24, color: C.blanco } }, { text: d.destacado.etiqueta, options: { fontSize: ajustarPt(d.destacado.etiqueta, AREA.w - 200, 64, 14, 10), color: C.blanco } }], { ...caja(AREA.x, AREA.y + AREA.h - 70, AREA.w, 64), fontFace: FUENTE, fill: { color: C.azul }, valign: "middle", margin: 10 });
      return;
    }
    case "cifras": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = cabecera(s, d);
      const n = Math.max(1, d.cifras.length);
      const hueco = 24;
      const w = (AREA.w - hueco * (n - 1)) / n;
      const alto = Math.min(360, AREA.y + AREA.h - y - 20);
      d.cifras.forEach((c, i) => {
        const bloques: Bloque[] = [{ texto: c.valor, pt: 34 }, { texto: c.etiqueta, pt: 14 }, ...(c.detalle ? [{ texto: c.detalle, pt: 11 }] : [])];
        const k = escalaDeBloques(bloques, w - 60, alto - 40, 0.6);
        s.addText(
          [
            { text: c.valor, options: { fontSize: pt(34, k), bold: true, color: C.azul, breakLine: true } },
            { text: c.etiqueta, options: { fontSize: pt(14, k), bold: true, color: C.marino, breakLine: !!c.detalle } },
            ...(c.detalle ? [{ text: c.detalle, options: { fontSize: pt(11, k), color: C.gris } }] : []),
          ],
          { ...caja(AREA.x + i * (w + hueco), y + 10, w, alto), fontFace: FUENTE, shape: pres.ShapeType.roundRect, rectRadius: 0.08, fill: { color: C.fondo }, line: { color: C.linea, width: 1 }, valign: "top", margin: 11 },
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
        { ...caja(AREA.x, y, d.resumen?.length ? 1150 : AREA.w, 600), barDir: "bar", barGrouping: "stacked", chartColors: [C.verde, C.ambar, C.arena], showLegend: true, legendPos: "b", legendFontSize: 11, catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, showValue: true, dataLabelFontSize: 10, dataLabelColor: "FFFFFF" },
      );
      if (d.resumen?.length) {
        const bloques: Bloque[] = d.resumen.flatMap((r) => [{ texto: r.valor, pt: 28 }, { texto: r.etiqueta, pt: 12, despues: 28 }]);
        const k = escalaDeBloques(bloques, 400, 600, 0.6);
        s.addText(d.resumen.flatMap((r) => [{ text: r.valor, options: { fontSize: pt(28, k), bold: true, color: C.azul, breakLine: true } }, { text: r.etiqueta, options: { fontSize: pt(12, k), color: C.gris, breakLine: true, paraSpaceAfter: 14 } }]), { ...caja(1340, y, 440, 600), fontFace: FUENTE, valign: "top", margin: 6 });
      }
      nota(s, d.nota);
      return;
    }
    case "grafica": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = cabecera(s, d);
      const etiquetas = d.series.map((x) => x.etiqueta);
      const valores = d.series.map((x) => x.valor);
      const area = caja(AREA.x, y, AREA.w, AREA.y + AREA.h - y - 20);
      const comun = { ...area, showLegend: d.forma === "dona" || d.forma === "progreso", legendPos: "b" as const, legendFontSize: 11, catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, showValue: true, dataLabelFontSize: 11, chartColors: [C.azul, C.ambar, C.verde, "7D8FA9", C.arena, "1B9AE1", "5B6F86", "6AA84F"], showTitle: !!d.unidad, title: d.unidad ? `Unidad: ${d.unidad}` : undefined, titleFontSize: 12 };
      if (d.forma === "dona") s.addChart(pres.ChartType.doughnut, [{ name: d.titulo, labels: etiquetas, values: valores }], { ...comun, holeSize: 55, showPercent: true, showValue: false, legendPos: "r" });
      else if (d.forma === "progreso") s.addChart(pres.ChartType.bar, [{ name: "Valor", labels: etiquetas, values: valores }, { name: "Meta", labels: etiquetas, values: d.series.map((x) => x.meta ?? 0) }], { ...comun, barDir: "bar", barGrouping: "clustered", chartColors: [C.azul, "B8C7DD"] });
      else s.addChart(pres.ChartType.bar, [{ name: d.titulo, labels: etiquetas, values: valores }], { ...comun, barDir: d.forma === "columnas" ? "col" : "bar", showLegend: false });
      nota(s, d.nota);
      return;
    }
    case "logros": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = cabecera(s, d);
      const bloques: Bloque[] = d.logros.flatMap((l) => [{ texto: l.titulo, pt: 15 }, { texto: l.resultado, pt: 12 }, ...(l.evidencia ? [{ texto: `Evidencia: ${l.evidencia}`, pt: 10 }] : []), { texto: " ", pt: 6 }]);
      const alto = AREA.y + AREA.h - y;
      const k = escalaDeBloques(bloques, AREA.w, alto, 0.65);
      const runs: PptxGenJS.TextProps[] = [];
      d.logros.forEach((l) => {
        runs.push({ text: l.titulo, options: { bold: true, fontSize: pt(15, k), color: C.marino, breakLine: true } });
        runs.push({ text: l.resultado, options: { fontSize: pt(12, k), color: C.gris, breakLine: true } });
        if (l.evidencia) runs.push({ text: `Evidencia: ${l.evidencia}`, options: { fontSize: pt(10, k), italic: true, color: C.azul, breakLine: true } });
        runs.push({ text: " ", options: { fontSize: pt(6, k), breakLine: true } });
      });
      s.addText(runs.length ? runs : " ", { ...caja(AREA.x, y, AREA.w, alto), fontFace: FUENTE, valign: "top", margin: 0 });
      return;
    }
    case "comparativo": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = cabecera(s, d);
      const alto = AREA.y + AREA.h - y - (d.fuente ? 50 : 0);
      const conLectura = !!d.lectura?.length;
      const ancho = conLectura ? 1000 : AREA.w;
      s.addText(d.etiqueta, { ...caja(AREA.x, y, ancho, 50), fontFace: FUENTE, fontSize: ajustarPt(d.etiqueta, ancho, 50, 14, 10), bold: true, color: C.gris, valign: "top", margin: 0 });
      const w = anchosPareados(d.actual.valor, d.anterior.valor);
      const pista = ancho - 330;
      [["anterior", d.anterior, w.anterior, "B8C7DD"], ["actual", d.actual, w.actual, C.azul]].forEach(([, x, rel, color], i) => {
        const yy = y + 70 + i * 100;
        const v = x as { periodo: string; valor: number };
        s.addText(v.periodo, { ...caja(AREA.x, yy, 110, 74), fontFace: FUENTE, fontSize: 15, bold: true, color: C.gris, valign: "middle", margin: 0 });
        const largo = Math.max(16, (rel as number) / 100 * pista * 0.74);
        s.addShape(pres.ShapeType.roundRect, { ...caja(AREA.x + 110, yy, largo, 74), fill: { color: color as string }, line: { color: color as string, width: 0 }, rectRadius: 0.06 });
        const txt = textoValor(v.valor, d.unidad);
        s.addText(txt, { ...caja(AREA.x + 110 + largo + 16, yy, 280, 74), fontFace: FUENTE, fontSize: ajustarPt(txt, 280, 74, 27, 14), bold: true, color: C.marino, valign: "middle", margin: 0 });
      });
      if (d.cambio) s.addText(d.cambio, { ...caja(AREA.x, y + 290, ancho, 60), fontFace: FUENTE, fontSize: ajustarPt(d.cambio, ancho, 60, 18, 12), bold: true, color: "0E6B33", valign: "top", margin: 0 });
      if (conLectura) {
        const bloques: Bloque[] = d.lectura!.map((t) => ({ texto: t, pt: 15, despues: 22 }));
        const k = escalaDeBloques(bloques, 520, alto, 0.7);
        s.addText(d.lectura!.map((t) => ({ text: t, options: { fontSize: pt(15, k), color: C.tinta, breakLine: true, paraSpaceAfter: 10 } })), { ...caja(AREA.x + 1110, y, 520, alto), fontFace: FUENTE, valign: "top", margin: 0 });
      }
      if (d.fuente) s.addText(d.fuente, { ...caja(AREA.x, 880, AREA.w, 50), fontFace: FUENTE, fontSize: ajustarPt(d.fuente, AREA.w, 50, 12, 9), color: C.gris, valign: "top", margin: 0 });
      return;
    }
    case "pilar": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = cabecera(s, d);
      s.addText(d.avance, { ...caja(AREA.x, y, 420, 150), fontFace: FUENTE, fontSize: ajustarPt(d.avance, 420, 150, 64, 28), bold: true, color: C.azul, valign: "middle", margin: 0 });
      const et = d.etiqueta_avance ?? "Avance del pilar";
      s.addText(et, { ...caja(AREA.x, y + 156, 420, 50), fontFace: FUENTE, fontSize: ajustarPt(et, 420, 50, 14, 10), bold: true, color: C.gris, valign: "top", margin: 0 });
      const pct = porcentajeDe(d.avance);
      if (pct !== null) {
        s.addShape(pres.ShapeType.roundRect, { ...caja(AREA.x, y + 216, 420, 16), fill: { color: "D9E6F6" }, line: { color: "D9E6F6", width: 0 }, rectRadius: 0.05 });
        if (pct > 0) s.addShape(pres.ShapeType.roundRect, { ...caja(AREA.x, y + 216, Math.max(12, 420 * pct / 100), 16), fill: { color: C.azul }, line: { color: C.azul, width: 0 }, rectRadius: 0.05 });
      }
      const xd = AREA.x + 490;
      const wd = AREA.w - 490;
      const altoFilas = d.filas?.length ? d.filas.length * 62 + 20 : 0;
      const altoAporte = AREA.y + AREA.h - y - 50 - altoFilas;
      s.addText("Aporte de la unidad", { ...caja(xd, y, wd, 44), fontFace: FUENTE, fontSize: 13, bold: true, color: "0A47A1", valign: "top", margin: 0 });
      const k = escalaDeBloques([{ texto: d.aporte, pt: 15 }], wd, altoAporte, 0.65);
      const justificar = wd / (pxDe(15 * k) * 0.56) >= 62;
      s.addText(d.aporte, { ...caja(xd, y + 50, wd, altoAporte), fontFace: FUENTE, fontSize: pt(15, k), color: C.tinta, valign: "top", margin: 0, align: justificar ? "justify" : "left" });
      (d.filas ?? []).forEach((f, i) => {
        const yy = y + 50 + altoAporte + 20 + i * 62;
        s.addText(f.valor, { ...caja(xd, yy, 170, 56), fontFace: FUENTE, fontSize: ajustarPt(f.valor, 170, 56, 22, 12), bold: true, color: C.marino, align: "right", valign: "middle", margin: 0 });
        s.addText(f.texto, { ...caja(xd + 194, yy, wd - 194, 56), fontFace: FUENTE, fontSize: ajustarPt(f.texto, wd - 194, 56, 14, 10), color: C.gris, valign: "middle", margin: 0 });
      });
      return;
    }
    case "indicadores": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = cabecera(s, d);
      const columnas = ["Indicador", "Año anterior", "Meta", "Resultado", "Frente a la meta"];
      const filas = d.filas.map((f) => [f.nota ? `${f.nombre}\n${f.nota}` : f.nombre, f.anterior ?? "—", f.meta ? `${f.meta}${f.unidad ? ` ${f.unidad}` : ""}` : "—", f.resultado, [f.frente, f.estado].filter(Boolean).join(" · ") || "—"]);
      const alto = AREA.y + AREA.h - y - (d.nota || d.parte ? 50 : 0);
      const { cuerpo, relleno } = medidasTabla(columnas, filas, AREA.w, alto);
      const tam = cuerpo / 2;
      const margen: [number, number, number, number] = [px(relleno), 0.12, px(relleno), 0.12];
      const pesos = [0.38, 0.13, 0.15, 0.14, 0.2];
      const colW = pesos.map((q) => px(q * AREA.w));
      const cab = columnas.map((c, i) => ({ text: c, options: { bold: true, color: C.blanco, fill: { color: "0A47A1" }, fontFace: FUENTE, fontSize: tam, align: (i > 0 && i < 4 ? "right" : "left") as "right" | "left", margin: margen } }));
      const cuerpoFilas = d.filas.map((f, i) => {
        const fondo = i % 2 ? "FFFFFF" : C.fondo;
        const tono = tonoEstado(f.estado);
        const color = tono === "ok" ? "0E6B33" : tono === "cerca" ? "0A47A1" : tono === "pendiente" ? "8A5A00" : C.gris;
        const nombre: PptxGenJS.TextProps[] = [{ text: f.nombre, options: { bold: true, color: C.marino, fontSize: tam, breakLine: !!f.nota } }, ...(f.nota ? [{ text: f.nota, options: { color: C.gris, fontSize: Math.max(9, tam * 0.84) } }] : [])];
        const base = { fontFace: FUENTE, fontSize: tam, fill: { color: fondo }, margin: margen };
        return [
          { text: nombre, options: base },
          { text: f.anterior ?? "—", options: { ...base, color: C.tinta, align: "right" as const } },
          { text: f.meta ? `${f.meta}${f.unidad ? ` ${f.unidad}` : ""}` : "—", options: { ...base, color: C.tinta, align: "right" as const } },
          { text: f.resultado, options: { ...base, color: C.marino, bold: true, align: "right" as const } },
          { text: [f.frente, f.estado].filter(Boolean).join(" · ") || "—", options: { ...base, color, bold: true } },
        ];
      });
      s.addTable([cab, ...cuerpoFilas], { ...caja(AREA.x, y, AREA.w, 100), colW, border: { type: "solid", color: C.linea, pt: 0.75 }, valign: "middle" });
      nota(s, d.nota);
      return;
    }
    case "distribucion": {
      banda(s, d, d.titulo.trim().length <= 10);
      const y = cabecera(s, d);
      if (d.etiqueta) s.addText(d.etiqueta, { ...caja(AREA.x, y, AREA.w, 50), fontFace: FUENTE, fontSize: ajustarPt(d.etiqueta, AREA.w, 50, 14, 10), bold: true, color: C.gris, valign: "top", margin: 0 });
      const yb = y + (d.etiqueta ? 66 : 10);
      const partes = partesDistribucion(d.categorias);
      const pesos = partes.map((q) => Math.max(q, 3));
      const suma = pesos.reduce((a, b) => a + b, 0);
      const colores: Record<string, string> = { cumplida: "2E9E6B", parcial: "7CC2A0", rezagada: C.arena, sin_meta: "8FA3BF", otra: "B8C7DD" };
      let x = AREA.x;
      d.categorias.forEach((c, i) => {
        const w = ((AREA.w - 4 * (d.categorias.length - 1)) * pesos[i]) / suma;
        s.addText(String(c.valor), { ...caja(x, yb, w, 112), fontFace: FUENTE, fontSize: 18, bold: true, color: c.tono === "parcial" || c.tono === "otra" ? "0B4A27" : C.blanco, fill: { color: colores[c.tono] }, valign: "middle", margin: 11 });
        x += w + 4;
      });
      // La leyenda: cada categoría con su cuadro de color y su palabra.
      let xl = AREA.x;
      d.categorias.forEach((c) => {
        const ancho = Math.min(520, 80 + c.etiqueta.length * 15);
        s.addShape(pres.ShapeType.roundRect, { ...caja(xl, yb + 142, 24, 24), fill: { color: colores[c.tono] }, line: { color: colores[c.tono], width: 0 }, rectRadius: 0.03 });
        s.addText(c.etiqueta, { ...caja(xl + 36, yb + 136, ancho, 36), fontFace: FUENTE, fontSize: 14, bold: true, color: C.tinta, valign: "middle", margin: 0 });
        xl += ancho + 40;
      });
      if (d.lectura) s.addText(d.lectura, { ...caja(AREA.x, yb + 210, 1300, 150), fontFace: FUENTE, fontSize: ajustarPt(d.lectura, 1300, 150, 15, 11), color: C.tinta, valign: "top", margin: 0 });
      nota(s, d.nota);
      return;
    }
    case "evidencias": {
      banda(s, d, d.titulo.trim().length <= 10);
      const columnas = ["N.º", "Documento", "Descripción"];
      const filas = d.anexos.map((a) => [a.n, a.documento, a.descripcion ?? ""]);
      if (filas.length) {
        const { cuerpo, relleno } = medidasTabla(columnas, filas, AREA.w, 330);
        const tam = cuerpo / 2;
        const margen: [number, number, number, number] = [px(relleno), 0.12, px(relleno), 0.12];
        const cab = columnas.map((c) => ({ text: c, options: { bold: true, color: C.blanco, fill: { color: "0A47A1" }, fontFace: FUENTE, fontSize: tam, margin: margen } }));
        const cuerpoFilas = filas.map((f, i) => f.map((t) => ({ text: t, options: { fontFace: FUENTE, fontSize: tam, color: C.tinta, fill: { color: i % 2 ? "FFFFFF" : C.fondo }, margin: margen } })));
        s.addTable([cab, ...cuerpoFilas], { ...caja(AREA.x, AREA.y, AREA.w, 100), colW: [px(120), px(620), px(AREA.w - 740)], border: { type: "solid", color: C.linea, pt: 0.75 }, valign: "middle" });
      }
      const resto: PptxGenJS.TextProps[] = [];
      const bloques: Bloque[] = [];
      if (d.fuentes.length) {
        resto.push({ text: "Fuentes", options: { bold: true, fontSize: 13, color: C.marino, breakLine: true } });
        bloques.push({ texto: "Fuentes", pt: 13 });
        for (const f of d.fuentes) {
          resto.push({ text: f, options: { fontSize: 11, color: C.gris, bullet: { indent: 14 }, breakLine: true } });
          bloques.push({ texto: f, pt: 11 });
        }
      }
      for (const e of d.enlaces ?? []) {
        resto.push({ text: e.texto, options: { fontSize: 11, color: C.azul, hyperlink: { url: e.url, tooltip: e.url }, breakLine: true } });
        bloques.push({ texto: e.texto, pt: 11 });
      }
      if (resto.length) {
        const alto = filas.length ? 290 : 654;
        const k = escalaDeBloques(bloques, AREA.w, alto, 0.7);
        const ajustados = resto.map((r) => ({ ...r, options: { ...r.options, fontSize: pt((r.options?.fontSize as number) ?? 11, k) } }));
        s.addText(ajustados, { ...caja(AREA.x, filas.length ? 600 : AREA.y, AREA.w, alto), fontFace: FUENTE, valign: "top", margin: 0 });
      }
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
