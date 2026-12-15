/* =============================================================================
   Pilo presentaciones · el libro de cifras.

   Lo que debe hacer el código y no el modelo: leer cada indicador del informe, ordenarlo y
   calcular sus comparaciones (cambio frente al año anterior, avance frente a la meta). Pilo
   recibe esas cifras ya calculadas y las usa en titulares y lecturas («creció 77 %»); el
   verificador las acepta porque salen de los datos del informe, no de la memoria del modelo.
   Módulo puro, sin red ni base.
   ========================================================================== */

export interface EntradaCifra {
  id: string;
  seccion: string;
  dimension: string;
  nombre: string;
  unidad: string;
  /** Tal como lo escribe el informe («2.840», «7,8 %»). */
  valor: string;
  anterior: string;
  meta: string;
  estado: string;
  /** «+351» (diferencia con el año anterior), solo si ambos valores son números. */
  cambio: string;
  /** «+77 %» (cambio relativo); no se calcula si la unidad ya es un porcentaje o el anterior es 0. */
  cambio_pct: string;
  /** «27 %» del avance frente a la meta, tal como lo trae el informe o calculado de valor y meta. */
  avance_meta: string;
  nota: string;
}

export interface LibroCifras {
  cifras: EntradaCifra[];
  /** Todos los números escritos que el libro aporta (cambios, porcentajes, diferencias), para el verificador. */
  numeros: Set<string>;
}

/** Un número como lo escribe el informe en Colombia, o null si no es un número («—», «Sin meta»). */
export function leerNumero(t: unknown): number | null {
  if (typeof t === "number") return Number.isFinite(t) ? t : null;
  if (typeof t !== "string") return null;
  let x = t.replace(/[\s  $%]/g, "").replace(/^[−–]/, "-");
  if (!/^[-+]?\d[\d.,]*$/.test(x)) return null;
  if (/^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(x)) x = x.replace(/\./g, "").replace(",", ".");
  else if (/^[-+]?\d+,\d+$/.test(x)) x = x.replace(",", ".");
  else if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(x)) x = x.replace(/,/g, "");
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
}

const fmt = (n: number, dec = 1) => new Intl.NumberFormat("es-CO", { maximumFractionDigits: dec }).format(n);
const conSigno = (n: number, dec = 1) => (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n), dec);

/** Cambio absoluto y relativo entre el valor y el año anterior. */
export function comparar(valor: string, anterior: string, unidad: string): { cambio: string; cambio_pct: string } {
  const v = leerNumero(valor);
  const a = leerNumero(anterior);
  if (v === null || a === null) return { cambio: "", cambio_pct: "" };
  const dif = v - a;
  const esPorcentaje = /%/.test(valor) || /^%$|porcentaje/i.test(unidad);
  const cambio = dif === 0 ? "0" : conSigno(dif, 2);
  if (esPorcentaje || a === 0) return { cambio: esPorcentaje && dif !== 0 ? `${conSigno(dif, 1)} puntos` : cambio, cambio_pct: "" };
  const pct = (dif / Math.abs(a)) * 100;
  return { cambio, cambio_pct: `${conSigno(pct, 1)} %` };
}

interface FilaEntrada {
  etiqueta?: string;
  valor?: string;
  meta?: string;
  anterior?: string;
  estado?: string | null;
  avance?: number | null;
  unidad?: string;
  justificacion?: string;
  dimNombre?: string;
  dim?: string;
}

const vacio = (t: string | undefined) => !t || /^[—–-]+$/.test(t.trim());

/** El libro de cifras de un informe en la forma de `entradaLibro` (secciones → dimensiones → filas). Tolerante: lo que no reconoce, lo salta. */
export function construirLibro(informe: unknown, tope = 400): LibroCifras {
  const cifras: EntradaCifra[] = [];
  const numeros = new Set<string>();
  const secciones = (informe as { secciones?: unknown })?.secciones;
  if (!Array.isArray(secciones)) return { cifras, numeros };

  const poner = (f: FilaEntrada, seccion: string, dimension: string) => {
    if (cifras.length >= tope || !f || typeof f !== "object" || !f.etiqueta) return;
    const valor = vacio(f.valor) ? "" : String(f.valor);
    if (!valor) return;
    const unidad = f.unidad ?? "";
    const anterior = vacio(f.anterior) ? "" : String(f.anterior);
    const { cambio, cambio_pct } = comparar(valor, anterior, unidad);
    let avance_meta = "";
    if (typeof f.avance === "number" && Number.isFinite(f.avance)) avance_meta = `${fmt(f.avance * 100, 0)} %`;
    else {
      const v = leerNumero(valor);
      const m = leerNumero(f.meta);
      if (v !== null && m !== null && m > 0) avance_meta = `${fmt((v / m) * 100, 0)} %`;
    }
    const e: EntradaCifra = {
      id: `i${cifras.length + 1}`,
      seccion,
      dimension,
      nombre: String(f.etiqueta),
      unidad,
      valor,
      anterior,
      meta: vacio(f.meta) ? "" : String(f.meta),
      estado: f.estado ? String(f.estado) : "",
      cambio,
      cambio_pct,
      avance_meta,
      nota: (f.justificacion ?? "").trim(),
    };
    cifras.push(e);
    for (const t of [cambio, cambio_pct, avance_meta]) for (const n of t.match(/\d+(?:[.,]\d+)?/g) ?? []) numeros.add(n);
  };

  for (const s of secciones as { titulo?: string; dimensiones?: { titulo?: string; filas?: FilaEntrada[] }[]; otros?: FilaEntrada[]; matriz?: FilaEntrada[] }[]) {
    const seccion = String(s?.titulo ?? "");
    for (const d of s?.dimensiones ?? []) for (const f of d?.filas ?? []) poner(f, seccion, String(d?.titulo ?? ""));
    for (const f of s?.otros ?? []) poner(f, seccion, "");
  }
  return { cifras, numeros };
}

/**
 * El libro como texto para Pilo, de lo más útil a lo menos si hay que cortar: primero lo que tiene comparación o
 * estado, luego el resto. `presupuesto` en caracteres.
 */
export function textoDelLibro(libro: LibroCifras, presupuesto = 12_000): { texto: string; total: number; incluidas: number } {
  const peso = (e: EntradaCifra) => (e.cambio_pct ? 0 : e.estado || e.avance_meta ? 1 : e.anterior ? 2 : 3);
  const orden = [...libro.cifras].sort((a, b) => peso(a) - peso(b) || Number(a.id.slice(1)) - Number(b.id.slice(1)));
  const lineas: string[] = [];
  let largo = 0;
  for (const e of orden) {
    const partes = [
      `${e.id} · ${[e.seccion, e.dimension].filter(Boolean).join(" › ")} · ${e.nombre}`,
      `valor ${e.valor}${e.unidad ? ` ${e.unidad}` : ""}`,
      e.anterior ? `año anterior ${e.anterior}` : "",
      e.meta ? `meta ${e.meta}` : "",
      e.estado ? `estado ${e.estado}` : "",
      e.cambio ? `cambio ${e.cambio}${e.cambio_pct ? ` (${e.cambio_pct})` : ""}` : "",
      e.avance_meta ? `avance frente a la meta ${e.avance_meta}` : "",
      e.nota ? `nota de la unidad: ${e.nota.slice(0, 160)}` : "",
    ].filter(Boolean);
    const linea = partes.join(" | ");
    if (largo + linea.length + 1 > presupuesto) break;
    lineas.push(linea);
    largo += linea.length + 1;
  }
  return { texto: lineas.join("\n"), total: libro.cifras.length, incluidas: lineas.length };
}
