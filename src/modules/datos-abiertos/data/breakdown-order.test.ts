import { describe, expect, it } from "vitest";
import { hasOwnOrder, rankLabels, sortByValue } from "./breakdown-order";
import { freeAsBreakdown } from "./free-as-breakdown";
import type { FreeChartType, FreeSet } from "./free-sets";

const item = (label: string, value: number | null) => ({ label, value });

describe("desgloses de mayor a menor", () => {
  it("ordena las cifras de un corte y deja lo vacío al final", () => {
    expect(sortByValue([item("a", 1), item("b", null), item("c", 9), item("d", 0)]).map((i) => i.label)).toEqual(["c", "a", "d", "b"]);
  });

  it("ordena las categorías por su cifra más reciente", () => {
    const cuts = [[item("a", 10), item("b", 1), item("c", 5)], [item("a", 2), item("b", 8), item("c", null)]];
    expect(rankLabels(["a", "b", "c"], cuts)).toEqual(["b", "c", "a"]);
  });

  it("respeta las listas con orden propio", () => {
    expect(hasOwnOrder(["Estrato 1", "Estrato 2", "Estrato 3", "Sin información"])).toBe(true);
    expect(hasOwnOrder(["Menor de 18", "18 a 25", "26 a 30", "Mayor de 30"])).toBe(true);
    expect(hasOwnOrder(["Bucaramanga", "Cúcuta", "Valledupar"])).toBe(false);
  });
});

const set = (type: FreeChartType, cuts: string[], names: string[], id = "w7-prueba"): FreeSet => ({
  id,
  title: "Tabla del Word",
  description: "",
  source: "Planeación",
  temporality: "sin_tiempo",
  periodLabel: "",
  columns: [{ key: "categoria", label: "Corte", kind: "texto" }, ...names.map((label, i) => ({ key: `s${i}`, label, kind: "cifra" as const, format: "entero" as const }))],
  rows: cuts.map((cut, r) => ({ year: null, kind: "dato" as const, label: "", cells: { categoria: cut, ...Object.fromEntries(names.map((_, i) => [`s${i}`, r + i])) } })),
  views: [{ key: "grafica", title: "Gráfica", type, category: "categoria", series: names.map((_, i) => `s${i}`) }],
});

describe("tablas del Word como desgloses", () => {
  it("lee periodos y años, y abre las apiladas en composición", () => {
    const out = freeAsBreakdown(set("barras_apiladas", ["2025-1", "2025-2", "2026"], ["Pregrado", "Posgrado"]), "grafica")!;
    expect(out.pref.view).toBe("composicion");
    expect(out.breakdown.years).toEqual([2025, 2026]);
    expect(out.breakdown.terms?.[2025]?.B).toEqual([item("Pregrado", 1), item("Posgrado", 2)]);
    expect(out.breakdown.values[2026]).toEqual([item("Pregrado", 2), item("Posgrado", 3)]);
    expect(out.onlyPeriods).toBe(false);
    expect(freeAsBreakdown(set("barras", ["2025-1", "2025-2"], ["a"]), "grafica")!.onlyPeriods).toBe(true);
  });

  it("respeta la gráfica elegida: líneas son líneas, también con una sola cifra por periodo", () => {
    expect(freeAsBreakdown(set("lineas", ["2025-1", "2025-2"], ["a"]), "grafica")!.pref.view).toBe("lineas");
    expect(freeAsBreakdown(set("lineas", ["2024", "2025"], ["a", "b"]), "grafica")!.pref.view).toBe("lineas");
    expect(freeAsBreakdown(set("barras_linea", ["2024", "2025"], ["a", "b"]), "grafica")!.pref.view).toBe("comparar");
    expect(freeAsBreakdown(set("barras", ["2025-1", "2025-2"], ["a"]), "grafica")!.pref.view).toBe("combinada");
  });

  it("no convierte barras que acabarían dibujadas de otra forma", () => {
    expect(freeAsBreakdown(set("barras", ["2024", "2025"], ["a"]), "grafica")).toBeNull();
    expect(freeAsBreakdown(set("barras", ["2025-1", "2025-2"], ["a", "b"]), "grafica")).toBeNull();
  });

  it("toma la vista pedida y no la primera del conjunto", () => {
    const two = set("barras_apiladas", ["2024", "2025"], ["a", "b"]);
    two.views.push({ ...two.views[0], key: "lineas", type: "lineas" });
    expect(freeAsBreakdown(two, "lineas")!.pref.view).toBe("lineas");
    expect(freeAsBreakdown(two, "grafica")!.pref.view).toBe("composicion");
  });

  it("deja como conjunto libre lo que no es del Word o no va por años", () => {
    expect(freeAsBreakdown(set("lineas", ["2024"], ["a"], "propio"), "grafica")).toBeNull();
    expect(freeAsBreakdown(set("lineas", ["Bucaramanga", "Cúcuta"], ["a"]), "grafica")).toBeNull();
  });
});
