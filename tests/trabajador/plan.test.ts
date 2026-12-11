import { describe, expect, it } from "vitest";
import { ejecutar, type Llamar } from "../../trabajador-pilo/ejecutar";
import { leerPlan } from "../../supabase/functions/pilo-consolidador/planear";
import { mensajesSistema } from "../../supabase/functions/pilo-consolidador/prompt";
import { fichasDeOrden, ordenDe } from "../../src/modules/informes/consolidador/plan";
import type { Ficha } from "../../src/modules/informes/consolidador/fichas";

const secciones = [{ clave: "s3", titulo: "I. Investigación", guia: "" }];
const respuesta = JSON.stringify({
  secciones: [
    { clave: "s3", enfoque: "Crecer en grupos", puntos: [{ idea: "Subieron los grupos", fichas: ["F1", "F99"] }, { idea: "Sin sustento", fichas: [] }], proyeccion: "Llegar a la meta", vacios: ["Patentes"] },
    { clave: "s99", puntos: [] },
  ],
});
const ficha = (id: string): Ficha => ({ id, tipo: "cifra", origen: "o", oficina: "Investigación", seccion: "s", clave: "", texto: "Grupos: 12" });

describe("plan del informe rectoral", () => {
  it("solo acepta puntos con fichas que existen y secciones pedidas", () => {
    const plan = leerPlan(`aquí va: ${respuesta}`, secciones, new Set(["F1"]));
    expect(plan).toEqual([{ clave: "s3", enfoque: "Crecer en grupos", puntos: [{ idea: "Subieron los grupos", fichas: ["F1"] }], proyeccion: "Llegar a la meta", vacios: ["Patentes"] }]);
  });

  it("la orden es corta y al redactar solo van las fichas que cita", () => {
    const [p] = leerPlan(respuesta, secciones, new Set(["F1"]))!;
    const orden = ordenDe(p);
    expect(orden).toBe("Enfoque: Crecer en grupos\n1. Subieron los grupos [F1]\nCierra con: Llegar a la meta");
    expect(fichasDeOrden(orden, [ficha("F1"), ficha("F2")]).map((f) => f.id)).toEqual(["F1"]);
    expect(fichasDeOrden("Hable de investigación", [ficha("F1"), ficha("F2")])).toHaveLength(2);
  });

  it("la orden aprobada reemplaza el orden por defecto al redactar", () => {
    const d = { unidad: "Rectoría", anio: 2026, plantilla: "D", seccion: { clave: "s3", titulo: "I", tipo: "dim", funciones: [] }, origenes: [], cifras: [], indice: [], pendientes: [] };
    expect(mensajesSistema(d, "general", "astra", undefined, "1. Grupos [F1]")).toContain("1. Grupos [F1]");
    expect(mensajesSistema(d, "general", "astra")).toContain("primero lo más importante");
  });

  it("la Mac atiende el plan como tarea del consolidador", async () => {
    const llamar: Llamar = async () => ({ texto: respuesta, finish: "stop" }) as never;
    const r = await ejecutar({ id: "t", tipo: "consolidador", pedido: { modo: "plan", secciones, fichas: [{ id: "F1", oficina: "x", tipo: "cifra", texto: "Grupos: 12" }] } }, llamar, () => {}, new AbortController().signal);
    expect(JSON.parse(r.texto as string).secciones[0].puntos[0].fichas).toEqual(["F1"]);
  });
});
