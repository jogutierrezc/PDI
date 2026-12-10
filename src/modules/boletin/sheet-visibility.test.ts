import { describe, expect, it } from "vitest";
import { saberCatalog, withHiddenSites, type SaberProData } from "../datos-abiertos/data/saber-pro";
import type { Report } from "../datos-abiertos/data/types";
import { datasetRefs } from "./model";

const row = (scope: "programa" | "nacional", campus: string) =>
  ({ year: 2024, scope, campus, faculty: "F", program: "P", competency: "global", evaluated: 20, mean: 150, levels: {}, histogram: {} }) as const;

const saber: SaberProData = {
  id: "sp", title: "Saber PRO", description: "", note: "", source: "",
  results: [row("programa", "Bucaramanga"), row("programa", "Cúcuta"), row("nacional", "")],
};

describe("sedes ocultas de Saber PRO", () => {
  it("quita la sede de las listas y el país de las filas", () => {
    const [shown] = withHiddenSites([saber], [{ kind: "saber_pro", settings: { saberHidden: ["Cúcuta", "nacional"] } }]);
    expect(saberCatalog(shown).campuses).toEqual(["Bucaramanga"]);
    expect(shown.results.some((r) => r.scope === "nacional")).toBe(false);
    // Los evaluados de la sede oculta siguen contando en el total.
    expect(shown.results.some((r) => r.campus === "Cúcuta")).toBe(true);
  });

  it("sin ajuste no toca nada", () => {
    expect(withHiddenSites([saber], [{ kind: "saber_pro", settings: {} }])[0]).toBe(saber);
  });
});

describe("conjuntos libres en el boletín", () => {
  const set = (id: string) => ({
    id, title: id, description: "", source: "", temporality: "sin_tiempo", periodLabel: "",
    columns: [{ key: "c", label: "C", kind: "texto" }, { key: "v", label: "V", kind: "cifra" }],
    rows: [{ year: null, kind: "dato", label: "", cells: { c: "a", v: 1 } }],
    views: [{ key: "grafica", title: id, type: "barras", category: "c", series: ["v"] }, { key: "tabla", title: `${id} · datos`, type: "tabla" }],
  });
  const report = {
    slug: "x", indicators: [], breakdowns: [], keyIndicators: [],
    freeSets: [set("visible"), set("oculto")],
    blocks: [
      { kind: "libre", refKey: "visible", visible: true, position: 1, settings: { view: "grafica" } },
      { kind: "libre", refKey: "oculto", visible: false, position: 2, settings: { view: "grafica" } },
    ],
  } as unknown as Report;

  it("imprime solo la vista elegida de los bloques visibles", () => {
    const refs = datasetRefs(report).map((d) => d.ref).filter((r) => r.startsWith("libre:"));
    expect(refs).toEqual(["libre:visible:grafica"]);
  });
});
