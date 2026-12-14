/* =============================================================================
   Informes Institucionales · Vista Carta y PDF · las unidades del cuerpo.

   Cada sección del informe se parte en unidades que el paginado reparte en
   hojas: el encabezado, un párrafo, una tabla, una gráfica, una nota de
   fuente. Una unidad sabe dibujarse entera o en un trozo (un párrafo por
   líneas, una tabla por filas con su encabezado repetido). Las reglas de salto
   son las de UDrive (udrive/lib/paginado.ts): una figura con su pie no se
   parte, un título no queda solo al final, nunca menos de dos líneas arriba ni
   abajo.
   ========================================================================== */

import { useMemo } from "react";
import type { ReactNode } from "react";
import { useQueries } from "@tanstack/react-query";
import { UD_CLAVES, pedirContenido } from "../../udrive/datos";
import { normalizarConfig } from "../../udrive/lib/graficas";
import { normalizarContenido } from "../../udrive/lib/tabla";
import { textoNumero } from "../../udrive/lib/valores";
import type { Trozo } from "../../udrive/lib/paginado";
import type { ConfigGrafica, ContenidoTabla } from "../../udrive/tipos";
import { GraficaVista } from "../../udrive/ui/GraficaVista";
import { DIMS } from "../plantillas";
import type { ElementoDrive } from "../types";
import { EncabezadoSeccion } from "./Hoja";
import { ETIQUETA_ESTADO_META, contarEstados } from "./estados";
import { agruparPorSede } from "./sede-filas";
import { numeroDe } from "../cifras-vivas";
import type { EstadoMeta } from "./estados";
import type { EntradaLibro, FilaAccion, FilaIndicador, SeccionLibro } from "./entrada";

/* ---------- Unidad ----------------------------------------------------------------------------------- */

export interface Unidad {
  clave: string;
  /** Índice de la sección a la que pertenece (la franja de la hoja lleva su título). */
  seccion: number;
  nuevaPagina?: boolean;
  pegar?: boolean;
  /** Se puede partir: por líneas (párrafo) o por filas (tabla). */
  partible?: "p" | "t";
  /** Dibuja la unidad entera (t = null) o un trozo. `linea` es el alto medido de una línea de párrafo; `medida` es la copia fuera de pantalla (las gráficas no se dibujan, solo reservan su alto). */
  dibujar(t: Trozo | null, linea: number, medida: boolean, anchos?: readonly number[]): ReactNode;
}

/* ---------- Lo que se lee de UDrive -------------------------------------------------------------------- */

export interface RecursosDrive {
  tablas: ReadonlyMap<string, ContenidoTabla | null>;
  graficas: ReadonlyMap<string, { tabla_id: string | null; config: ConfigGrafica } | null>;
  listo: boolean;
  /** Cambia cuando llegan datos nuevos: obliga a medir otra vez. */
  firma: string;
}

const VACIOS: RecursosDrive = { tablas: new Map(), graficas: new Map(), listo: true, firma: "" };

/** Las tablas y gráficas de UDrive que usa el informe, con la misma caché de los editores de UDrive. */
export function useRecursosDrive(elementos: ElementoDrive[]): RecursosDrive {
  const ids1 = useMemo(() => [...new Set(elementos.map((e) => e.archivoId))], [elementos]);
  const q1 = useQueries({
    queries: ids1.map((id) => ({ queryKey: UD_CLAVES.contenido(id), retry: false, staleTime: 15_000, queryFn: () => pedirContenido(id) })),
  });
  const marca1 = q1.map((q) => `${q.dataUpdatedAt}${q.fetchStatus}`).join(",");

  const ids2 = useMemo(() => {
    const salida: string[] = [];
    for (const e of elementos) {
      if (e.tipo !== "grafica") continue;
      const c = q1[ids1.indexOf(e.archivoId)]?.data?.contenido as { tabla_id?: unknown } | undefined;
      if (c && typeof c.tabla_id === "string" && !ids1.includes(c.tabla_id) && !salida.includes(c.tabla_id)) salida.push(c.tabla_id);
    }
    return salida;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- q1 cambia de identidad en cada render; basta con su marca
  }, [elementos, ids1, marca1]);
  const q2 = useQueries({
    queries: ids2.map((id) => ({ queryKey: UD_CLAVES.contenido(id), retry: false, staleTime: 15_000, queryFn: () => pedirContenido(id) })),
  });
  const marca2 = q2.map((q) => `${q.dataUpdatedAt}${q.fetchStatus}`).join(",");

  return useMemo(() => {
    if (!elementos.length) return VACIOS;
    const tablas = new Map<string, ContenidoTabla | null>();
    const graficas = new Map<string, { tabla_id: string | null; config: ConfigGrafica } | null>();
    const leerTabla = (id: string, crudo: unknown) => tablas.set(id, crudo && typeof crudo === "object" ? normalizarContenido(crudo) : null);
    for (const e of elementos) {
      const crudo = q1[ids1.indexOf(e.archivoId)]?.data?.contenido;
      if (e.tipo === "tabla") leerTabla(e.archivoId, crudo);
      else {
        const c = crudo as { tabla_id?: unknown; config?: unknown } | undefined;
        graficas.set(e.archivoId, c && typeof c === "object" ? { tabla_id: typeof c.tabla_id === "string" ? c.tabla_id : null, config: normalizarConfig(c.config, null) } : null);
      }
    }
    for (const g of graficas.values()) {
      if (g?.tabla_id && !tablas.has(g.tabla_id)) {
        const en1 = ids1.indexOf(g.tabla_id);
        const en2 = ids2.indexOf(g.tabla_id);
        leerTabla(g.tabla_id, en1 >= 0 ? q1[en1]?.data?.contenido : q2[en2]?.data?.contenido);
      }
    }
    const pendiente = (qs: { isPending: boolean; fetchStatus: string }[]) => qs.some((q) => q.isPending && q.fetchStatus !== "idle");
    return { tablas, graficas, listo: !pendiente(q1) && !pendiente(q2), firma: `${marca1}|${marca2}` };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- las consultas se resumen en sus marcas
  }, [elementos, ids1, ids2, marca1, marca2]);
}

/* ---------- Piezas ------------------------------------------------------------------------------------- */

export function Estado({ e }: { e: EstadoMeta | null }) {
  if (!e) {
    return (
      <span className="vi-st vi-st-sin">
        <i aria-hidden="true" />
        Sin meta
      </span>
    );
  }
  return (
    <span className={`vi-st vi-st-${e}`}>
      <i aria-hidden="true" />
      {ETIQUETA_ESTADO_META[e]}
    </span>
  );
}

interface ColT {
  etiqueta: string;
  num?: boolean;
  ancho?: string;
}
interface FilaT {
  celdas: ReactNode[];
  total?: boolean;
  /** La nota de la unidad sobre este dato: va justo debajo, a todo el ancho. */
  detalle?: ReactNode;
  /** Un indicador por sede: su nombre arriba y estas filas debajo, sin partirse entre hojas. */
  grupo?: { titulo: ReactNode; filas: FilaT[] };
}
interface TablaDef {
  titulo?: string;
  columnas: ColT[];
  filas: FilaT[];
  nota?: string;
  clase?: string;
  /** Título que encabeza los trozos que siguen en otra hoja. */
  continua?: string;
  /** Las fuentes de los datos propios, una sola vez al final. */
  fuente?: string;
}

function TablaVi({ def, t, anchos }: { def: TablaDef; t: Trozo | null; anchos?: readonly number[] }) {
  const desde = t?.desde ?? 0;
  const hasta = t?.hasta ?? def.filas.length;
  const primero = t?.primero ?? true;
  const ultimo = t?.ultimo ?? true;
  // Un trozo usa los anchos con que se midió la tabla entera: si no, las filas cambian de alto y la hoja queda casi vacía.
  const fijos = t && !(primero && ultimo) && anchos?.length === def.columnas.length ? anchos : null;
  const celdas = (f: FilaT) =>
    f.celdas.map((c, k) => (
      <td key={k} data-num={def.columnas[k]?.num ? "true" : undefined}>
        {c}
      </td>
    ));
  const renglones = (f: FilaT, clave: string, clase?: string) => [
    <tr key={clave} className={clase} data-total={f.total ? "true" : undefined} data-con-nota={f.detalle ? "true" : undefined}>
      {celdas(f)}
    </tr>,
    f.detalle ? (
      <tr key={`${clave}n`} className="vi-det">
        <td colSpan={def.columnas.length}>{f.detalle}</td>
      </tr>
    ) : null,
  ];
  return (
    <div className="vi-fig">
      {primero && def.titulo ? <p className="vi-cap">{def.titulo}</p> : null}
      {!primero && def.continua ? <p className="vi-cap">{def.continua}</p> : null}
      <table className={def.clase ? `vi-t ${def.clase}` : "vi-t"} data-continua={def.continua ? "true" : undefined} style={fijos ? { tableLayout: "fixed" } : undefined}>
        {fijos ? (
          <colgroup>
            {fijos.map((w, i) => (
              <col key={i} style={{ width: w }} />
            ))}
          </colgroup>
        ) : null}
        <thead>
          <tr>
            {def.columnas.map((c, i) => (
              <th key={i} scope="col" data-num={c.num ? "true" : undefined} style={c.ancho ? { width: c.ancho } : undefined}>
                {c.etiqueta}
              </th>
            ))}
          </tr>
        </thead>
        {def.filas.slice(desde, hasta).map((f, i) => (
          <tbody key={desde + i}>
            {f.grupo ? (
              <>
                <tr className="vi-grupo">
                  <td colSpan={def.columnas.length}>{f.grupo.titulo}</td>
                </tr>
                {f.grupo.filas.map((s, n) => renglones(s, `s${n}`, "vi-sede"))}
              </>
            ) : (
              renglones(f, "f")
            )}
          </tbody>
        ))}
      </table>
      {ultimo && def.fuente ? (
        <p className="vi-nota">
          <b>Fuente (dato propio):</b> {def.fuente}
        </p>
      ) : null}
      {ultimo && def.nota ? (
        <p className="vi-nota">
          <b>Nota.</b> {def.nota}
        </p>
      ) : null}
    </div>
  );
}

/** Una tabla de filas: se parte por filas, repitiendo el encabezado. Las corrientes, solo desde 5. */
function unidadTabla(clave: string, seccion: number, def: TablaDef, extra: Partial<Unidad> = {}): Unidad {
  return {
    clave,
    seccion,
    partible: def.filas.length >= (def.clase ? 2 : 5) ? "t" : undefined,
    dibujar: (t, _l, _m, anchos) => (
      <div className="vi-u">
        <TablaVi def={def} t={t} anchos={anchos} />
      </div>
    ),
    ...extra,
  };
}

/** Un párrafo: se parte por líneas cuando tiene cuatro o más. */
function unidadParrafo(clave: string, seccion: number, contenido: ReactNode): Unidad {
  return {
    clave,
    seccion,
    partible: "p",
    dibujar: (t, linea) => {
      if (!t || (t.primero && t.ultimo) || !linea) {
        return (
          <div className="vi-u">
            <p className="vi-p">{contenido}</p>
          </div>
        );
      }
      return (
        <div className="vi-u" style={t.ultimo ? undefined : { paddingBottom: 0 }}>
          <div style={{ height: (t.hasta - t.desde) * linea, overflow: "hidden" }}>
            <p className="vi-p" style={{ marginTop: -t.desde * linea }}>
              {contenido}
            </p>
          </div>
        </div>
      );
    },
  };
}

const unidadFija = (clave: string, seccion: number, nodo: ReactNode, extra: Partial<Unidad> = {}): Unidad => ({ clave, seccion, dibujar: () => nodo, ...extra });

const parrafosDe = (t: string): string[] => t.split(/\n+/).map((x) => x.trim()).filter(Boolean);

/** Cumplimiento del plan por dimensión: barras apiladas al 100 % (completadas, en proceso, pendientes). */
function GraficaCumplimiento({ filas, titulo }: { filas: { nombre: string; completadas: number; enProceso: number; pendientes: number }[]; titulo: string }) {
  const x0 = 62;
  const x1 = 150;
  const alto = 6.4;
  const H = filas.length * alto + 11;
  const COL = { c: "#12833a", p: "#f0cf7a", n: "#d6dee8" };
  const resumen = filas.map((f) => `${f.nombre}: ${f.completadas} completadas, ${f.enProceso} en proceso, ${f.pendientes} pendientes`).join("; ");
  return (
    <figure className="vi-fig">
      <p className="vi-cap">{titulo}</p>
      <svg className="vi-svg" viewBox={`0 0 180 ${H}`} role="img" aria-label={`${titulo}. ${resumen}`}>
        {filas.map((f, i) => {
          const y = 2 + i * alto;
          const total = f.completadas + f.enProceso + f.pendientes;
          const W = x1 - x0;
          const wc = total ? (W * f.completadas) / total : 0;
          const wp = total ? (W * f.enProceso) / total : 0;
          const wn = total ? W - wc - wp : W;
          const etiqueta = f.nombre.length > 34 ? `${f.nombre.slice(0, 33)}…` : f.nombre;
          const pct = total ? Math.round((f.completadas / total) * 100) : 0;
          return (
            <g key={f.nombre}>
              <text x={0} y={y + 3.9} fontSize="2.8" fill="#16243a" fontWeight={f.nombre === "Total" ? 800 : 600}>
                {etiqueta}
              </text>
              <rect x={x0} y={y + 0.8} width={wc} height={3.6} fill={COL.c} />
              <rect x={x0 + wc} y={y + 0.8} width={wp} height={3.6} fill={COL.p} />
              <rect x={x0 + wc + wp} y={y + 0.8} width={Math.max(0, wn)} height={3.6} fill={COL.n} />
              <text x={x1 + 2} y={y + 3.9} fontSize="2.8" fill="#072b58" fontWeight="800">
                {pct} %
              </text>
              <text x={x1 + 12} y={y + 3.9} fontSize="2.4" fill="#4a5a70">
                {f.completadas}/{total}
              </text>
            </g>
          );
        })}
        {([["c", "Completadas"], ["p", "En proceso"], ["n", "Pendientes"]] as const).map(([k, t], i) => (
          <g key={k}>
            <rect x={x0 + i * 30} y={H - 4.2} width={2.4} height={2.4} fill={COL[k]} />
            <text x={x0 + i * 30 + 3.6} y={H - 2.2} fontSize="2.5" fill="#16243a" fontWeight="600">
              {t}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

/* El informe es un documento público: no lleva direcciones web ni enlaces. De cada soporte queda su título
   (el documento, el origen); la dirección se conserva en el sistema, no en el PDF. */
const URL_SUELTA = /\b(?:https?:\/\/|www\.)[^\s)\]]*[^\s)\].,;:]/gi;
const COLUMNA_ENLACE = /^\s*(enlaces?|url|links?|v[ií]nculos?|direcci[oó]n web|hiperv[ií]nculos?)\s*$/i;
/** Quita las direcciones web de un texto, sin dejar signos huérfanos. */
export const sinUrls = (texto: string): string => texto.replace(URL_SUELTA, "").replace(/\s*[([]\s*[)\]]/g, "").replace(/[ \t]{2,}/g, " ").replace(/\s+([,.;:])/g, "$1").trim();
/** Una tabla libre sin sus columnas de enlace y con las direcciones fuera del resto de las celdas. */
export function tablaPublica(encabezados: string[], filas: string[][]): { encabezados: string[]; filas: string[][] } {
  const quedan = encabezados.map((e, n) => (COLUMNA_ENLACE.test(e) ? -1 : n)).filter((n) => n >= 0);
  return { encabezados: quedan.map((n) => encabezados[n]), filas: filas.map((f) => quedan.map((n) => sinUrls(f[n] ?? ""))) };
}

const fechaCorta = (iso: string) => {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
};

const enlaceEvidencia = (url: string) => (url ? "Con evidencia" : "—");

const COLUMNAS_ACCION_PLAN: ColT[] = [{ etiqueta: "Acción" }, { etiqueta: "Estado", ancho: "22mm" }, { etiqueta: "Avance", num: true, ancho: "15mm" }, { etiqueta: "Actividades", num: true, ancho: "21mm" }, { etiqueta: "Evidencia", ancho: "26mm" }];

const COLUMNAS_INDICADOR: ColT[] = [
  { etiqueta: "Indicador" },
  { etiqueta: "Año anterior", num: true, ancho: "27mm" },
  { etiqueta: "Meta", num: true, ancho: "27mm" },
  { etiqueta: "Resultado y cambio", num: true, ancho: "29mm" },
  { etiqueta: "Frente a la meta", ancho: "31mm" },
];

/** «Respaldo de «Matrícula»: Anexo 2 (Acta), Anexo 5». */
const textoRespaldo = (nombre: string, anexos: { n: number; nombre: string }[]) =>
  `Respaldo de «${nombre || "esta cifra"}»: ${anexos.map((a) => `Anexo ${a.n}${a.nombre ? ` (${a.nombre})` : ""}`).join(", ")}`;

const COLUMNAS_ACCION: ColT[] = [{ etiqueta: "Acción" }, { etiqueta: "Qué se ha hecho" }, { etiqueta: "Finalización", ancho: "28mm" }, { etiqueta: "Proyección", ancho: "32mm" }];

const filaAccionT = (f: FilaAccion): FilaT => ({
  celdas: [
    <>
      <b>{f.nombre}</b>
      {f.descripcion ? <small>{f.descripcion}</small> : null}
    </>,
    f.hecho,
    f.finalizacion || "—",
    f.proyeccion || "—",
  ],
});

/** La fila de un indicador: la nota de la unidad y sus anexos van con el dato, no aparte. */
function filaIndicadorT(f: FilaIndicador, nombre: string = f.etiqueta, bajo: string = f.unidad ?? ""): FilaT {
  const anexos = f.respaldo?.anexos ?? [];
  const pct = f.avance !== null && f.estado && f.estado !== "cumplida" ? `${Math.round(f.avance * 100)} %` : "";
  return {
    celdas: [
      <>
        {nombre}
        {bajo ? <small>{bajo}</small> : null}
      </>,
      f.anterior,
      f.meta,
      <>
        <b>{f.valor}</b>
        {f.variacion !== "—" && f.variacion !== "0" ? <small>{f.variacion}</small> : null}
      </>,
      <>
        <Estado e={f.estado} />
        {pct ? <small>{pct} de la meta</small> : null}
      </>,
    ],
    detalle:
      f.justificacion || anexos.length ? (
        <>
          {f.justificacion ? (
            <p>
              <b>Nota de la unidad:</b> {sinUrls(f.justificacion)}
            </p>
          ) : null}
          {anexos.length ? <p className="vi-logro__ev">{textoRespaldo(f.etiqueta, anexos)}</p> : null}
        </>
      ) : undefined,
  };
}

/** Las filas de una tabla de indicadores, con los que se reportan por sede agrupados. */
function filasIndicador(filas: FilaIndicador[]): FilaT[] {
  return agruparPorSede(filas).map((g) =>
    g.nombre === null
      ? filaIndicadorT(g.filas[0].fila)
      : {
          celdas: [],
          grupo: {
            titulo: (
              <>
                {g.nombre}
                {g.filas[0].fila.unidad ? <small>{g.filas[0].fila.unidad}</small> : null}
              </>
            ),
            filas: g.filas.map((x) => filaIndicadorT(x.fila, x.sede, "")),
          },
        },
  );
}

const fuentesDe = (filas: FilaIndicador[]): string | undefined => [...new Set(filas.map((f) => sinUrls(f.origen.replace(/^Dato propio( · )?/, ""))).filter(Boolean))].join("; ") || undefined;

const tablaIndicadores = (filas: FilaIndicador[], extra: Partial<TablaDef> = {}): TablaDef => ({ columnas: COLUMNAS_INDICADOR, filas: filasIndicador(filas), clase: "vi-t-ind", fuente: fuentesDe(filas), ...extra });

const cumplen = (filas: FilaIndicador[]) => {
  const c = contarEstados(filas.map((f) => f.estado));
  return `${c.superada + c.cumplida} de ${filas.length} cumplen`;
};

const Leyenda = () => (
  <p className="vi-leyenda">
    {(["superada", "cumplida", "parcial", "rezagada"] as EstadoMeta[]).map((e) => (
      <Estado key={e} e={e} />
    ))}
    <span>Parcial: entre 70 % y la meta. Rezagada: menos de 70 %.</span>
  </p>
);

/* ---------- Elementos de UDrive ------------------------------------------------------------------------- */

function celda(c: { tipo: string }, v: unknown): ReactNode {
  if (v === null || v === undefined || v === "") return "";
  return typeof v === "number" ? textoNumero(v) : String(v);
}

function unidadesDrive(s: SeccionLibro, i: number, r: RecursosDrive, elementos: ElementoDrive[] = s.drive, prefijo = `${s.clave}:drive`): Unidad[] {
  return elementos.flatMap((e, k): Unidad[] => {
    const clave = `${prefijo}:${k}`;
    if (e.tipo === "tabla") {
      const t = r.tablas.get(e.archivoId);
      if (!t) return [unidadFija(clave, i, <p className="vi-vacio">{r.listo ? "No se pudo leer la tabla de UDrive: ya no existe o no tiene permiso para verla." : "Cargando la tabla…"}</p>)];
      return [
        unidadTabla(clave, i, {
          titulo: e.titulo.trim() || t.presentacion.titulo,
          columnas: t.columnas.map((c) => ({ etiqueta: c.etiqueta, num: c.tipo === "numero" || c.tipo === "porcentaje" })),
          filas: t.filas.map((f) => ({ celdas: t.columnas.map((c) => celda(c, f.datos[c.clave] ?? null)) })),
          nota: e.nota.trim() || t.presentacion.nota,
        }),
      ];
    }
    const g = r.graficas.get(e.archivoId);
    const datos = g?.tabla_id ? r.tablas.get(g.tabla_id) : null;
    if (!g || !datos) return [unidadFija(clave, i, <p className="vi-vacio">{r.listo ? "No se pudo leer la gráfica de UDrive: ya no existe, no tiene permiso para verla o no tiene tabla de datos." : "Cargando la gráfica…"}</p>)];
    const titulo = e.titulo.trim() || g.config.titulo;
    const nota = e.nota.trim() || g.config.nota;
    return [
      {
        clave,
        seccion: i,
        dibujar: (_t, _l, medida) => (
          <div className="vi-u">
            <figure className="vi-fig">
              {titulo ? <p className="vi-cap">{titulo}</p> : null}
              <div className="vi-graf" style={{ height: "72mm" }} data-graf="true">
                {medida ? null : <GraficaVista tabla={{ columnas: datos.columnas, filas: datos.filas }} config={g.config} altura={272} />}
              </div>
              {nota ? (
                <p className="vi-nota">
                  <b>Nota.</b> {nota}
                </p>
              ) : null}
            </figure>
          </div>
        ),
      },
    ];
  });
}

/* ---------- Las unidades de una sección ---------------------------------------------------------------------- */

/* Las tablas que pasa el consolidador a la síntesis rectoral se reconocen por su encabezado. */
const CUMPLIMIENTO = "Oficina|Cifras con meta|Cumplen|Cerca de la meta|Por fortalecer";
const LISTAS = new Set(["Oficina|Logro", "Oficina|Reto|Oportunidad"]);

/** El cumplimiento va al frente; lo que falta se cuenta una sola vez, al final. */
function unidadesCumplimiento(clave: string, seccion: number, titulo: string, filas: string[][]): Unidad[] {
  const leer = ([nombre, ...v]: string[]) => {
    const [con = 0, cumplen = 0, cerca = 0, faltan = 0] = v.map((x) => numeroDe(x) ?? 0);
    return { nombre, con, cumplen, cerca, faltan, pct: con ? Math.floor((cumplen / con) * 100) : 0 };
  };
  const todas = filas.map(leer);
  const oficinas = todas.filter((x) => x.nombre !== "Total").sort((a, b) => b.pct - a.pct);
  const suma = (k: "con" | "cumplen" | "cerca" | "faltan") => oficinas.reduce((t, x) => t + x[k], 0);
  const total = todas.find((x) => x.nombre === "Total") ?? leer(["Total", ...(["con", "cumplen", "cerca", "faltan"] as const).map((k) => String(suma(k)))]);
  const n = (x: number) => x.toLocaleString("es-CO");
  const u: Unidad[] = [
    unidadFija(
      `${clave}:h`,
      seccion,
      <div className="vi-u">
        <div className="vi-logrado">
          <b>{total.pct} %</b>
          <p>
            <strong>de las metas cumplidas</strong>
            {n(total.cumplen)} de {n(total.con)} cifras con meta alcanzaron o superaron lo propuesto.
          </p>
        </div>
      </div>,
      { pegar: true },
    ),
    unidadTabla(`${clave}:t`, seccion, {
      titulo: titulo.trim() || undefined,
      clase: "vi-t-sint",
      columnas: [{ etiqueta: "Oficina", ancho: "62mm" }, { etiqueta: "Avance" }, { etiqueta: "Cumplimiento", num: true, ancho: "32mm" }],
      filas: oficinas.map((x) => ({
        celdas: [
          x.nombre,
          <div key="b" className="vi-barra" role="img" aria-label={`${x.pct} % cumplidas`}>
            <span className="si" style={{ width: `${(x.cumplen / (x.con || 1)) * 100}%` }} />
            <span className="cerca" style={{ width: `${(x.cerca / (x.con || 1)) * 100}%` }} />
          </div>,
          <>
            <b>{x.pct} %</b>
            <small>
              {n(x.cumplen)} de {n(x.con)}
            </small>
          </>,
        ],
      })),
    }),
  ];
  if (total.cerca + total.faltan > 0)
    u.push(
      unidadFija(
        `${clave}:p`,
        seccion,
        <div className="vi-u">
          <p className="vi-avanza">
            <b>En avance hacia 2027.</b>
            {total.cerca > 0 ? ` ${n(total.cerca)} ${total.cerca === 1 ? "cifra está" : "cifras están"} cerca de su meta (70 % o más).` : ""}
            {total.faltan > 0 ? ` ${n(total.faltan)} ${total.faltan === 1 ? "es una oportunidad" : "son oportunidades"} por fortalecer.` : ""}
          </p>
        </div>,
      ),
    );
  return u;
}

/** Logros y retos: la oficina se nombra una vez, con lo suyo al lado. */
function listaPorOficina(titulo: string, encabezados: string[], filas: string[][]): TablaDef {
  const grupos = new Map<string, string[][]>();
  for (const [oficina, ...resto] of filas) grupos.set(oficina, [...(grupos.get(oficina) ?? []), resto]);
  return {
    titulo: titulo.trim() || undefined,
    clase: "vi-t-sint",
    columnas: [{ etiqueta: "Oficina", ancho: "48mm" }, { etiqueta: encabezados.slice(1).join(" y ").replace("y Oportunidad", "y oportunidad") }],
    filas: [...grupos].map(([oficina, items]) => ({
      celdas: [
        oficina,
        <ul key="l" className="vi-lista">
          {items.map(([texto, oportunidad], i) => (
            <li key={i}>
              {texto}
              {oportunidad ? <small>Oportunidad: {oportunidad}</small> : null}
            </li>
          ))}
        </ul>,
      ],
    })),
  };
}

/** `detalladas`: las cifras que ya salen con todo su detalle en Resultados, para no imprimirlas dos veces. */
function unidadesSeccion(s: SeccionLibro, i: number, r: RecursosDrive, detalladas: ReadonlySet<string> = new Set()): Unidad[] {
  const u: Unidad[] = [];
  const k = (x: string) => `${s.clave}:${x}`;
  u.push({
    clave: `sec:${i}`,
    seccion: i,
    // El informe corre continuo: la sección siguiente empieza donde termina la anterior. `pegar` evita
    // que el título quede solo al final de una hoja.
    pegar: true,
    dibujar: () => (
      <div className="vi-u">
        <EncabezadoSeccion codigo={String(s.numero).padStart(2, "0")} titulo={s.titulo} linea={s.funcion ? `Función sustantiva: ${s.funcion}` : undefined} />
      </div>
    ),
  });

  const texto = (clave: string, t: string, eyebrow?: string) => {
    const ps = parrafosDe(sinUrls(t)).filter((x) => x.trim());
    ps.forEach((p, n) => {
      if (n === 0 && eyebrow) u.push(unidadFija(k(`${clave}:e`), i, <div className="vi-u" style={{ paddingBottom: "1.5mm" }}><span className="vi-eyebrow" style={{ marginBottom: 0 }}>{eyebrow}</span></div>, { pegar: true }));
      u.push(unidadParrafo(k(`${clave}:${n}`), i, p));
    });
  };
  const sinContenido = (t = "Esta sección no tiene contenido.") => u.push(unidadFija(k("vacio"), i, <div className="vi-u"><p className="vi-vacio">{t}</p></div>));

  const bloques = () =>
    s.bloques.forEach((b, n) => {
      if (b.tipo === "texto") texto(`b${n}`, b.texto);
      else if (b.tipo === "drive") u.push(...unidadesDrive(s, i, r, b.drive, k(`b${n}:drive`)));
      else if (b.encabezados.join("|") === CUMPLIMIENTO) u.push(...unidadesCumplimiento(k(`b${n}`), i, b.titulo, b.filas));
      else if (LISTAS.has(b.encabezados.join("|"))) u.push(unidadTabla(k(`b${n}:tabla`), i, listaPorOficina(b.titulo, b.encabezados, tablaPublica(b.encabezados, b.filas).filas)));
      else
        u.push(
          unidadTabla(k(`b${n}:tabla`), i, {
            titulo: b.titulo.trim() || undefined,
            columnas: tablaPublica(b.encabezados, b.filas).encabezados.map((c) => ({ etiqueta: c })),
            filas: tablaPublica(b.encabezados, b.filas).filas.map((f) => ({ celdas: f })),
            nota: b.nota.trim() || undefined,
          }),
        );
    });

  switch (s.tipo) {
    case "narr":
      if (s.texto) texto("t", s.texto);
      else sinContenido();
      break;
    case "pdi":
      if (s.alineacion) {
        s.alineacion.forEach((a, n) => {
          const kp = `p${n}`;
          u.push(unidadFija(k(`${kp}:h`), i, <div className="vi-u"><div className="vi-sub-h"><h3>{a.pilar}</h3><span>Avance del pilar: {a.avance}</span></div></div>, { pegar: true }));
          if (a.aporte) texto(`${kp}:t`, a.aporte, "Aporte de la unidad");
          a.acciones.forEach((x, m) => {
            const ka = `${kp}:a${m}`;
            u.push(unidadFija(k(`${ka}:h`), i, <div className="vi-u"><span className="vi-eyebrow" style={{ marginBottom: 0 }}>{`Acción ${m + 1}${x.titulo ? ` · ${x.titulo}` : ""}`}</span></div>, { pegar: true }));
            if (x.descripcion) texto(`${ka}:d`, x.descripcion);
            x.bloques.forEach((b, q) => {
              if (b.tipo === "texto") texto(`${ka}:b${q}`, b.texto);
              else if (b.tipo === "drive") u.push(...unidadesDrive(s, i, r, b.drive, k(`${ka}:b${q}:drive`)));
              else u.push(unidadTabla(k(`${ka}:b${q}:tabla`), i, { titulo: b.titulo.trim() || undefined, columnas: tablaPublica(b.encabezados, b.filas).encabezados.map((c) => ({ etiqueta: c })), filas: tablaPublica(b.encabezados, b.filas).filas.map((f) => ({ celdas: f })), nota: b.nota.trim() || undefined }));
            });
          });
        });
        if (!s.alineacion.length) sinContenido("No se redactaron aportes a los pilares del Plan de Desarrollo.");
        if (s.texto) texto("t", s.texto, "Lectura de la unidad");
      } else if (s.pilares.length) {
        u.push(unidadTabla(k("pilares"), i, { titulo: "Pilares del Plan de Desarrollo con los que se articula", columnas: [{ etiqueta: "Pilar" }, { etiqueta: "Avance del pilar", num: true, ancho: "34mm" }], filas: s.pilares.map((p) => ({ celdas: [p.nombre, p.avance] })) }));
      } else if (!s.texto) sinContenido("No se marcaron pilares del Plan de Desarrollo.");
      if (s.texto) texto("t", s.texto, "Lectura de la unidad");
      break;
    case "metas":
      if (s.plan.length) {
        u.push(
          unidadTabla(k("plan"), i, {
            titulo: "Objetivos y metas del plan de trabajo",
            columnas: [{ etiqueta: "Acción" }, { etiqueta: "Meta", ancho: "42mm" }, { etiqueta: "Responsable", ancho: "30mm" }, { etiqueta: "Fecha límite", ancho: "30mm" }],
            filas: s.plan.map((a) => ({
              celdas: [
                <>
                  <b>{a.accion}</b>
                  <small>{[a.dimension, a.pilar ? `Pilar ${a.pilar}` : "", a.recursos ? `Recursos: ${a.recursos}` : ""].filter(Boolean).join(" · ")}</small>
                </>,
                a.meta || "—",
                a.responsable || "—",
                fechaCorta(a.fecha),
              ],
            })),
          }),
        );
      }
      if (s.metas.length) {
        const conAnalisis = s.metas.some((m) => m.analisis);
        u.push(
          unidadTabla(k("metas"), i, {
            columnas: [{ etiqueta: "Objetivo" }, { etiqueta: "Meta", num: true, ancho: "22mm" }, { etiqueta: "Alcanzado", num: true, ancho: "22mm" }, { etiqueta: "Estado", ancho: "27mm" }, ...(conAnalisis ? [{ etiqueta: "Análisis", ancho: "52mm" }] : [])],
            filas: s.metas.map((m) => ({
              celdas: [
                <>
                  {m.nombre}
                  {m.donde ? <small>{m.donde}</small> : null}
                </>,
                m.meta,
                m.alcanzado,
                <Estado key="e" e={m.estado} />,
                ...(conAnalisis ? [m.analisis] : []),
              ],
            })),
          }),
        );
        u.push(unidadFija(k("ley"), i, <div className="vi-u"><Leyenda /></div>));
      } else if (!s.plan.length) sinContenido("No se registraron metas.");
      break;
    case "dim": {
      s.dimensiones.forEach((d, n) => {
        if (!d.filas.length && !d.acciones?.length) return;
        u.push(
          unidadFija(
            k(`d${n}:h`),
            i,
            <div className="vi-u">
              <div className="vi-sub-h">
                <h3>{d.titulo}</h3>
                <span>{d.filas.length ? cumplen(d.filas) : d.funcion}</span>
              </div>
            </div>,
            { pegar: true },
          ),
        );
        if (d.filas.length) u.push(unidadTabla(k(`d${n}:t`), i, tablaIndicadores(d.filas, { continua: `${d.titulo} (continúa)` })));
        if (d.acciones?.length) u.push(unidadTabla(k(`d${n}:a`), i, { titulo: "Acciones", columnas: COLUMNAS_ACCION, filas: d.acciones.map(filaAccionT) }));
        // El respaldo de cada cifra y de cada acción: sus anexos y, debajo, sus tablas y gráficas de UDrive.
        [...d.filas.map((f) => ({ nombre: f.etiqueta, respaldo: f.respaldo })), ...(d.acciones ?? []).map((a) => ({ nombre: a.nombre, respaldo: a.respaldo }))].forEach((x, m) => {
          if (!x.respaldo) return;
          const kr = `d${n}:r${m}`;
          // Los anexos de una cifra ya van en su fila; los de una acción, aquí.
          if (m >= d.filas.length && x.respaldo.anexos.length) u.push(unidadFija(k(`${kr}:e`), i, <div className="vi-u"><p className="vi-logro__ev">{textoRespaldo(x.nombre, x.respaldo.anexos)}</p></div>));
          u.push(...unidadesDrive(s, i, r, x.respaldo.drive, k(`${kr}:drive`)));
        });
      });
      if (s.avancesPlan.length) {
        u.push(unidadFija(k("ap:h"), i, <div className="vi-u"><div className="vi-sub-h"><h3>Avances del plan de trabajo</h3><span>Dato del plan, por dimensión del plan</span></div></div>, { pegar: true }));
        u.push(
          unidadTabla(k("ap:t"), i, {
            columnas: [{ etiqueta: "Acción", ancho: "62mm" }, { etiqueta: "Avance", num: true, ancho: "15mm" }, { etiqueta: "Último seguimiento" }, { etiqueta: "Evidencia", ancho: "26mm" }],
            filas: s.avancesPlan.map((a) => ({
              celdas: [
                <>
                  <b>{a.accion}</b>
                  <small>{a.dimensionNombre}</small>
                </>,
                a.avance === null ? "—" : `${a.avance} %`,
                a.nota || "—",
                enlaceEvidencia(a.evidencia),
              ],
            })),
          }),
        );
      }
      if (s.otros.length) {
        u.push(unidadFija(k("o:h"), i, <div className="vi-u"><div className="vi-sub-h"><h3>Otros datos de la unidad</h3></div></div>, { pegar: true }));
        u.push(unidadTabla(k("o:t"), i, tablaIndicadores(s.otros, { continua: "Otros datos de la unidad (continúa)" })));
      }
      const hayFilas = s.dimensiones.some((d) => d.filas.length || d.acciones?.length) || s.otros.length;
      if (s.dimensiones.some((d) => d.filas.length) || s.otros.length) u.push(unidadFija(k("ley"), i, <div className="vi-u"><Leyenda /></div>));
      if (s.texto) texto("t", s.texto, "Lectura de la unidad");
      else if (!hayFilas) sinContenido("Todavía no hay cifras conectadas en esta sección.");
      break;
    }
    case "matriz": {
      const sin = s.sintesis;
      if (sin?.plan) {
        const p = sin.plan;
        const av = (v: number | null) => (v === null ? "—" : `${v} %`);
        u.push(
          unidadTabla(k("plan"), i, {
            titulo: "Objetivos y metas: avance del plan de trabajo por dimensión",
            columnas: [{ etiqueta: "Dimensión" }, { etiqueta: "Acciones", num: true, ancho: "17mm" }, { etiqueta: "Completadas", num: true, ancho: "23mm" }, { etiqueta: "En proceso", num: true, ancho: "21mm" }, { etiqueta: "Avance", num: true, ancho: "18mm" }],
            filas: [
              ...p.dimensiones.map((d) => ({ celdas: [d.nombre, String(d.total), String(d.completadas), String(d.enProceso), av(d.avance)] })),
              { total: true, celdas: ["Total", String(p.total), String(p.completadas), String(p.enProceso), av(p.avance)] },
            ],
          }),
        );
      }
      const det = sin?.plan?.detalle;
      if (sin?.plan && det?.acciones.length) {
        const p = sin.plan;
        const tonoEst = (e: string) => (e === "Completado" ? "vi-st vi-st-cumplida" : e === "En proceso" ? "vi-st vi-st-parcial" : "vi-st vi-st-sin");
        u.push(
          unidadFija(
            k("plan:g"),
            i,
            <div className="vi-u">
              <GraficaCumplimiento
                titulo="Cumplimiento del plan de trabajo por dimensión (acciones)"
                filas={[...p.dimensiones.map((d) => ({ nombre: d.nombre, completadas: d.completadas, enProceso: d.enProceso, pendientes: d.pendientes })), { nombre: "Total", completadas: p.completadas, enProceso: p.enProceso, pendientes: p.pendientes }]}
              />
            </div>,
          ),
        );
        u.push(
          unidadTabla(k("plan:acc"), i, {
            titulo: "Acciones del plan de trabajo",
            columnas: COLUMNAS_ACCION_PLAN,
            filas: det.acciones.map((a) => ({
              celdas: [
                <>
                  <b>{a.accion}</b>
                  <small>{a.dimensionNombre}{a.responsable ? ` · ${a.responsable}` : ""}</small>
                </>,
                <span key="e" className={tonoEst(a.estado)}><i aria-hidden="true" />{a.estado}</span>,
                a.avance === null ? "—" : `${a.avance} %`,
                a.actividades ? `${a.cumplidas}/${a.actividades}` : "—",
                enlaceEvidencia(a.evidencia),
              ],
            })),
          }),
        );
        const enAvance = det.acciones.filter((a) => a.estado === "En proceso");
        if (enAvance.length) {
          u.push(
            unidadTabla(k("plan:proc"), i, {
              titulo: "Procesos en avance",
              columnas: [{ etiqueta: "Acción", ancho: "62mm" }, { etiqueta: "Avance", num: true, ancho: "15mm" }, { etiqueta: "Último seguimiento" }],
              filas: enAvance.map((a) => ({ celdas: [a.accion, a.avance === null ? "—" : `${a.avance} %`, a.nota || "Sin nota de seguimiento"] })),
            }),
          );
        }
        if (det.cumplidas.length) {
          u.push(
            unidadTabla(k("plan:cum"), i, {
              titulo: `Actividades completadas (${det.actividades.cumplidas} de ${det.actividades.total})`,
              columnas: [{ etiqueta: "Actividad" }, { etiqueta: "Acción" }, { etiqueta: "Fecha", ancho: "22mm" }, { etiqueta: "Evidencia", ancho: "26mm" }],
              filas: det.cumplidas.map((x) => ({ celdas: [x.descripcion, x.accion, fechaCorta(x.fecha), enlaceEvidencia(x.evidencia)] })),
            }),
          );
        }
      }
      if (sin?.metas) {
        const c = sin.metas.conteo;
        u.push(
          unidadParrafo(
            k("metas"),
            i,
            <>
              <b>Metas con resultado: {sin.metas.total}.</b> {c.superada} superadas, {c.cumplida} cumplidas, {c.parcial} parciales, {c.rezagada} rezagadas y {c.sinMeta} sin meta para comparar.
            </>,
          ),
        );
      }
      const grupos = new Map<string, FilaIndicador[]>();
      for (const f of s.matriz) grupos.set(f.dim, [...(grupos.get(f.dim) ?? []), f]);
      if (s.matriz.length) {
        const nombreDim = (id: string) => (id ? (Object.values(DIMS_TITULOS).find((d) => d.id === id)?.titulo ?? s.matriz.find((f) => f.dim === id)?.dimNombre ?? id) : "Datos de la unidad");
        const filas: FilaT[] = [...grupos.entries()].map(([id, fs]) => {
          const c = contarEstados(fs.map((f) => f.estado));
          const seg = (cls: string, n: number) => (n ? <span key={cls} className={cls} style={{ flex: n }}>{n}</span> : null);
          return {
            celdas: [
              nombreDim(id),
              String(c.superada),
              String(c.cumplida),
              String(c.parcial),
              String(c.rezagada),
              String(c.sinMeta),
              <div key="b" className="vi-stk" role="img" aria-label={`${c.superada} superadas, ${c.cumplida} cumplidas, ${c.parcial} parciales, ${c.rezagada} rezagadas, ${c.sinMeta} sin meta`}>
                {seg("s", c.superada)}
                {seg("c", c.cumplida)}
                {seg("p", c.parcial)}
                {seg("r", c.rezagada)}
                {seg("n", c.sinMeta)}
              </div>,
            ],
          };
        });
        const t = contarEstados(s.matriz.map((f) => f.estado));
        filas.push({ total: true, celdas: ["Total", String(t.superada), String(t.cumplida), String(t.parcial), String(t.rezagada), String(t.sinMeta), String(s.matriz.length)] });
        u.push(
          unidadTabla(k("resumen"), i, {
            titulo: "Estado de los indicadores por dimensión",
            columnas: [{ etiqueta: "Dimensión" }, { etiqueta: "Superada", num: true, ancho: "17mm" }, { etiqueta: "Cumplida", num: true, ancho: "17mm" }, { etiqueta: "Parcial", num: true, ancho: "15mm" }, { etiqueta: "Rezagada", num: true, ancho: "17mm" }, { etiqueta: "Sin meta", num: true, ancho: "16mm" }, { etiqueta: "Distribución", ancho: "38mm" }],
            filas,
          }),
        );
        u.push(unidadFija(k("ley"), i, <div className="vi-u"><Leyenda /></div>));
        const rezagadas = s.matriz.filter((f) => f.estado === "rezagada" && detalladas.has(f.clave));
        if (rezagadas.length) u.push(unidadTabla(k("rezagadas"), i, tablaIndicadores(rezagadas, { titulo: `Indicadores rezagados (${rezagadas.length})`, continua: "Indicadores rezagados (continúa)", fuente: undefined })));
        const resto = s.matriz.filter((f) => !detalladas.has(f.clave));
        if (resto.length) u.push(unidadTabla(k("todas"), i, tablaIndicadores(resto, { titulo: resto.length === s.matriz.length ? "Indicadores del informe" : "Otros indicadores del informe", continua: "Indicadores del informe (continúa)" })));
      } else if (!s.texto && !s.bloques.length && !sin?.plan && !sin?.metas) sinContenido("Todavía no hay cifras incluidas en el informe.");
      if (s.texto) texto("t", s.texto, s.matriz.length ? "Lectura de la unidad" : undefined);
      bloques();
      break;
    }
    case "filas":
      if (s.filas.length) {
        u.push(
          unidadTabla(k("filas"), i, {
            columnas: tablaPublica(s.columnas, s.filas).encabezados.map((c) => ({ etiqueta: c })),
            filas: tablaPublica(s.columnas, s.filas).filas.map((f) => ({ celdas: f })),
          }),
        );
      } else sinContenido();
      break;
    case "logros":
      if (s.logros.length) {
        s.logros.forEach((l, n) => {
          const kl = `l${n}`;
          u.push(
            unidadFija(
              k(`${kl}:h`),
              i,
              <div className="vi-u">
                <div className="vi-logro">
                  <b className="vi-logro__n">{String(n + 1).padStart(2, "0")}</b>
                  <h3>{l.titulo || "Logro sin título"}</h3>
                </div>
              </div>,
              { pegar: true },
            ),
          );
          parrafosDe(l.resultado ?? "").forEach((p, m) => u.push(unidadParrafo(k(`${kl}:p${m}`), i, p)));
          if (l.anexo !== null) u.push(unidadFija(k(`${kl}:e`), i, <div className="vi-u"><p className="vi-logro__ev">Evidencia: Anexo {l.anexo}</p></div>));
          u.push(...unidadesDrive(s, i, r, l.drive ?? [], k(`${kl}:drive`)));
        });
      } else sinContenido();
      break;
    case "libre":
      bloques();
      if (!s.bloques.some((b) => (b.tipo === "texto" ? b.texto : b.tipo === "drive" ? b.drive.length : b.filas.length))) sinContenido();
      break;
    case "evid":
    case "anexos":
      if (s.anexos.length) {
        u.push(
          unidadTabla(k("anexos"), i, {
            columnas: [{ etiqueta: "N.º", ancho: "14mm" }, { etiqueta: "Documento" }, { etiqueta: "Descripción", ancho: "70mm" }],
            filas: s.anexos.map((a) => ({
              celdas: [
                String(a.n),
                <>
                  {a.nombre}
                                  </>,
                a.descripcion,
              ],
            })),
            nota: "Los archivos se entregan aparte, en la carpeta del informe.",
          }),
        );
      } else if (!s.evidenciasPlan.length && !s.bloques.length) sinContenido("No se cargaron anexos.");
      bloques();
      if (s.evidenciasPlan.length) {
        u.push(
          unidadTabla(k("evp"), i, {
            titulo: "Evidencias de las acciones y actividades del plan",
            columnas: [{ etiqueta: "Origen" }, { etiqueta: "Soporte", ancho: "46mm" }],
            filas: s.evidenciasPlan.map((e) => ({ celdas: [e.origen, "Con evidencia"] })),
          }),
        );
      }
      break;
  }

  if (s.tipo !== "libre") u.push(...unidadesDrive(s, i, r));

  if (s.fuente) {
    u.push(
      unidadFija(
        k("fuente"),
        i,
        <div className="vi-u vi-u--pie">
          <p className="vi-src">
            <b>Fuente:</b> {s.fuente}
          </p>
        </div>,
      ),
    );
  }
  return u;
}

const DIMS_TITULOS = Object.values(DIMS);

export function unidadesDelLibro(e: EntradaLibro, r: RecursosDrive): Unidad[] {
  const detalladas = new Set(e.secciones.filter((s) => s.tipo === "dim").flatMap((s) => [...s.dimensiones.flatMap((d) => d.filas), ...s.otros].map((f) => f.clave)));
  return e.secciones.flatMap((s, i) => unidadesSeccion(s, i, r, detalladas));
}
