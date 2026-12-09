import { describe, expect, it } from "vitest";
import { paginate } from "./paginate";
import type { PageUnit, Split } from "./paginate";

const BODY_H = 243.5;
const ROW = 6;
const base = { bodyH: BODY_H, gap: 7, tightGap: 2, fillMin: 22, lookahead: 10 };

/** Una continuación de n filas: 12 mm de rótulo y encabezado, filas de 6 mm, 3 mm de borde. */
const table = (n: number): Split => ({
  tops: Array.from({ length: n }, (_, k) => 12 + k * ROW),
  bottoms: Array.from({ length: n }, (_, k) => 12 + (k + 1) * ROW),
  pad: 3,
});

function run(units: (PageUnit & { h: number; rows?: number })[]) {
  return paginate({
    ...base,
    units,
    heightOf: (i, v) => (v === "full" ? (units[i].rows ? 12 + units[i].rows! * ROW + 3 : units[i].h) : null),
    splitOf: (i) => (units[i].tight && units[i].rows ? table(units[i].rows!) : null),
  });
}

const rep = {};
const sheet = (h: number, extra: Partial<PageUnit> = {}) => ({ kind: "indicador", report: rep, h, ...extra });
const cont = (rows: number) => ({ kind: "conjunto", report: rep, tight: true, h: 0, rows });

describe("reparto en páginas", () => {
  it("llena la página con hojas que caben y abre otra cuando no caben", () => {
    const pages = run([sheet(100), sheet(100), sheet(100)]);
    expect(pages.map((p) => p.map((e) => e.i))).toEqual([[0, 1], [2]]);
  });

  it("una continuación de tabla se parte donde acaba la página, sin dejar el hueco en blanco", () => {
    // La hoja ocupa 150 mm; la tabla de 60 filas (375 mm) no cabe en los 93 mm que quedan.
    const pages = run([sheet(150), cont(60)]);
    const first = pages[0];
    expect(first.map((e) => e.i)).toEqual([0, 1]);
    const [from, to, total] = first[1].rows!;
    expect(from).toBe(0);
    expect(total).toBe(60);
    expect(to).toBeGreaterThan(10);
    // Lo que se coloca en la primera página cabe sin pisar el pie.
    const used = 150 + 2 + (12 + (to - from) * ROW + 3);
    expect(used).toBeLessThanOrEqual(BODY_H);
    // El resto sigue sin perder ni repetir filas.
    const rows = pages.flat().filter((e) => e.i === 1).flatMap((e) => [e.rows!]);
    expect(rows[0][0]).toBe(0);
    for (let k = 1; k < rows.length; k++) expect(rows[k][0]).toBe(rows[k - 1][1]);
    expect(rows[rows.length - 1][1]).toBe(60);
  });

  it("una tabla más alta que la página ocupa páginas llenas y no se achica", () => {
    const pages = run([cont(120)]);
    expect(pages.length).toBeGreaterThan(2);
    expect(pages.flat().every((e) => e.zoom === undefined)).toBe(true);
    const covered = pages.flat().reduce((sum, e) => sum + (e.rows![1] - e.rows![0]), 0);
    expect(covered).toBe(120);
  });

  it("no deja un cabo de menos de tres filas", () => {
    // Una tabla que cabe entera menos dos filas: el corte retrocede para dejar al menos tres.
    const rowsThatFit = Math.floor((BODY_H - 12 - 3) / ROW);
    const pages = run([cont(rowsThatFit + 2)]);
    const sizes = pages.flat().map((e) => e.rows![1] - e.rows![0]);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(3);
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(rowsThatFit + 2);
  });

  it("un capítulo abre página aunque quede hueco", () => {
    const pages = run([sheet(50), sheet(50, { breakBefore: true })]);
    expect(pages.map((p) => p.map((e) => e.i))).toEqual([[0], [1]]);
  });

  it("adelanta una hoja pequeña del mismo capítulo para llenar el hueco", () => {
    // La segunda no cabe (200 mm tras 100); la tercera, de 60 mm, llena el hueco.
    const pages = run([sheet(100), sheet(200), sheet(60)]);
    expect(pages[0].map((e) => e.i)).toEqual([0, 2]);
    expect(pages[1].map((e) => e.i)).toEqual([1]);
  });

  it("una hoja suelta más alta que la página se reduce en vez de pisar el pie", () => {
    const pages = run([sheet(300)]);
    expect(pages[0][0].zoom).toBeLessThan(1);
  });
});
