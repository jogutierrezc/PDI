/* =============================================================================
   Pilo presentaciones · redacción por secciones.

   Un informe largo (el de Extensión tiene 128 páginas) no cabe entero en el contexto de Astra: hasta
   ahora se podaba por rondas y se perdía detalle. Aquí se parte por secciones: primero un plan corto
   (el hilo de la historia: un mensaje por sección) y luego una llamada por sección con solo lo suyo y
   las cifras de su libro. El armado final (portada, agenda, portadas de sección y cierre) lo hace el
   código. Módulo puro: sin red ni base.
   ========================================================================== */

import { textoDelLibro } from "./cifras.ts";
import type { LibroCifras } from "./cifras.ts";
import { LIM } from "./esquema.ts";
import { compactarInforme, mensajeSistema } from "./prompt.ts";
import type { Mensaje } from "./prompt.ts";
import type { Tono } from "./tonos.ts";

export interface SeccionInforme {
  n: number;
  titulo: string;
  datos: Record<string, unknown>;
  /** Tamaño del texto de la sección (caracteres de su JSON). */
  tamano: number;
}

export interface Dividido {
  cabecera: Record<string, unknown>;
  secciones: SeccionInforme[];
}

/** El informe en la forma de `entradaLibro`, partido en sus secciones con contenido. */
export function dividirInforme(informe: unknown): Dividido {
  const o = (informe && typeof informe === "object" ? informe : {}) as Record<string, unknown>;
  const { secciones: crudas, ...cabecera } = o;
  const secciones: SeccionInforme[] = [];
  if (Array.isArray(crudas)) {
    for (const s of crudas) {
      if (!s || typeof s !== "object") continue;
      const datos = s as Record<string, unknown>;
      const tamano = compactarInforme(datos, 1_000_000).texto.length;
      if (tamano < 60) continue; // una sección vacía no es una lámina
      secciones.push({ n: secciones.length + 1, titulo: String(datos.titulo ?? `Sección ${secciones.length + 1}`).replace(/\s+/g, " ").trim(), datos, tamano });
    }
  }
  return { cabecera, secciones };
}

/** ¿Conviene redactar por secciones? Cuando el informe, compactado de una vez, ya pierde detalle. */
export function conviertePorSecciones(informe: unknown, presupuesto: number): boolean {
  const d = dividirInforme(informe);
  return d.secciones.length >= 2 && compactarInforme(informe, presupuesto).recortado;
}

/** Cuántas diapositivas puede escribir Astra para una sección, según su tamaño. */
export const topeDeSeccion = (s: SeccionInforme): { min: number; max: number } => ({ min: 2, max: Math.max(3, Math.min(10, 2 + Math.ceil(s.tamano / 7000))) });

export interface Plan {
  titulo: string;
  subtitulo: string;
  etiqueta?: string;
  /** El mensaje de cada sección (por su número), en una frase. */
  mensajes: { seccion: number; mensaje: string }[];
}

const REGLAS_COMUNES = `Español de Colombia, sin frases de relleno, sin emojis. Toda cifra, nombre, fecha o enlace debe estar en el informe o en el libro de cifras. No inventes.`;

export function mensajesPlan(tono: Tono, d: Dividido, libro: LibroCifras): Mensaje[] {
  const resumen = d.secciones.map((s) => `Sección ${s.n}: «${s.titulo}» (${s.tamano} caracteres)\n${compactarInforme(s.datos, 1800).texto}`).join("\n\n");
  const destacadas = textoDelLibro(libro, 5000).texto;
  return [
    {
      role: "system",
      content: `Eres Pilo, el asistente de la Universidad de Santander. Vas a convertir un informe de gestión largo en una presentación y lo harás por secciones. Ahora solo planeas el hilo: qué debe llevarse el público de cada sección. ${REGLAS_COMUNES}
Responde SOLO un objeto JSON: {"titulo": "título de la presentación (≤${LIM.titulo})", "subtitulo": "unidad y marco del informe (≤${LIM.subtitulo})", "etiqueta": "opcional, ≤${LIM.etiqueta}", "mensajes": [{"seccion": <número>, "mensaje": "una frase con la conclusión de la sección, con su cifra si la hay (≤130 caracteres)"}]}
Un mensaje por sección, en el orden del informe. Los mensajes son conclusiones («La producción creció 77 % frente al año anterior»), no nombres de tema. Lo cumplido primero; lo pendiente con calma. No uses cifras que no estén en el informe o en el libro.
Antes de responder, razona en inglés lo que necesites. La respuesta final es únicamente el JSON.`,
    },
    { role: "user", content: `Voz: ${tono}.\n\nSECCIONES (resumen):\n${resumen}\n\nCIFRAS DESTACADAS DEL LIBRO:\n${destacadas || "(sin cifras comparables)"}` },
  ];
}

/** Lee el plan; si no se puede, devuelve null y el llamador arma uno de respaldo con los títulos. */
export function leerPlan(raw: unknown, d: Dividido): Plan | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const limpio = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const titulo = limpio(o.titulo, LIM.titulo);
  const subtitulo = limpio(o.subtitulo, LIM.subtitulo);
  if (!titulo || !subtitulo) return null;
  const mensajes = (Array.isArray(o.mensajes) ? o.mensajes : []).flatMap((m) => {
    const x = (m && typeof m === "object" ? m : {}) as Record<string, unknown>;
    const seccion = Number(x.seccion);
    const mensaje = limpio(x.mensaje, 160);
    return Number.isInteger(seccion) && seccion >= 1 && seccion <= d.secciones.length && mensaje ? [{ seccion, mensaje }] : [];
  });
  const etiqueta = limpio(o.etiqueta, LIM.etiqueta);
  return { titulo, subtitulo, ...(etiqueta ? { etiqueta } : {}), mensajes };
}

export function planDeRespaldo(d: Dividido): Plan {
  const unidad = typeof d.cabecera.unidad === "string" ? d.cabecera.unidad : "";
  const anio = typeof d.cabecera.anio === "string" || typeof d.cabecera.anio === "number" ? String(d.cabecera.anio) : "";
  return { titulo: `Informe de gestión${anio ? ` ${anio}` : ""}`, subtitulo: unidad || "Universidad de Santander", mensajes: [] };
}

/** Las cifras del libro que pertenecen a una sección (por su título). */
export function libroDeSeccion(libro: LibroCifras, s: SeccionInforme): LibroCifras {
  const cifras = libro.cifras.filter((c) => c.seccion === s.titulo);
  const numeros = new Set<string>();
  for (const c of cifras) for (const t of [c.cambio, c.cambio_pct, c.avance_meta]) for (const n of t.match(/\d+(?:[.,]\d+)?/g) ?? []) numeros.add(n);
  return { cifras, numeros };
}

export function mensajesSeccion(tono: Tono, s: SeccionInforme, total: number, mensaje: string | undefined, libro: LibroCifras): Mensaje[] {
  const { min, max } = topeDeSeccion(s);
  const texto = compactarInforme(s.datos, 38_000).texto;
  const cifras = textoDelLibro(libro, 9_000).texto;
  const sistema = `${mensajeSistema(tono)}

MODO POR SECCIONES (manda sobre lo anterior)
Estás redactando SOLO la sección ${s.n} de ${total}: «${s.titulo}». El sistema pone la portada, la agenda, la portada de la sección y el cierre: tú NO las escribas. Devuelve {"titulo": "...", "tono": "${tono}", "diapositivas": [...]} con entre ${min} y ${max} diapositivas de contenido (sin portada, agenda, seccion ni cierre), en el orden del informe, cubriendo todo lo que esta sección trae.${mensaje ? `\nEl mensaje de esta sección en el hilo de la presentación es: «${mensaje}». Que el titular de su primera lámina lo diga con sus cifras.` : ""}`;
  return [
    { role: "system", content: sistema },
    { role: "user", content: `SECCIÓN DEL INFORME (JSON; las cifras ya están resueltas):\n${texto}${cifras ? `\n\nLIBRO DE CIFRAS DE ESTA SECCIÓN (calculado por el sistema; úsalo tal cual):\n${cifras}` : ""}` },
  ];
}

/** Las diapositivas de una sección, entre dos marcadores para pasar por el validador (que exige portada y cierre). */
export function envolverSeccion(raw: unknown): unknown {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const ds = Array.isArray(o.diapositivas) ? o.diapositivas.filter((x) => !(x && typeof x === "object" && ["portada", "cierre", "agenda", "seccion"].includes(String((x as Record<string, unknown>).tipo)))) : [];
  return { titulo: "sección", diapositivas: [{ tipo: "portada", titulo: "·", subtitulo: "·" }, ...ds, { tipo: "cierre", titulo: "·" }] };
}
