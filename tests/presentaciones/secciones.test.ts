import { describe, expect, it } from "vitest";
import { generar } from "../../supabase/functions/pilo-presentaciones/nucleo";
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

describe("generar por secciones", () => {
  const plan = JSON.stringify({ titulo: "Informe de gestión 2026", subtitulo: "Vicerrectoría de Extensión", mensajes: [1, 2, 3, 4].map((n) => ({ seccion: n, mensaje: `Mensaje de la sección ${n}` })) });
  const seccion = (n: number) => JSON.stringify({ titulo: "s", diapositivas: [{ tipo: "texto", titulo: `Contenido ${n}`, parrafos: [`Párrafo de la sección ${n}.`] }] });

  function armar(falla: number[] = []) {
    const pasos: string[] = [];
    const sistemas: string[] = [];
    const d = {
      emitir: (e: string, datos: Record<string, unknown>) => {
        if (e === "step") pasos.push(String(datos.texto));
      },
      llamar: async (mensajes: { role: string; content: string }[]) => {
        const sistema = mensajes[0].content;
        sistemas.push(sistema);
        if (sistema.includes("solo planeas el hilo")) return { texto: plan, pensamiento: "" };
        const n = Number(sistema.match(/SOLO la sección (\d+) de/)![1]);
        return { texto: falla.includes(n) ? "esto no es json" : seccion(n), pensamiento: "" };
      },
    };
    return { d, pasos, sistemas };
  }

  it("arma portada, agenda, portada de cada sección, su contenido y cierre", async () => {
    const { d, pasos } = armar();
    const r = await generar(d, { tono: "ejecutivo", informe: informeLargo });
    const tipos = r.presentacion.diapositivas.map((x) => x.tipo);
    expect(tipos[0]).toBe("portada");
    expect(tipos[1]).toBe("agenda");
    expect(tipos.at(-1)).toBe("cierre");
    expect(tipos.filter((t) => t === "seccion")).toHaveLength(4);
    expect(tipos.filter((t) => t === "texto")).toHaveLength(4);
    const sec = r.presentacion.diapositivas.find((x) => x.tipo === "seccion") as { bajada?: string };
    expect(sec.bajada).toBe("Mensaje de la sección 1");
    expect(pasos.some((p) => p.includes("«Sección 2»"))).toBe(true);
  });

  it("cada llamada de sección trae solo lo suyo y su libro de cifras", async () => {
    const { d, sistemas } = armar();
    await generar(d, { tono: "ejecutivo", informe: informeLargo });
    expect(sistemas.filter((s) => s.includes("MODO POR SECCIONES"))).toHaveLength(4);
  });

  it("una sección que no se logra se omite y se dice, sin tumbar la presentación", async () => {
    const { d } = armar([3]);
    const r = await generar(d, { tono: "ejecutivo", informe: informeLargo });
    expect(r.ajustes.join(" ")).toContain("La sección «Sección 3» no se pudo redactar");
    expect(r.presentacion.diapositivas.filter((x) => x.tipo === "seccion")).toHaveLength(3);
    expect(r.reintento).toBe(true);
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
