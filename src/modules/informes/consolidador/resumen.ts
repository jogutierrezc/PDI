/* =============================================================================
   Consolidador de la Rectoría · lo que Pilo alcanza a leer (puro, sin IA).

   Con miles de fichas no cabe todo en una lectura. Cada oficina aporta por
   turnos lo más relevante (su balance, logros, retos y las cifras que más se
   apartan de la meta) hasta llenar el cupo. Ninguna ficha se reescribe.
   ========================================================================== */

import type { Ficha, TipoFicha } from "./fichas";

/** Caracteres de fichas para planear o redactar: caben holgados y no demoran de más. */
export const TOPE_LECTURA = 120_000;
/** El revisor repite las cifras en cada tanda: con más de una tanda no terminaría. */
export const TOPE_REVISION = 33_000;

const peso = (f: Ficha) => f.texto.length + f.oficina.length + f.seccion.length + 24;

/** Cuánto se aparta una cifra de su meta (o de su año anterior), de 0 a 1. */
function relevancia(f: Ficha): number {
  const c = f.cifra;
  if (!c || c.actual === null) return 0;
  if (c.meta) return Math.min(1, Math.abs(c.mayorMejor || !c.actual ? c.actual / c.meta - 1 : c.meta / c.actual - 1));
  if (c.anterior !== null) return Math.min(1, Math.abs(c.actual - c.anterior) / Math.max(Math.abs(c.anterior), 1)) / 2;
  return 0;
}

const TURNO: TipoFicha[] = ["logro", "reto", "cifra", "cifra", "accion", "cifra", "texto", "evidencia"];

/** Las fichas de una oficina, de la más a la menos necesaria. */
function cola(fichas: Ficha[]): Ficha[] {
  const balance = fichas.filter((f) => f.seccion === "Balance");
  const resto = fichas.filter((f) => f.seccion !== "Balance");
  const porTipo = new Map<TipoFicha, Ficha[]>();
  for (const t of new Set(TURNO)) porTipo.set(t, resto.filter((f) => f.tipo === t));
  porTipo.get("cifra")!.sort((a, b) => relevancia(b) - relevancia(a));
  const out = [...balance];
  while (out.length < fichas.length) for (const t of TURNO) out.push(...porTipo.get(t)!.splice(0, 1));
  return out;
}

export function resumir(fichas: Ficha[], tope = TOPE_LECTURA): Ficha[] {
  if (fichas.reduce((s, f) => s + peso(f), 0) <= tope) return fichas;
  const colas = [...new Set(fichas.map((f) => f.origen))].map((o) => cola(fichas.filter((f) => f.origen === o)));
  const dentro = new Set<string>();
  let largo = 0;
  for (let i = 0; colas.some((c) => i < c.length); i++) {
    for (const c of colas) {
      const f = c[i];
      if (!f || largo + peso(f) > tope) continue;
      dentro.add(f.id);
      largo += peso(f);
    }
  }
  return fichas.filter((f) => dentro.has(f.id));
}
