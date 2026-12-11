/* =============================================================================
   Pilo consolidador · el pedido, validado (puro).

   Quién alimenta a quién (regla de la Universidad, no de este código):
     · Rectoría de campus (nivel «campus», plantilla C)  ← vicerrectorías, decanaturas/programas y oficinas
       asociadas a ella.
     · Rectoría General  (nivel «general», plantilla D)  ← las vicerrectorías, decanaturas y oficinas que le
       entregan, y las rectorías de campus (Bucaramanga entra como «sede»).
   ========================================================================== */

export const NIVELES = ["campus", "general"] as const;
export type NivelConsolidador = (typeof NIVELES)[number];
export const MOTORES = ["rapido", "astra"] as const;
export type Motor = (typeof MOTORES)[number];

/** Tipos de origen permitidos por nivel. */
export const ORIGENES_PERMITIDOS: Record<NivelConsolidador, readonly string[]> = {
  campus: ["vicerrectoria", "programa", "oficina"],
  general: ["vicerrectoria", "programa", "oficina", "campus", "sede"],
};

export const MAX_DATOS_BYTES = 2_000_000;
export const MAX_INSTRUCCION = 600;
export const MAX_ORDEN = 6000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface Origen {
  id: string;
  nombre: string;
  tipo: string;
  campus: string;
  aprobado_en: string;
}

export interface Cifra {
  clave: string;
  nombre: string;
  funcion: string;
  unidad: string;
  regla: "suma" | "promedio";
  valor: number | null;
  conflicto: boolean;
  /** Qué aportó cada origen (valor null = el origen no entregó el dato). */
  aportes: { origen: string; valor: number | null }[];
}

export interface DatosConsolidador {
  unidad: string;
  anio: number;
  plantilla: string;
  seccion: { clave: string; titulo: string; tipo: string; funciones: string[]; extension?: string };
  origenes: Origen[];
  cifras: Cifra[];
  /** Índice literal de cada origen (lectura hoja por hoja, sin resumir; lo arma el código, no la IA). */
  indice: { origen: string; texto: string }[];
  /** Lo que todavía no está aprobado (sin entregar o preliminar): se dice así, nunca se rellena. */
  pendientes: string[];
}

export interface PedidoConsolidador {
  instancia_id: string;
  nivel: NivelConsolidador;
  motor: Motor;
  /** true si el motor lo eligió la regla por defecto y no la persona. */
  motorAutomatico: boolean;
  instruccion?: string;
  /** El plan de la sección ya aprobado por la persona, como orden corta. */
  orden?: string;
  datos: DatosConsolidador;
}

export type Lectura = { ok: true; pedido: PedidoConsolidador } | { ok: false; error: string; code: string; status: number };
const mal = (error: string, code = "pedido", status = 400): Lectura => ({ ok: false, error, code, status });
const texto = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/**
 * Motor por defecto: el básico (rápido) para lo que ya viene calculado y solo hay que contar;
 * Astra (razona) cuando hay que sintetizar o contrastar: secciones narrativas, y todo en nivel «investigación»
 * o con cifras en conflicto.
 */
export function motorPorDefecto(d: Pick<DatosConsolidador, "seccion" | "cifras">, investigacion: boolean): Motor {
  if (investigacion) return "astra";
  if (d.seccion.tipo === "narr") return "astra";
  if (d.cifras.some((c) => c.conflicto)) return "astra";
  return "rapido";
}

export function leerPedido(cuerpo: unknown): Lectura {
  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) return mal("Cuerpo inválido.");
  const c = cuerpo as Record<string, unknown>;
  const id = String(c.instancia_id ?? "");
  if (!UUID.test(id)) return mal("Falta el informe (instancia_id).");
  if (!(NIVELES as readonly string[]).includes(String(c.nivel))) return mal("Nivel inválido: campus o general.");
  const nivel = c.nivel as NivelConsolidador;
  if (c.motor !== undefined && !(MOTORES as readonly string[]).includes(String(c.motor))) return mal("Motor inválido: rapido o astra.");
  let instruccion: string | undefined;
  if (c.instruccion !== undefined && c.instruccion !== null) {
    if (typeof c.instruccion !== "string") return mal("La instrucción debe ser texto.");
    instruccion = c.instruccion.replace(/\s+/g, " ").trim().slice(0, MAX_INSTRUCCION) || undefined;
  }
  const orden = texto(c.orden, MAX_ORDEN).trim() || undefined;
  const d = c.datos as Record<string, unknown> | undefined;
  if (!d || typeof d !== "object" || Array.isArray(d)) return mal("Faltan los datos consolidados.");
  const tam = new TextEncoder().encode(JSON.stringify(d)).length;
  if (tam > MAX_DATOS_BYTES) return mal(`Los datos pesan ${Math.round(tam / 1024)} KB y el tope es ${Math.round(MAX_DATOS_BYTES / 1000)} KB.`, "datos_grandes", 413);
  const s = d.seccion as Record<string, unknown> | undefined;
  if (!s || typeof s.titulo !== "string" || typeof s.clave !== "string") return mal("Falta la sección que se redacta.");

  const origenes: Origen[] = (Array.isArray(d.origenes) ? d.origenes : []).slice(0, 80).map((x) => {
    const o = x as Record<string, unknown>;
    return { id: texto(o.id, 60), nombre: texto(o.nombre, 160), tipo: texto(o.tipo, 20), campus: texto(o.campus, 60), aprobado_en: texto(o.aprobado_en, 40) };
  }).filter((o) => o.id && o.nombre);
  if (!origenes.length) return mal("No hay ningún informe que consolidar.", "sin_origenes", 422);
  const fuera = origenes.filter((o) => !ORIGENES_PERMITIDOS[nivel].includes(o.tipo));
  if (fuera.length) {
    return mal(`Origen no permitido: ${fuera.slice(0, 3).map((o) => `«${o.nombre}» (${o.tipo})`).join(", ")}. La rectoría de campus consolida vicerrectorías, decanaturas y oficinas; las rectorías de campus solo suben a la Rectoría General.`, "origen_no_permitido", 422);
  }
  const ids = new Set(origenes.map((o) => o.id));
  const cifras: Cifra[] = (Array.isArray(d.cifras) ? d.cifras : []).slice(0, 300).map((x) => {
    const i = x as Record<string, unknown>;
    return {
      clave: texto(i.clave, 60),
      nombre: texto(i.nombre, 200),
      funcion: texto(i.funcion, 20),
      unidad: texto(i.unidad, 20),
      regla: i.regla === "promedio" ? "promedio" : "suma",
      valor: num(i.valor),
      conflicto: i.conflicto === true,
      aportes: (Array.isArray(i.aportes) ? i.aportes : []).slice(0, 80).map((a) => {
        const q = a as Record<string, unknown>;
        return { origen: texto(q.origen, 60), valor: num(q.valor) };
      }).filter((a) => ids.has(a.origen)),
    } satisfies Cifra;
  }).filter((i) => /^[a-z0-9_]+$/i.test(i.clave) && i.nombre);
  const datos: DatosConsolidador = {
    unidad: texto(d.unidad, 200),
    anio: Number(d.anio) || new Date().getFullYear(),
    plantilla: texto(d.plantilla, 10),
    seccion: { clave: s.clave, titulo: s.titulo.slice(0, 200), tipo: texto(s.tipo, 20), funciones: (Array.isArray(s.funciones) ? s.funciones : []).slice(0, 8).map((f) => texto(f, 20)), extension: typeof s.extension === "string" ? s.extension.slice(0, 120) : undefined },
    origenes,
    cifras,
    indice: (Array.isArray(d.indice) ? d.indice : []).slice(0, 80).map((x) => {
      const a = x as Record<string, unknown>;
      return { origen: texto(a.origen, 60), texto: texto(a.texto, 40_000) };
    }).filter((a) => ids.has(a.origen) && a.texto),
    pendientes: (Array.isArray(d.pendientes) ? d.pendientes : []).slice(0, 40).map((p) => texto(p, 160)).filter(Boolean),
  };
  const motorAutomatico = c.motor === undefined;
  const motor: Motor = motorAutomatico ? motorPorDefecto(datos, c.investigacion === true) : (c.motor as Motor);
  return { ok: true, pedido: { instancia_id: id, nivel, motor, motorAutomatico, instruccion, orden, datos } };
}
