/* =============================================================================
   Consolidador de la Rectoría · indexar los informes (puro, sin IA).

   Cada informe se desarma en fichas numeradas (cifra, logro, acción, reto,
   evidencia, texto) que conservan su oficina y su sección. Lo escrito se copia
   tal cual: ninguna cifra cambia. Aquí también salen las cuentas (frente a la
   meta y al año anterior) y las revisiones que no necesitan a Pilo.
   ========================================================================== */

import { plantillaDe } from "../plantillas";
import type { Fuente } from "./logica";

export type TipoFicha = "cifra" | "logro" | "accion" | "reto" | "evidencia" | "texto";

export const NOMBRE_TIPO: Record<TipoFicha, string> = {
  cifra: "Cifra",
  logro: "Logro",
  accion: "Acción",
  reto: "Reto u oportunidad",
  evidencia: "Evidencia",
  texto: "Texto",
};

export interface DatoCifra {
  nombre: string;
  unidad: string;
  actual: number | null;
  anterior: number | null;
  meta: number | null;
  mayorMejor: boolean;
}

export interface Ficha {
  /** F1, F2…: estable mientras los informes no cambien. */
  id: string;
  tipo: TipoFicha;
  origen: string;
  oficina: string;
  seccion: string;
  /** La clave de la sección («s4»); vacía en cifras sueltas y anexos. */
  clave: string;
  texto: string;
  cifra?: DatoCifra;
}

const limpio = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
const numero = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const n = (v: number) => v.toLocaleString("es-CO", { maximumFractionDigits: 2 });
const con = (v: number, unidad: string) => (unidad.trim() ? `${n(v)} ${unidad.trim()}` : n(v));

/** La cifra con sus cuentas hechas, para que Pilo no tenga que calcular nada. */
export function leerCifra(c: DatoCifra): string {
  if (c.actual === null) return `${c.nombre}: sin cifra actual`;
  const partes = [`${c.nombre}: ${con(c.actual, c.unidad)}`];
  if (c.meta !== null) {
    const cumple = c.mayorMejor ? c.actual >= c.meta : c.actual <= c.meta;
    partes.push(`meta ${con(c.meta, c.unidad)} (${cumple ? "cumplida" : `no cumplida, diferencia ${con(Math.abs(c.meta - c.actual), c.unidad)}`})`);
  }
  if (c.anterior !== null) {
    const d = c.actual - c.anterior;
    partes.push(`año anterior ${con(c.anterior, c.unidad)} (${d === 0 ? "igual" : `${d > 0 ? "subió" : "bajó"} ${con(Math.abs(d), c.unidad)}`})`);
  }
  return partes.join("; ");
}

type Nueva = Omit<Ficha, "id" | "origen" | "oficina">;

function fichasDe(f: Fuente): Nueva[] {
  const secciones = plantillaDe(f.plantilla).secciones;
  const out: Nueva[] = [];
  for (const s of f.secciones) {
    const def = secciones.find((x) => x.clave === s.clave);
    const seccion = def?.titulo ?? s.clave;
    const c = s.contenido ?? {};
    const mete = (tipo: TipoFicha, texto: string, cifra?: DatoCifra) => {
      if (texto) out.push({ tipo, texto, seccion, clave: s.clave, ...(cifra ? { cifra } : {}) });
    };
    const parrafos = (t: unknown, tipo: TipoFicha = "texto") => {
      if (typeof t === "string") for (const p of t.split(/\n\s*\n/)) mete(tipo, limpio(p));
    };
    const cifra = (d: DatoCifra, nota = "") => mete("cifra", `${leerCifra(d)}${nota ? `. Explicación: ${nota}` : ""}`, d);

    parrafos(c.texto);
    for (const a of c.alineacion ?? []) {
      parrafos(a.aporte, "accion");
      for (const x of a.acciones ?? []) mete("accion", [limpio(x.titulo), limpio(x.descripcion)].filter(Boolean).join(": "));
    }
    for (const m of c.metas ?? []) {
      if (limpio(m.meta)) cifra({ nombre: limpio(m.meta), unidad: "", actual: numero(m.alcanzado), anterior: null, meta: numero(m.programado), mayorMejor: true });
    }
    for (const a of c.plan?.acciones ?? []) {
      mete("accion", [limpio(a.accion), a.meta && `meta: ${limpio(a.meta)}`, a.estado_inicial && `estado: ${a.estado_inicial}`, a.fecha_limite && `fecha: ${a.fecha_limite}`].filter(Boolean).join("; "));
    }
    for (const i of c.indicadores ?? []) {
      if (!limpio(i.nombre)) continue;
      if (i.tipo === "accion") {
        mete("accion", [limpio(i.nombre), limpio(i.descripcion), i.avance_texto && `Lo hecho: ${limpio(i.avance_texto)}`, i.finalizacion && `Termina: ${limpio(i.finalizacion)}`, i.proyeccion_texto && `Proyección: ${limpio(i.proyeccion_texto)}`].filter(Boolean).join(". "));
      } else {
        cifra({ nombre: limpio(i.nombre), unidad: limpio(i.unidad), actual: numero(i.actual), anterior: numero(i.anterior), meta: numero(i.meta), mayorMejor: i.mayorMejor !== false }, limpio(i.nota));
      }
    }
    for (const t of Object.values(c.observaciones ?? {})) parrafos(t);
    for (const fila of c.filas ?? []) {
      mete("reto", fila.map((v, i) => (limpio(v) ? `${def?.columnas?.[i] ?? `Dato ${i + 1}`}: ${limpio(v)}` : "")).filter(Boolean).join(" · "));
    }
    for (const l of c.logros ?? []) mete("logro", [limpio(l.titulo), limpio(l.resultado)].filter(Boolean).join(": "));
    for (const b of c.bloques ?? []) {
      if (b.tipo === "texto") parrafos(b.texto);
      if (b.tipo === "tabla") for (const fila of b.filas) mete("texto", `${limpio(b.titulo) || "Tabla"} · ${fila.map((v, i) => `${b.encabezados[i] ?? ""}: ${limpio(v)}`).join(" · ")}`);
    }
  }
  for (const c of f.cifras) {
    const nombre = limpio(c.etiqueta) || c.clave;
    const d: DatoCifra = { nombre, unidad: limpio(c.unidad), actual: numero(c.valor), anterior: numero(c.anterior), meta: numero(c.meta), mayorMejor: true };
    out.push({ tipo: "cifra", texto: `${leerCifra(d)}${c.fuente ? ` (fuente: ${c.fuente})` : ""}`, seccion: secciones.find((x) => x.clave === c.seccion)?.titulo ?? "Cifras del informe", clave: c.seccion ?? "", cifra: d });
  }
  for (const a of f.anexos) {
    out.push({ tipo: "evidencia", texto: `Anexo ${a.n}: ${[limpio(a.nombre), limpio(a.descripcion)].filter(Boolean).join(". ")}`, seccion: "Evidencias", clave: "" });
  }
  return out;
}

/** Cuántas cifras con meta cumple la oficina: el conteo lo hace el código, sobre todas. */
function balance(fichas: Nueva[]): Nueva[] {
  const conMeta = fichas.flatMap((f) => (f.cifra && f.cifra.actual !== null && f.cifra.meta !== null ? [f.cifra] : []));
  if (conMeta.length < 5) return [];
  const si = conMeta.filter((c) => (c.mayorMejor ? c.actual! >= c.meta! : c.actual! <= c.meta!)).length;
  return [{ tipo: "texto", seccion: "Balance", clave: "", texto: `Balance de sus cifras: de ${n(conMeta.length)} con meta, ${n(si)} la cumplen y ${n(conMeta.length - si)} no la cumplen.` }];
}

export function indexar(fuentes: Fuente[]): Ficha[] {
  let k = 0;
  return fuentes.flatMap((f) => {
    const propias = fichasDe(f);
    return [...balance(propias), ...propias].map((x) => ({ ...x, id: `F${++k}`, origen: f.instancia_id, oficina: f.nombre }));
  });
}

/** Qué parte del informe ya está escrita (0 a 100). Los anexos se arman solos y no cuentan. */
export function porcentajeEscrito(f: Fuente): number {
  const secciones = plantillaDe(f.plantilla).secciones.filter((s) => s.tipo !== "anexos");
  if (!secciones.length) return 0;
  const fichas = fichasDe(f);
  const escritas = secciones.filter((s) => {
    if (s.tipo === "evid") return f.anexos.length > 0;
    if (fichas.some((x) => x.clave === s.clave)) return true;
    return s.tipo === "pdi" && Boolean(f.secciones.find((x) => x.clave === s.clave)?.contenido?.pilares?.length);
  });
  return Math.round((escritas.length / secciones.length) * 100);
}

/** Todo informe con algo escrito entra, enviado o por enviar; el que no está aprobado se presenta como preliminar. */
export const sePuedeUsar = (f: Fuente) => fichasDe(f).length > 0;

export interface Hallazgo {
  tipo: "contradiccion" | "sin_respaldo" | "incompleto";
  fichas: string[];
  problema: string;
}

export const NOMBRE_HALLAZGO: Record<Hallazgo["tipo"], string> = { contradiccion: "No coincide", sin_respaldo: "Sin respaldo", incompleto: "Falta un dato" };

const igualar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Lo que se puede comprobar sin IA: el mismo indicador con valores distintos, y cifras sin valor. */
export function revisarConCodigo(fichas: Ficha[]): Hallazgo[] {
  const out: Hallazgo[] = [];
  const porNombre = new Map<string, Ficha[]>();
  for (const f of fichas) {
    if (!f.cifra) continue;
    if (f.cifra.actual === null) out.push({ tipo: "incompleto", fichas: [f.id], problema: `${f.oficina} no puso la cifra actual de «${f.cifra.nombre}».` });
    else porNombre.set(igualar(f.cifra.nombre), [...(porNombre.get(igualar(f.cifra.nombre)) ?? []), f]);
  }
  for (const grupo of porNombre.values()) {
    if (new Set(grupo.map((f) => f.cifra!.actual)).size < 2) continue;
    out.push({
      tipo: "contradiccion",
      fichas: grupo.map((f) => f.id),
      problema: `«${grupo[0].cifra!.nombre}» tiene valores distintos: ${grupo.map((f) => `${f.oficina} dice ${con(f.cifra!.actual as number, f.cifra!.unidad)}`).join("; ")}.`,
    });
  }
  return out;
}

/** Los números del texto que no aparecen en ninguna ficha usada (los años no cuentan). */
export function cifrasSinFicha(texto: string, fichas: Ficha[]): string[] {
  const numeros = (t: string) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => x.replace(/\.(?=\d{3}\b)/g, ""));
  const hay = new Set(fichas.flatMap((f) => numeros(f.texto)));
  return [...new Set(numeros(texto))].filter((x) => !hay.has(x) && !/^20\d\d$/.test(x));
}
