/* =============================================================================
   Consolidador de rectorías · lógica pura (sin React ni Supabase).

   Recibe las fuentes que entrega la base (0309), consolida las cifras del
   catálogo con su procedencia, arma el índice literal que lee Pilo y prepara
   el texto que pasa al informe. Nada se inventa: si una fuente no entregó un
   dato, no hay total.
   ========================================================================== */

import { CIFRAS, plantillaDe } from "../plantillas";
import type { ContenidoSeccion, SeccionDef } from "../types";

export type NivelConsolidador = "campus" | "general";

export interface CifraFuente {
  clave: string;
  etiqueta: string;
  unidad: string;
  fuente_tipo: string;
  fuente: string;
  valor: number | null;
}

export interface Fuente {
  instancia_id: string;
  unit_id: string;
  nombre: string;
  tipo: "vicerrectoria" | "programa" | "oficina" | "campus" | "sede";
  campus: string;
  plantilla: string;
  estado: "draft" | "sent" | "ok" | "back";
  aprobado_en: string | null;
  secciones: { clave: string; contenido: ContenidoSeccion | null }[];
  cifras: CifraFuente[];
}

export interface Paquete {
  nivel: NivelConsolidador;
  unidad: string;
  fuentes: Fuente[];
}

export interface Aporte {
  origen: string;
  nombre: string;
  valor: number | null;
  fuente: string;
}

/** Qué cifra vale cuando varias fuentes traen el mismo dato automático. */
export type Eleccion = "suma" | "unico";

export interface CifraConsolidada {
  clave: string;
  nombre: string;
  funcion: string;
  unidad: string;
  regla: "suma" | "promedio";
  aportes: Aporte[];
  suma: number | null;
  /** El valor que dos o más fuentes repiten desde la misma fuente automática. */
  repetido: number | null;
  conflicto: boolean;
  /** null: falta un dato o falta elegir. */
  valor: number | null;
  estado: "cuadra" | "parcial" | "conflicto";
}

export const aprobadas = (fuentes: Fuente[]) => fuentes.filter((f) => f.estado === "ok");

/** ¿La unidad ya escribió o cargó algo? */
export const tieneContenido = (f: Fuente) => f.cifras.length > 0 || f.secciones.length > 0;

/** Lo que entra al consolidado: lo aprobado y, en la vista previa, también lo que va en borrador o en revisión. */
export const queEntran = (fuentes: Fuente[], previa = false) => fuentes.filter((f) => f.estado === "ok" || (previa && tieneContenido(f)));

const redondear = (n: number) => Math.round(n * 100) / 100;

/** Porcentajes y promedios no se suman. */
const reglaDe = (clave: string, unidad: string): "suma" | "promedio" => (unidad.includes("%") || clave === "tyt" || clave === "eval" ? "promedio" : "suma");

export function consolidarCifras(fuentes: Fuente[], elecciones: Record<string, Eleccion> = {}, previa = false): CifraConsolidada[] {
  const salida: CifraConsolidada[] = [];
  for (const def of CIFRAS) {
    const crudos = queEntran(fuentes, previa).flatMap((f) =>
      f.cifras.filter((c) => c.clave === def.clave).map((c) => ({ f, c, valor: c.valor === null ? null : Number(c.valor) })),
    );
    if (!crudos.length) continue;
    const regla = reglaDe(def.clave, def.unidad);
    const aportes: Aporte[] = crudos.map(({ f, c, valor }) => ({ origen: f.instancia_id, nombre: f.nombre, valor, fuente: c.fuente }));
    const completo = aportes.every((a) => a.valor !== null);
    const total = completo ? aportes.reduce((s, a) => s + (a.valor as number), 0) : null;
    const suma = total === null ? null : redondear(regla === "suma" ? total : total / aportes.length);

    // Dos unidades que leen la misma cifra institucional no se suman sin preguntar.
    let repetido: number | null = null;
    if (regla === "suma") {
      const vistos = new Set<string>();
      for (const { c, valor } of crudos) {
        if (valor === null || !valor || (c.fuente_tipo !== "auto" && c.fuente_tipo !== "pdi")) continue;
        const llave = `${c.fuente}|${valor}`;
        if (vistos.has(llave)) repetido = valor;
        vistos.add(llave);
      }
    }
    const elegida = elecciones[def.clave];
    const conflicto = completo && repetido !== null && !elegida;
    const valor = !completo || conflicto ? null : repetido !== null && elegida === "unico" ? repetido : suma;
    salida.push({
      clave: def.clave,
      nombre: def.etiqueta,
      funcion: def.dim,
      unidad: def.unidad.trim(),
      regla,
      aportes,
      suma,
      repetido,
      conflicto,
      valor,
      estado: !completo ? "parcial" : conflicto ? "conflicto" : "cuadra",
    });
  }
  return salida;
}

export function formatear(valor: number | null, unidad = ""): string {
  if (valor === null) return "sin dato";
  const n = valor.toLocaleString("es-CO", { maximumFractionDigits: 2 });
  return unidad ? `${n} ${unidad}` : n;
}

/* ---------- Índice literal de cada fuente ------------------------------------- */

const OMITIR = new Set(["id", "borrador_pilo", "drive", "archivoId", "anexo", "pilar", "pilares", "criterios_reporta", "traido_en"]);

function lineas(valor: unknown, rotulo: string, salida: string[]): void {
  if (typeof valor === "string") {
    const t = valor.replace(/\s+/g, " ").trim();
    if (t) salida.push(rotulo ? `${rotulo}: ${t}` : t);
  } else if (typeof valor === "number") {
    salida.push(`${rotulo}: ${valor.toLocaleString("es-CO")}`);
  } else if (Array.isArray(valor)) {
    // Una fila de tabla va en una sola línea.
    if (valor.every((x) => typeof x === "string")) {
      const fila = valor.filter((x) => x.trim()).join(" | ");
      if (fila) salida.push(`- ${fila}`);
    } else for (const x of valor) lineas(x, rotulo, salida);
  } else if (valor && typeof valor === "object") {
    for (const [k, v] of Object.entries(valor)) if (!OMITIR.has(k)) lineas(v, k, salida);
  }
}

/** Lo que dijo la fuente, sección por sección, sin resumir. Sus [[claves]] quedan con su valor. */
export function indiceDe(f: Fuente): string {
  const titulos = new Map(plantillaDe(f.plantilla).secciones.map((s) => [s.clave, s.titulo]));
  const porClave = new Map(f.cifras.map((c) => [c.clave.toLowerCase(), formatear(c.valor === null ? null : Number(c.valor), c.unidad.trim())]));
  const bloques: string[] = [];
  for (const s of f.secciones) {
    const cuerpo: string[] = [];
    lineas(s.contenido, "", cuerpo);
    if (cuerpo.length) bloques.push(`SECCIÓN «${titulos.get(s.clave) ?? s.clave}»\n${cuerpo.join("\n")}`);
  }
  if (f.cifras.length) bloques.push(`CIFRAS DEL INFORME\n${f.cifras.map((c) => `- ${c.etiqueta || c.clave}: ${porClave.get(c.clave.toLowerCase())}`).join("\n")}`);
  return bloques.join("\n\n").replace(/\[\[\s*([A-Za-z0-9_-]+)\s*\]\]/g, (todo, k: string) => porClave.get(k.toLowerCase()) ?? todo);
}

/* ---------- Pedido a Pilo y paso al informe ----------------------------------- */

/** Las secciones que Pilo redacta: las de texto y las que consolidan por función. */
export const seccionesDePilo = (plantilla: string): SeccionDef[] => plantillaDe(plantilla).secciones.filter((s) => s.tipo === "narr" || s.consolida);

export function datosParaPilo(p: Paquete, anio: number, plantilla: string, def: SeccionDef, cifras: CifraConsolidada[], previa = false) {
  const dentro = queEntran(p.fuentes, previa);
  return {
    unidad: p.unidad,
    anio,
    plantilla,
    seccion: { clave: def.clave, titulo: def.titulo, tipo: def.tipo, funciones: def.dims ?? [], extension: def.extension },
    origenes: dentro.map((f) => ({ id: f.instancia_id, nombre: f.nombre, tipo: f.tipo, campus: f.campus, aprobado_en: f.aprobado_en ?? "" })),
    cifras: cifras.map((c) => ({
      clave: c.clave,
      nombre: c.nombre,
      funcion: c.funcion,
      unidad: c.unidad,
      regla: c.regla,
      valor: c.valor,
      conflicto: c.conflicto,
      aportes: c.aportes.map((a) => ({ origen: a.origen, valor: a.valor })),
    })),
    indice: dentro.map((f) => ({ origen: f.instancia_id, texto: indiceDe(f).slice(0, 40_000) })).filter((i) => i.texto),
    pendientes: [
      ...dentro.filter((f) => f.estado !== "ok").map((f) => `${f.nombre}: información preliminar, informe sin aprobar`),
      ...p.fuentes.filter((f) => !dentro.includes(f)).map((f) => `${f.nombre}: sin entregar`),
    ],
  };
}

/** El borrador con las cifras consolidadas en el lugar de sus [[claves]]. */
export function textoFinal(texto: string, cifras: CifraConsolidada[]): string {
  const porClave = new Map(cifras.filter((c) => c.valor !== null).map((c) => [c.clave.toLowerCase(), formatear(c.valor, c.unidad)]));
  return texto.replace(/\[\[\s*([A-Za-z0-9_-]+)\s*\]\]/g, (todo, k: string) => porClave.get(k.toLowerCase()) ?? todo);
}

export type ModoPaso = "vacio" | "agregar" | "reemplazar";

/** El texto que queda en la sección; null si no hay que tocarla. */
export function fusionar(actual: string, nuevo: string, modo: ModoPaso): string | null {
  const a = actual.trim();
  const n = nuevo.trim();
  if (!n) return null;
  if (!a || modo === "reemplazar") return n;
  return modo === "agregar" ? `${a}\n\n${n}` : null;
}
