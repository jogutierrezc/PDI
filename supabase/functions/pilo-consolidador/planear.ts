/* =============================================================================
   Pilo · planear el informe antes de redactarlo (puro: `llamar` se inyecta).

   Una sola tarea: decir qué va en cada sección y con qué fichas. No redacta.
   La respuesta es JSON y un punto solo se acepta si cita fichas que existen.
   ========================================================================== */

import type { Mensaje } from "./prompt.ts";
import { leerPedidoValidacion, type FichaPedida } from "./validar.ts";

export interface SeccionPedida {
  clave: string;
  titulo: string;
  guia: string;
}

export interface PlanSeccion {
  clave: string;
  enfoque: string;
  puntos: { idea: string; fichas: string[] }[];
  proyeccion: string;
  vacios: string[];
}

export class ErrorPlan extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
  }
}

/** Caracteres de fichas que caben holgados en una sola lectura. */
export const TOPE_FICHAS = 220_000;

const SISTEMA = `Planeas el informe anual de la Rectoría de la Universidad de Santander. Recibes las secciones del informe y fichas numeradas tomadas de los informes de las oficinas.
Tu única tarea es decir cómo armar cada sección. No la redactes.
- Cada punto es una idea de una frase, pensada para la Rectoría (qué significa para la Universidad), y cita las fichas que la sostienen.
- Cada ficha se usa en una sola sección; solo la Presentación y la Introducción pueden retomar las principales.
- En "vacios" di qué información le falta a la sección. Si no le falta nada, deja la lista vacía.
Responde solo con JSON: {"secciones":[{"clave":"s3","enfoque":"una frase","puntos":[{"idea":"una frase","fichas":["F1","F2"]}],"proyeccion":"una frase","vacios":["una frase"]}]}`;

export function leerPedidoPlan(cuerpo: unknown): { secciones: SeccionPedida[]; fichas: FichaPedida[] } {
  const lista = (cuerpo as { secciones?: unknown } | null)?.secciones;
  const secciones = (Array.isArray(lista) ? lista : [])
    .slice(0, 20)
    .map((x) => {
      const s = x as Record<string, unknown>;
      return { clave: String(s.clave ?? "").slice(0, 20), titulo: String(s.titulo ?? "").slice(0, 200), guia: String(s.guia ?? "").slice(0, 300) };
    })
    .filter((s) => s.clave && s.titulo);
  if (!secciones.length) throw new ErrorPlan("No hay secciones que planear.", "pedido");
  return { secciones, fichas: leerPedidoValidacion(cuerpo) };
}

const frase = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 500);

export function leerPlan(texto: string, secciones: SeccionPedida[], validas: Set<string>): PlanSeccion[] | null {
  const a = texto.indexOf("{");
  const b = texto.lastIndexOf("}");
  if (a < 0 || b < a) return null;
  let j: { secciones?: unknown };
  try {
    j = JSON.parse(texto.slice(a, b + 1));
  } catch {
    return null;
  }
  if (!Array.isArray(j.secciones)) return null;
  const porClave = new Map(j.secciones.map((x) => [String((x as Record<string, unknown>)?.clave ?? ""), x as Record<string, unknown>]));
  const plan = secciones.flatMap((s) => {
    const p = porClave.get(s.clave);
    if (!p) return [];
    const puntos = (Array.isArray(p.puntos) ? p.puntos : []).flatMap((x) => {
      const q = x as Record<string, unknown>;
      const idea = frase(q.idea);
      const fichas = (Array.isArray(q.fichas) ? q.fichas.map(String) : []).filter((id) => validas.has(id));
      return idea && fichas.length ? [{ idea, fichas }] : [];
    });
    return [{ clave: s.clave, enfoque: frase(p.enfoque), puntos, proyeccion: frase(p.proyeccion), vacios: (Array.isArray(p.vacios) ? p.vacios : []).map(frase).filter(Boolean).slice(0, 8) }];
  });
  return plan.length ? plan : null;
}

export async function planear(
  d: { emitir: (evento: string, datos: unknown) => void; llamar: (mensajes: Mensaje[]) => Promise<{ texto: string }> },
  pedido: { secciones: SeccionPedida[]; fichas: FichaPedida[] },
): Promise<PlanSeccion[]> {
  const lineas = pedido.fichas.map((f) => `${f.id} | ${f.tipo} | ${f.oficina} | ${f.texto}`).join("\n");
  if (lineas.length > TOPE_FICHAS) throw new ErrorPlan("Son demasiadas fichas para planear de una vez. Desmarque algunas en el índice.", "datos_grandes");
  d.emitir("step", { id: "planear", label: `Planeando ${pedido.secciones.length} secciones con ${pedido.fichas.length} fichas` });
  const mensajes: Mensaje[] = [
    { role: "system", content: SISTEMA },
    { role: "user", content: `Secciones:\n${pedido.secciones.map((s) => `${s.clave} | ${s.titulo}${s.guia ? ` | ${s.guia}` : ""}`).join("\n")}\n\nFichas:\n${lineas}` },
  ];
  const validas = new Set(pedido.fichas.map((f) => f.id));
  let plan = leerPlan((await d.llamar(mensajes)).texto, pedido.secciones, validas);
  if (!plan) plan = leerPlan((await d.llamar([...mensajes, { role: "user", content: "Responde únicamente con el JSON pedido." }])).texto, pedido.secciones, validas);
  if (!plan) throw new ErrorPlan("Pilo no respondió en el formato esperado. Intente de nuevo.", "formato");
  d.emitir("step", { id: "listo", label: "Plan listo" });
  return plan;
}
