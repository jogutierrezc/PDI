/* =============================================================================
   UDES en Cifras · notas de procedencia (0300).

   Una nota dice de dónde viene una cifra. Se guarda por informe y por conjunto,
   con la clave «tipo:id» del registro de descargas (export-registry.ts), así la
   ficha web, el CSV y el Boletín en PDF hablan del mismo conjunto con el mismo
   nombre. Módulo puro: sin React ni Supabase.
   ========================================================================== */

import { ALL_YEARS, ANNUAL_RULE_LABEL, cutCode, cutCodeLabel } from "./terms";
import type { AnnualRule } from "./terms";
import type { Report } from "./types";

export const NOTE_MAX = 2000;

/** Un conjunto al que se le puede escribir una nota. */
export interface NoteTarget {
  key: string;
  label: string;
  group: string;
}

/**
 * La clave de nota de una referencia del Boletín («calor:x», «libre:set:vista»,
 * «saber:id:competencia»…). Devuelve null si la referencia no es un conjunto.
 */
export function noteKeyOfRef(ref: string): string | null {
  const at = ref.indexOf(":");
  if (at < 1) return null;
  const kind = ref.slice(0, at);
  const rest = ref.slice(at + 1);
  switch (kind) {
    case "desglose":
    case "mapa":
    case "tuberia":
    case "historico":
    case "tabla":
    case "ranking":
    case "medallero":
    case "modelo":
      return `${kind}:${rest}`;
    case "calor":
      return `mapa_calor:${rest}`;
    case "libre":
      return `libre:${rest.split(":")[0]}`;
    case "saber":
      return `saber_pro:${rest.split(":")[0]}`;
    default:
      return null;
  }
}

/** Texto limpio de una nota: espacios recortados y tope de longitud. Vacío si no hay nada que decir. */
export function cleanNote(text: string | null | undefined): string {
  return (text ?? "").replace(/\r\n/g, "\n").trim().slice(0, NOTE_MAX);
}

/** La nota de un conjunto del informe, o undefined. */
export function noteOf(report: Pick<Report, "notes"> | undefined, key: string | null): string | undefined {
  if (!key) return undefined;
  return cleanNote(report?.notes?.[key]) || undefined;
}

/**
 * Los conjuntos a los que el informe admite nota, en el orden de lectura de la
 * ficha: indicadores, desgloses, mapas, series, tablas, rankings, etc.
 */
export function noteTargets(report: Report): NoteTarget[] {
  const out: NoteTarget[] = [];
  const add = (group: string, kind: string, items: { id: string; title?: string; label?: string }[] | undefined) =>
    (items ?? []).forEach((item) => out.push({ key: `${kind}:${item.id}`, label: item.title ?? item.label ?? item.id, group }));
  add("Indicadores", "indicador", report.indicators);
  add("Desgloses", "desglose", report.breakdowns);
  add("Mapas", "mapa", report.maps);
  add("Mapas de calor", "mapa_calor", report.heatmaps);
  add("Tuberías de cohorte", "tuberia", report.pipelines ?? (report.pipeline ? [report.pipeline] : []));
  add("Series históricas", "historico", report.histories);
  add("Tablas", "tabla", report.tables);
  add("Rankings", "ranking", report.rankings);
  add("Medalleros", "medallero", report.medals);
  add("Conjuntos libres y tablas propias", "libre", report.freeSets);
  add("Pruebas Saber", "saber_pro", report.saberPro);
  add("Pruebas Saber", "saber_tyt", report.saberTyt);
  add("Modelos", "modelo", report.models);
  return out;
}

/* --- Notas automáticas: tipo de corte y cobertura -------------------------------------- */

/**
 * Qué clase de corte tiene una cifra, según cómo se reporta: por año (anual) o
 * por periodo académico (semestral). No se escribe a mano: sale de la elección
 * hecha en Estructura.
 */
export function cutKindText(reporting: "periodo" | "anual" | undefined, rule?: AnnualRule): string | undefined {
  if (reporting === "anual") return "Corte anual: una cifra por año; no se reporta por semestre.";
  if (reporting === "periodo") {
    const how = rule && rule !== "reportado" ? ` Cifra del año: ${ANNUAL_RULE_LABEL[rule].toLowerCase()}.` : "";
    return `Corte semestral: cifras por periodo académico (periodo 1 y periodo 2).${how}`;
  }
  return undefined;
}

/** La nota de tipo de corte del conjunto con la clave dada (indicadores y desgloses), si aplica. */
export function cutKindOf(report: Report, key: string, withAnnual = true): string | undefined {
  const at = key.indexOf(":");
  const kind = key.slice(0, at);
  const id = key.slice(at + 1);
  const item = kind === "indicador" ? report.indicators.find((i) => i.id === id) : kind === "desglose" ? report.breakdowns.find((b) => b.id === id) : undefined;
  return item ? cutKindText(item.reporting, withAnnual ? item.annualRule : undefined) : undefined;
}

/** Primer y último corte (código año*10+periodo, o año) con alguna cifra en los indicadores del informe. */
export function reportedSpan(report: Pick<Report, "indicators">): { first: number; last: number } | null {
  let first = Infinity;
  let last = -Infinity;
  const seen = (code: number) => {
    first = Math.min(first, code);
    last = Math.max(last, code);
  };
  const filled = (byCampus: Partial<Record<string, number | null>> | undefined) => Object.values(byCampus ?? {}).some((v) => v !== null && v !== undefined);
  for (const indicator of report.indicators) {
    const withTerms = new Set<number>();
    for (const [year, byTerm] of Object.entries(indicator.terms ?? {})) {
      if (Number(year) === ALL_YEARS) continue;
      for (const term of ["A", "B"] as const) {
        if (filled(byTerm?.[term])) {
          seen(cutCode(Number(year), term));
          withTerms.add(Number(year));
        }
      }
    }
    // Lo que solo se reporta por año cuenta como el año entero.
    for (const [year, byCampus] of Object.entries(indicator.values ?? {})) {
      // La clave de «todo el periodo» agrupa los demás años: no es un corte.
      if (Number(year) !== ALL_YEARS && !withTerms.has(Number(year)) && filled(byCampus)) {
        seen(cutCode(Number(year), "A"));
        seen(cutCode(Number(year), "B"));
      }
    }
  }
  return Number.isFinite(first) ? { first, last } : null;
}

/**
 * Cobertura del informe: va hasta donde llegan las cifras cargadas. Si el
 * periodo configurado es más amplio, aclara que lo que falta no es un cero.
 */
export function coverageText(period: { startYear: number; endYear: number } | undefined, report: Pick<Report, "indicators">): string | undefined {
  const span = reportedSpan(report);
  if (!span) return undefined;
  if (!period) return `Cifras reportadas de ${cutCodeLabel(span.first)} a ${cutCodeLabel(span.last)}.`;
  const covered = `El periodo del informe va de ${cutCodeLabel(span.first)} a ${cutCodeLabel(span.last)}.`;
  const complete = span.first <= cutCode(period.startYear, "A") && span.last >= cutCode(period.endYear, "B");
  return complete
    ? covered
    : `${covered} Lo que queda fuera aún no ha sido reportado: no significa cero y puede ser actualizado por las dependencias encargadas.`;
}
