import { describe, expect, it } from "vitest";
import { reviewReport } from "./review";
import type { OpenDataCatalog, Report } from "./types";

const base = (over: Partial<Report> = {}) =>
  ({
    slug: "poblacional",
    indicators: [{ id: "a", label: "Matrícula", source: "Registro", definition: "Estudiantes", values: { 2024: { todas: 100 }, 2025: { todas: 101 } } }],
    breakdowns: [],
    updatedAt: "2026-11-01T00:00:00Z",
    ...over,
  }) as unknown as Report;
const data = { years: [2024, 2025], cutoffDate: "2026-11-03" } as unknown as OpenDataCatalog;
const now = new Date("2026-11-20T00:00:00Z");
const find = (checks: ReturnType<typeof reviewReport>, id: string) => checks.find((c) => c.id === id)!;

describe("reviewReport", () => {
  it("un informe completo pasa los seis controles", () => {
    expect(reviewReport(base(), data, now).every((c) => c.state === "ok")).toBe(true);
  });
  it("marca la fuente vacía", () => {
    const report = base({ indicators: [{ ...base().indicators[0], source: " " }] });
    expect(find(reviewReport(report, data, now), "fuentes").state).toBe("warn");
  });
  it("marca la ficha vieja", () => {
    expect(find(reviewReport(base({ updatedAt: "2025-01-01T00:00:00Z" }), data, now), "actualizacion").state).toBe("warn");
  });
  it("marca el indicador sin el último año", () => {
    const report = base({ indicators: [{ ...base().indicators[0], values: { 2024: { todas: 100 } } }] });
    expect(find(reviewReport(report, data, now), "cobertura").items).toEqual(["Matrícula"]);
  });
  it("pide nota cuando hay una variación brusca, y la da por buena si existe", () => {
    const jump = { ...base().indicators[0], values: { 2024: { todas: 100 }, 2025: { todas: 50 } } };
    expect(find(reviewReport(base({ indicators: [jump] }), data, now), "variaciones").state).toBe("warn");
    expect(find(reviewReport(base({ indicators: [jump], notes: { "indicador:a": "Cambió la regla de conteo" } }), data, now), "variaciones").state).toBe("ok");
  });
  it("marca el desglose con menos años", () => {
    const b = { id: "b", title: "Sexo", source: "x", values: { 2025: [] }, years: [2025] };
    expect(find(reviewReport(base({ breakdowns: [b as never] }), data, now), "desgloses").items).toEqual(["Sexo (1 de 2 años)"]);
  });
});
