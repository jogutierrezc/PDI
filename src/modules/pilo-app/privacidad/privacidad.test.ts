import { describe, expect, it } from "vitest";
import { comprobante, esDeIntranet, nuevoRadicado, plan, sumarHabiles } from "../../../../supabase/functions/pilo-privacidad/logica";
import { balance, fechaLarga, problemaCorreo, resultado } from "./reglas";

describe("qué se borra", () => {
  it("una cuenta de Pilo se borra entera, o solo sus datos", () => {
    expect(plan(true, false, "cuenta")).toEqual({ borrado: "usuario", estado: "completada" });
    expect(plan(true, false, "datos")).toEqual({ borrado: "datos", estado: "completada" });
  });

  it("el ingreso a la intranet nunca se borra", () => {
    expect(plan(true, true, "cuenta")).toEqual({ borrado: "solo_pilo", estado: "completada" });
    expect(plan(false, true, "cuenta")).toEqual({ borrado: "nada", estado: "pendiente" });
    expect(plan(false, false, "cuenta")).toEqual({ borrado: "nada", estado: "sin_cuenta" });
  });

  it("el «invitado» de Microsoft no es de la intranet; un funcionario inactivo sí", () => {
    expect(esDeIntranet(null)).toBe(false);
    expect(esDeIntranet({ role: "consulta", is_active: false })).toBe(false);
    expect(esDeIntranet({ role: "consulta", is_active: true })).toBe(true);
    expect(esDeIntranet({ role: "admin", is_active: false })).toBe(true);
  });
});

describe("el plazo y el comprobante", () => {
  it("cuenta 15 días hábiles, saltando fines de semana, con la hora de Colombia", () => {
    // Viernes 11 de diciembre de 2026 → viernes 1 de enero de 2027 (los festivos no se descuentan).
    expect(sumarHabiles(new Date("2026-12-11T15:00:00Z"))).toBe("2027-01-01");
    // A las 2 a. m. UTC del sábado, en Colombia todavía es viernes.
    expect(sumarHabiles(new Date("2026-12-12T02:00:00Z"), 1)).toBe("2026-12-14");
    expect(fechaLarga("2027-01-01")).toBe("1 de enero de 2027");
  });

  it("el radicado y el correo dicen lo que pasó", () => {
    expect(nuevoRadicado(new Date("2026-12-11T00:00:00Z"), new Uint8Array([10, 255, 0, 1]))).toBe("PILO-2026-0AFF0001");
    expect(comprobante("X", "cuenta", "completada", "2027-01-01").mensaje).toContain("quedaron eliminados");
    expect(comprobante("X", "cuenta", "pendiente", "2027-01-01").mensaje).toContain("a más tardar el 2027-01-01");
    expect(resultado({ radicado: "X", estado: "pendiente", limite: "2027-01-01" }, "cuenta").titulo).toBe("Recibimos su solicitud");
    expect(resultado({ radicado: "X", estado: "completada", limite: "2027-01-01" }, "datos").texto).toContain("La cuenta sigue activa");
  });
});

describe("el formulario", () => {
  it("solo recibe correos de la UDES", () => {
    for (const ok of ["a@udes.edu.co", " A@Mail.UDES.edu.co ", "a@cucuta.udes.edu.co"]) expect(problemaCorreo(ok), ok).toBe("");
    for (const bad of ["", "a@gmail.com", "a@udes.edu.co.mal.com", "udes.edu.co"]) expect(problemaCorreo(bad), bad).not.toBe("");
  });

  it("al borrar solo datos, la cuenta se conserva", () => {
    expect(balance("datos").queda[0]).toContain("Su cuenta");
    expect(balance("cuenta").borra[0]).toContain("Su cuenta");
  });
});
