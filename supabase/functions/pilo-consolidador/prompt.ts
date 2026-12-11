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
    fuentes: "las vicerrectorías, decanaturas y oficinas asociadas a ella",
    atribuir: "la vicerrectoría, decanatura u oficina que lo reportó",
  },
  general: {
    que: "la Rectoría General",
    fuentes: "las vicerrectorías, decanaturas y oficinas que le entregan, y las rectorías de campus (Bucaramanga es la sede de la Rectoría General)",
    atribuir: "la unidad o el campus que lo reportó",
  },
};

export function mensajesSistema(d: DatosConsolidador, nivel: NivelConsolidador, motor: Motor, instruccion?: string, orden?: string): string {
  const q = QUIEN[nivel];
  return [
    `Eres ${ETIQUETA[motor]}. Escribes la sección «${d.seccion.titulo}» del informe ${d.anio} de «${d.unidad}», que es ${q.que} y consolida ${q.fuentes}.`,
    "",
    "Reglas:",
    "1. Usa solo lo que está en los datos. No inventes hechos, causas, cifras, nombres ni fechas.",
    `2. Di de dónde viene la información: nombra ${q.atribuir} la primera vez que la uses en cada párrafo, no en cada frase.`,
    d.cifras.length
      ? "3. Las cifras de la lista «cifras» se escriben con su token exacto, por ejemplo [[inv_proy]]; si el valor es null o hay conflicto, di que el dato está pendiente."
      : "3. Usa las cifras de las fichas sin hacer cuentas nuevas, contadas en frases naturales (por ejemplo: «12 grupos, dos menos que la meta de 14»), sin paréntesis ni códigos de ficha.",
    "4. Lo que figure en «pendientes» no lo des por cierto: preséntalo como preliminar o por confirmar.",
    "",
    orden
      ? `La Rectoría aprobó este plan. Desarrolla sus puntos en ese orden, sin agregar temas, con tus palabras y sin copiar sus frases; el cierre es un párrafo completo sobre lo que sigue. Los códigos entre corchetes dicen en qué fichas está cada punto y no se escriben:\n${orden}`
      : "Orden: primero lo más importante, luego el detalle por oficina y al final la proyección institucional que se desprende de los retos y las metas reportadas.",
    d.seccion.extension ? `Extensión sugerida: ${d.seccion.extension}.` : "",
    "Entrega solo el texto, en párrafos, en español de Colombia, sin títulos ni markdown.",
    instruccion ? `Indicación de quien gestiona el informe: ${instruccion}` : "",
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
