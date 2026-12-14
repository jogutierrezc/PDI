/* =============================================================================
   Vista Carta y PDF · un indicador reportado por sede se nombra una sola vez.

   «… ejecutados a nivel nacional», «… ejecutados Bucaramanga» y «… ejecutados
   Cúcuta» son el mismo indicador: salen como un grupo con una fila por sede.
   Solo se agrupa cuando hay dos filas o más; una sola conserva su nombre
   escrito, tal cual.
   ========================================================================== */

const SEDES = ["Total nacional", "Bucaramanga", "Cúcuta", "Valledupar"] as const;

const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[\s.,;:-]+/g, " ").trim();

/** El nombre sin la sede y la sede que traía, o null si no nombra una sola. */
export function separarSede(etiqueta: string): { nombre: string; sede: string } | null {
  const limpio = etiqueta.trim().replace(/\.+$/, "");
  const campus = [...limpio.matchAll(/bucaramanga|c[uú]c[uú]ta|valledupar/gi)];
  let m: RegExpMatchArray | null = null;
  let sede = "";
  if (campus.length === 1) {
    m = limpio.match(/\s*[-–]?\s*(?:nacional\s*[-–]\s*)?(bucaramanga|c[uú]c[uú]ta|valledupar)(?=\s*,|\s*$)/i);
    if (m) sede = SEDES.find((s) => sinTildes(s) === sinTildes(m![1])) ?? "";
  } else if (!campus.length) {
    m = limpio.match(/\s+a\s+nivel\s+nacional/i);
    if (m) sede = "Total nacional";
  }
  if (!m || !sede || m.index === undefined) return null;
  return { nombre: (limpio.slice(0, m.index) + limpio.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim(), sede };
}

export interface GrupoSede<T> {
  /** El nombre común; null en una fila suelta. */
  nombre: string | null;
  filas: { fila: T; sede: string }[];
}

export function agruparPorSede<T extends { etiqueta: string; unidad?: string }>(filas: readonly T[]): GrupoSede<T>[] {
  const partes = filas.map((fila) => {
    const p = separarSede(fila.etiqueta);
    return { fila, p, clave: p ? `${sinTildes(p.nombre)}|${fila.unidad ?? ""}` : "" };
  });
  const cuantas = new Map<string, number>();
  for (const x of partes) if (x.clave) cuantas.set(x.clave, (cuantas.get(x.clave) ?? 0) + 1);
  const grupos = new Map<string, GrupoSede<T>>();
  const salida: GrupoSede<T>[] = [];
  for (const { fila, p, clave } of partes) {
    if (!p || (cuantas.get(clave) ?? 0) < 2) {
      salida.push({ nombre: null, filas: [{ fila, sede: "" }] });
      continue;
    }
    let g = grupos.get(clave);
    if (!g) {
      g = { nombre: p.nombre, filas: [] };
      grupos.set(clave, g);
      salida.push(g);
    }
    g.filas.push({ fila, sede: p.sede });
  }
  const orden = (s: string) => SEDES.indexOf(s as (typeof SEDES)[number]);
  for (const g of grupos.values()) g.filas.sort((a, b) => orden(a.sede) - orden(b.sede));
  return salida;
}
