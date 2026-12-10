import { describe, expect, it } from "vitest";
import { cleanNote, noteKeyOfRef, noteOf, NOTE_MAX } from "./notes";

describe("noteKeyOfRef", () => {
  it("deja igual los conjuntos de clave simple", () => {
    expect(noteKeyOfRef("desglose:genero")).toBe("desglose:genero");
    expect(noteKeyOfRef("tabla:convenios")).toBe("tabla:convenios");
  });
  it("traduce lo que el Boletín nombra distinto", () => {
    expect(noteKeyOfRef("calor:ines")).toBe("mapa_calor:ines");
    expect(noteKeyOfRef("libre:set1:vista2")).toBe("libre:set1");
    expect(noteKeyOfRef("saber:sp1:lectura")).toBe("saber_pro:sp1");
  });
  it("no inventa clave para lo que no es un conjunto", () => {
    expect(noteKeyOfRef("imagenes:1")).toBeNull();
    expect(noteKeyOfRef("sin-dos-puntos")).toBeNull();
  });
});

describe("cleanNote / noteOf", () => {
  it("recorta y limita", () => {
    expect(cleanNote("  hola \r\n mundo  ")).toBe("hola \n mundo");
    expect(cleanNote("x".repeat(NOTE_MAX + 50))).toHaveLength(NOTE_MAX);
    expect(cleanNote(undefined)).toBe("");
  });
  it("devuelve undefined si no hay nota", () => {
    expect(noteOf({ notes: { "mapa:a": "  " } }, "mapa:a")).toBeUndefined();
    expect(noteOf({ notes: { "mapa:a": "Fuente SNIES" } }, "mapa:a")).toBe("Fuente SNIES");
    expect(noteOf(undefined, "mapa:a")).toBeUndefined();
  });
});

import { coverageText, cutKindText, reportedSpan } from "./notes";

describe("notas automáticas", () => {
  it("dice si el corte es anual o semestral", () => {
    expect(cutKindText("anual")).toMatch(/^Corte anual/);
    expect(cutKindText("periodo", "suma")).toMatch(/^Corte semestral.*suma de los periodos 1 y 2/);
    expect(cutKindText(undefined)).toBeUndefined();
  });
  const report = {
    indicators: [
      { terms: { 2020: { A: { todos: 5 } }, 2026: { A: { todos: 7 }, B: { todos: null } } }, values: {} },
    ],
  } as never;
  it("halla el primer y último corte con cifra", () => {
    expect(reportedSpan(report)).toEqual({ first: 20201, last: 20261 });
  });
  it("no cuenta como corte la cifra agrupada de todo el periodo", () => {
    const grouped = { indicators: [{ terms: { 2020: { A: { todos: 5 } } }, values: { 0: { todos: 5 } } }] } as never;
    expect(reportedSpan(grouped)).toEqual({ first: 20201, last: 20201 });
  });
  it("avisa cuando el periodo configurado es más largo que lo reportado", () => {
    expect(coverageText({ startYear: 2020, endYear: 2026 }, report)).toMatch(/^El periodo del informe va de 2020-1 a 2026-1\. Lo que queda fuera/);
    expect(coverageText({ startYear: 2020, endYear: 2026 }, { indicators: [] })).toBeUndefined();
  });
});
