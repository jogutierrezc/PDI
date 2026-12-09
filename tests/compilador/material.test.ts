import { describe, expect, it } from "vitest";
import { materialSeccion, mensajesUsuario } from "../../supabase/functions/pilo-compilador/prompt";

const datos = (n: number, largo: number) =>
  ({
    unidad: "U", anio: 2026, plantilla: "C", seccion: { clave: "s", titulo: "Resumen", plantilla: "C" },
    equipos: [{ nombre: "E1", plantilla: "C", hojas: ["h"] }],
    indicadores: [{ clave: "ind_1", nombre: "Ind", criterio: "c", unidad: "u", valor: 1, meta: null, anterior: null, fuentePrimaria: "f", conflicto: false, reporto: [{ equipo: "E1", escribio: "Ind", valor: 1 }] }],
    hojas: [{ equipo: "E1", hoja: "h", destino: "d", encabezados: ["a"], filas: [["x".repeat(5000)]] }, { equipo: "E2", hoja: "h", destino: "d", encabezados: ["a"], filas: [["sin índice"]] }],
    textosPrevios: [],
    analisis: Array.from({ length: n }, (_, i) => ({ equipo: i === 0 ? "E1" : `A${i}`, notas: "n".repeat(largo) })),
  }) as never;

describe("material de la sección", () => {
  it("no repite las hojas que ya tienen índice y quita lo redundante", () => {
    const m = materialSeccion(datos(1, 100)) as { hojas: { equipo: string }[]; indicadores: Record<string, unknown>[] };
    expect(m.hojas.map((h) => h.equipo)).toEqual(["E2"]);
    expect(m.indicadores[0].reportaron).toBeUndefined();
  });
  it("respeta el presupuesto recortando parejo el índice", () => {
    const texto = mensajesUsuario(datos(18, 60_000));
    expect(texto.length).toBeLessThan(200_000);
    expect(texto).toContain("recortado por tamaño");
  });
  it("sin pasarse, deja el índice intacto", () => {
    expect(mensajesUsuario(datos(3, 1000))).not.toContain("recortado");
  });
});

describe("índice por prioridad", () => {
  it("conserva entera la hoja de la sección y la lista de cifras; acorta las ajenas", async () => {
    const { ajustarIndice } = await import("../../supabase/functions/pilo-compilador/prompt");
    const notas = `ARCHIVO «A»: 2 hojas\n\nHOJA «1» → sección «Resumen»\n${"propia ".repeat(200)}\nHOJA «2» → sección «Retos»\n${"ajena ".repeat(3000)}\nCIFRAS TAL COMO VIENEN:\n- 12 estudiantes\n`;
    const [r] = ajustarIndice([{ equipo: "A", notas }], "Resumen", 6000);
    expect(r.notas).toContain("propia ".repeat(200));
    expect(r.notas).toContain("12 estudiantes");
    expect(r.notas).toContain("recortada por tamaño");
    expect(r.notas.length).toBeLessThan(notas.length / 2);
  });
});
