/* =============================================================================
   Consolidador de la Rectoría · la sección de síntesis y la de anexos (puro).

   La síntesis sale de los logros, las acciones, las cifras y los retos de las
   oficinas. Pilo redacta el texto; las tablas las arma el código con lo que
   escribió cada una, sin reescribir nada.
   ========================================================================== */

import type { BloqueLibre, ContenidoSeccion } from "../types";
import { estadoMeta } from "../vista/estados";
import type { Ficha, TipoFicha } from "./fichas";

export const GUIA_SINTESIS = "Síntesis ejecutiva breve por función sustantiva y proyecciones 2027, desde logros, acciones, cifras y retos. Puede retomar fichas de otras secciones.";

export const INSTRUCCION_SINTESIS =
  "Síntesis ejecutiva: máximo tres párrafos cortos. Di lo esencial de Investigación, Extensión, Enseñanza y Gestión administrativa y financiera, y cierra con las proyecciones 2027, apoyadas solo en retos, acciones y metas reportados. No listes indicadores, logros ni retos uno por uno: van en gráficas y tablas.";

/** Lo que cada oficina pone en la síntesis: los primeros que escribió; desmarcando en el índice entran los siguientes. */
export const POR_OFICINA = 2;

/** «Reto: … · Aprendizaje: … · Oportunidad: …» → el reto y la oportunidad; lo que venga de otra forma, entero. */
function retoYOportunidad(texto: string): [string, string] {
  const campo = (nombre: string) => texto.match(new RegExp(`(?:^| · )${nombre}: (.*?)(?= · [^·:]+: |$)`))?.[1] ?? "";
  const reto = campo("Reto");
  return reto ? [reto, campo("Oportunidad")] : [texto, ""];
}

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
    const e = suyas.flatMap((f) => (f.cifra ? (estadoMeta(f.cifra.actual, f.cifra.meta, f.cifra.mayorMejor) ?? []) : []));
    const cumplen = e.filter((x) => x === "cumplida" || x === "superada").length;
    const cerca = e.filter((x) => x === "parcial").length;
    return e.length ? [{ oficina, v: [e.length, cumplen, cerca, e.length - cumplen - cerca] }] : [];
  });
  const fila = (nombre: string, v: number[]) => [nombre, ...v.map((x) => x.toLocaleString("es-CO"))];
  const total = [0, 1, 2, 3].map((k) => cuentas.reduce((s, c) => s + c.v[k], 0));
  const de = (t: TipoFicha) => porOficina(fichas.filter((f) => f.tipo === t)).flatMap(([oficina, suyas]) => suyas.slice(0, POR_OFICINA).map((f) => ({ oficina, texto: f.texto })));
  return [
    ...tabla("Resultados por oficina frente a la meta", ["Oficina", "Cifras con meta", "Cumplen", "Cerca de la meta", "Por fortalecer"], cuentas.length ? [...cuentas.map((c) => fila(c.oficina, c.v)), fila("Total", total)] : []),
    ...tabla("Logros por oficina", ["Oficina", "Logro"], de("logro").map((x) => [x.oficina, x.texto])),
    ...tabla("Retos y oportunidades para 2027", ["Oficina", "Reto", "Oportunidad"], de("reto").map((x) => [x.oficina, ...retoYOportunidad(x.texto)])),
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
