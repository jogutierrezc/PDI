/* =============================================================================
   Pilo presentaciones · el pedido, validado (puro).
   ========================================================================== */

import { esTono } from "./tonos.ts";
import type { Tono } from "./tonos.ts";

export const MAX_INFORME_BYTES = 300_000;
/** El pedido «armar» trae además las diapositivas redactadas. */
export const MAX_PEDIDO_BYTES = 900_000
export const MAX_ENFOQUE = 300;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface PedidoLeido {
  instancia_id: string;
  tono: Tono;
  duracion_min?: number;
  enfoque?: string;
  informe: unknown;
  /** Informe largo por fases: «plan», «seccion» (con `seccion`) o «armar» (con `secciones`). Sin fase: una sola llamada. */
  fase?: "plan" | "seccion" | "armar";
  seccion?: number;
  plan?: unknown;
  secciones?: { n: number; diapositivas: unknown[] }[];
  ajustes?: string[];
  pensamiento_s?: number;
  reintento?: boolean;
}

export type LecturaPedido = { ok: true; pedido: PedidoLeido } | { ok: false; error: string; code: string; status: number };

const mal = (error: string, code = "pedido", status = 400): LecturaPedido => ({ ok: false, error, code, status });

export function leerPedido(cuerpo: unknown): LecturaPedido {
  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) return mal("Cuerpo inválido.");
  const c = cuerpo as Record<string, unknown>;
  const id = String(c.instancia_id ?? "");
  if (!UUID.test(id)) return mal("Falta el informe (instancia_id).");
  if (!esTono(c.tono)) return mal("Tono inválido: institucional, cercano, ejecutivo o academico.");
  let duracion: number | undefined;
  if (c.duracion_min !== undefined && c.duracion_min !== null && c.duracion_min !== "") {
    const n = Number(c.duracion_min);
    if (!Number.isFinite(n) || n < 1 || n > 180) return mal("La duración va de 1 a 180 minutos.");
    duracion = Math.round(n);
  }
  let enfoque: string | undefined;
  if (c.enfoque !== undefined && c.enfoque !== null) {
    if (typeof c.enfoque !== "string") return mal("El enfoque debe ser texto.");
    enfoque = c.enfoque.replace(/\s+/g, " ").trim();
    if (enfoque.length > MAX_ENFOQUE) return mal(`El enfoque admite hasta ${MAX_ENFOQUE} caracteres.`);
    if (!enfoque) enfoque = undefined;
  }
  if (!c.informe || typeof c.informe !== "object" || Array.isArray(c.informe)) return mal("Falta el informe (JSON plano).");
  const tam = new TextEncoder().encode(JSON.stringify(c.informe)).length;
  if (tam > MAX_INFORME_BYTES) return mal(`El informe pesa ${Math.round(tam / 1024)} KB y el tope es ${Math.round(MAX_INFORME_BYTES / 1000)} KB.`, "informe_grande", 413);
  const base: PedidoLeido = { instancia_id: id, tono: c.tono, duracion_min: duracion, enfoque, informe: c.informe };
  if (c.fase === undefined || c.fase === null) return { ok: true, pedido: base };
  if (c.fase !== "plan" && c.fase !== "seccion" && c.fase !== "armar") return mal("Fase inválida: plan, seccion o armar.");
  base.fase = c.fase;
  if (c.fase === "seccion") {
    const n = Number(c.seccion);
    if (!Number.isInteger(n) || n < 1 || n > 200) return mal("Falta el número de la sección.");
    base.seccion = n;
    base.plan = c.plan;
  }
  if (c.fase === "armar") {
    if (!Array.isArray(c.secciones) || c.secciones.length > 200) return mal("Faltan las secciones redactadas.");
    base.secciones = c.secciones.flatMap((x) => {
      const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      return Number.isInteger(o.n) && Array.isArray(o.diapositivas) ? [{ n: o.n as number, diapositivas: o.diapositivas.slice(0, 40) as unknown[] }] : [];
    });
    base.plan = c.plan;
    base.ajustes = Array.isArray(c.ajustes) ? c.ajustes.filter((a): a is string => typeof a === "string").map((a) => a.slice(0, 300)).slice(0, 60) : [];
    base.pensamiento_s = Number.isFinite(Number(c.pensamiento_s)) ? Math.max(0, Math.min(36000, Number(c.pensamiento_s))) : 0;
    base.reintento = c.reintento === true;
  }
  return { ok: true, pedido: base };
}
