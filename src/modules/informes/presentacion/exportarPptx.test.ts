import JSZip from "jszip";
import PptxGenJS from "pptxgenjs";
import { describe, expect, it } from "vitest";
import { construirPptx } from "./exportarPptx";
import { presentacionEjemplo } from "./ejemplo";
import type { Presentacion } from "./modelo";

const todos: Presentacion = {
  titulo: "Informe de gestión",
  tono: "institucional",
  diapositivas: [
    { tipo: "portada", titulo: "Informe", subtitulo: "2026", etiqueta: "Valledupar", notas: "Notas del orador" },
    { tipo: "agenda", titulo: "Agenda", items: [{ titulo: "Uno", detalle: "x" }, { titulo: "Dos" }] },
    { tipo: "seccion", numero: "01", kicker: "Docencia", titulo: "Docencia", bajada: "b" },
    { tipo: "tabla", titulo: "Tabla", columnas: ["A", "B"], filas: [["1", "2"], ["3", "4"]], nota: "n", parte: { n: 1, de: 2 } },
    { tipo: "tarjetas", titulo: "Tarjetas", tarjetas: [{ titulo: "t", cifra: "10", texto: "x", pie: "p" }, { titulo: "u", texto: "y" }, { titulo: "v", texto: "z" }], destacado: { etiqueta: "e", valor: "9" } },
    { tipo: "cifras", titulo: "Cifras", cifras: [{ valor: "5", etiqueta: "a", detalle: "d" }, { valor: "6", etiqueta: "b" }] },
    { tipo: "cumplimiento", titulo: "Cumplimiento", filas: [{ dimension: "D1", completadas: 3, en_proceso: 1, pendientes: 0 }], resumen: [{ valor: "75%", etiqueta: "avance" }] },
    { tipo: "grafica", forma: "barras", titulo: "Barras", unidad: "%", series: [{ etiqueta: "a", valor: 1 }, { etiqueta: "b", valor: 2 }] },
    { tipo: "grafica", forma: "dona", titulo: "Dona", series: [{ etiqueta: "a", valor: 1 }, { etiqueta: "b", valor: 2 }] },
    { tipo: "grafica", forma: "progreso", titulo: "Progreso", series: [{ etiqueta: "a", valor: 1, meta: 2 }] },
    { tipo: "grafica", forma: "columnas", titulo: "Columnas", series: [{ etiqueta: "a", valor: 1 }] },
    { tipo: "logros", titulo: "Logros", logros: [{ titulo: "l", resultado: "r", evidencia: "e" }] },
    { tipo: "evidencias", titulo: "Evidencias", anexos: [{ n: "1", documento: "doc" }], fuentes: ["f"], enlaces: [{ texto: "sitio", url: "https://udes.edu.co" }] },
    { tipo: "texto", eyebrow: "ey", titulo: "Texto", parrafos: ["p"], puntos: ["q"] },
    { tipo: "cierre", titulo: "Gracias", contacto: "c" },
  ],
};

async function abrir(p: Presentacion) {
  const pres = new PptxGenJS();
  construirPptx(pres, p, { 1: "image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=" });
  const datos = (await pres.write({ outputType: "nodebuffer" })) as Buffer;
  return JSZip.loadAsync(datos);
}

describe("exportar a PowerPoint", () => {
  it("dibuja una diapositiva por cada una de la presentación, de todos los tipos", async () => {
    const zip = await abrir(todos);
    const laminas = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    expect(laminas).toHaveLength(todos.diapositivas.length);
    expect(Object.keys(zip.files).filter((f) => /^ppt\/charts\/chart\d+\.xml$/.test(f)).length).toBeGreaterThanOrEqual(5);
  });
  it("lleva los textos y las notas del orador", async () => {
    const zip = await abrir(todos);
    const primera = await zip.file("ppt/slides/slide1.xml")!.async("string");
    expect(primera).toContain("Informe");
    const notas = Object.keys(zip.files).filter((f) => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(f));
    const textos = await Promise.all(notas.map((n) => zip.file(n)!.async("string")));
    expect(textos.some((t) => t.includes("Notas del orador"))).toBe(true);
  });
  it("exporta la presentación de ejemplo", async () => {
    const zip = await abrir(presentacionEjemplo);
    expect(Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))).toHaveLength(presentacionEjemplo.diapositivas.length);
  });
});
