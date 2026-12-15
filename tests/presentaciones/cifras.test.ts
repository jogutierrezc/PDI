import { describe, expect, it } from "vitest";
import { comparar, construirLibro, leerNumero, textoDelLibro } from "../../supabase/functions/pilo-presentaciones/cifras";
import { mensajeUsuario } from "../../supabase/functions/pilo-presentaciones/prompt";
import { verificarPresentacion } from "../../supabase/functions/pilo-presentaciones/verificar";
import type { Presentacion } from "../../supabase/functions/pilo-presentaciones/esquema";

const informe = {
  anio: "2026",
  secciones: [
    {
      titulo: "Resultados",
      dimensiones: [
        {
          titulo: "Ambiente tecnológico",
          filas: [
            { etiqueta: "Recursos educativos entregados", valor: "807", anterior: "456", meta: "—", estado: null, avance: null, unidad: "recursos", justificacion: "Enero a noviembre" },
            { etiqueta: "Proyectos vinculados al sistema SIGIIP", valor: "3", anterior: "0", meta: "11", estado: "rezagada", avance: 0.27, unidad: "proyectos" },
            { etiqueta: "Permanencia", valor: "84,2 %", anterior: "80,2 %", meta: "85 %", estado: "parcial", avance: null, unidad: "%" },
            { etiqueta: "Sin dato", valor: "—", anterior: "—", meta: "—" },
          ],
        },
      ],
      otros: [],
    },
  ],
};

describe("lectura de números en español de Colombia", () => {
  it("entiende miles, decimales, signos y símbolos", () => {
    expect(leerNumero("2.840")).toBe(2840);
    expect(leerNumero("7,8 %")).toBe(7.8);
    expect(leerNumero("$ 7.593.314.442")).toBe(7593314442);
    expect(leerNumero("−57")).toBe(-57);
    expect(leerNumero("—")).toBeNull();
    expect(leerNumero("Sin meta")).toBeNull();
  });
});

describe("comparaciones calculadas por el código", () => {
  it("807 frente a 456: +351 y +77 %", () => {
    expect(comparar("807", "456", "recursos")).toEqual({ cambio: "+351", cambio_pct: "+77 %" });
  });
  it("un porcentaje se compara en puntos, no en porcentaje de porcentaje", () => {
    expect(comparar("84,2 %", "80,2 %", "%")).toEqual({ cambio: "+4 puntos", cambio_pct: "" });
  });
  it("sin año anterior o con anterior 0 no inventa un porcentaje", () => {
    expect(comparar("3", "0", "proyectos")).toEqual({ cambio: "+3", cambio_pct: "" });
    expect(comparar("3", "", "")).toEqual({ cambio: "", cambio_pct: "" });
  });
});

describe("libro de cifras", () => {
  const libro = construirLibro(informe);
  it("lista cada indicador con valor y salta los vacíos", () => {
    expect(libro.cifras.map((c) => c.nombre)).toEqual(["Recursos educativos entregados", "Proyectos vinculados al sistema SIGIIP", "Permanencia"]);
    expect(libro.cifras[0]).toMatchObject({ id: "i1", cambio: "+351", cambio_pct: "+77 %", nota: "Enero a noviembre" });
    expect(libro.cifras[1].avance_meta).toBe("27 %");
  });
  it("el texto para Pilo trae el cambio y no corta nombres", () => {
    const t = textoDelLibro(libro).texto;
    expect(t).toContain("Proyectos vinculados al sistema SIGIIP");
    expect(t).toContain("cambio +351 (+77 %)");
  });
  it("tolera un informe sin secciones", () => {
    expect(construirLibro({}).cifras).toEqual([]);
    expect(construirLibro(null).cifras).toEqual([]);
  });
  it("el mensaje del usuario incluye el libro", () => {
    expect(mensajeUsuario({ informe })).toContain("LIBRO DE CIFRAS");
  });
});

describe("verificación con el libro de cifras", () => {
  const pres = (intro: string, valor = 807): Presentacion => ({
    titulo: "t",
    tono: "ejecutivo",
    diapositivas: [
      { tipo: "portada", titulo: "Informe", subtitulo: "2026" },
      { tipo: "grafica", forma: "barras", titulo: "Recursos", titular: "La producción creció 77 % frente al año anterior", intro, series: [{ etiqueta: "A", valor }, { etiqueta: "B", valor: 456 }] },
      { tipo: "cierre", titulo: "Gracias" },
    ],
  });
  it("acepta en el texto el «77 %» que calculó el código", () => {
    const r = verificarPresentacion(pres("Hubo 351 recursos más."), informe);
    expect(r.no_verificado).toEqual([]);
  });
  it("sigue rechazando un porcentaje que ni el informe ni el libro traen", () => {
    const r = verificarPresentacion(pres("Creció 63 % este año."), informe);
    expect(r.no_verificado.map((n) => n.valor)).toContain("63");
  });
  it("un valor de gráfica no se respalda con un porcentaje calculado", () => {
    const r = verificarPresentacion(pres("x", 77), informe);
    expect(r.no_verificado.some((n) => n.campo.startsWith("series("))).toBe(true);
  });
});
