import { describe, expect, it } from "vitest";
import type { Ficha } from "./fichas";
import { resumir, TOPE_LECTURA } from "./resumen";

const ficha = (i: number, origen: string, o: Partial<Ficha> = {}): Ficha => ({
  id: `F${i}`, tipo: "cifra", origen, oficina: origen, seccion: "Resultados", clave: "", texto: `Indicador ${i}: ${"x".repeat(150)}`,
  cifra: { nombre: "n", unidad: "", actual: 10, anterior: null, meta: 10, mayorMejor: true }, ...o,
});

describe("lo que Pilo alcanza a leer", () => {
  const grande = Array.from({ length: 1800 }, (_, i) => ficha(i, "A"));
  grande.push(ficha(1800, "B", { tipo: "logro", cifra: undefined }));
  grande.push(ficha(1801, "A", { cifra: { nombre: "n", unidad: "", actual: 2, anterior: null, meta: 10, mayorMejor: true } }));
  const lee = resumir(grande);

  it("cabe en el cupo, en el orden original", () => {
    expect(lee.length).toBeGreaterThan(300);
    expect(lee.reduce((s, f) => s + f.texto.length, 0)).toBeLessThanOrEqual(TOPE_LECTURA);
    expect(lee.map((f) => f.id)).toEqual(grande.filter((f) => lee.includes(f)).map((f) => f.id));
  });
  it("ninguna oficina se queda sin voz y entra lo que se aparta de la meta", () => {
    expect(lee.map((f) => f.id)).toEqual(expect.arrayContaining(["F1800", "F1801"]));
  });
  it("si todo cabe, no toca nada", () => {
    const poco = grande.slice(0, 10);
    expect(resumir(poco)).toBe(poco);
  });
});
