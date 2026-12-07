/* =============================================================================
   Informes Institucionales · todo el acceso a Supabase (migración 0153 y la
   función pilo-informes). Las firmas son las del README, «Esquema final».

   Consultas y mutaciones con TanStack Query. La base vuelve a comprobar cada
   regla (disparador informe_instancias_guard y RLS); si faltan las tablas o
   las funciones, la consulta falla con FaltaMigracion y la pantalla lo dice.
   ========================================================================== */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { FaltaMigracion } from "../rankings/noticias";
import { nombreSeguro } from "../rankings/reporte/datos";
import { aNumero } from "./cifras-vivas";
import type { IndicadorOd, SedeRef } from "./catalogo";
import type { RespuestaPlan } from "./plan-decanatura";
import { SIN_OFERTA, unaPorUnidad } from "./sedes";
import type { OfertaSedes } from "./sedes";
import type {
  AnexoRow,
  CicloRow,
  CifraRow,
  Condicion,
  ContenidoSeccion,
  EstadoInstancia,
  FuenteRow,
  InstanciaRow,
  LecturaViva,
  PilarRef,
  Plantilla,
  RequisitoRow,
  ResumenGestion,
  SedeInforme,
  SeccionRow,
  UnidadRef,
} from "./types";

export { useMembresiasPropias } from "../rankings/reporte/datos";

/** Papel por unidad, de menor a mayor, para quedarse con el más fuerte cuando se suman dos fuentes. */
const FUERZA: Record<string, number> = { visor: 1, editor: 2, jefe: 3 };

/**
 * Las unidades cuyo informe escribe la persona: aquellas a las que pertenece
 * (unit_members) más las que le da su rol de acceso (informe_mis_unidades, 0169).
 * Sin esa migración solo cuentan las primeras.
 */
export interface MembresiaInforme {
  unidad: string;
  rol: "visor" | "editor" | "jefe";
  nombre: string;
  /** Sede de «Dónde trabaja» (campuses.id); nulo: todas las sedes. */
  sede: string | null;
}

export function useMembresiasInforme(perfil: string | undefined) {
  return useQuery({
    queryKey: ["informes", "membresias", perfil ?? ""],
    enabled: Boolean(perfil),
    retry: false,
    queryFn: async (): Promise<MembresiaInforme[]> => {
      const propias = await supabase.from("unit_members").select("unit_id, role, campus_id, units(name)").eq("profile_id", perfil ?? "");
      if (propias.error) throw errorDe(propias.error);
      const porClave = new Map<string, MembresiaInforme>();
      const poner = (unidad: string, rol: "visor" | "editor" | "jefe", nombre: string, sede: string | null) => {
        const clave = `${unidad}|${sede ?? ""}`;
        const previa = porClave.get(clave);
        if (!previa || FUERZA[rol] > FUERZA[previa.rol]) porClave.set(clave, { unidad, rol, nombre: nombre || previa?.nombre || "Unidad", sede });
      };
      const filas = (propias.data as { unit_id: string; role: "visor" | "editor" | "jefe"; campus_id: string | null; units: { name: string } | { name: string }[] | null }[] | null) ?? [];
      for (const f of filas) poner(f.unit_id, f.role, (Array.isArray(f.units) ? f.units[0]?.name : f.units?.name) ?? "", f.campus_id ?? null);
      const delRol = await supabase.rpc("informe_mis_unidades");
      if (!delRol.error) {
        for (const f of (delRol.data as { unit_id: string; role: "editor" | "jefe" }[] | null) ?? []) poner(f.unit_id, f.role, "", null);
      }
      return [...porClave.values()];
    },
  });
}

/**
 * Las sedes y dónde se ofrece cada programa (campuses y program_campuses). Si no se pueden leer, no hay sedes
 * y todos los informes quedan como siempre: sin sede.
 */
export function useOfertaSedes() {
  return useQuery({
    queryKey: ["informes", "sedes"],
    retry: false,
    staleTime: 60_000,
    queryFn: async (): Promise<OfertaSedes> => {
      const [campuses, oferta] = await Promise.all([
        supabase.from("campuses").select("id, slug, name").order("position"),
        supabase.from("program_campuses").select("program_id, campus_id, active"),
      ]);
      if (campuses.error || oferta.error) return SIN_OFERTA;
      const porPrograma = new Map<string, string[]>();
      for (const f of (oferta.data as { program_id: string; campus_id: string; active: boolean | null }[] | null) ?? []) {
        if (f.active === false) continue;
        porPrograma.set(f.program_id, [...(porPrograma.get(f.program_id) ?? []), f.campus_id]);
      }
      return { sedes: (campuses.data as SedeInforme[] | null) ?? [], porPrograma };
    },
  });
}
export { FaltaMigracion };

export const BUCKET = "informe-anexos";
export const MAX_ANEXO = 15 * 1024 * 1024;
const FUNCION = "pilo-informes";

interface ErrorBase {
  code?: string;
  message?: string;
}

const falta = (e: ErrorBase) =>
  ["42P01", "42883", "PGRST202", "PGRST205"].includes(e.code ?? "") || /does not exist|schema cache|could not find the function/i.test(e.message ?? "");

export function errorDe(e: ErrorBase): Error {
  return falta(e) ? new FaltaMigracion("Falta aplicar la migración 0153 (Informes Institucionales).") : new Error(e.message ?? "Error de la base de datos");
}

function revisar<T>(r: { data: unknown; error: ErrorBase | null }): T {
  if (r.error) throw errorDe(r.error);
  return r.data as T;
}

export const CLAVES = {
  ciclos: ["informes", "ciclos"] as const,
  requisitos: (ciclo: string) => ["informes", "requisitos", ciclo] as const,
  unidades: ["informes", "unidades"] as const,
  instancias: (ciclo: string) => ["informes", "instancias", ciclo] as const,
  listas: (ciclo: string) => ["informes", "listas", ciclo] as const,
  secciones: (inst: string) => ["informes", "secciones", inst] as const,
  cifras: (inst: string) => ["informes", "cifras", inst] as const,
  vivas: (inst: string) => ["informes", "vivas", inst] as const,
  fuentes: ["informes", "fuentes"] as const,
  catalogo: ["informes", "catalogo"] as const,
  sedes: ["informes", "sedes"] as const,
  pilares: ["informes", "pilares"] as const,
  anexos: (inst: string) => ["informes", "anexos", inst] as const,
  corpus: ["informes", "corpus"] as const,
};

/* ---------- Ciclo y requisitos -------------------------------------------------- */

export function useCiclos() {
  return useQuery({
    queryKey: CLAVES.ciclos,
    retry: false,
    staleTime: 30_000,
    queryFn: async (): Promise<CicloRow[]> =>
      revisar<CicloRow[] | null>(await supabase.from("informe_ciclos").select("id, anio, nombre, fecha_limite, corte, estado, config").order("anio", { ascending: false })) ?? [],
  });
}

export function useGuardarCiclo() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (c: Omit<CicloRow, "id"> & { id?: string }): Promise<CicloRow> =>
      revisar<CicloRow>(await supabase.from("informe_ciclos").upsert(c, { onConflict: "anio" }).select("id, anio, nombre, fecha_limite, corte, estado, config").single()),
    onSuccess: () => void cliente.invalidateQueries({ queryKey: CLAVES.ciclos }),
  });
}

export function useRequisitos(ciclo: string | undefined) {
  return useQuery({
    queryKey: CLAVES.requisitos(ciclo ?? ""),
    enabled: Boolean(ciclo),
    retry: false,
    queryFn: async (): Promise<RequisitoRow[]> =>
      revisar<RequisitoRow[] | null>(await supabase.from("informe_requisitos").select("ciclo_id, plantilla, clave, condicion").eq("ciclo_id", ciclo ?? "")) ?? [],
  });
}

export function useGuardarRequisito() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (r: RequisitoRow) => {
      revisar(await supabase.from("informe_requisitos").upsert(r, { onConflict: "ciclo_id,plantilla,clave" }));
      return r;
    },
    onMutate: (r) => {
      cliente.setQueryData<RequisitoRow[]>(CLAVES.requisitos(r.ciclo_id), (antes = []) => [
        ...antes.filter((x) => !(x.plantilla === r.plantilla && x.clave === r.clave)),
        r,
      ]);
    },
    onSettled: (_d, _e, r) => void cliente.invalidateQueries({ queryKey: CLAVES.requisitos(r.ciclo_id) }),
  });
}

/** Condición que fijó Planeación para una clave en una plantilla (por defecto, sugerido). */
export const condicionDe = (requisitos: RequisitoRow[], plantilla: Plantilla, clave: string): Condicion =>
  requisitos.find((r) => r.plantilla === plantilla && r.clave === clave)?.condicion ?? "sugerido";

/* ---------- Unidades e instancias ---------------------------------------------- */

export function useUnidades() {
  return useQuery({
    queryKey: CLAVES.unidades,
    retry: false,
    staleTime: 60_000,
    queryFn: async (): Promise<UnidadRef[]> => {
      // Con 0297 la unidad puede tener sede (la rectoría o la vicerrectoría de un campus): su nombre la lleva,
      // para distinguir la Vicerrectoría Académica de Cúcuta de la de Valledupar. Sin la migración, como antes.
      const conSede = await supabase.from("units").select("id, name, kind, code, parent_id, campus_id").order("position");
      if (conSede.error) {
        return revisar<UnidadRef[] | null>(await supabase.from("units").select("id, name, kind, code, parent_id").order("position")) ?? [];
      }
      const sedes = await supabase.from("campuses").select("id, name, slug");
      const nombreSede = new Map(((sedes.data ?? []) as { id: string; name: string; slug: string }[]).map((s) => [s.id, s.name]));
      const slugSede = new Map(((sedes.data ?? []) as { id: string; name: string; slug: string }[]).map((s) => [s.id, s.slug]));
      return ((conSede.data ?? []) as (UnidadRef & { campus_id: string | null })[]).map(({ campus_id, ...u }) => ({
        ...u,
        sedeSlug: campus_id ? (slugSede.get(campus_id) ?? null) : null,
        name: nombreConSedeDeUnidad(u.name, campus_id ? nombreSede.get(campus_id) : undefined),
      }));
    },
  });
}

const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** «Vicerrectoría Académica · Cúcuta»; si el nombre ya dice la sede, queda igual. */
export function nombreConSedeDeUnidad(nombre: string, sede: string | undefined): string {
  if (!sede || sinTildes(nombre).includes(sinTildes(sede))) return nombre;
  return `${nombre} · ${sede}`;
}

const COLS_INSTANCIA = "id, ciclo_id, unit_id, plantilla, destino, estado, nota_revision, enviado_en, enviado_por, aprobado_en, aprobado_por";

export function useInstancias(ciclo: string | undefined) {
  return useQuery({
    queryKey: CLAVES.instancias(ciclo ?? ""),
    enabled: Boolean(ciclo),
    retry: false,
    queryFn: async (): Promise<InstanciaRow[]> => {
      const con = await supabase.from("informe_instancias").select(`${COLS_INSTANCIA}, campus_id`).eq("ciclo_id", ciclo ?? "");
      // Sin la migración 0272 no existe la sede: todos los informes quedan sin sede, como antes.
      if (con.error && /campus_id/.test(con.error.message ?? "")) {
        const sin = revisar<Omit<InstanciaRow, "campus_id">[] | null>(await supabase.from("informe_instancias").select(COLS_INSTANCIA).eq("ciclo_id", ciclo ?? "")) ?? [];
        return sin.map((i) => ({ ...i, campus_id: null }));
      }
      // Un informe por unidad (multicampus): los que 0272 partió por sede se ven como uno.
      return unaPorUnidad(revisar<InstanciaRow[] | null>(con) ?? []);
    },
  });
}

/** Secciones listas por instancia del ciclo (para el avance del tablero). `inactivas`: por instancia, las secciones que Planeación desactivó (no cuentan). */
export function useListas(ciclo: string | undefined, instancias: string[], inactivas?: ReadonlyMap<string, ReadonlySet<string>>) {
  const firma = inactivas ? JSON.stringify([...inactivas].map(([i, c]) => [i, [...c]])) : "";
  return useQuery({
    queryKey: [...CLAVES.listas(ciclo ?? ""), instancias.length, firma],
    enabled: Boolean(ciclo) && instancias.length > 0,
    retry: false,
    queryFn: async (): Promise<Map<string, number>> => {
      const conteo = new Map<string, number>();
      for (let i = 0; i < instancias.length; i += 200) {
        const filas =
          revisar<{ instancia_id: string; clave: string }[] | null>(
            await supabase.from("informe_secciones").select("instancia_id, clave").eq("listo", true).in("instancia_id", instancias.slice(i, i + 200)),
          ) ?? [];
        for (const f of filas) if (!inactivas?.get(f.instancia_id)?.has(f.clave)) conteo.set(f.instancia_id, (conteo.get(f.instancia_id) ?? 0) + 1);
      }
      return conteo;
    },
  });
}

function invalidarCiclo(cliente: QueryClient, ciclo: string) {
  void cliente.invalidateQueries({ queryKey: CLAVES.instancias(ciclo) });
  void cliente.invalidateQueries({ queryKey: CLAVES.listas(ciclo) });
}

export function useAbrirInforme() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { ciclo: string; unidad: string; plantilla: Plantilla; destino?: string | null; sede?: string | null }): Promise<string> => {
      const args: Record<string, unknown> = { p_ciclo: p.ciclo, p_unit: p.unidad, p_plantilla: p.plantilla, p_destino: p.destino ?? null };
      if (p.sede) args.p_campus = p.sede;
      const r = await supabase.rpc("informe_abrir", args);
      if (r.error && p.sede && (r.error as ErrorBase).code === "PGRST202") throw new FaltaMigracion("Falta aplicar la migración 0272 (informes por sede).");
      return revisar<string>(r);
    },
    onSuccess: (_id, p) => invalidarCiclo(cliente, p.ciclo),
  });
}

/* ---------- Secciones y cifras -------------------------------------------------- */

export function useSecciones(instancia: string | undefined) {
  return useQuery({
    queryKey: CLAVES.secciones(instancia ?? ""),
    enabled: Boolean(instancia),
    retry: false,
    queryFn: async (): Promise<SeccionRow[]> =>
      revisar<SeccionRow[] | null>(await supabase.from("informe_secciones").select("instancia_id, clave, orden, contenido, listo").eq("instancia_id", instancia ?? "").order("orden")) ?? [],
  });
}

export function useGuardarSeccion(ciclo: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { instancia: string; clave: string; contenido: ContenidoSeccion; listo: boolean }): Promise<SeccionRow> =>
      revisar<SeccionRow>(await supabase.rpc("informe_guardar_seccion", { p_instancia: p.instancia, p_clave: p.clave, p_contenido: p.contenido, p_listo: p.listo })),
    onSuccess: (fila, p) => {
      cliente.setQueryData<SeccionRow[]>(CLAVES.secciones(p.instancia), (antes = []) => [...antes.filter((s) => s.clave !== p.clave), { ...fila, contenido: p.contenido, listo: p.listo }]);
      // Guardar en un informe devuelto lo pasa a borrador.
      invalidarCiclo(cliente, ciclo);
    },
  });
}

const COLS_CIFRA =
  "instancia_id, clave, etiqueta, seccion_clave, fuente_tipo, fuente_nombre, valor, unidad, meta, anterior, incluida, justificacion, propia, pilar, visto, foto_valor, foto_en, foto_fuente, consulta";

export function useCifras(instancia: string | undefined) {
  return useQuery({
    queryKey: CLAVES.cifras(instancia ?? ""),
    enabled: Boolean(instancia),
    retry: false,
    queryFn: async (): Promise<CifraRow[]> =>
      (revisar<CifraRow[] | null>(await supabase.from("informe_cifras").select(COLS_CIFRA).eq("instancia_id", instancia ?? "")) ?? []).map((c) => ({
        ...c,
        valor: aNumero(c.valor),
        meta: aNumero(c.meta),
        anterior: aNumero(c.anterior),
        visto: aNumero(c.visto),
        foto_valor: aNumero(c.foto_valor),
      })),
  });
}

/** Lo que se puede cambiar de una cifra (p_datos de informe_guardar_cifra). */
export type DatosCifra = Partial<
  Pick<CifraRow, "etiqueta" | "seccion_clave" | "fuente_tipo" | "fuente_nombre" | "valor" | "unidad" | "meta" | "anterior" | "incluida" | "justificacion" | "pilar" | "visto" | "consulta">
>;

export function useGuardarCifra(ciclo: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { instancia: string; clave: string; datos: DatosCifra }) =>
      revisar<CifraRow>(await supabase.rpc("informe_guardar_cifra", { p_instancia: p.instancia, p_clave: p.clave, p_datos: p.datos })),
    onMutate: (p) => {
      cliente.setQueryData<CifraRow[]>(CLAVES.cifras(p.instancia), (antes = []) => antes.map((c) => (c.clave === p.clave ? { ...c, ...p.datos } : c)));
    },
    onSettled: (_f, _e, p) => {
      void cliente.invalidateQueries({ queryKey: CLAVES.cifras(p.instancia) });
      void cliente.invalidateQueries({ queryKey: CLAVES.vivas(p.instancia) });
      invalidarCiclo(cliente, ciclo);
    },
  });
}

/** Crea de una vez las cifras de la plantilla que aún no tienen fila (para leerlas en vivo). */
export function useAsegurarCifras() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { instancia: string; faltan: { clave: string; datos: DatosCifra }[] }) => {
      for (const f of p.faltan) revisar(await supabase.rpc("informe_guardar_cifra", { p_instancia: p.instancia, p_clave: f.clave, p_datos: f.datos }));
    },
    onSuccess: (_x, p) => {
      void cliente.invalidateQueries({ queryKey: CLAVES.cifras(p.instancia) });
      void cliente.invalidateQueries({ queryKey: CLAVES.vivas(p.instancia) });
    },
  });
}

/** Pone al día las metas que vienen de los indicadores del programa (0165); solo programas y facultades. */
export function useSincronizarMetas() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (instancia: string): Promise<number> => Number(revisar<number>(await supabase.rpc("informe_metas_sincronizar", { p_instancia: instancia }))),
    onSuccess: (_n, instancia) => {
      void cliente.invalidateQueries({ queryKey: CLAVES.cifras(instancia) });
      void cliente.invalidateQueries({ queryKey: CLAVES.vivas(instancia) });
    },
  });
}

/** Quita un dato propio. */
export function useQuitarCifra() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { instancia: string; clave: string }) => {
      revisar(await supabase.from("informe_cifras").delete().eq("instancia_id", p.instancia).eq("clave", p.clave));
    },
    onSuccess: (_x, p) => void cliente.invalidateQueries({ queryKey: CLAVES.cifras(p.instancia) }),
  });
}

/** Cifras vivas del informe: la misma lectura que la foto al enviar. Se refresca cada minuto. */
export function useCifrasVivas(instancia: string | undefined, activo: boolean) {
  return useQuery({
    queryKey: CLAVES.vivas(instancia ?? ""),
    enabled: Boolean(instancia) && activo,
    retry: false,
    staleTime: 30_000,
    refetchInterval: activo ? 60_000 : false,
    queryFn: async (): Promise<Record<string, LecturaViva>> => {
      const filas = revisar<{ clave: string; valor: unknown; fuente: string | null; corte: string | null }[] | null>(await supabase.rpc("informe_cifras_vivas", { p_instancia: instancia })) ?? [];
      const salida: Record<string, LecturaViva> = {};
      for (const f of filas) salida[f.clave] = { valor: aNumero(f.valor), fuente: f.fuente ?? "", corte: f.corte };
      return salida;
    },
  });
}

export function useFuentes() {
  return useQuery({
    queryKey: CLAVES.fuentes,
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<FuenteRow[]> =>
      revisar<FuenteRow[] | null>(await supabase.from("informe_fuentes").select("clave, nombre, tipo, consulta, activa").eq("activa", true)) ?? [],
  });
}

/**
 * Los indicadores publicados de UDES en Cifras que una unidad puede conectar. Se leen de las
 * tablas abiertas del portal (no hace falta función ni migración). Un mismo indicador puede estar
 * en varios periodos: se deja uno por informe, el del periodo vigente o el más reciente.
 */
export function useCatalogoIndicadores() {
  return useQuery({
    queryKey: CLAVES.catalogo,
    retry: false,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<IndicadorOd[]> => {
      type Fila = {
        key: string;
        label: string;
        unit: string | null;
        direction: IndicadorOd["direccion"];
        od_reports: { slug: string; name: string; status: string; od_periods: { is_current: boolean; end_year: number; status: string } };
      };
      const filas =
        revisar<Fila[] | null>(
          await supabase
            .from("od_indicators")
            .select("key, label, unit, direction, od_reports!inner(slug, name, status, od_periods!inner(is_current, end_year, status))")
            .eq("od_reports.status", "publicado")
            .eq("od_reports.od_periods.status", "publicado")
            .limit(2000),
        ) ?? [];
      const mejor = new Map<string, { i: IndicadorOd; vigente: boolean; fin: number }>();
      for (const f of filas) {
        const r = f.od_reports;
        const k = `${r.slug}|${f.key}`;
        const vigente = r.od_periods.is_current;
        const fin = r.od_periods.end_year;
        const previo = mejor.get(k);
        if (previo && (previo.vigente || (!vigente && previo.fin >= fin))) continue;
        mejor.set(k, { i: { clave: f.key, nombre: f.label, unidad: f.unit ?? "", direccion: f.direction, informe: r.slug, informeNombre: r.name }, vigente, fin });
      }
      return [...mejor.values()].map((x) => x.i);
    },
  });
}

/** Las sedes, para pedir una cifra de una sola sede. */
export function useSedesCifras() {
  return useQuery({
    queryKey: CLAVES.sedes,
    retry: false,
    staleTime: 30 * 60_000,
    queryFn: async (): Promise<SedeRef[]> =>
      (revisar<{ slug: string; name: string }[] | null>(await supabase.from("campuses").select("slug, name").order("position")) ?? []).map((c) => ({ slug: c.slug, nombre: c.name })),
  });
}

/** El plan de trabajo de la facultad de la unidad (API del plan, por la función informe-plan). */
export function usePlanUnidad(unitId: string | undefined, activo: boolean) {
  return useQuery({
    queryKey: ["informes", "plan", unitId ?? ""],
    enabled: activo && Boolean(unitId),
    retry: false,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<RespuestaPlan> => {
      const r = await supabase.functions.invoke("informe-plan", { body: { unit_id: unitId } });
      if (r.error) {
        const ctx = (r.error as { context?: Response }).context;
        let mensaje = r.error.message;
        try {
          const j = ctx ? ((await ctx.json()) as { error?: string }) : null;
          if (j?.error) mensaje = j.error;
        } catch {
          // Sin cuerpo JSON: queda el mensaje del cliente.
        }
        throw new Error(mensaje);
      }
      return r.data as RespuestaPlan;
    },
  });
}

export function usePilares() {
  return useQuery({
    queryKey: CLAVES.pilares,
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<PilarRef[]> => {
      const p = revisar<{ id: string; numeral: string; name: string }[] | null>(await supabase.from("pillars").select("id, numeral, name").order("position")) ?? [];
      const avance = await supabase.from("v_pillar_progress").select("pillar_id, progress");
      const mapa = new Map(((avance.data as { pillar_id: string; progress: number }[] | null) ?? []).map((a) => [a.pillar_id, a.progress]));
      return p.map((x) => ({ ...x, progress: mapa.get(x.id) ?? null }));
    },
  });
}

/* ---------- Anexos (bucket informe-anexos) --------------------------------------- */

export function useAnexos(instancia: string | undefined) {
  return useQuery({
    queryKey: CLAVES.anexos(instancia ?? ""),
    enabled: Boolean(instancia),
    retry: false,
    queryFn: async (): Promise<AnexoRow[]> =>
      revisar<AnexoRow[] | null>(
        await supabase.from("informe_anexos").select("id, instancia_id, n, nombre, tipo, ruta, descripcion, created_at").eq("instancia_id", instancia ?? "").order("n"),
      ) ?? [],
  });
}

const siguienteN = (anexos: AnexoRow[]) => anexos.reduce((m, a) => Math.max(m, a.n), 0) + 1;

export function useSubirAnexo() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { instancia: InstanciaRow; archivo: File; anexos: AnexoRow[] }): Promise<AnexoRow> => {
      if (p.archivo.size > MAX_ANEXO) throw new Error(`«${p.archivo.name}» pesa más de 15 MB.`);
      const ruta = `${p.instancia.unit_id}/${p.instancia.id}/${Date.now()}-${nombreSeguro(p.archivo.name)}`;
      const subida = await supabase.storage.from(BUCKET).upload(ruta, p.archivo, { contentType: p.archivo.type || undefined, upsert: false });
      if (subida.error) throw new Error(`No se pudo subir «${p.archivo.name}»: ${subida.error.message}`);
      const fila = await supabase
        .from("informe_anexos")
        .insert({ instancia_id: p.instancia.id, n: siguienteN(p.anexos), nombre: p.archivo.name, tipo: "archivo", ruta, descripcion: "" })
        .select("id, instancia_id, n, nombre, tipo, ruta, descripcion, created_at")
        .single();
      if (fila.error) {
        await supabase.storage.from(BUCKET).remove([ruta]);
        throw errorDe(fila.error);
      }
      return fila.data as AnexoRow;
    },
    onSuccess: (_f, p) => void cliente.invalidateQueries({ queryKey: CLAVES.anexos(p.instancia.id) }),
  });
}

export function useAgregarEnlace() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { instancia: string; url: string; nombre: string; anexos: AnexoRow[] }) => {
      if (!/^https:\/\/\S+$/i.test(p.url)) throw new Error("Escriba una dirección completa que empiece por https://");
      revisar(await supabase.from("informe_anexos").insert({ instancia_id: p.instancia, n: siguienteN(p.anexos), nombre: p.nombre.trim() || p.url, tipo: "url", ruta: p.url, descripcion: "" }));
    },
    onSuccess: (_x, p) => void cliente.invalidateQueries({ queryKey: CLAVES.anexos(p.instancia) }),
  });
}

/** Anexa varios enlaces de una vez, con numeración correlativa (las evidencias que el sistema ya tiene, 0282). */
export function useAgregarEnlaces() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { instancia: string; enlaces: { url: string; nombre: string; descripcion: string }[]; anexos: AnexoRow[] }) => {
      const validos = p.enlaces.filter((e) => /^https:\/\/\S+$/i.test(e.url) && !p.anexos.some((a) => a.tipo === "url" && a.ruta === e.url));
      if (!validos.length) return;
      const n0 = siguienteN(p.anexos);
      revisar(
        await supabase.from("informe_anexos").insert(
          validos.map((e, k) => ({ instancia_id: p.instancia, n: n0 + k, nombre: (e.nombre.trim() || e.url).slice(0, 200), tipo: "url", ruta: e.url, descripcion: e.descripcion.slice(0, 300) })),
        ),
      );
    },
    onSuccess: (_x, p) => void cliente.invalidateQueries({ queryKey: CLAVES.anexos(p.instancia) }),
  });
}

export function useQuitarAnexo() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (a: AnexoRow) => {
      revisar(await supabase.from("informe_anexos").delete().eq("id", a.id));
      if (a.tipo === "archivo") await supabase.storage.from(BUCKET).remove([a.ruta]);
    },
    onSuccess: (_x, a) => void cliente.invalidateQueries({ queryKey: CLAVES.anexos(a.instancia_id) }),
  });
}

export interface CambiosAnexo {
  nombre: string;
  descripcion: string;
  /** Enlace nuevo (solo los de tipo enlace). */
  url?: string;
  /** Archivo nuevo que reemplaza al anterior (solo los de tipo archivo). */
  archivo?: File;
}

/** Corrige el nombre, la descripción, el enlace o el archivo de un anexo; conserva su número, así los logros que lo citan siguen apuntando a él. */
export function useEditarAnexo() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { instancia: InstanciaRow; anexo: AnexoRow; cambios: CambiosAnexo }) => {
      const { anexo: a, cambios: c } = p;
      const campos: Record<string, string> = { descripcion: c.descripcion.trim() };
      let rutaNueva: string | null = null;
      if (a.tipo === "url") {
        const url = (c.url ?? a.ruta).trim();
        if (!/^https:\/\/\S+$/i.test(url)) throw new Error("Escriba una dirección completa que empiece por https://");
        campos.ruta = url;
        campos.nombre = c.nombre.trim() || url;
      } else {
        campos.nombre = c.nombre.trim() || c.archivo?.name || a.nombre;
        if (c.archivo) {
          if (c.archivo.size > MAX_ANEXO) throw new Error(`«${c.archivo.name}» pesa más de 15 MB.`);
          rutaNueva = `${p.instancia.unit_id}/${p.instancia.id}/${Date.now()}-${nombreSeguro(c.archivo.name)}`;
          const subida = await supabase.storage.from(BUCKET).upload(rutaNueva, c.archivo, { contentType: c.archivo.type || undefined, upsert: false });
          if (subida.error) throw new Error(`No se pudo subir «${c.archivo.name}»: ${subida.error.message}`);
          campos.ruta = rutaNueva;
        }
      }
      const r = await supabase.from("informe_anexos").update(campos).eq("id", a.id);
      if (r.error) {
        if (rutaNueva) await supabase.storage.from(BUCKET).remove([rutaNueva]);
        throw errorDe(r.error);
      }
      // El archivo anterior ya no lo usa nadie.
      if (rutaNueva && a.tipo === "archivo") await supabase.storage.from(BUCKET).remove([a.ruta]);
    },
    onSuccess: (_x, p) => void cliente.invalidateQueries({ queryKey: CLAVES.anexos(p.anexo.instancia_id) }),
  });
}

/** Dirección temporal (10 minutos) para abrir un anexo del bucket privado. */
export async function urlAnexo(a: AnexoRow): Promise<string> {
  if (a.tipo === "url") return a.ruta;
  const r = await supabase.storage.from(BUCKET).createSignedUrl(a.ruta, 600);
  if (r.error || !r.data) throw new Error("No se pudo abrir el anexo.");
  return r.data.signedUrl;
}

/* ---------- Estados ------------------------------------------------------------- */

/**
 * Enviar deja el informe aprobado (0281). Pilo aprende de él en el acto; si la
 * función falla, el informe queda enviado y se avisa (`avisoPilo`).
 */
export function useEnviar() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (i: InstanciaRow): Promise<ResultadoRevision> => {
      const fila = revisar<InstanciaRow>(await supabase.rpc("informe_enviar", { p_instancia: i.id }));
      let avisoPilo: string | null = null;
      try {
        await piloAprender(i.id);
      } catch (e) {
        avisoPilo = e instanceof Error ? e.message : "Pilo no pudo aprender de este informe.";
      }
      return { fila, avisoPilo };
    },
    onSuccess: ({ fila }) => {
      invalidarCiclo(cliente, fila.ciclo_id);
      void cliente.invalidateQueries({ queryKey: CLAVES.cifras(fila.id) });
      void cliente.invalidateQueries({ queryKey: CLAVES.corpus });
    },
  });
}

/**
 * Lo que el sistema ya sabe de la unidad del informe: indicadores de Impacto con
 * sus cifras y evidencias, plan de trabajo (facultades), pilares, revisiones y
 * anexos (0282). En vivo mientras es borrador; después, la foto del envío.
 * Sin la migración devuelve `falta` para no romper la pantalla.
 */
export function useResumenGestion(instancia: string | undefined, estado?: EstadoInstancia) {
  return useQuery({
    queryKey: ["informes", "resumen", instancia, estado ?? null],
    enabled: Boolean(instancia),
    retry: false,
    staleTime: 60_000,
    queryFn: async (): Promise<{ resumen: ResumenGestion | null; falta: boolean }> => {
      const r = await supabase.rpc("informe_resumen_gestion", { p_instancia: instancia });
      if (r.error) {
        if (["42883", "PGRST202", "42P01", "42703"].includes(r.error.code ?? "")) return { resumen: null, falta: true };
        throw new Error(r.error.message);
      }
      return { resumen: (r.data as ResumenGestion | null) ?? null, falta: false };
    },
  });
}

/** Unidades a las que el usuario es destino de informes (su jefe). Vacío para quien no recibe informes. */
export function useMisDestinos() {
  return useQuery({
    queryKey: ["informes", "mis-destinos"],
    queryFn: async (): Promise<string[]> => {
      const r = await supabase.rpc("informe_mis_destinos");
      // Sin la migración 0281 no hay destinos: no es un fallo del usuario.
      if (r.error) return [];
      return (r.data as string[] | null) ?? [];
    },
    staleTime: 5 * 60_000,
  });
}

export interface ResultadoRevision {
  fila: InstanciaRow;
  /** Al aprobar: qué pasó con el aprendizaje de Pilo (nulo si salió bien). */
  avisoPilo: string | null;
}

/**
 * Planeación aprueba o devuelve (con nota). Al aprobar, Pilo copia lo aprobado
 * a su corpus (`aprender`); si la función falla, la aprobación queda y se avisa.
 */
export function useRevisar() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: {
      instancia: InstanciaRow;
      a: Extract<EstadoInstancia, "ok" | "back" | "draft">;
      nota?: string;
      /** Notas ancladas a secciones: quedan además como filas propias en informe_revisiones. */
      porSeccion?: { clave: string; nota: string }[];
    }): Promise<ResultadoRevision> => {
      if (p.a === "back" && !p.nota?.trim()) throw new Error("Escriba una nota para la unidad antes de devolver.");
      const fila = revisar<InstanciaRow>(await supabase.rpc("informe_cambiar_estado", { p_instancia: p.instancia.id, p_a: p.a, p_nota: p.nota?.trim().slice(0, 4000) || null }));
      const secciones = (p.porSeccion ?? []).filter((s) => s.nota.trim());
      if (p.a === "back" && secciones.length) {
        // Las notas por sección ya van dentro de la nota general (§sN · …); estas filas son un apoyo.
        // Las escribe Planeación; la unidad destino devuelve sin ellas.
        await supabase.from("informe_revisiones").insert(secciones.map((s) => ({ instancia_id: p.instancia.id, seccion_clave: s.clave, decision: "devuelto", nota: s.nota.trim() })));
      }
      let avisoPilo: string | null = null;
      if (p.a === "ok") {
        try {
          await piloAprender(p.instancia.id);
        } catch (e) {
          avisoPilo = e instanceof Error ? e.message : "Pilo no pudo aprender de este informe.";
        }
      }
      return { fila, avisoPilo };
    },
    onSuccess: ({ fila }) => {
      invalidarCiclo(cliente, fila.ciclo_id);
      void cliente.invalidateQueries({ queryKey: CLAVES.cifras(fila.id) });
      void cliente.invalidateQueries({ queryKey: CLAVES.corpus });
    },
  });
}

/* ---------- Pilo (función pilo-informes) ---------------------------------------- */

export class ErrorPilo extends Error {}

async function pilo<T>(body: Record<string, unknown>): Promise<T> {
  const r = await supabase.functions.invoke(FUNCION, { body });
  if (r.error) {
    const ctx = (r.error as { context?: Response }).context;
    let mensaje = r.error.message;
    try {
      const j = ctx ? ((await ctx.json()) as { error?: string; code?: string }) : null;
      if (j?.code === "migracion") throw new FaltaMigracion(j.error || "Falta aplicar la migración 0153.");
      if (j?.error) mensaje = j.error;
    } catch (e) {
      if (e instanceof FaltaMigracion) throw e;
    }
    if (!ctx && /failed to send|fetch/i.test(mensaje)) mensaje = `No se pudo llegar a la función ${FUNCION}: ¿está desplegada?`;
    throw new ErrorPilo(mensaje);
  }
  return r.data as T;
}

export interface RedaccionPilo {
  texto: string;
  usadas?: { clave: string; etiqueta: string }[];
  ejemplos_usados?: { origen: string; anio: number; plantilla: string | null; unidad_nombre: string; titulo: string }[];
  avisos?: string[];
}

export const piloRedactar = (instancia_id: string, seccion_clave: string, instruccion?: string) =>
  pilo<RedaccionPilo>({ action: "redactar", instancia_id, seccion_clave, ...(instruccion?.trim() ? { instruccion: instruccion.trim() } : {}) });

/** Lo que Pilo recibe para analizar un apartado: tendencias y hechos, nunca los valores. */
export interface PedidoAnalisisPilo {
  tema: string;
  cifras: { clave: string; etiqueta: string; fuente: string; tendencia: string[] }[];
  hechos: string[];
  largo?: "corto" | "medio";
  actual?: string;
  instruccion?: string;
}

export const piloAnalizar = (instancia_id: string, seccion_clave: string, p: PedidoAnalisisPilo) =>
  pilo<RedaccionPilo>({ action: "analizar", instancia_id, seccion_clave, ...p });

export const piloAprender = (instancia_id: string) => pilo<Record<string, unknown>>({ action: "aprender", instancia_id });

export interface ArchivoParaPilo {
  nombre: string;
  unidad?: string;
  secciones: { titulo: string; texto: string }[];
}

export interface RespuestaIngesta {
  nuevos: number;
  duplicados: number;
  secciones: number;
  descartados?: { archivo: string; titulo: string; motivo: string }[];
}

export const piloIngerir = (anio: number, archivos: ArchivoParaPilo[], plantilla?: Plantilla | null) =>
  pilo<RespuestaIngesta>({ action: "ingerir", anio, ...(plantilla ? { plantilla } : {}), archivos });

export interface PerfilEstilo {
  tipo: string;
  textos: number;
  mediana_palabras: number;
  aperturas: { texto: string; veces: number }[];
  conectores: { texto: string; veces: number }[];
  frases: { texto: string; veces: number }[];
}

/** Lo que Pilo aprendió (`corpus`): conteos y perfil de estilo por tipo de sección. */
export interface Corpus {
  total: number;
  por_origen?: Record<string, number>;
  por_plantilla?: Record<string, number>;
  por_tipo?: Record<string, number>;
  perfiles?: PerfilEstilo[];
}

export function useCorpus(activo: boolean) {
  return useQuery({
    queryKey: CLAVES.corpus,
    enabled: activo,
    retry: false,
    staleTime: 60_000,
    queryFn: () => pilo<Corpus>({ action: "corpus" }),
  });
}

/* ---------- Vista Carta y PDF (migración 0189) ------------------------------------ */

export const BUCKET_PORTADAS = "informe-portadas";
export const MAX_PORTADA = 5 * 1024 * 1024;
const TIPOS_PORTADA = ["image/jpeg", "image/png", "image/webp"];

/** Sin las tablas de 0189 la vista sigue funcionando con valores por defecto; solo guardar exige aplicarla. */
function errorVista(e: ErrorBase): Error {
  return falta(e) ? new FaltaMigracion("Falta aplicar la migración 0189 (Vista Carta y PDF): sin ella la personalización no se puede guardar.") : new Error(e.message ?? "Error de la base de datos");
}

export const CLAVES_VISTA = {
  perfil: (unidad: string) => ["informes", "vista", "perfil", unidad] as const,
  diseno: (instancia: string) => ["informes", "vista", "diseno", instancia] as const,
  imagen: (ruta: string) => ["informes", "vista", "imagen", ruta] as const,
};

/** Lo que devuelve la lectura: la fila cruda (o nada) y si faltan las tablas de 0189. */
export interface LecturaVista {
  fila: Record<string, unknown> | null;
  falta: boolean;
}

export function usePerfilUnidad(unidad: string | undefined) {
  return useQuery({
    queryKey: CLAVES_VISTA.perfil(unidad ?? ""),
    enabled: Boolean(unidad),
    retry: false,
    queryFn: async (): Promise<LecturaVista> => {
      const r = await supabase.from("informe_perfiles").select("unit_id, monograma, acento, logo_ruta, contacto, pie").eq("unit_id", unidad ?? "").maybeSingle();
      if (r.error) {
        if (falta(r.error)) return { fila: null, falta: true };
        throw errorVista(r.error);
      }
      return { fila: (r.data as Record<string, unknown> | null) ?? null, falta: false };
    },
  });
}

export function useGuardarPerfil() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { unidad: string; perfil: { monograma: string; acento: string; logo_ruta: string; contacto: Record<string, string>; pie: string } }) => {
      const r = await supabase.from("informe_perfiles").upsert({ unit_id: p.unidad, ...p.perfil }, { onConflict: "unit_id" });
      if (r.error) throw errorVista(r.error);
    },
    onSuccess: (_x, p) => void cliente.invalidateQueries({ queryKey: CLAVES_VISTA.perfil(p.unidad) }),
  });
}

export function useDisenoInforme(instancia: string | undefined) {
  return useQuery({
    queryKey: CLAVES_VISTA.diseno(instancia ?? ""),
    enabled: Boolean(instancia),
    retry: false,
    queryFn: async (): Promise<LecturaVista> => {
      const r = await supabase.from("informe_diseno").select("instancia_id, papel, portada, cierre, contraportada").eq("instancia_id", instancia ?? "").maybeSingle();
      if (r.error) {
        if (falta(r.error)) return { fila: null, falta: true };
        throw errorVista(r.error);
      }
      return { fila: (r.data as Record<string, unknown> | null) ?? null, falta: false };
    },
  });
}

export function useGuardarDiseno() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { instancia: string; diseno: { papel: string; portada: unknown; cierre: unknown; contraportada: unknown } }) => {
      const r = await supabase.from("informe_diseno").upsert({ instancia_id: p.instancia, ...p.diseno }, { onConflict: "instancia_id" });
      if (r.error) throw errorVista(r.error);
    },
    onSuccess: (_x, p) => void cliente.invalidateQueries({ queryKey: CLAVES_VISTA.diseno(p.instancia) }),
  });
}

/**
 * Sube una foto de portada o un escudo al bucket «informe-portadas»
 * («<unidad>/<archivo>»). Se comprime antes (lado mayor 2000 px) y no puede
 * pasar de 5 MB. Devuelve la ruta que se guarda en el diseño o en el perfil.
 */
export function useSubirImagenPortada() {
  return useMutation({
    mutationFn: async (p: { unidad: string; archivo: File }): Promise<string> => {
      if (!TIPOS_PORTADA.includes(p.archivo.type)) throw new Error("La imagen debe ser JPG, PNG o WebP.");
      const { comprimirImagen } = await import("../udrive/ui/navegador");
      const archivo = await comprimirImagen(p.archivo);
      if (archivo.size > MAX_PORTADA) throw new Error(`«${p.archivo.name}» pesa más de 5 MB incluso comprimida. Pruebe con una imagen más pequeña.`);
      const ruta = `${p.unidad}/${Date.now()}-${nombreSeguro(archivo.name)}`;
      const subida = await supabase.storage.from(BUCKET_PORTADAS).upload(ruta, archivo, { contentType: archivo.type || undefined, upsert: false });
      if (subida.error) {
        const sinBucket = /bucket not found/i.test(subida.error.message);
        throw new Error(sinBucket ? "Falta el bucket «informe-portadas»: aplique la migración 0189 o créelo en Storage (privado, 5 MB)." : `No se pudo subir la imagen: ${subida.error.message}`);
      }
      return ruta;
    },
  });
}

/** Dirección temporal (una hora) de una imagen del bucket privado; una ruta que empieza por «/» es un archivo público del portal. */
export function useUrlImagen(ruta: string | null | undefined, bucket: string = BUCKET_PORTADAS) {
  return useQuery({
    queryKey: bucket === BUCKET_PORTADAS ? CLAVES_VISTA.imagen(ruta ?? "") : [...CLAVES_VISTA.imagen(ruta ?? ""), bucket],
    enabled: Boolean(ruta) && !ruta?.startsWith("/"),
    retry: false,
    staleTime: 50 * 60_000,
    queryFn: async (): Promise<string | null> => {
      const r = await supabase.storage.from(bucket).createSignedUrl(ruta ?? "", 3600);
      return r.error || !r.data ? null : r.data.signedUrl;
    },
  });
}

/* ---------- Galería Institucional (migración 0292) ---------- */

export const BUCKET_GALERIA = "informe-galeria";

export interface ImagenGaleria {
  id: string;
  ruta: string;
  titulo: string;
  activa: boolean;
  orden: number;
}

const CLAVE_GALERIA = ["informes", "galeria"] as const;

/** Las imágenes aprobadas. Sin la migración 0292 la galería queda vacía y la portada usa la foto de siempre. */
export function useGaleria() {
  return useQuery({
    queryKey: CLAVE_GALERIA,
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<ImagenGaleria[]> => {
      const r = await supabase.from("informe_galeria").select("id, ruta, titulo, activa, orden").order("orden").order("created_at", { ascending: false });
      if (r.error) {
        if (falta(r.error)) return [];
        throw new Error(r.error.message ?? "Error de la base de datos");
      }
      return (r.data ?? []) as ImagenGaleria[];
    },
  });
}

/** Solo el administrador: sube la imagen al bucket y la registra en el catálogo. */
export function useSubirAGaleria() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { archivo: File; titulo: string }) => {
      if (!TIPOS_PORTADA.includes(p.archivo.type)) throw new Error("La imagen debe ser JPG, PNG o WebP.");
      const { comprimirImagen } = await import("../udrive/ui/navegador");
      const archivo = await comprimirImagen(p.archivo);
      if (archivo.size > MAX_PORTADA) throw new Error(`«${p.archivo.name}» pesa más de 5 MB incluso comprimida.`);
      const ruta = `${Date.now()}-${nombreSeguro(archivo.name)}`;
      const subida = await supabase.storage.from(BUCKET_GALERIA).upload(ruta, archivo, { contentType: archivo.type || undefined, upsert: false });
      if (subida.error) throw new Error(/bucket not found/i.test(subida.error.message) ? "Falta aplicar la migración 0292 (Galería Institucional)." : `No se pudo subir la imagen: ${subida.error.message}`);
      const r = await supabase.from("informe_galeria").insert({ ruta, titulo: p.titulo.trim().slice(0, 80) });
      if (r.error) {
        await supabase.storage.from(BUCKET_GALERIA).remove([ruta]);
        throw new Error(r.error.message ?? "No se pudo registrar la imagen.");
      }
    },
    onSuccess: () => void cliente.invalidateQueries({ queryKey: CLAVE_GALERIA }),
  });
}

export function useCambiarGaleria() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (p: { id: string; cambios: Partial<Pick<ImagenGaleria, "titulo" | "activa" | "orden">> }) => {
      const r = await supabase.from("informe_galeria").update(p.cambios).eq("id", p.id);
      if (r.error) throw new Error(r.error.message ?? "No se pudo guardar.");
    },
    onSuccess: () => void cliente.invalidateQueries({ queryKey: CLAVE_GALERIA }),
  });
}

export function useQuitarDeGaleria() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (img: ImagenGaleria) => {
      const r = await supabase.from("informe_galeria").delete().eq("id", img.id);
      if (r.error) throw new Error(r.error.message ?? "No se pudo quitar.");
      await supabase.storage.from(BUCKET_GALERIA).remove([img.ruta]);
    },
    onSuccess: () => void cliente.invalidateQueries({ queryKey: CLAVE_GALERIA }),
  });
}
