import { describe, expect, it } from "vitest";
import { armarPorSecciones, planearSecciones, redactarSeccion } from "../../supabase/functions/pilo-presentaciones/nucleo";
import { leerPedido } from "../../supabase/functions/pilo-presentaciones/pedido";
import { conviertePorSecciones, dividirInforme, envolverSeccion, leerPlan } from "../../supabase/functions/pilo-presentaciones/secciones";
import { PRESUPUESTO_INFORME } from "../../supabase/functions/pilo-presentaciones/prompt";
import { informeEjemplo } from "../../src/modules/informes/presentacion/ejemplo";

const relleno = (n: number) => `Texto largo de la sección ${n}. `.repeat(700);
const informeLargo = {
  unidad: "Vicerrectoría de Extensión",
  anio: "2026",
  secciones: [1, 2, 3, 4].map((n) => ({
    titulo: `Sección ${n}`,
    tipo: "libre",
    texto: relleno(n),
    dimensiones: [{ titulo: "Dim", filas: [{ etiqueta: `Indicador ${n}`, valor: String(100 * n), anterior: String(50 * n), meta: "—", unidad: "eventos" }] }],
  })),
};

describe("informe por secciones", () => {
  it("un informe pequeño sigue en una sola llamada y uno largo se parte", () => {
    expect(conviertePorSecciones(informeEjemplo, PRESUPUESTO_INFORME)).toBe(false);
    expect(conviertePorSecciones(informeLargo, PRESUPUESTO_INFORME)).toBe(true);
  });
  it("divide en las secciones con contenido y salta las vacías", () => {
    const d = dividirInforme({ anio: "2026", secciones: [{ titulo: "A", texto: "x".repeat(200) }, { titulo: "Vacía" }, { titulo: "B", texto: "y".repeat(200) }] });
    expect(d.secciones.map((s) => s.titulo)).toEqual(["A", "B"]);
    expect(d.cabecera).toEqual({ anio: "2026" });
  });
  it("lee el plan y descarta mensajes de secciones que no existen", () => {
    const d = dividirInforme(informeLargo);
    const p = leerPlan({ titulo: "T", subtitulo: "S", mensajes: [{ seccion: 1, mensaje: "uno" }, { seccion: 9, mensaje: "no existe" }] }, d);
    expect(p?.mensajes).toEqual([{ seccion: 1, mensaje: "uno" }]);
    expect(leerPlan({ titulo: "", subtitulo: "S" }, d)).toBeNull();
  });
  it("envuelve las diapositivas de una sección sin portada ni cierre repetidos", () => {
    const e = envolverSeccion({ diapositivas: [{ tipo: "portada", titulo: "x", subtitulo: "y" }, { tipo: "texto", titulo: "t", parrafos: ["p"] }, { tipo: "cierre", titulo: "z" }] }) as { diapositivas: { tipo: string }[] };
    expect(e.diapositivas.map((x) => x.tipo)).toEqual(["portada", "texto", "cierre"]);
  });
});

describe("informe largo por fases", () => {
  const plan = { titulo: "Informe de gestión 2026", subtitulo: "Vicerrectoría de Extensión", mensajes: [1, 2, 3, 4].map((n) => ({ seccion: n, mensaje: `Mensaje de la sección ${n}` })) };
  const seccion = (n: number) => JSON.stringify({ titulo: "s", diapositivas: [{ tipo: "texto", titulo: `Contenido ${n}`, parrafos: [`Párrafo de la sección ${n}.`] }] });
  const armar = (respuesta: (sistema: string) => string) => {
    const pasos: string[] = [];
    const sistemas: string[] = [];
    const d = {
      emitir: (e: string, datos: Record<string, unknown>) => {
        if (e === "step") pasos.push(String(datos.texto));
      },
      llamar: async (mensajes: { role: string; content: string }[]) => {
        sistemas.push(mensajes[0].content);
        return { texto: respuesta(mensajes[0].content), pensamiento: "" };
      },
    };
    return { d, pasos, sistemas };
  };
  const pedido = { tono: "ejecutivo" as const, informe: informeLargo };

  it("el plan de un informe corto dice «una» sin llamar a Astra", async () => {
    const { d, sistemas } = armar(() => "");
    expect(await planearSecciones(d, { tono: "ejecutivo", informe: informeEjemplo })).toEqual({ modo: "una" });
    expect(sistemas).toHaveLength(0);
  });

  it("plan → una llamada por sección → armado, cada fase por separado", async () => {
    const f1 = armar(() => JSON.stringify(plan));
    const pl = await planearSecciones(f1.d, pedido);
    expect(pl.modo).toBe("secciones");
    if (pl.modo !== "secciones") return;
    expect(pl.secciones.map((x) => x.titulo)).toEqual(["Sección 1", "Sección 2", "Sección 3", "Sección 4"]);

    const f2 = armar((sis) => seccion(Number(sis.match(/SOLO la sección (\d+) de/)![1])));
    const hechas = [];
    for (const x of pl.secciones) hechas.push(await redactarSeccion(f2.d, pedido, x.n, pl.plan));
    expect(f2.pasos[1]).toContain("«Sección 2» (2 de 4)");
    expect(f2.sistemas.every((s) => s.includes("MODO POR SECCIONES"))).toBe(true);

    const r = armarPorSecciones(pedido, pl.plan, hechas, hechas.flatMap((h) => h.ajustes), 12, false);
    const tipos = r.presentacion.diapositivas.map((x) => x.tipo);
    expect([tipos[0], tipos[1], tipos.at(-1)]).toEqual(["portada", "agenda", "cierre"]);
    expect(tipos.filter((t) => t === "seccion")).toHaveLength(4);
    expect(tipos.filter((t) => t === "texto")).toHaveLength(4);
    expect((r.presentacion.diapositivas.find((x) => x.tipo === "seccion") as { bajada?: string }).bajada).toBe("Mensaje de la sección 1");
    expect(r.pensamiento_s).toBe(12);
  });

  it("una sección que no se logra devuelve cero láminas, se dice, y el armado sigue sin ella", async () => {
    const { d } = armar(() => "esto no es json");
    const mala = await redactarSeccion(d, pedido, 3, plan);
    expect(mala.diapositivas).toEqual([]);
    expect(mala.reintento).toBe(true);
    expect(mala.ajustes.join(" ")).toContain("La sección «Sección 3» no se pudo redactar");
    const buenas = [1, 2, 4].map((n) => ({ n, diapositivas: [{ tipo: "texto", titulo: `Contenido ${n}`, parrafos: ["Párrafo."] }] }));
    const r = armarPorSecciones(pedido, plan, [...buenas, { n: 3, diapositivas: mala.diapositivas }], mala.ajustes, 1, true);
    expect(r.presentacion.diapositivas.filter((x) => x.tipo === "seccion")).toHaveLength(3);
    expect(r.ajustes.join(" ")).toContain("«Sección 3»");
  });

  it("el pedido valida las fases", () => {
    const base = { instancia_id: "11111111-2222-3333-4444-555555555555", tono: "ejecutivo", informe: { a: 1 } };
    expect(leerPedido({ ...base, fase: "plan" }).ok).toBe(true);
    expect(leerPedido({ ...base, fase: "seccion" }).ok).toBe(false);
    expect(leerPedido({ ...base, fase: "seccion", seccion: 2, plan: {} }).ok).toBe(true);
    expect(leerPedido({ ...base, fase: "armar", secciones: [{ n: 1, diapositivas: [] }, "x"], plan: {} })).toMatchObject({ ok: true, pedido: { secciones: [{ n: 1, diapositivas: [] }] } });
    expect(leerPedido({ ...base, fase: "otra" }).ok).toBe(false);
  });
});

import { revisarPresentacion } from "../../supabase/functions/pilo-presentaciones/revision";

describe("revisión final", () => {
  const informe = { secciones: [{ titulo: "R", dimensiones: [{ titulo: "D", filas: [{ etiqueta: "Proyectos vinculados al sistema SIGIIP", valor: "3", meta: "11", estado: "rezagada", justificacion: "Tres proyectos están en el sistema desde octubre" }, { etiqueta: "Artículos científicos", valor: "3", meta: "5" }] }] }] };
  const pres = (ds: object[]) => ({ titulo: "t", tono: "ejecutivo", diapositivas: ds }) as never;
  it("avisa los indicadores con meta que no tienen lámina y las notas perdidas", () => {
    const a = revisarPresentacion(pres([{ tipo: "texto", titulo: "Proyectos vinculados al sistema SIGIIP", parrafos: ["3 de 11"] }]), informe);
    expect(a.join(" ")).toContain("«Artículos científicos»");
    expect(a.join(" ")).toContain("La nota de la unidad no acompaña");
  });
  it("sin faltantes no avisa nada, y detecta titulares repetidos", () => {
    const ok = [{ tipo: "texto", titulo: "x", parrafos: ["Proyectos vinculados al sistema SIGIIP: Tres proyectos están en el sistema desde octubre. Artículos científicos"] }];
    expect(revisarPresentacion(pres(ok), informe)).toEqual([]);
    const rep = [{ tipo: "cifras", titulo: "a", titular: "Igual", cifras: [] }, { tipo: "cifras", titulo: "b", titular: "igual", cifras: [] }, ...ok];
    expect(revisarPresentacion(pres(rep), informe).join(" ")).toContain("repite el de la 1");
  });
});
