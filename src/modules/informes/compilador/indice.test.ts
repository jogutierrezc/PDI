import { describe, expect, it } from "vitest";
import { cifrasDe, indexarArchivo } from "./indice";
import type { DatosParaPilo } from "./logica";

const datos = {
  equipos: [{ nombre: "Desarrollo Profesoral", plantilla: "B", hojas: ["02 Alineación", "04 Logros"] }],
  hojas: [
    { equipo: "Desarrollo Profesoral", hoja: "02 Alineación", destino: "Alineación estratégica", encabezados: ["Pilar del PDI", "Avance del plan", "Aporte de la unidad"], filas: [["I. Personalización", "12 %", "Cursos autogestionables"], ["III. Entorno emprendedor", "3 %", ""]] },
    { equipo: "Desarrollo Profesoral", hoja: "04 Logros", destino: "Resumen", encabezados: ["N.º", "Logro"], filas: [["1", "Se crearon 3 cursos autogestionables\ny 2 capacitaciones en 2026"]] },
    { equipo: "Otro equipo", hoja: "x", destino: "y", encabezados: ["a"], filas: [["99 cosas"]] },
  ],
} as unknown as DatosParaPilo;

describe("cifrasDe", () => {
  it("toma números con su unidad y deja los años", () => {
    expect(cifrasDe("12 %")).toEqual(["12 %"]);
    expect(cifrasDe("3 cursos y 2 capacitaciones en 2026")).toEqual(["3 cursos", "2 capacitaciones"]);
    expect(cifrasDe("1.250 estudiantes, 4,5 horas")).toEqual(["1.250 estudiantes", "4,5 horas"]);
  });
});

describe("indexarArchivo", () => {
  const i = indexarArchivo(datos, "Desarrollo Profesoral");
  it("solo lee las hojas de su archivo", () => {
    expect(i.hojas).toBe(2);
    expect(i.notas).not.toContain("99 cosas");
  });
  it("conserva el texto literal de cada celda", () => {
    expect(i.notas).toContain("Pilar del PDI: I. Personalización | Avance del plan: 12 % | Aporte de la unidad: Cursos autogestionables");
    expect(i.notas).toContain("Se crearon 3 cursos autogestionables y 2 capacitaciones en 2026");
  });
  it("lista las cifras con su hoja y fila, sin contar el N.º", () => {
    expect(i.notas).toContain("12 % — Avance del plan, fila 1 (hoja «02 Alineación»)");
    expect(i.notas).toContain("3 cursos — Logro, fila 1");
    expect(i.notas).not.toContain("— N.º");
  });
  it("señala las celdas sin dato", () => {
    expect(i.faltantes).toBe(1);
    expect(i.notas).toContain("hoja «02 Alineación», fila 2, «Aporte de la unidad»: sin dato");
  });
});
