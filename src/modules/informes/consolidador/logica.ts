/* =============================================================================
   Consolidador de la Rectoría · lógica pura (sin React ni Supabase).

   Lo que entrega la base (0311), el pedido a Pilo con las fichas elegidas y el
   paso del texto al informe. Nada se inventa ni se suma solo: las cifras son
   las que escribió cada oficina.
   ========================================================================== */

import { plantillaDe } from "../plantillas";
import type { ContenidoSeccion, SeccionDef } from "../types";
import { NOMBRE_TIPO, type Ficha, type Hallazgo } from "./fichas";

export type NivelConsolidador = "campus" | "general";

export interface CifraFuente {
  clave: string;
  etiqueta: string;
  unidad: string;
  seccion: string | null;
  fuente: string;
  valor: number | null;
  anterior: number | null;
  meta: number | null;
}

export interface Fuente {
  instancia_id: string;
  unit_id: string;
  nombre: string;
  tipo: "vicerrectoria" | "oficina";
  campus: string;
  plantilla: string;
  estado: "draft" | "sent" | "ok" | "back";
  aprobado_en: string | null;
  secciones: { clave: string; contenido: ContenidoSeccion | null }[];
  cifras: CifraFuente[];
  anexos: { n: number; nombre: string; descripcion: string }[];
}

export interface Paquete {
  nivel: NivelConsolidador;
  unidad: string;
  fuentes: Fuente[];
  /** Oficinas que deberían alimentar el informe y no lo han abierto en el ciclo (0314). */
  sin_informe?: string[];
}

/** La función de borde recorta cada lectura a 40.000 caracteres: un informe largo va en varias, sin perder fichas. */
export function enTrozos(lineas: string[], tope = 40_000): string[] {
  const out: string[] = [];
  for (const x of lineas) {
    const ultimo = out.length - 1;
    if (ultimo >= 0 && out[ultimo].length + x.length < tope) out[ultimo] += `\n${x}`;
    else out.push(x.slice(0, tope));
  }
  return out;
}

/** Las secciones que Pilo redacta: las de texto, las que consolidan por función y la síntesis rectoral. */
export const seccionesDePilo = (plantilla: string): SeccionDef[] => plantillaDe(plantilla).secciones.filter((s) => s.tipo === "narr" || s.consolida || (plantilla === "D" && s.tipo === "matriz"));

/**
 * Lo que no entra a la redacción hasta que se resuelva. No basta con pedirle a Pilo que no lo afirme: lo repite.
 * Si un texto choca con una cifra, queda la cifra y sale el texto; si chocan dos cifras, salen ambas hasta que
 * alguien elija; un resultado sin respaldo sale.
 */
export function enDuda(fichas: Ficha[], hallazgos: Hallazgo[]): Set<string> {
  const tipo = new Map(fichas.map((f) => [f.id, f.tipo]));
  return new Set(
    hallazgos.flatMap((h) => {
      const presentes = h.fichas.filter((id) => tipo.has(id));
      if (h.tipo === "incompleto" || (h.tipo === "contradiccion" && presentes.length < 2)) return [];
      const textos = presentes.filter((id) => tipo.get(id) !== "cifra");
      return h.tipo === "contradiccion" && textos.length ? textos : presentes;
    }),
  );
}

export function datosParaPilo(p: Paquete, anio: number, plantilla: string, def: SeccionDef, todas: Ficha[], hallazgos: Hallazgo[] = []) {
  const fuera = enDuda(todas, hallazgos);
  const fichas = todas.filter((f) => !fuera.has(f.id));
  const dentro = p.fuentes.filter((f) => fichas.some((x) => x.origen === f.instancia_id));
  return {
    unidad: p.unidad,
    anio,
    plantilla,
    seccion: { clave: def.clave, titulo: def.titulo, tipo: def.tipo, funciones: def.dims ?? [], extension: def.extension },
    origenes: dentro.map((f) => ({ id: f.instancia_id, nombre: f.nombre, tipo: f.tipo, campus: f.campus, aprobado_en: f.aprobado_en ?? "" })),
    cifras: [],
    indice: dentro.flatMap((f) =>
      enTrozos(fichas.filter((x) => x.origen === f.instancia_id).map((x) => `[${x.id}] ${NOMBRE_TIPO[x.tipo]} · ${x.seccion}: ${x.texto}`)).map((texto) => ({ origen: f.instancia_id, texto })),
    ),
    pendientes: dentro.filter((f) => f.estado !== "ok").map((f) => `${f.nombre}: información preliminar, informe sin aprobar`),
  };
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
