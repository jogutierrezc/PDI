/* Los pedidos a la función `pilo-contigo` (0313). */

import type { Parentesco, Rol } from "../../../../supabase/functions/pilo-contigo/logica";

export type { Parentesco, Rol };
export type Vigente = "pendiente" | "aprobado" | "inactiva";

export interface MiSolicitud {
  id: string;
  estudiante: string;
  estado: Vigente;
}

export interface Lectura {
  nombre: string;
  estado: { nivel: "bien" | "acompanar" | "conversar" | "sin_datos"; titulo: string; texto: string } | null;
  consejo: string | null;
  actualizado: string | null;
}

export interface Pedido {
  id: string;
  nombre: string;
  parentesco: Parentesco;
  correo: string;
  estado: Vigente;
  comparte_estado: boolean;
  comparte_consejos: boolean;
  vence: string | null;
  consultada_en: string | null;
}

export class ContigoError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

const SIN_CONEXION = "No pudimos conectar. Revise su internet e intente de nuevo.";

export async function contigo<T>(body: Record<string, unknown>): Promise<T> {
  const base = (import.meta.env.VITE_SUPABASE_URL ?? "http://localhost:54321").replace(/\/+$/, "");
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "public-anon-key";
  let response: Response;
  try {
    response = await fetch(`${base}/functions/v1/pilo-contigo`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ContigoError(SIN_CONEXION, "red");
  }
  const out = (await response.json().catch(() => null)) as (T & { error?: string; code?: string }) | null;
  if (!response.ok || !out) throw new ContigoError(out?.error || SIN_CONEXION, out?.code || "red");
  return out;
}

/* La sesión: la del acudiente se recuerda en el dispositivo; la del estudiante, solo mientras la pestaña esté abierta. */
const LLAVE = (rol: Rol) => `pilo-contigo:${rol}`;
const almacen = (rol: Rol) => (rol === "acudiente" ? window.localStorage : window.sessionStorage);

export function leerToken(rol: Rol): string {
  try {
    return almacen(rol).getItem(LLAVE(rol)) ?? "";
  } catch {
    return "";
  }
}

export function guardarToken(rol: Rol, token: string) {
  try {
    if (token) almacen(rol).setItem(LLAVE(rol), token);
    else almacen(rol).removeItem(LLAVE(rol));
  } catch {
    /* sin almacenamiento: la sesión dura lo que dure la página */
  }
}
