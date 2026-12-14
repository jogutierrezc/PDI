/* =============================================================================
   Consolidador de la Rectoría · la sección de síntesis y la de anexos (puro).

   La síntesis sale de los logros, las acciones, las cifras y los retos de las
   oficinas. Pilo redacta el texto; las tablas las arma el código con lo que
   escribió cada una, sin reescribir nada.
   ========================================================================== */

import type { BloqueLibre, ContenidoSeccion } from "../types";
import type { Ficha, TipoFicha } from "./fichas";

export const GUIA_SINTESIS = "Síntesis por función sustantiva desde logros, acciones, cifras y retos de las oficinas, y proyecciones 2027. Puede retomar fichas de otras secciones.";

export const INSTRUCCION_SINTESIS =
  "Es la síntesis del informe. Recorre Investigación, Extensión, Enseñanza y Gestión administrativa y financiera: qué se logró, con qué acciones y cifras, y qué reto queda. Cierra con las proyecciones 2027, apoyadas solo en los retos, acciones y metas que reportaron las oficinas. No repitas listas de indicadores.";

const DE_SINTESIS = new Set<TipoFicha>(["logro", "accion", "cifra", "reto"]);
export const paraSintesis = (fichas: Ficha[]): Ficha[] => fichas.filter((f) => DE_SINTESIS.has(f.tipo) || f.seccion === "Balance");

const porOficina = (fichas: Ficha[]) => {
  const m = new Map<string, Ficha[]>();
  for (const f of fichas) m.set(f.oficina, [...(m.get(f.oficina) ?? []), f]);
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, "es"));
};

const tabla = (titulo: string, encabezados: string[], filas: string[][]): BloqueLibre[] => (filas.length ? [{ id: `cons-${titulo}`, tipo: "tabla", titulo, nota: "", origen: "Consolidador", cargada: new Date().toISOString(), encabezados, filas }] : []);

export function tablasDeSintesis(fichas: Ficha[]): BloqueLibre[] {
  const cuentas = porOficina(fichas).flatMap(([oficina, suyas]) => {
    const con = suyas.flatMap((f) => (f.cifra && f.cifra.actual !== null && f.cifra.meta !== null ? [f.cifra] : []));
    const si = con.filter((c) => (c.mayorMejor ? c.actual! >= c.meta! : c.actual! <= c.meta!)).length;
    return con.length ? [{ oficina, con: con.length, si }] : [];
  });
  const n = (v: number) => v.toLocaleString("es-CO");
  const fila = (nombre: string, con: number, si: number) => [nombre, n(con), n(si), n(con - si)];
  const total = cuentas.reduce((s, c) => ({ con: s.con + c.con, si: s.si + c.si }), { con: 0, si: 0 });
  const de = (t: TipoFicha) => porOficina(fichas.filter((f) => f.tipo === t)).flatMap(([oficina, suyas]) => suyas.map((f) => [oficina, f.texto]));
  return [
    ...tabla("Resultados por oficina frente a la meta", ["Oficina", "Cifras con meta", "Cumplen", "No cumplen"], cuentas.length ? [...cuentas.map((c) => fila(c.oficina, c.con, c.si)), fila("Total", total.con, total.si)] : []),
    ...tabla("Logros por oficina", ["Oficina", "Logro"], de("logro")),
    ...tabla("Retos y oportunidades para 2027", ["Oficina", "Reto u oportunidad"], de("reto")),
  ];
}

export const tablaDeAnexos = (fichas: Ficha[]): BloqueLibre[] =>
  tabla(
    "Anexos de las oficinas",
    ["Oficina", "Anexo"],
    porOficina(fichas.filter((f) => f.tipo === "evidencia")).flatMap(([oficina, suyas]) => suyas.map((f) => [oficina, f.texto])),
  );

/** El contenido con las tablas puestas; las que ya estaban con ese título se reemplazan. */
export function conTablas(contenido: ContenidoSeccion, nuevas: BloqueLibre[]): ContenidoSeccion {
  const titulos = new Set(nuevas.map((b) => (b.tipo === "tabla" ? b.titulo : "")));
  return { ...contenido, bloques: [...(contenido.bloques ?? []).filter((b) => !(b.tipo === "tabla" && titulos.has(b.titulo))), ...nuevas] };
}
