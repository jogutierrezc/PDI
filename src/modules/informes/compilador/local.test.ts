import { describe, expect, it } from "vitest";
import { borradorSinPilo } from "./local";
import type { DatosParaPilo } from "./logica";

const base = (o: Partial<DatosParaPilo>): DatosParaPilo =>
  ({
    unidad: "Campus Valledupar", anio: 2026, plantilla: "C",
    seccion: { clave: "s1", titulo: "Resumen ejecutivo del campus", tipo: "narr" },
    equipos: [], indicadores: [], hojas: [], textosPrevios: {}, ...o,
  }) as DatosParaPilo;

describe("borrador sin Pilo", () => {
  it("junta lo que escribió el equipo para la sección, sin la columna de palabras", () => {
    const t = borradorSinPilo(base({ hojas: [{ equipo: "DEE", hoja: "01", destino: "Resumen ejecutivo del campus", encabezados: ["Texto de la sección", "Palabras"], filas: [["Se desarrollaron competencias.", "4"]] }] }));
    expect(t).toBe("Se desarrollaron competencias.");
  });
  it("con varios equipos, cada párrafo lleva su autor", () => {
    const h = (equipo: string, texto: string) => ({ equipo, hoja: "h", destino: "Resumen ejecutivo del campus", encabezados: ["Texto"], filas: [[texto]] });
    const t = borradorSinPilo(base({ hojas: [h("DEE", "Uno."), h("DAC", "Dos.")] }));
    expect(t).toContain("DEE: Uno.");
    expect(t).toContain("DAC: Dos.");
  });
  it("sin texto de nadie, deja cifras enlazadas y un renglón para completar", () => {
    const t = borradorSinPilo(base({ indicadores: [{ clave: "ind_c_a", nombre: "Estudiantes", criterio: "", unidad: "", valor: 5, meta: null, anterior: null, fuentePrimaria: "", reporto: [], conflicto: false }] }));
    expect(t).toContain("[[ind_c_a]]");
    expect(t).toContain("Escriba aquí");
  });
  it("no usa indicadores en conflicto ni sin valor", () => {
    const i = (clave: string, valor: number | null, conflicto: boolean) => ({ clave, nombre: clave, criterio: "", unidad: "", valor, meta: null, anterior: null, fuentePrimaria: "", reporto: [], conflicto });
    const t = borradorSinPilo(base({ indicadores: [i("a", 1, true), i("b", null, false), i("c", 3, false)] }));
    expect(t).toContain("[[c]]");
    expect(t).not.toContain("[[a]]");
    expect(t).not.toContain("[[b]]");
  });
});
