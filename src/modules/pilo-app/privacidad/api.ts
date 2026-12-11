/* Los pedidos a la función `pilo-privacidad` (0312). */

import { supabase } from "../../../lib/supabase";

export type Alcance = "cuenta" | "datos";
export interface Recibo {
  radicado: string;
  estado: "completada" | "pendiente" | "sin_cuenta";
  /** AAAA-MM-DD */
  limite: string;
}

export const SIN_CONEXION = "No pudimos conectar. Revise su internet e intente de nuevo.";

async function call<T>(body: Record<string, unknown>, token?: string): Promise<T> {
  const base = (import.meta.env.VITE_SUPABASE_URL ?? "http://localhost:54321").replace(/\/+$/, "");
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "public-anon-key";
  let response: Response;
  try {
    response = await fetch(`${base}/functions/v1/pilo-privacidad`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${token ?? anonKey}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(SIN_CONEXION);
  }
  const out = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !out) throw new Error(out?.error || SIN_CONEXION);
  return out;
}

export const pedirCodigo = (email: string) => call<{ ok: true }>({ action: "codigo", email });

export const verificarCodigo = async (email: string, code: string): Promise<string> => (await call<{ ticket: string }>({ action: "verificar", email, code })).ticket;

export const eliminarConTiquete = (email: string, ticket: string, alcance: Alcance) => call<Recibo>({ action: "eliminar", email, ticket, alcance });

/** Quien ya entró en la app no necesita código: su sesión dice quién es. */
export async function eliminarMiCuenta(): Promise<Recibo> {
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  return call<Recibo>({ action: "eliminar_mia", alcance: "cuenta" }, token);
}
