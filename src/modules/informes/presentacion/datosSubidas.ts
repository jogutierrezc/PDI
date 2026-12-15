/* =============================================================================
   Presentaciones subidas · acceso a datos (migración 0317).

   La subida va directo al servicio de Storage con XMLHttpRequest —el cliente de Supabase no
   informa el avance— para mostrar el progreso y poder cancelar un archivo de hasta 100 MB.
   La base repite el permiso (RLS). El cliente se usa sin tipos aquí y solo aquí.
   ========================================================================== */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";
import { FaltaMigracion } from "../../rankings/noticias";
import { BUCKET_SUBIDAS, MIME_PPTX, esPptx, rutaDe, validarArchivo } from "./subidas";

const sb = supabase as unknown as SupabaseClient;

export interface PresentacionSubida {
  id: string;
  instancia_id: string;
  titulo: string;
  nota: string | null;
  archivo_ruta: string;
  archivo_nombre: string;
  tamano_bytes: number;
  subido_por: string | null;
  subido_en: string;
}

type ErrorBase = { code?: string; message?: string };
const COLS = "id, instancia_id, titulo, nota, archivo_ruta, archivo_nombre, tamano_bytes, subido_por, subido_en";
const falta = (e: ErrorBase) => e.code === "42P01" || e.code === "PGRST205" || (/informe_presentaciones_subidas/.test(e.message ?? "") && /does not exist|schema cache/i.test(e.message ?? ""));
const fallo = (e: ErrorBase) => (falta(e) ? new FaltaMigracion("Falta aplicar la migración 0317 (Presentaciones subidas).") : new Error(e.message ?? "Error de la base de datos"));

export const CLAVE_SUBIDAS = (inst: string) => ["informes", "presentaciones-subidas", inst] as const;

export function useSubidas(instancia: string | null | undefined) {
  return useQuery({
    queryKey: CLAVE_SUBIDAS(instancia ?? ""),
    enabled: Boolean(instancia),
    retry: false,
    queryFn: async (): Promise<PresentacionSubida[]> => {
      const r = await sb.from("informe_presentaciones_subidas").select(COLS).eq("instancia_id", instancia ?? "").order("subido_en", { ascending: false });
      if (r.error) throw fallo(r.error);
      return (r.data ?? []) as PresentacionSubida[];
    },
  });
}

export class SubidaCancelada extends Error {
  constructor() {
    super("Se canceló la subida.");
  }
}

/** Envía el archivo al bucket con avance (0–1). `signal` lo cancela. */
function enviar(ruta: string, f: File, token: string, alAvanzar: (p: number) => void, signal?: AbortSignal): Promise<void> {
  const base = String(import.meta.env.VITE_SUPABASE_URL ?? "").replace(/\/$/, "");
  const anon = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? "");
  return new Promise((ok, mal) => {
    const x = new XMLHttpRequest();
    x.open("POST", `${base}/storage/v1/object/${BUCKET_SUBIDAS}/${ruta.split("/").map(encodeURIComponent).join("/")}`);
    x.setRequestHeader("Authorization", `Bearer ${token}`);
    x.setRequestHeader("apikey", anon);
    x.setRequestHeader("x-upsert", "false");
    x.upload.onprogress = (e) => e.lengthComputable && alAvanzar(e.loaded / e.total);
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) return ok();
      let msg = "";
      try {
        msg = String((JSON.parse(x.responseText) as { message?: string; error?: string }).message ?? "");
      } catch {
        /* sin cuerpo JSON */
      }
      if (x.status === 413) return mal(new Error("El servidor rechazó el archivo por tamaño. Pida a soporte subir el límite de Storage a 100 MB."));
      if (x.status === 404 || /bucket not found/i.test(msg)) return mal(new Error("Falta el bucket «informe-presentaciones»: aplique la migración 0317."));
      if (x.status === 401 || x.status === 403) return mal(new Error("No tiene permiso para subir presentaciones a este informe."));
      mal(new Error(msg || `No se pudo subir el archivo (${x.status}).`));
    };
    x.onerror = () => mal(new Error("Se cortó la conexión mientras se subía el archivo. Revise su red e inténtelo de nuevo."));
    x.onabort = () => mal(new SubidaCancelada());
    signal?.addEventListener("abort", () => x.abort(), { once: true });
    const cuerpo = new FormData();
    cuerpo.append("cacheControl", "3600");
    cuerpo.append("", new File([f], "presentacion.pptx", { type: MIME_PPTX }));
    x.send(cuerpo);
  });
}

export interface SubirArgs {
  instanciaId: string;
  archivo: File;
  titulo: string;
  nota: string;
  alAvanzar: (p: number) => void;
  signal?: AbortSignal;
}

export function useSubirPresentacion(instancia: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: SubirArgs) => {
      const mal = validarArchivo(a.archivo);
      if (mal) throw new Error(mal);
      if (!(await esPptx(a.archivo))) throw new Error("El archivo no es una presentación de PowerPoint válida (¿se renombró otro tipo de archivo?).");
      const ses = await supabase.auth.getSession();
      const token = ses.data.session?.access_token;
      if (!token) throw new Error("Su sesión venció. Entre de nuevo.");
      const ruta = rutaDe(a.instanciaId, crypto.randomUUID());
      await enviar(ruta, a.archivo, token, a.alAvanzar, a.signal);
      const r = await sb
        .from("informe_presentaciones_subidas")
        .insert({ instancia_id: a.instanciaId, titulo: a.titulo.trim().slice(0, 200), nota: a.nota.trim().slice(0, 500) || null, archivo_ruta: ruta, archivo_nombre: a.archivo.name.slice(0, 255), tamano_bytes: a.archivo.size })
        .select(COLS)
        .single();
      if (r.error) {
        await sb.storage.from(BUCKET_SUBIDAS).remove([ruta]); // sin registro no queda archivo huérfano
        throw fallo(r.error);
      }
      return r.data as PresentacionSubida;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: CLAVE_SUBIDAS(instancia) }),
  });
}

export function useEliminarSubida(instancia: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: PresentacionSubida) => {
      const q = await sb.storage.from(BUCKET_SUBIDAS).remove([p.archivo_ruta]);
      if (q.error) throw new Error(q.error.message);
      const r = await sb.from("informe_presentaciones_subidas").delete().eq("id", p.id).select("id");
      if (r.error) throw fallo(r.error);
      if (!r.data?.length) throw new Error("No tiene permiso para eliminar esta presentación.");
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: CLAVE_SUBIDAS(instancia) }),
  });
}

/** Descarga con el nombre original: URL firmada de cinco minutos. */
export async function descargarSubida(p: PresentacionSubida): Promise<void> {
  const r = await sb.storage.from(BUCKET_SUBIDAS).createSignedUrl(p.archivo_ruta, 300, { download: p.archivo_nombre });
  if (r.error || !r.data?.signedUrl) throw new Error("No se pudo preparar la descarga. Inténtelo de nuevo.");
  const a = document.createElement("a");
  a.href = r.data.signedUrl;
  a.download = p.archivo_nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
