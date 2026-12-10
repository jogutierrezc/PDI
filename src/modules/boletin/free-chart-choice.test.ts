/* La gráfica elegida en un conjunto libre es la que se imprime. */

import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { compose } from "./compose";
import { normalizeSettings } from "./model";
import type { OpenDataCatalog, Report } from "../datos-abiertos/data/types";

const paper = (viewKey: string, series: number) => {
  const names = ["Estudiantes", "Docentes"].slice(0, series);
  const base = { category: "c", series: names.map((_, i) => `s${i}`) };
  const set = {
    id: "w7-prueba", title: "Prueba", description: "", source: "Planeación", temporality: "sin_tiempo", periodLabel: "",
    columns: [{ key: "c", label: "Corte", kind: "texto" }, ...names.map((label, i) => ({ key: `s${i}`, label, kind: "cifra", format: "entero" }))],
    rows: ["2024-1", "2024-2", "2025-1", "2025-2"].map((c, r) => ({ year: null, kind: "dato", label: "", cells: { c, s0: 10 + r, s1: 30 - r } })),
    views: [
      { key: "grafica", title: "Barras", type: "barras", ...base },
      { key: "lineas", title: "Líneas", type: "lineas", ...base },
    ],
  };
  const report = {
    slug: "poblacional", code: "PO", name: "Poblacional", summary: "", description: "", image: { src: "", alt: "", credit: "" }, line: 1,
    keyIndicators: [], indicators: [], breakdowns: [], freeSets: [set],
    blocks: [{ kind: "libre", refKey: set.id, visible: true, settings: { view: viewKey } }],
  } as unknown as Report;
  const catalog = { years: [2024, 2025], currentYear: 2025, campuses: [{ id: "todas", name: "Todos" }], illustrative: false, cutoffDate: "2025-12-31", reports: [report] } as OpenDataCatalog;
  const units = compose(catalog, normalizeSettings({ format: "completo", cut: 0 }, catalog)).units;
  return renderToStaticMarkup(createElement(Fragment, null, ...units.map((u) => createElement(Fragment, { key: u.key }, u.node))));
};

describe("la gráfica elegida de un conjunto libre en el PDF", () => {
  for (const series of [1, 2])
    it(`«Líneas» dibuja líneas y ninguna barra (${series} ${series === 1 ? "cifra" : "cifras"})`, () => {
      const html = paper("lineas", series);
      expect(html).toContain("bol-chart__line");
      expect(html).not.toContain("bol-chart__bar");
      expect(html).not.toMatch(/en barras|<rect[^>]*style="fill/);
    });
});
