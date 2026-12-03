import { describe, expect, it } from "vitest";
import { avanceDe, FRASES_PILO } from "./PiloRazonando";

describe("avance de Pilo", () => {
  it("sin fase por archivo no hay tramos previos", () => {
    expect(avanceDe([])).toEqual({ total: 0, actual: 0, final: false });
    expect(avanceDe(["Razonando «Resumen»"])).toEqual({ total: 0, actual: 0, final: false });
  });
  it("sigue el archivo en curso", () => {
    const pasos = ["Archivo 1 de 3 · Analizando el archivo «A»", "Archivo 1 de 3 · Archivo «A» analizado", "Archivo 2 de 3 · Analizando el archivo «B»"];
    expect(avanceDe(pasos)).toEqual({ total: 3, actual: 1, final: false });
  });
  it("la redacción final es el último tramo", () => {
    const pasos = ["Archivo 3 de 3 · Archivo «C» analizado", "Redacción final · Razonando «Resumen»"];
    expect(avanceDe(pasos)).toEqual({ total: 3, actual: 3, final: true });
  });
  it("hay frases de sobra para rotar", () => {
    expect(new Set(FRASES_PILO).size).toBe(FRASES_PILO.length);
    expect(FRASES_PILO.length).toBeGreaterThanOrEqual(8);
  });
});
