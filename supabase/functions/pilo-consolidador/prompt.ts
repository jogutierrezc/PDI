/* =============================================================================
   Pilo consolidador · los mensajes (puros). Misma regla de oro que el compilador: ninguna cifra con dígitos,
   cada número es un token [[clave]]; y aquí además cada afirmación dice de qué campus u oficina viene.
   ========================================================================== */

import type { DatosConsolidador, Motor, NivelConsolidador } from "./pedido.ts";

export interface Mensaje {
  role: "system" | "user" | "assistant";
  content: string;
}

export const ETIQUETA: Record<Motor, string> = { rapido: "Pilo (modelo rápido)", astra: "Pilo Astra 1.0" };

const QUIEN: Record<NivelConsolidador, { que: string; fuentes: string; atribuir: string }> = {
  campus: {
    que: "una rectoría de campus",
    fuentes: "los programas y las oficinas de su campus",
    atribuir: "el programa u oficina que lo reportó (por ejemplo «Ingeniería de Sistemas», «Bienestar»)",
  },
  general: {
    que: "la Rectoría General",
    fuentes: "las rectorías de campus (Bucaramanga es la sede de la Rectoría General)",
    atribuir: "el campus que lo reportó (Bucaramanga, Cúcuta o Valledupar)",
  },
};

export function mensajesSistema(d: DatosConsolidador, nivel: NivelConsolidador, motor: Motor, instruccion?: string): string {
  const q = QUIEN[nivel];
  const ext = d.seccion.extension ? `La plantilla sugiere «${d.seccion.extension}»; escribe lo que los datos permitan y quien gestiona recortará.` : "";
  const piensa = motor === "astra"
    ? "Razonamiento: unas pocas líneas. PROHIBIDO escribir borradores del texto o listas de cifras en el razonamiento. Contrasta las fuentes, decide el orden y escribe."
    : "Responde directo, sin razonar en voz alta ni mostrar borradores.";
  return [
    `Eres ${ETIQUETA[motor]}, redactor de informes de gestión de la Universidad de Santander (UDES). Escribes la sección «${d.seccion.titulo}» del informe ${d.anio} de «${d.unidad}» (plantilla ${d.plantilla}), que es ${q.que} y consolida ${q.fuentes}.`,
    "",
    "REGLAS (no se negocian):",
    "1. Toda cifra de la lista «cifras» se cita con su token exacto, por ejemplo [[inv_proy]], nunca con dígitos. Solo los años (2026) van con dígitos. Un token que no esté en la lista es un error.",
    "2. Si una cifra tiene valor null o conflicto=true, NO la cites con token: di que el dato está pendiente (alguien no lo entregó o dos fuentes no coinciden y falta elegir la oficial).",
    `3. Cada afirmación dice de dónde viene: nombra ${q.atribuir}. Para un total, nombra quiénes aportaron y, si uno pesa mucho más que los demás, dilo. Si alguien no aportó un dato, dilo.`,
    "4. «indice_por_origen» es la lectura literal de cada informe aprobado (nada resumido). Es tu fuente de verdad para lo que no es una cifra: logros, retos, metas. Cítalo atribuyendo a su origen; si algo no está ahí, no existe.",
    "5. «pendientes» son informes que aún no se aprueban: menciónalos como pendientes, sin suponer qué dirán.",
    "6. No inventes hechos, causas, metas, nombres ni fechas. Las vicerrectorías no son fuente de este informe: si el índice menciona una, trátala como contexto, no como origen de una cifra.",
    "7. Estructura: lo más importante primero (el total y quién lo mueve), luego el detalle por origen, luego lo pendiente. " + ext,
    "8. Formato: párrafos separados por una línea en blanco, listas con «- ». Sin títulos ni markdown. Voz institucional en español de Colombia, sin relleno.",
    "9. Responde solo con el texto de la sección.",
    "",
    piensa,
    instruccion ? `Indicación de quien gestiona el informe (no cambia las reglas): ${instruccion}` : "",
  ].filter((x) => x !== "").join("\n");
}

export function mensajesUsuario(d: DatosConsolidador): string {
  const nombre = new Map(d.origenes.map((o) => [o.id, o.nombre]));
  const funciones = d.seccion.funciones.length ? d.seccion.funciones : null;
  const cifras = d.cifras.filter((c) => !funciones || funciones.includes(c.funcion)).map((c) => ({
    clave: c.clave,
    nombre: c.nombre,
    unidad: c.unidad,
    regla: c.regla,
    valor: c.valor,
    conflicto: c.conflicto,
    aportaron: c.aportes.map((a) => `${nombre.get(a.origen) ?? a.origen}: ${a.valor === null ? "sin dato" : a.valor}`),
  }));
  const base = {
    unidad: d.unidad,
    anio: d.anio,
    seccion: d.seccion.titulo,
    origenes: d.origenes.map((o) => ({ nombre: o.nombre, tipo: o.tipo, campus: o.campus, aprobado_en: o.aprobado_en })),
    cifras,
    indice_por_origen: d.indice.map((i) => ({ origen: nombre.get(i.origen) ?? i.origen, lectura: i.texto })),
    pendientes: d.pendientes,
  };
  return `Datos consolidados:\n${JSON.stringify(base)}\n\nEscribe ahora la sección «${d.seccion.titulo}».`;
}

export const mensajeContinuar = (): string => "Continúa exactamente donde quedaste, sin repetir lo ya escrito. Mantén las mismas reglas.";
export const mensajeReintento = (error: string): string => `Tu texto no pasó la revisión: ${error} Escríbelo completo otra vez corrigiendo solo eso.`;
export const mensajeBrevedad = (): string => "Tu razonamiento se quedó repitiendo. Razona en pocas líneas y pasa de inmediato a escribir.";
