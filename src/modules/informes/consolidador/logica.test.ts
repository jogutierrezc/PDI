import { describe, expect, it } from "vitest";
import { leerPedido } from "../../../../supabase/functions/pilo-consolidador/pedido";
import { consolidarCifras, datosParaPilo, fusionar, indiceDe, seccionesDePilo, textoFinal, type Fuente } from "./logica";

const fuente = (id: string, cifras: Fuente["cifras"], extra: Partial<Fuente> = {}): Fuente => ({
  instancia_id: id,
  unit_id: `u-${id}`,
  nombre: `Oficina ${id}`,
  tipo: "oficina",
  campus: "Cúcuta",
  plantilla: "B",
  estado: "ok",
  aprobado_en: "2026-11-18T00:00:00Z",
  secciones: [],
  cifras,
  ...extra,
});
const c = (clave: string, valor: number | null, fuente_tipo = "manual", f = "Oficina") => ({ clave, etiqueta: clave, unidad: "", fuente_tipo, fuente: f, valor });

describe("consolidarCifras", () => {
  it("suma las cantidades y promedia los porcentajes", () => {
    const r = consolidarCifras([fuente("a", [c("con", 10), c("ejec", 90)]), fuente("b", [c("con", 5), c("ejec", 80)])]);
    expect(r.find((x) => x.clave === "con")?.valor).toBe(15);
    expect(r.find((x) => x.clave === "ejec")?.valor).toBe(85);
  });
  it("sin el dato de una fuente no hay total", () => {
    const [x] = consolidarCifras([fuente("a", [c("con", 10)]), fuente("b", [c("con", null)])]);
    expect(x).toMatchObject({ valor: null, estado: "parcial" });
  });
  it("no cuenta lo que no está aprobado", () => {
    const [x] = consolidarCifras([fuente("a", [c("con", 10)]), fuente("b", [c("con", 99)], { estado: "sent" })]);
    expect(x.valor).toBe(10);
  });
  it("la vista previa suma también los borradores", () => {
    const fs = [fuente("a", [c("con", 10)]), fuente("b", [c("con", 5)], { estado: "draft" })];
    expect(consolidarCifras(fs, {}, true)[0].valor).toBe(15);
    const datos = datosParaPilo({ nivel: "campus", unidad: "Rectoría", fuentes: fs }, 2026, "C", seccionesDePilo("C")[0], consolidarCifras(fs, {}, true), true);
    expect(datos.origenes).toHaveLength(2);
    expect(datos.pendientes).toEqual(["Oficina b: información preliminar, informe sin aprobar"]);
  });
  it("pregunta antes de sumar la misma cifra institucional repetida", () => {
    const fs = [fuente("a", [c("matric", 2000, "auto", "UDES en Cifras")]), fuente("b", [c("matric", 2000, "auto", "UDES en Cifras")])];
    expect(consolidarCifras(fs)[0]).toMatchObject({ valor: null, estado: "conflicto", repetido: 2000, suma: 4000 });
    expect(consolidarCifras(fs, { matric: "unico" })[0].valor).toBe(2000);
    expect(consolidarCifras(fs, { matric: "suma" })[0].valor).toBe(4000);
  });
});

describe("texto", () => {
  it("el índice conserva lo escrito y resuelve sus cifras", () => {
    const f = fuente("a", [c("con", 12)], { secciones: [{ clave: "s1", contenido: { texto: "Se firmaron [[con]] convenios.", filas: [["Reto", "Cupos"]] } }] });
    expect(indiceDe(f)).toContain("Se firmaron 12 convenios.");
    expect(indiceDe(f)).toContain("- Reto | Cupos");
  });
  it("pone las cifras consolidadas y deja a la vista las que no tienen valor", () => {
    const cifras = consolidarCifras([fuente("a", [c("con", 1500)])]);
    expect(textoFinal("Hubo [[con]] convenios y [[sem]] semilleros.", cifras)).toBe("Hubo 1.500 convenios y [[sem]] semilleros.");
  });
  it("respeta lo ya escrito según el modo", () => {
    expect(fusionar("Ya hay", "Nuevo", "vacio")).toBeNull();
    expect(fusionar("Ya hay", "Nuevo", "agregar")).toBe("Ya hay\n\nNuevo");
    expect(fusionar("Ya hay", "Nuevo", "reemplazar")).toBe("Nuevo");
    expect(fusionar("", "Nuevo", "vacio")).toBe("Nuevo");
  });
});

describe("pedido a Pilo", () => {
  it("lo acepta la función del servidor en los dos niveles", () => {
    for (const [nivel, plantilla, tipo] of [["campus", "C", "oficina"], ["general", "D", "sede"]] as const) {
      const fuentes = [fuente("a", [c("con", 3)], { tipo, secciones: [{ clave: "s1", contenido: { texto: "Hecho." } }] }), fuente("b", [], { estado: "draft" })];
      const def = seccionesDePilo(plantilla)[0];
      const datos = datosParaPilo({ nivel, unidad: "Rectoría", fuentes }, 2026, plantilla, def, consolidarCifras(fuentes));
      const r = leerPedido({ instancia_id: "00000000-0000-4000-a000-000000000001", nivel, datos });
      expect(r.ok).toBe(true);
      expect(datos.pendientes).toEqual(["Oficina b: sin entregar"]);
    }
  });
});
