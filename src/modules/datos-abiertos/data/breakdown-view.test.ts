import { describe, expect, it } from "vitest";
import { breakdownCategories, breakdownViewOf, cleanBreakdownViews, withBreakdownPair, withBreakdownView } from "./kpi-options";
import { MAX_CATEGORICAL, paletteOf } from "../components/free/chart-tokens";

describe("gráfica elegida por desglose", () => {
  it("sin elección, todas las opciones", () => {
    expect(breakdownViewOf(undefined, "a")).toBeUndefined();
    expect(withBreakdownView(undefined, "a", "", false)).toBeUndefined();
  });
  it("guarda la gráfica y si queda fija; vaciarla borra la elección", () => {
    const fijo = withBreakdownView(undefined, "a", "lineas", true);
    expect(breakdownViewOf(fijo, "a")).toEqual({ view: "lineas", fixed: true });
    const abierto = withBreakdownView(fijo, "a", "lineas", false);
    expect(breakdownViewOf(abierto, "a")).toEqual({ view: "lineas" });
    expect(withBreakdownView(abierto, "a", "", false)).toBeUndefined();
  });
  it("descarta gráficas que no existen", () => {
    expect(cleanBreakdownViews({ a: { view: "radar" as never } })).toBeUndefined();
  });
});

describe("paleta de las gráficas", () => {
  it("da un color distinto a cada serie, más de seis", () => {
    const base = ["#2a78d6", "#eb6834", "#1baf7a", "#7a5bd0", "#e87ba4", "#008300"];
    const cats = paletteOf(base);
    expect(cats.length).toBe(MAX_CATEGORICAL);
    expect(cats.slice(0, 6)).toEqual(base);
    expect(new Set(cats).size).toBe(cats.length);
    expect(cats.every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
  });
});

describe("barras y línea: qué categoría va en cada una", () => {
  it("guarda la pareja solo en «comparar» y la suelta al cambiar de gráfica", () => {
    const base = withBreakdownView(undefined, "g", "comparar", false);
    const par = withBreakdownPair(base, "g", "Mujeres", "Hombres");
    expect(breakdownViewOf(par, "g")).toEqual({ view: "comparar", bar: "Mujeres", line: "Hombres" });
    expect(breakdownViewOf(withBreakdownView(par, "g", "comparar", true), "g")).toMatchObject({ bar: "Mujeres", fixed: true });
    expect(breakdownViewOf(withBreakdownView(par, "g", "lineas", false), "g")).toEqual({ view: "lineas" });
    expect(withBreakdownPair(withBreakdownView(undefined, "g", "barras", false), "g", "a", "b")).toEqual({ g: { view: "barras" } });
  });
  it("lista las categorías del desglose sin repetir", () => {
    expect(breakdownCategories({ values: { 2024: [{ label: "A" }, { label: "B" }] }, terms: { 2025: { A: [{ label: "B" }, { label: "C" }] } } })).toEqual(["A", "B", "C"]);
  });
});
