/* La cifra del año no se imprime si no se pide: lo que llega por periodo sale
   por periodo en la hoja del indicador, la del desglose y los resúmenes. */

import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { compose } from "./compose";
import { normalizeSettings } from "./model";
import type { OpenDataCatalog, Report } from "../datos-abiertos/data/types";

const report = {
  slug: "poblacional", code: "PO", name: "Poblacional", summary: "", description: "",
  image: { src: "", alt: "", credit: "" }, line: 1, keyIndicators: ["matricula"],
  indicators: [
    {
      id: "matricula", label: "Estudiantes matriculados", unit: "estudiantes", format: "entero", source: "Registro",
      definition: "Matrícula", direction: "sube", aggregation: "suma", annualRule: "suma", reporting: "periodo",
      values: { 2024: { todas: 777 }, 2025: { todas: 999 } },
      terms: { 2024: { A: { todas: 300 }, B: { todas: 477 } }, 2025: { A: { todas: 400 }, B: { todas: 599 } } },
    },
  ],
  breakdowns: [
    {
      id: "modalidad", title: "Matrícula por modalidad", unit: "estudiantes", format: "entero", source: "Registro",
      annualRule: "suma", reporting: "periodo", defaultChart: "circular",
      values: { 2025: [{ label: "Presencial", value: 888 }, { label: "Virtual", value: 666 }] },
      terms: {
        2025: {
          A: [{ label: "Presencial", value: 410 }, { label: "Virtual", value: 310 }],
          B: [{ label: "Presencial", value: 478 }, { label: "Virtual", value: 356 }],
        },
      },
    },
  ],
} as unknown as Report;

const catalog = {
  years: [2024, 2025], currentYear: 2025, campuses: [{ id: "todas", name: "Todos los campus" }],
  illustrative: false, cutoffDate: "2025-12-31", reports: [report],
} as OpenDataCatalog;

const paper = (saved: object) =>
  renderToStaticMarkup(createElement(Fragment, null, ...compose(catalog, normalizeSettings(saved, catalog)).units.map((u) => createElement(Fragment, { key: u.key }, u.node))));

describe("la cifra del año en el PDF", () => {
  for (const format of ["completo", "ejecutivo"])
    for (const cut of [0, 2025])
      it(`no sale si no se pide (${format}, corte ${cut || "todo el periodo"})`, () => {
        // Una plantilla guardada con el ajuste antiguo tampoco la enciende.
        const html = paper({ format, cut, annualFigures: true });
        expect(html).toContain("2025-2");
        expect(html).not.toMatch(/Cifra del año|cifra del año|Por año|Promedio anual|promedio anual/);
        expect(html).not.toMatch(/>(999|777|888|666)</);
      });

  it("sale cuando se pide", () => {
    expect(paper({ cut: 2025, showAnnual: true })).toMatch(/Cifra del año/);
  });
});
