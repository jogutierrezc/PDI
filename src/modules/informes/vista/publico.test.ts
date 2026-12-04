import { describe, expect, it } from "vitest";
import { sinUrls, tablaPublica } from "./armado";

describe("documento público: sin direcciones web", () => {
  it("quita las URL del texto sin dejar signos sueltos", () => {
    expect(sinUrls("Ver el informe en https://drive.google.com/abc123 y el anexo.")).toBe("Ver el informe en y el anexo.");
    expect(sinUrls("Soporte (https://udes.edu.co/x).")).toBe("Soporte.");
    expect(sinUrls("Sin enlaces aquí.")).toBe("Sin enlaces aquí.");
  });
  it("elimina la columna de enlace y deja el título", () => {
    const t = tablaPublica(["N.º", "Documento", "Enlace"], [["1", "Acta del comité", "https://drive.google.com/a"], ["2", "Informe técnico", ""]]);
    expect(t.encabezados).toEqual(["N.º", "Documento"]);
    expect(t.filas).toEqual([["1", "Acta del comité"], ["2", "Informe técnico"]]);
  });
  it("limpia las URL que queden en otras columnas", () => {
    expect(tablaPublica(["Documento"], [["Acta https://x.co/y"]]).filas).toEqual([["Acta"]]);
  });
});
