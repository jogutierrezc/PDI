import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { correoEstudiante, finDeSemestre, limpiarNombre, ocultar, resumen, vigencia } from "../../../../supabase/functions/pilo-contigo/logica";

const ahora = new Date("2026-12-11T15:00:00Z");

describe("Pilo contigo", () => {
  it("una solicitud sin respuesta vence, y el permiso termina con el semestre", () => {
    expect(vigencia({ estado: "pendiente", responder_antes: "2026-12-18T00:00:00Z", vence: null }, ahora)).toBe("pendiente");
    expect(vigencia({ estado: "pendiente", responder_antes: "2026-12-10T00:00:00Z", vence: null }, ahora)).toBe("inactiva");
    expect(vigencia({ estado: "aprobado", responder_antes: "", vence: "2026-12-11" }, ahora)).toBe("aprobado");
    expect(vigencia({ estado: "aprobado", responder_antes: "", vence: "2026-12-10" }, ahora)).toBe("inactiva");
    expect(finDeSemestre(ahora)).toBe("2026-12-31");
    expect(finDeSemestre(new Date("2027-02-01T12:00:00Z"))).toBe("2027-06-30");
  });

  it("rechazado y quitado se ven igual: no está activa", () => {
    for (const estado of ["rechazado", "revocado"] as const) expect(vigencia({ estado, responder_antes: "2030-01-01", vence: "2030-01-01" }, ahora)).toBe("inactiva");
  });

  it("lo que lee el acudiente no trae cifras ni inventa asistencia o ánimo", () => {
    for (const nivel of ["bien", "acompanar", "conversar", "sin_datos"] as const) {
      for (const tendencia of ["mejoro", "bajo", "estable"] as const) {
        const x = resumen(nivel, tendencia, "Laura");
        expect(`${x.titulo} ${x.estado} ${x.consejo}`).not.toMatch(/\d|promedio|asist|ánimo|falta/i);
      }
    }
    expect(resumen("bien", "bajo", "Laura").estado).toContain("bajó un poco");
    expect(resumen("sin_datos", "bajo", "Laura").estado).not.toContain("bajó");
  });

  it("el nombre del acudiente no puede meter enlaces en el correo del estudiante", () => {
    expect(limpiarNombre("Carlos Gómez http://x.co {{a}}")).not.toMatch(/[:/.{}]/);
    expect(limpiarNombre("  María   O’Neill ")).toBe("María O’Neill");
    expect(ocultar("carlos.gomez@gmail.com")).toBe("ca•••@gmail.com");
    expect(correoEstudiante("laura@mail.udes.edu.co")).toBe(true);
    expect(correoEstudiante("laura@udes.edu.co")).toBe(false);
  });

  it("las dos páginas tienen su ruta", () => {
    const app = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
    expect(app).toContain('path="/pilo-contigo"');
    expect(app).toContain('path="/pilo-contigo/permiso"');
  });
});
