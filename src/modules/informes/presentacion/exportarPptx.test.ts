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


describe("geometría del PowerPoint", () => {
  const largo = "Resultados de investigación por dimensión estratégica del Plan de Desarrollo Institucional";
  const duro: Presentacion = {
    titulo: "Prueba de límites",
    tono: "institucional",
    diapositivas: [
      ...todos.diapositivas,
      { tipo: "comparativo", titulo: "Investigación", titular: "Los artículos publicados subieron 50 % frente al año anterior", etiqueta: "Artículos publicados", unidad: "artículos", anterior: { periodo: "2025", valor: 6 }, actual: { periodo: "2026", valor: 9 }, cambio: "+3 artículos · +50 %", lectura: ["La meta del año era de 12 artículos."], fuente: "Resultados por dimensión" },
      { tipo: "pilar", titulo: "Alineación con el PDI", titular: largo, avance: "68 %", aporte: "Actualización de programas. ".repeat(30), filas: [{ valor: "4", texto: "programas" }, { valor: "30", texto: "docentes formados" }] },
      { tipo: "indicadores", titulo: "Resultados", titular: largo, filas: Array.from({ length: 5 }, (_, i) => ({ nombre: `${largo} ${i}`, meta: "85 %", resultado: "84,2 %", frente: "99 % de la meta", estado: "Parcial", nota: "Nota de la unidad sobre este indicador." })) },
      { tipo: "distribucion", titulo: "Síntesis de resultados", titular: largo, etiqueta: "Distribución de los indicadores", categorias: [{ etiqueta: "Cumplida", valor: 5, tono: "cumplida" }, { etiqueta: "Parcial", valor: 1, tono: "parcial" }, { etiqueta: "Rezagada", valor: 4, tono: "rezagada" }, { etiqueta: "Sin meta", valor: 14, tono: "sin_meta" }], lectura: "Cinco de diez indicadores con meta se cumplen." },
      { tipo: "tabla", titulo: "Investigación", titular: "Cuatro indicadores de investigación están entre el 27 % y el 67 % de su meta", columnas: ["Indicador", "Meta", "Resultado"], filas: Array.from({ length: 8 }, (_, i) => [`${largo} ${i}`, "11", "3"]) },
      { tipo: "texto", titulo: largo, parrafos: Array.from({ length: 6 }, () => "Texto largo del informe. ".repeat(40)) },
      { tipo: "logros", titulo: "Logros", titular: largo, logros: Array.from({ length: 4 }, (_, i) => ({ titulo: `${largo} ${i}`, resultado: "r ".repeat(150), evidencia: "Anexo 1" })) },
    ],
  };

  it("define la diapositiva con el tamaño del lienzo (13,333 × 7,5 in) y no con 10 × 5,63", async () => {
    const zip = await abrir(duro);
    const xml = await zip.file("ppt/presentation.xml")!.async("string");
    const m = xml.match(/<p:sldSz cx="(\d+)" cy="(\d+)"/)!;
    expect(Number(m[1])).toBe(12192000);
    expect(Number(m[2])).toBe(6858000);
  });

  it("ningún objeto queda fuera de la diapositiva", async () => {
    const zip = await abrir(duro);
    const laminas = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    expect(laminas.length).toBe(duro.diapositivas.length);
    const fuera: string[] = [];
    for (const f of laminas) {
      const xml = await zip.file(f)!.async("string");
      for (const m of xml.matchAll(/<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>/g)) {
        const [x, y, w, h] = m.slice(1).map(Number);
        if (x < 0 || y < 0 || x + w > 12192000 + 1000 || y + h > 6858000 + 1000) fuera.push(`${f}: ${x},${y} ${w}×${h}`);
      }
    }
    expect(fuera).toEqual([]);
  });

  it("los títulos de la banda salen completos y sin «ajustar texto» (PowerPoint no lo aplica al abrir)", async () => {
    const zip = await abrir(duro);
    const todo = (await Promise.all(Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f)).map((f) => zip.file(f)!.async("string")))).join("");
    expect(todo).toContain("Investigación");
    expect(todo).toContain("Cuatro indicadores de investigación están entre el 27 % y el 67 % de su meta");
    expect(todo).not.toContain("normAutofit");
    expect(todo).not.toContain("…");
  });
});

import { construirPptxFiel } from "./exportarFiel";

describe("PPTX fiel al diseño", () => {
  it("una imagen de página completa por diapositiva, con sus notas y el mismo tamaño del lienzo", async () => {
    const png = "image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==";
    const pres = new PptxGenJS();
    construirPptxFiel(pres, todos, todos.diapositivas.map(() => png));
    const zip = await JSZip.loadAsync((await pres.write({ outputType: "nodebuffer" })) as Buffer);
    expect(Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))).toHaveLength(todos.diapositivas.length);
    expect(Object.keys(zip.files).some((f) => f.startsWith("ppt/media/"))).toBe(true);
    const n1 = Object.keys(zip.files).find((f) => /^ppt\/notesSlides\/notesSlide1\.xml$/.test(f));
    expect(n1).toBeTruthy();
    expect(await zip.file("ppt/presentation.xml")!.async("string")).toMatch(/<p:sldSz cx="12192000" cy="6858000"/);
  });
});
