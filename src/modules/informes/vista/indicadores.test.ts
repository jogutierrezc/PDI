import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { numeroDe } from "../cifras-vivas";
import { unidadesDelLibro } from "./armado";
import type { FilaIndicador, SeccionLibro } from "./entrada";
import { agruparPorSede, separarSede } from "./sede-filas";

const fila = (clave: string, etiqueta: string, o: Partial<FilaIndicador> = {}): FilaIndicador => ({ clave, etiqueta, valor: "1", meta: "2", anterior: "—", variacion: "—", estado: "rezagada", avance: 0.5, origen: "Dato propio · Oficina", dim: "d", justificacion: "", ...o });

const seccion = (o: Partial<SeccionLibro>): SeccionLibro => ({
  clave: "s", numero: 1, titulo: "S", tipo: "dim", funcion: "", texto: "", dimensiones: [], otros: [], pilares: [], metas: [], columnas: [], filas: [], logros: [], anexos: [],
  matriz: [], drive: [], driveLogros: [], driveIndicadores: [], bloques: [], plan: [], avancesPlan: [], evidenciasPlan: [], sintesis: null, fuente: "", ...o,
});
const recursos = { tablas: new Map(), graficas: new Map(), listo: true, firma: "" };
const html = (secciones: SeccionLibro[]) => unidadesDelLibro({ anio: "2026", secciones }, recursos).map((u) => renderToStaticMarkup(createElement(Fragment, null, u.dibujar(null, 0, true)))).join("");

describe("indicadores por sede", () => {
  it("separa la sede y deja intactos los que nombran varias", () => {
    expect(separarSede("Eventos ejecutados a nivel nacional")).toEqual({ nombre: "Eventos ejecutados", sede: "Total nacional" });
    expect(separarSede("Migrados al SIG - Cúcúta")).toEqual({ nombre: "Migrados al SIG", sede: "Cúcuta" });
    expect(separarSede("Proyectos en los campus de Bucaramanga, Cúcuta y Valledupar")).toBeNull();
    expect(separarSede("Ingresos – campus Bucaramanga (enero-noviembre)")).toBeNull();
  });
  it("agrupa desde dos filas, en el orden de las sedes, y no toca las sueltas", () => {
    const g = agruparPorSede([fila("a", "Eventos Valledupar"), fila("b", "Niños Bucaramanga"), fila("c", "Eventos a nivel Nacional")]);
    expect(g.map((x) => [x.nombre, x.filas.map((y) => y.sede)])).toEqual([["Eventos", ["Total nacional", "Valledupar"]], [null, [""]]]);
    expect(g[1].filas[0].fila.etiqueta).toBe("Niños Bucaramanga");
  });
});

describe("la tabla de indicadores del PDF", () => {
  const filas = [fila("a", "Cobertura", { justificacion: "Cambió el calendario." }), fila("b", "Aliados")];
  const dim = seccion({ dimensiones: [{ id: "d", titulo: "Extensión", funcion: "", filas }] });

  it("la nota de la unidad va en la fila de su dato, una sola vez", () => {
    const h = html([dim]);
    expect(h).toContain('class="vi-det"');
    expect(h.split("Cambió el calendario.")).toHaveLength(2);
    expect(h.indexOf("Cambió el calendario.")).toBeLessThan(h.indexOf("Aliados"));
  });
  it("Resultados no vuelve a listar lo que ya salió, solo los rezagados", () => {
    const h = html([dim, seccion({ clave: "m", tipo: "matriz", matriz: [...filas, fila("z", "Solo en la matriz", { estado: "cumplida" })] })]);
    expect(h).toContain("Indicadores rezagados (2)");
    expect(h).toContain("Otros indicadores del informe");
    expect(h.split("Solo en la matriz")).toHaveLength(2);
  });
});

describe("numeroDe con decimales largos", () => {
  it("no borra el punto decimal", () => {
    expect(numeroDe("3284822993.8999996")).toBeCloseTo(3284822993.9, 1);
    expect(numeroDe("0.915")).toBe(0.915);
    expect(numeroDe("4.692.604.277")).toBe(4692604277);
    expect(numeroDe("-2.840")).toBe(-2840);
  });
});

describe("síntesis y anexos del informe rectoral en el PDF", () => {
  const bloques = [{ id: "c", tipo: "tabla" as const, titulo: "Logros por oficina", nota: "", origen: "Consolidador", cargada: "", encabezados: ["Oficina", "Logro"], filas: [["Investigación", "Nuevo semillero"]] }];
  it("no imprime el cumplimiento por oficina, aunque el informe ya lo tenga guardado", () => {
    const h = html([seccion({ clave: "s7", tipo: "matriz", bloques: [{ ...bloques[0], titulo: "Resultados por oficina frente a la meta", encabezados: ["Oficina", "Cifras con meta", "Cumplen", "Cerca de la meta", "Por fortalecer"], filas: [["Investigación", "1.200", "900", "200", "100"]] }] })]);
    expect(h).not.toContain("de las metas cumplidas");
    expect(h).not.toContain("Resultados por oficina");
    expect(h).not.toContain("por fortalecer");
  });
  it("imprimen el texto y las tablas que pasó el consolidador, sin avisar que están vacías", () => {
    const h = html([seccion({ clave: "s7", tipo: "matriz", texto: "Lectura del año.", bloques }), seccion({ clave: "s8", tipo: "anexos", bloques })]);
    expect(h).toContain("Lectura del año.");
    expect(h.split("Nuevo semillero")).toHaveLength(3);
    expect(h).not.toContain("No se cargaron anexos.");
  });
});
