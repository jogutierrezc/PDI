/* =============================================================================
   Pilo compilador · los mensajes para Astra (puro).

   Escribe UNA sección de texto del informe con lo que entregaron los equipos de apoyo, ya organizado. Reglas
   duras: ninguna cifra con dígitos (todo número es un token [[clave]] de un indicador dado), nada inventado,
   y SIN tope de longitud: el texto es tan largo como lo pidan los datos.
   ========================================================================== */

import type { DatosSeccion, Nivel } from "./pedido.ts";

export interface Mensaje {
  role: "system" | "user" | "assistant";
  content: string;
}

export const ESFUERZO: Record<Nivel, "low" | "medium" | "high"> = { rapida: "low", compleja: "medium", investigacion: "high" };

const POR_NIVEL: Record<Nivel, string> = {
  rapida: "Lee los datos y escribe de corrido; no repases.",
  compleja: "Compara cada cifra con su meta y su año anterior cuando existan, ordena las ideas y revisa que cada token exista antes de escribir.",
  investigacion: "Contrasta cada cifra con su fuente primaria y con lo que dijo cada equipo, busca contradicciones entre indicadores y entre hojas, y solo después escribe. Señala lo que no cuadra.",
};

export function mensajesSistema(d: DatosSeccion, nivel: Nivel, instruccion?: string): string {
  return [
    `Eres Pilo Astra 1.0. Escribes la sección «${d.seccion.titulo}» del informe ${d.anio} de «${d.unidad}» (Universidad de Santander) con lo que entregaron sus equipos.`,
    "",
    "Reglas:",
    "1. Ninguna cifra de un INDICADOR de la lista se escribe con dígitos: usa su token exacto, por ejemplo [[ind_c_g3]]. Si su valor es null o tiene conflicto=true, di que el dato está pendiente. La comparación con la meta y con el año anterior ya viene en «lectura»: cuéntala con palabras.",
    "2. Usa solo lo que está en los datos. No inventes hechos, causas, metas, nombres ni fechas. Lo que aparezca en «analisis_por_archivo» o en las hojas se cita como viene.",
    "3. Di qué equipo aportó cada cosa y llama a cada indicador por su nombre en la lista.",
    "",
    d.indicadores.length === 0 ? "La lista de indicadores viene VACÍA: no hay tokens; las cifras de las hojas se copian como vienen." : "",
    "NO hay tope de longitud: desarrolla todo lo que los datos permitan, en orden: qué pasó, qué significa y qué sigue.",
    "Entrega solo el texto, en párrafos separados por una línea en blanco (listas con «- »), en español de Colombia, sin títulos ni markdown.",
    nivel === "investigacion" ? POR_NIVEL.investigacion : "",
    instruccion ? `Indicación de quien gestiona el informe: ${instruccion}` : "",
  ].filter((x) => x !== "").join("\n");
}

/** Fase «archivo»: analizar UN archivo a fondo y dejar notas para la redacción final. Sin tope de longitud ni de razonamiento. */
export function mensajesSistemaArchivo(d: DatosSeccion, archivo: string, nivel: Nivel, instruccion?: string): string {
  return [
    `Eres Pilo Astra 1.0, analista de informes de gestión de la Universidad de Santander (UDES). Vas a analizar UN SOLO archivo, el de «${archivo}», que aporta a la sección «${d.seccion.titulo}» del informe ${d.anio} de «${d.unidad}» (plantilla ${d.plantilla}). Otros archivos se analizan aparte; luego se redactará la sección con las notas de todos.`,
    "",
    "Tu entrega son NOTAS DE ANÁLISIS de este archivo, no el texto final de la sección:",
    "1. Revisa todo el material del archivo, hoja por hoja y fila por fila; no saltes ninguna. No hay tope de longitud ni de tiempo.",
    "2. Extrae cada logro, actividad, resultado, meta, punto crítico, reto, evidencia y fuente, con sus cifras TAL COMO VIENEN (con dígitos, unidad y la hoja de origen). Aquí sí se escriben los dígitos: son notas, no el texto del informe.",
    "3. Señala lo que no cuadra: contradicciones dentro del archivo, datos incompletos o ambiguos, cifras sin fuente. Señala también qué indicadores de la lista toca este archivo (por su clave) y con qué valor los reporta.",
    "4. No inventes nada: ni hechos, ni causas, ni cifras. Lo que falta, anótalo como «sin dato».",
    "5. Formato: texto plano, párrafos separados por una línea en blanco y listas con «- ». Sin markdown ni negritas. Español de Colombia.",
    "6. Responde solo con las notas, nada más.",
    "",
    "Razonamiento: razona con todo el cuidado que el archivo pida, pero no repitas las reglas ni te quedes dando vueltas sobre lo mismo; cuando hayas entendido el archivo, escribe las notas.",
    `Cómo trabajar: ${POR_NIVEL[nivel]}`,
    instruccion ? `Indicación de quien gestiona el informe: ${instruccion}` : "",
  ].filter((x) => x !== "").join("\n");
}

export function mensajesUsuarioArchivo(d: DatosSeccion, archivo: string): string {
  const base = { unidad: d.unidad, anio: d.anio, seccion: d.seccion.titulo, archivo, equipos: d.equipos, indicadores_que_toca: d.indicadores.map((i) => ({ clave: i.clave, nombre: i.nombre, unidad: i.unidad, valor: i.valor, meta: i.meta, anterior: i.anterior, fuente_primaria: i.fuentePrimaria, reportaron: i.reporto.map((r) => `${r.equipo}: «${r.escribio}» = ${r.valor ?? "sin número"}`) })), hojas: d.hojas };
  return `Material del archivo «${archivo}»:\n${JSON.stringify(base)}\n\nEscribe ahora las notas de análisis de este archivo.`;
}

/** Tope del material que se le manda a Astra por sección (~50 mil tokens). Un pedido de 500 KB tarda más de 100 s solo en leerse. */
export const PRESUPUESTO_CARACTERES = 180_000;

/**
 * Lo que de verdad necesita la redacción final. Las hojas de un equipo que ya tiene su ÍNDICE (`analisis`, la lectura
 * literal de esas mismas hojas) no se repiten; de un indicador solo se listan quienes lo reportaron cuando aporta algo
 * (varios equipos, conflicto o un nombre distinto). Si aun así pasa del presupuesto, se recorta el índice parejo por archivo.
 */
/**
 * El índice se usa tal cual (es la fuente de verdad). Solo si no cabe, se recorta por prioridad: siempre enteros el
 * encabezado del archivo, las hojas que van a ESTA sección, las «cifras tal como vienen» y las «celdas sin dato»;
 * las hojas de otras secciones se acortan parejo (siguen dando contexto para un resumen o unas conclusiones).
 */
export function ajustarIndice(indices: { equipo: string; notas: string }[], titulo: string, libre: number): { equipo: string; notas: string }[] {
  if (indices.reduce((n, a) => n + a.notas.length, 0) <= libre) return indices;
  const marca = `→ sección «${titulo}»`;
  const trozos = indices.map((a) => a.notas.split(/(?=^(?:HOJA «|CIFRAS TAL COMO|CELDAS SIN DATO))/m).map((t) => ({ t, ajeno: t.startsWith("HOJA «") && !t.split("\n", 1)[0].includes(marca) })));
  const fijo = trozos.flat().filter((x) => !x.ajeno).reduce((n, x) => n + x.t.length, 0);
  const ajenos = trozos.flat().filter((x) => x.ajeno).length;
  const tope = ajenos ? Math.max(400, Math.floor((libre - fijo) / ajenos) - 80) : 0;
  const ajustado = indices.map((a, i) => ({
    ...a,
    notas: trozos[i].map((x) => (x.ajeno && x.t.length > tope ? `${x.t.slice(0, tope).trimEnd()}\n[… hoja de otra sección, recortada por tamaño]\n` : x.t)).join(""),
  }));
  // Último recurso: lo imprescindible por sí solo no cabe; se recorta parejo por archivo.
  const total = ajustado.reduce((n, a) => n + a.notas.length, 0);
  if (total <= libre) return ajustado;
  const porArchivo = Math.max(1_500, Math.floor(libre / ajustado.length));
  return ajustado.map((a) => (a.notas.length > porArchivo ? { ...a, notas: `${a.notas.slice(0, porArchivo)}\n[… recortado por tamaño: el resto de este archivo no cabe en la lectura]` } : a));
}

/** La comparación ya hecha, sin dígitos: así Pilo no calcula ni se enreda con cómo escribir la diferencia. */
export function lecturaDe(i: { valor: number | null; meta: number | null; anterior: number | null }): string {
  if (i.valor === null) return "";
  return [
    i.meta === null ? "" : i.valor === i.meta ? "igual a la meta" : i.valor > i.meta ? "por encima de la meta" : "por debajo de la meta",
    i.anterior === null ? "" : i.valor === i.anterior ? "igual que el año anterior" : i.valor > i.anterior ? "subió frente al año anterior" : "bajó frente al año anterior",
  ].filter(Boolean).join("; ");
}

export function materialSeccion(d: DatosSeccion, presupuesto = PRESUPUESTO_CARACTERES) {
  const indices = d.analisis ?? [];
  const conIndice = new Set(indices.map((a) => a.equipo));
  const ind = d.indicadores.map((i) => {
    const informativo = i.conflicto || i.reporto.length > 1 || i.reporto.some((r) => r.escribio !== i.nombre);
    return {
      clave: i.clave, nombre: i.nombre, criterio: i.criterio, unidad: i.unidad, valor: i.valor, meta: i.meta, anterior: i.anterior, fuente_primaria: i.fuentePrimaria,
      ...(i.conflicto ? { conflicto: true } : {}),
      ...(lecturaDe(i) ? { lectura: lecturaDe(i) } : {}),
      ...(informativo ? { reportaron: i.reporto.map((r) => `${r.equipo}: «${r.escribio}» = ${r.valor ?? "sin número"}`) } : {}),
    };
  });
  const hojas = d.hojas.filter((h) => !conIndice.has(h.equipo));
  const base = { unidad: d.unidad, anio: d.anio, seccion: d.seccion.titulo, equipos: d.equipos, indicadores: ind, hojas, texto_previo: d.textosPrevios };
  const resto = JSON.stringify(base).length;
  const libre = Math.max(20_000, presupuesto - resto);
  const analisis = ajustarIndice(indices, d.seccion.titulo, libre);
  return { ...base, analisis_por_archivo: analisis };
}

export function mensajesUsuario(d: DatosSeccion): string {
  return `Datos organizados:\n${JSON.stringify(materialSeccion(d))}\n\nEscribe ahora la sección «${d.seccion.titulo}».`;
}

export const mensajeContinuar = (): string => "Continúa exactamente donde quedaste, sin repetir lo ya escrito ni saludar. Mantén las mismas reglas.";
export const mensajeReintento = (error: string): string => `Tu texto no pasó la revisión: ${error} Escríbelo completo otra vez corrigiendo solo eso.`;

export const mensajeBrevedad = (): string => "Tu razonamiento anterior se quedó repitiendo lo mismo. Razona en pocas líneas (no más de unos cientos de palabras), no repitas las reglas ni escribas borradores, y pasa de inmediato a escribir el texto de la sección.";
