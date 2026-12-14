/* =============================================================================
   Informes Institucionales · cifras vivas, sin React ni Supabase.

   Una cifra con fuente automática (UDES en Cifras, PDI, aportes) se lee en
   vivo mientras el informe está en borrador o devuelto. Si cambió desde que
   la unidad la revisó (`visto`), el editor avisa «cambió de X a Y». Enviado o
   aprobado, manda la foto (`foto_valor`). Las fuentes propias (excel, manual,
   url) guardan su valor y exigen nombre de fuente.

   El valor vivo lo calcula la base (`informe_cifras_vivas`, 0153) con la
   misma lectura que usa la foto al enviar; aquí solo se combina y se compara.
   ========================================================================== */

import { cifraDef } from "./plantillas";
import type { CifraRow, Condicion, EstadoInstancia, FuenteTipo, LecturaViva } from "./types";

export const ETIQUETA_FUENTE: Record<FuenteTipo, string> = {
  auto: "UDES en Cifras",
  pdi: "Indicador del PDI",
  aportes: "Aportes aprobados",
  excel: "Excel propio",
  manual: "Dato manual",
  url: "Documento o URL",
};

/** Las cifras conectadas a UDES en Cifras y al PDI no estaban funcionando (almacén en revisión): los programas
 *  reportan a mano. En falso se oculta «Conectar indicadores…» y el envío ya no exige justificarlas (0296).
 *  Para reactivarlas: poner en true y restituir los tres controles de la 0279 en informe_validar_envio. */
export const CIFRAS_VIVAS_ACTIVAS = false;

export const esViva = (t: FuenteTipo) => t === "auto" || t === "pdi" || t === "aportes";
export const esPropia = (t: FuenteTipo) => !esViva(t);
/** Enviado o aprobado: las cifras son la foto. */
export const congelado = (estado: EstadoInstancia | null | undefined) => estado === "sent" || estado === "ok";

/** La cifra como la reportó la unidad: hasta dos decimales (no se redondea a uno) y la unidad separada por un
 *  espacio duro, para que nunca quede pegada («12 estudiantes», «85,5 %») ni se parta en dos renglones.
 *  El «$» va delante, como se escribe en Colombia. */
export function formatoCifra(v: number | null | undefined, unidad = ""): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const n = v.toLocaleString("es-CO", { maximumFractionDigits: 2 });
  const u = unidad.trim();
  if (!u) return n;
  return u === "$" ? `$\u00A0${n}` : `${n}\u00A0${u}`;
}

export type Semaforo = "ok" | "mid" | "bad";
export const ETIQUETA_SEMAFORO: Record<Semaforo, string> = { ok: "Cumplida", mid: "En camino", bad: "Rezagada" };

/** Cumplimiento frente a la meta: 100 % o más, cumplida; 90 % o más, en camino. */
export function semaforo(valor: number | null, meta: number | null, mayorMejor = true): Semaforo | null {
  if (valor === null || meta === null || !Number.isFinite(valor) || !Number.isFinite(meta)) return null;
  if (mayorMejor ? meta === 0 : valor === 0) return "ok";
  const r = mayorMejor ? valor / meta : meta / valor;
  return r >= 1 ? "ok" : r >= 0.9 ? "mid" : "bad";
}

/** Variación con signo, calculada (nunca tecleada): «+75», «−0,8 pp». */
export function variacion(valor: number | null, anterior: number | null, unidad = ""): string | null {
  if (valor === null || anterior === null) return null;
  const d = Math.round((valor - anterior) * 100) / 100;
  const signo = d > 0 ? "+" : d < 0 ? "−" : "";
  return `${signo}${Math.abs(d).toLocaleString("es-CO")}${unidad.trim() === "%" ? "\u00A0pp" : ""}`;
}

/** Resultado de una meta a partir de programado y alcanzado. */
export function resultadoMeta(programado: number | null, alcanzado: number | null): "Superada" | "Cumplida" | "Parcial" | null {
  if (alcanzado === null || programado === null) return null;
  return alcanzado > programado ? "Superada" : alcanzado === programado ? "Cumplida" : "Parcial";
}

/* ---------- La cifra como la ve el editor ----------------------------------- */

export interface CifraVista {
  clave: string;
  etiqueta: string;
  unidad: string;
  mayorMejor: boolean;
  valor: number | null;
  anterior: number | null;
  meta: number | null;
  fuenteTipo: FuenteTipo;
  fuente: string;
  corte: string | null;
  viva: boolean;
  propia: boolean;
  congelada: boolean;
  /** Cambió desde que la unidad la revisó: de → a. */
  cambio: { de: number; a: number } | null;
  incluida: boolean;
  justificacion: string;
  condicion: Condicion;
}

/**
 * Junta la definición, lo guardado (`informe_cifras`) y la lectura viva.
 * `condicion` es lo que fijó Planeación para la plantilla; sin fila,
 * una cifra «justificar» o «sugerido» entra incluida.
 */
export function vistaCifra(
  clave: string,
  o: { fila?: CifraRow | null; viva?: LecturaViva | null; estado: EstadoInstancia; condicion?: Condicion },
): CifraVista {
  const def = cifraDef(clave);
  const fila = o.fila ?? null;
  const tipo: FuenteTipo = fila?.fuente_tipo ?? "auto";
  const frio = congelado(o.estado);
  const viva = esViva(tipo);
  const lectura = o.viva ?? null;
  const condicion = o.condicion ?? "sugerido";

  let valor: number | null;
  if (frio) valor = fila?.foto_valor ?? fila?.valor ?? null;
  else valor = viva ? (lectura?.valor ?? null) : (fila?.valor ?? null);

  const visto = fila?.visto ?? null;
  const cambio = !frio && viva && lectura?.valor != null && visto !== null && visto !== lectura.valor ? { de: visto, a: lectura.valor } : null;

  return {
    clave,
    etiqueta: fila?.etiqueta || def?.etiqueta || clave,
    unidad: fila?.unidad ?? def?.unidad ?? "",
    mayorMejor: def?.mayorMejor ?? fila?.consulta?.baja !== true,
    valor,
    anterior: fila?.anterior ?? null,
    meta: fila?.meta ?? null,
    fuenteTipo: tipo,
    fuente: frio ? fila?.foto_fuente || fila?.fuente_nombre || def?.fuente || "" : viva ? lectura?.fuente || fila?.fuente_nombre || def?.fuente || "" : fila?.fuente_nombre ?? "",
    corte: frio ? (fila?.foto_en ?? null) : viva ? (lectura?.corte ?? null) : null,
    viva: viva && !frio,
    propia: Boolean(fila?.propia) || esPropia(tipo),
    congelada: frio,
    cambio,
    incluida: condicion === "justificar" ? true : condicion === "no" ? false : (fila?.incluida ?? true),
    justificacion: fila?.justificacion ?? "",
    condicion,
  };
}

/** Número de una celda que puede venir como texto. */
export function aNumero(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** «2.840» → 2840; «7,8» → 7.8; «7.8» y «0.915» → decimales. */
export const numeroDe = (s: string): number | null => {
  const t = s.trim();
  if (!t) return null;
  // Sin coma, los puntos son de miles solo si agrupan de tres en tres («2.840»); uno suelto es decimal,
  // aunque traiga muchas cifras (Excel entrega «3284822993.8999996»).
  const miles = /^\D*[1-9]\d{0,2}(\.\d{3})+\D*$/.test(t);
  const x = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : miles || t.split(".").length > 2 ? t.replace(/\./g, "") : t;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
};
