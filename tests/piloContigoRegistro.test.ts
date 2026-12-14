import { describe, expect, it } from "vitest";
import { TERMINOS_VERSION, validarRegistro } from "../supabase/functions/pilo-contigo/logica";

const bueno = { nombre: "Ana María Pérez", tipo_documento: "CC", documento: "1.098.765.432", ciudad: "Bucaramanga", barrio: "Cabecera", acepta: true, version: TERMINOS_VERSION };

describe("Pilo contigo: registro del acudiente", () => {
  it("limpia y acepta los datos completos", () => {
    const r = validarRegistro(bueno);
    expect(r.ok && r.datos.documento).toBe("1098765432");
  });
  it.each([
    ["nombre", { nombre: "Ana" }],
    ["tipo_documento", { tipo_documento: "TI" }],
    ["documento", { documento: "AB12" }],
    ["ciudad", { ciudad: " " }],
    ["barrio", { barrio: "<>" }],
    ["acepta", { acepta: false }],
    ["acepta", { version: "0" }],
  ])("señala el campo %s", (campo, cambio) => {
    const r = validarRegistro({ ...bueno, ...cambio });
    expect(!r.ok && r.campo).toBe(campo);
  });
});
