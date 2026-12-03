/* =============================================================================
   Revisión antes de publicar.

   Seis controles que se calculan de lo que el informe ya trae: no piden nada
   nuevo a la base. Cada uno dice si pasa, qué encontró y qué conjuntos hay que
   mirar. Es una ayuda para quien rinde cuentas; no bloquea nada.
   ========================================================================== */

import type { OpenDataCatalog, Report } from "./types";
import { noteOf } from "./notes";

export type ReviewState = "ok" | "warn";

export interface ReviewCheck {
  id: "fuentes" | "corte" | "actualizacion" | "cobertura" | "desgloses" | "variaciones";
  title: string;
  state: ReviewState;
  /** Qué se encontró, en una frase. */
  detail: string;
  /** Conjuntos que piden atención (hasta 6 en pantalla). */
  items: string[];
}

/** Variación entre años que se considera brusca y pide una nota que la explique. */
export const ABRUPT_CHANGE = 0.25;
/** Días sin actualizar a partir de los cuales la ficha se marca como desactualizada. */
export const STALE_DAYS = 120;

const blank = (text: string | undefined) => !text || !text.trim();

function abruptWithoutNote(report: Report): string[] {
  const out: string[] = [];
  for (const indicator of report.indicators) {
    if (noteOf(report, `indicador:${indicator.id}`)) continue;
    const years = Object.keys(indicator.values).map(Number).sort((a, b) => a - b);
    const total = (year: number) => indicator.values[year]?.todas ?? null;
    for (let i = 1; i < years.length; i += 1) {
      const before = total(years[i - 1]);
      const now = total(years[i]);
      if (before && now !== null && Math.abs(now - before) / Math.abs(before) >= ABRUPT_CHANGE) {
        out.push(`${indicator.label} (${years[i - 1]}→${years[i]})`);
        break;
      }
    }
  }
  return out;
}

export function reviewReport(report: Report, data: OpenDataCatalog, now: Date = new Date()): ReviewCheck[] {
  const noSource = [...report.indicators, ...report.breakdowns].filter((x) => blank(x.source)).map((x) => ("label" in x ? x.label : x.title));
  const noDefinition = report.indicators.filter((i) => blank(i.definition)).map((i) => i.label);

  const last = data.years.length ? Math.max(...data.years) : undefined;
  const behind = last === undefined
    ? []
    : report.indicators.filter((i) => !Object.values(i.values[last] ?? {}).some((v) => v !== null && v !== undefined)).map((i) => i.label);

  const short = report.breakdowns
    .filter((b) => {
      const years = (b.years ?? Object.keys(b.values).map(Number)).length;
      return years > 0 && years < data.years.length;
    })
    .map((b) => `${b.title} (${(b.years ?? Object.keys(b.values)).length} de ${data.years.length} años)`);

  const age = report.updatedAt ? (now.getTime() - new Date(report.updatedAt).getTime()) / 86_400_000 : undefined;
  const stale = age === undefined || Number.isNaN(age) || age > STALE_DAYS;
  const abrupt = abruptWithoutNote(report);

  return [
    {
      id: "fuentes",
      title: "Fuentes y definiciones",
      state: noSource.length + noDefinition.length === 0 ? "ok" : "warn",
      detail: noSource.length + noDefinition.length === 0 ? "Todo indicador y desglose dice quién lo reporta y qué cuenta." : `${noSource.length} sin fuente y ${noDefinition.length} sin definición.`,
      items: [...noSource, ...noDefinition],
    },
    {
      id: "corte",
      title: "Fecha de corte",
      state: blank(data.cutoffDate) ? "warn" : "ok",
      detail: blank(data.cutoffDate) ? "El periodo no tiene fecha de corte publicada." : "El corte está publicado y se muestra en la portada.",
      items: [],
    },
    {
      id: "actualizacion",
      title: "Actualización",
      state: stale ? "warn" : "ok",
      detail: age === undefined || Number.isNaN(age) ? "No hay fecha de última actualización." : stale ? `Última actualización hace ${Math.round(age)} días.` : `Actualizado hace ${Math.max(0, Math.round(age))} días.`,
      items: [],
    },
    {
      id: "cobertura",
      title: "Cobertura del periodo",
      state: behind.length === 0 ? "ok" : "warn",
      detail: behind.length === 0 ? `Los indicadores llegan hasta ${last ?? "el último año"}.` : `${behind.length} indicadores no tienen cifra de ${last}.`,
      items: behind,
    },
    {
      id: "desgloses",
      title: "Desgloses con menos años",
      state: short.length === 0 ? "ok" : "warn",
      detail: short.length === 0 ? "Los desgloses cubren todos los años del periodo." : `${short.length} desgloses no cubren todos los años; la ficha lo dice, pero conviene confirmarlo.`,
      items: short,
    },
    {
      id: "variaciones",
      title: "Variaciones bruscas sin nota",
      state: abrupt.length === 0 ? "ok" : "warn",
      detail: abrupt.length === 0 ? `Ningún indicador cambia más de ${Math.round(ABRUPT_CHANGE * 100)} % de un año a otro sin explicación.` : `${abrupt.length} indicadores cambian más de ${Math.round(ABRUPT_CHANGE * 100)} % sin una nota que lo explique.`,
      items: abrupt,
    },
  ];
}
