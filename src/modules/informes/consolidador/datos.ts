/* =============================================================================
   Consolidador de rectorías · acceso a datos: las funciones de 0309 y la
   redacción por flujo con la función de borde pilo-consolidador.
   ========================================================================== */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";
import { consumirFlujo, ErrorRedaccion, mensajeDeCodigo, type ManejadoresRedaccion, type ResultadoRedaccion } from "../compilador/datos";
import { redactarEnMac, trabajadorActivo } from "../compilador/tareas";
import type { Ficha, Hallazgo } from "./fichas";
import type { datosParaPilo, NivelConsolidador, Paquete } from "./logica";
import type { PlanSeccion } from "./plan";

export interface Consolidador {
  instancia_id: string;
  unit_id: string;
  unit_nombre: string;
  plantilla: string;
  estado: string;
}

const falta = (e: { code?: string; message: string }) =>
  new Error(e.code === "PGRST202" || e.code === "42883" ? "Falta aplicar la migración 0311 (consolidador de la Rectoría)." : e.message);

/** El informe de la Rectoría que esta persona puede consolidar en el ciclo. */
export function useConsolidadores(ciclo: string | undefined) {
  return useQuery({
    queryKey: ["informes", "consolidadores", ciclo],
    enabled: Boolean(ciclo),
    retry: false,
    staleTime: 60_000,
    queryFn: async (): Promise<Consolidador[]> => {
      const r = await supabase.rpc("informe_consolidadores", { p_ciclo: ciclo });
      if (r.error) throw falta(r.error);
      return (r.data as Consolidador[] | null) ?? [];
    },
  });
}

export function useFuentesConsolidado(instancia: string | undefined) {
  return useQuery({
    queryKey: ["informes", "consolidado-fuentes", instancia],
    enabled: Boolean(instancia),
    retry: false,
    queryFn: async (): Promise<Paquete> => {
      const r = await supabase.rpc("informe_consolidador_fuentes", { p_instancia: instancia });
      if (r.error) throw falta(r.error);
      return r.data as Paquete;
    },
  });
}

async function* trozos(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const lector = body.getReader();
  const dec = new TextDecoder();
  for (;;) {
    const { value, done } = await lector.read();
    if (done) break;
    yield dec.decode(value, { stream: true });
  }
}

export async function redactarConsolidado(
  p: { instancia_id: string; nivel: NivelConsolidador; motor?: "rapido" | "astra"; instruccion?: string; orden?: string; datos: ReturnType<typeof datosParaPilo> },
  h: ManejadoresRedaccion = {},
): Promise<ResultadoRedaccion> {
  if (await trabajadorActivo()) return redactarEnMac("consolidador", p.instancia_id, p, h);
  const base = (import.meta.env.VITE_SUPABASE_URL ?? "http://localhost:54321").replace(/\/+$/, "");
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "public-anon-key";
  const token = (await supabase.auth.getSession()).data.session?.access_token ?? anonKey;
  let r: Response;
  try {
    r = await fetch(`${base}/functions/v1/pilo-consolidador`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${token}` },
      body: JSON.stringify(p),
      signal: h.signal,
    });
  } catch {
    throw new ErrorRedaccion("No pude conectarme con Pilo. Revise su conexión e intente de nuevo.", "red");
  }
  if (!r.ok) {
    const o = (await r.json().catch(() => ({}))) as { error?: string; code?: string };
    const code = o.code ?? "proveedor";
    throw new ErrorRedaccion(o.error || mensajeDeCodigo(code), code);
  }
  if (!r.body) throw new ErrorRedaccion("El servidor no mandó el flujo.", "proveedor");
  return consumirFlujo(trozos(r.body), h);
}

/** Pilo revisa las fichas elegidas. Solo corre en la Mac: es la tarea que necesita razonar. */
export async function validarConPilo(instancia: string, fichas: Ficha[], h: ManejadoresRedaccion = {}): Promise<Hallazgo[]> {
  if (!(await trabajadorActivo())) throw new ErrorRedaccion("Para validar, Pilo debe estar encendido en la Mac.", "apagado");
  const pedido = { instancia_id: instancia, fichas: fichas.map((f) => ({ id: f.id, oficina: f.oficina, tipo: f.tipo, texto: f.texto })) };
  const r = await redactarEnMac("validacion", instancia, pedido, h);
  return (JSON.parse(r.texto) as { problemas: Hallazgo[] }).problemas;
}

/** Pilo propone qué va en cada sección y con qué fichas. También corre solo en la Mac. */
export async function planearConPilo(instancia: string, secciones: { clave: string; titulo: string; guia: string }[], fichas: Ficha[], h: ManejadoresRedaccion = {}): Promise<PlanSeccion[]> {
  if (!(await trabajadorActivo())) throw new ErrorRedaccion("Para planear, Pilo debe estar encendido en la Mac.", "apagado");
  const pedido = { modo: "plan", instancia_id: instancia, secciones, fichas: fichas.map((f) => ({ id: f.id, oficina: f.oficina, tipo: f.tipo, texto: f.texto })) };
  const r = await redactarEnMac("consolidador", instancia, pedido, h);
  return (JSON.parse(r.texto) as { secciones: PlanSeccion[] }).secciones;
}
