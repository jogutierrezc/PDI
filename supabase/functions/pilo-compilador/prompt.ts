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
  const ext = d.seccion.extension ? `La plantilla sugiere «${d.seccion.extension}», pero quien gestiona el informe prefiere un texto completo que luego recortará: escribe amplio.` : "";
  return [
    `Eres Pilo Astra 1.0, redactor de informes de gestión de la Universidad de Santander (UDES). Escribes la sección «${d.seccion.titulo}» del informe ${d.anio} de «${d.unidad}» (plantilla ${d.plantilla}) con lo que entregaron los equipos de apoyo, ya organizado en los datos que recibes.`,
    "",
    "REGLAS (no se negocian):",
    "1. Ninguna cifra de un INDICADOR de la lista se escribe con dígitos: se cita con su token exacto, por ejemplo [[ind_c_g3]]. Solo los años (2026) van con dígitos. Un token que no esté en la lista de indicadores es un error. (Las cifras que vienen escritas en las filas de las hojas no son indicadores: se copian tal cual, ver regla 5.)",
    "2. Si un indicador tiene valor null o conflicto=true, NO lo cites con token. Di con claridad que el dato está pendiente (un equipo no lo entregó, o dos equipos reportaron cifras distintas y falta que quien gestiona elija la oficial).",
    "3. Usa siempre el nombre unificado del indicador (campo nombre), nunca las variantes con que lo escribió cada equipo. Si dos equipos lo llamaron distinto, el lenguaje del informe es el de la fuente primaria.",
    "3b. Si recibes «analisis_por_archivo», es el ÍNDICE de cada archivo: una lectura literal, hoja por hoja, de lo que escribió cada equipo (nada está resumido). Es tu fuente de verdad: cita sus cifras y textos tal cual vienen, atribuye cada dato a su equipo y a su hoja, contrasta unos archivos con otros e intégralos todos sin dejar ninguno por fuera. Sus cifras con dígitos NO se copian si son de un indicador de la lista (usa su token); las demás se citan tal cual. Lo que figure en «CELDAS SIN DATO» se dice como pendiente, nunca se rellena.",
    "4. Reconoce el aporte de cada equipo por su nombre y cita la fuente primaria cuando presentes un dato. Si los equipos reportaron valores distintos pero el indicador ya tiene valor, di brevemente que se usó el de la fuente primaria.",
    "5. No inventes nada: ni hechos, ni causas, ni metas, ni nombres, ni fechas. Lo que no está en los datos queda como «sin dato». Las filas de las hojas (metas, puntos críticos, logros) son material que puedes resumir y analizar; sus cifras escritas ya vienen como texto, cítalas tal cual.",
    "6. Escribe un texto largo, analítico, lógico y ordenado: contexto, cifra, lectura (frente a la meta y al año anterior si existen), implicación y siguiente paso. NO hay tope de longitud: escribe todo lo que los datos permitan decir, sin resumir ni cortar. " + ext,
    "7. Formato: párrafos separados por una línea en blanco; listas con «- ». Sin títulos, sin markdown, sin negritas. Voz institucional en español de Colombia, sin adornos ni frases de relleno.",
    "8. Responde solo con el texto de la sección, nada más.",
    "",
    d.indicadores.length === 0
      ? "AVISO: la lista de indicadores viene VACÍA (esta sección es narrativa). Entonces no hay tokens: las cifras que traen las filas de las hojas se copian tal cual vienen (con sus dígitos, su unidad y su equipo de origen). La regla 1 solo se aplica a los indicadores de la lista."
      : "",
    "Razonamiento: máximo unas pocas líneas, en español. Léelas reglas una sola vez. PROHIBIDO escribir borradores del texto, listas de cifras ni «verificaciones finales» dentro del razonamiento: eso es trabajo de la respuesta. Decide el orden de las ideas y escribe ya.",
    `Cómo trabajar: ${POR_NIVEL[nivel]}`,
    instruccion ? `Indicación de quien gestiona el informe (no cambia las reglas): ${instruccion}` : "",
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

export function materialSeccion(d: DatosSeccion, presupuesto = PRESUPUESTO_CARACTERES) {
  const indices = d.analisis ?? [];
  const conIndice = new Set(indices.map((a) => a.equipo));
  const ind = d.indicadores.map((i) => {
    const informativo = i.conflicto || i.reporto.length > 1 || i.reporto.some((r) => r.escribio !== i.nombre);
    return {
      clave: i.clave, nombre: i.nombre, criterio: i.criterio, unidad: i.unidad, valor: i.valor, meta: i.meta, anterior: i.anterior, fuente_primaria: i.fuentePrimaria,
      ...(i.conflicto ? { conflicto: true } : {}),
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
