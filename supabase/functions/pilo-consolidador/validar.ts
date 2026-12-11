/* =============================================================================
   Pilo · validar la información antes de redactar (puro: `llamar` se inyecta).

   Una sola tarea y pocas reglas: con eso Astra razona y termina. Las cuentas ya
   vienen hechas en las fichas. La respuesta es JSON y solo se acepta lo que
   señale fichas que existen.
   ========================================================================== */

import type { Mensaje } from "./prompt.ts";

export const TIPOS_HALLAZGO = ["contradiccion", "sin_respaldo", "incompleto"] as const;

export interface FichaPedida {
  id: string;
  oficina: string;
  tipo: string;
  texto: string;
}

export interface Hallazgo {
  tipo: (typeof TIPOS_HALLAZGO)[number];
  fichas: string[];
  problema: string;
}

export class ErrorValidacion extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
  }
}

/** Caracteres de fichas por llamada. Las cifras van en todas, para contrastar contra ellas. */
export const LOTE = 36_000;

const SISTEMA = `Eres el revisor del informe de la Rectoría de la Universidad de Santander. Recibes fichas numeradas tomadas de los informes de las oficinas.
Tu única tarea es encontrar problemas en la información:
- "contradiccion": una afirmación que una cifra desmiente, o dos fichas que dicen cosas distintas sobre lo mismo.
- "sin_respaldo": un resultado importante que se afirma sin ninguna cifra ni evidencia que lo muestre.
- "incompleto": falta algo sin lo cual la ficha no se entiende.
Señala solo lo que se vea en las fichas. Si todo está bien, la lista va vacía.
Responde solo con JSON: {"problemas":[{"tipo":"contradiccion","fichas":["F1","F2"],"problema":"una frase clara en español"}]}`;

export function leerPedidoValidacion(cuerpo: unknown): FichaPedida[] {
  const lista = (cuerpo as { fichas?: unknown } | null)?.fichas;
  const fichas = (Array.isArray(lista) ? lista : [])
    .slice(0, 2000)
    .map((x) => {
      const f = x as Record<string, unknown>;
      return { id: String(f.id ?? ""), oficina: String(f.oficina ?? "").slice(0, 160), tipo: String(f.tipo ?? "").slice(0, 20), texto: String(f.texto ?? "").slice(0, 2000) };
    })
    .filter((f) => /^F\d+$/.test(f.id) && f.texto);
  if (!fichas.length) throw new ErrorValidacion("No hay fichas que validar.", "pedido");
  return fichas;
}

const linea = (f: FichaPedida) => `${f.id} | ${f.tipo} | ${f.oficina} | ${f.texto}`;

export function enLotes(fichas: FichaPedida[], tope = LOTE): string[] {
  const cifras = fichas.filter((f) => f.tipo === "cifra").map(linea).join("\n");
  const lotes: string[] = [];
  let actual: string[] = [];
  let largo = cifras.length;
  for (const l of fichas.filter((f) => f.tipo !== "cifra").map(linea)) {
    if (actual.length && largo + l.length > tope) {
      lotes.push([cifras, ...actual].filter(Boolean).join("\n"));
      actual = [];
      largo = cifras.length;
    }
    actual.push(l);
    largo += l.length + 1;
  }
  if (actual.length || !lotes.length) lotes.push([cifras, ...actual].filter(Boolean).join("\n"));
  return lotes;
}

export function leerRespuesta(texto: string, validas: Set<string>): Hallazgo[] | null {
  const a = texto.indexOf("{");
  const b = texto.lastIndexOf("}");
  if (a < 0 || b < a) return null;
  let j: { problemas?: unknown };
  try {
    j = JSON.parse(texto.slice(a, b + 1));
  } catch {
    return null;
  }
  if (!Array.isArray(j.problemas)) return null;
  return j.problemas.flatMap((x) => {
    const p = x as Record<string, unknown>;
    const fichas = (Array.isArray(p.fichas) ? p.fichas.map(String) : []).filter((id) => validas.has(id));
    const problema = String(p.problema ?? "").trim().slice(0, 500);
    const tipo = (TIPOS_HALLAZGO as readonly string[]).includes(String(p.tipo)) ? (p.tipo as Hallazgo["tipo"]) : "contradiccion";
    return fichas.length && problema ? [{ tipo, fichas, problema }] : [];
  });
}

export async function validar(
  d: { emitir: (evento: string, datos: unknown) => void; llamar: (mensajes: Mensaje[]) => Promise<{ texto: string }> },
  fichas: FichaPedida[],
): Promise<Hallazgo[]> {
  const validas = new Set(fichas.map((f) => f.id));
  const lotes = enLotes(fichas);
  const todos = new Map<string, Hallazgo>();
  for (const [i, lote] of lotes.entries()) {
    d.emitir("step", { id: "validar", label: lotes.length > 1 ? `Revisando las fichas, parte ${i + 1} de ${lotes.length}` : `Revisando ${fichas.length} fichas` });
    const mensajes: Mensaje[] = [{ role: "system", content: SISTEMA }, { role: "user", content: lote }];
    let r = leerRespuesta((await d.llamar(mensajes)).texto, validas);
    if (!r) r = leerRespuesta((await d.llamar([...mensajes, { role: "user", content: "Responde únicamente con el JSON pedido." }])).texto, validas);
    if (!r) throw new ErrorValidacion("Pilo no respondió en el formato esperado. Intente de nuevo.", "formato");
    for (const h of r) todos.set(`${h.tipo}|${[...h.fichas].sort().join(",")}`, h);
  }
  d.emitir("step", { id: "listo", label: todos.size ? `Encontré ${todos.size} ${todos.size === 1 ? "problema" : "problemas"}` : "No encontré problemas" });
  return [...todos.values()];
}
