import { describe, expect, it } from "vitest";
import { frenar, historial, mensajes, parseCaracter, respuesta } from "../../../../supabase/functions/pilo-llamada/logica";

describe("pilo-llamada", () => {
  it("usa «con carácter» si no le dicen otra cosa", () => {
    expect(parseCaracter(undefined)).toBe("picante");
    expect(parseCaracter("grosero")).toBe("grosero");
  });
  it("arma los mensajes con la nota de la cámara y solo turnos válidos", () => {
    const m = mensajes({ texto: " hola ", historial: [{ role: "system", content: "x" }, { role: "user", content: "antes" }], caracter: "educado", percepcion: "sonríe", nombre: "Ana<script>", idioma: "es" });
    expect(m.map((x) => x.role)).toEqual(["system", "user", "user"]);
    expect(m[0].content).toContain("La persona se llama Anascript.");
    expect(m[2].content).toContain("sonríe");
    expect(historial("no")).toEqual([]);
  });
  it("quita el razonamiento y el markdown", () => {
    expect(respuesta("<think>mmm</think> **Hola** [gesto:saludo]")).toBe("Hola [gesto:saludo]");
  });
  it("frena a quien pregunta demasiado", () => {
    const m = new Map<string, number[]>();
    for (let i = 0; i < 3; i++) expect(frenar(m, "a", i, 3, 1000)).toBe(false);
    expect(frenar(m, "a", 4, 3, 1000)).toBe(true);
    expect(frenar(m, "a", 2000, 3, 1000)).toBe(false);
  });
});
