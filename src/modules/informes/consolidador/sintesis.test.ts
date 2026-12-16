import { describe, expect, it } from "vitest";
import type { Ficha } from "./fichas";
import { seccionesDePilo } from "./logica";
import { conTablas, paraSintesis, tablaDeAnexos, tablasDeSintesis } from "./sintesis";

const ficha = (id: string, o: Partial<Ficha>): Ficha => ({ id, tipo: "texto", origen: "o", oficina: "Investigación", seccion: "s", clave: "", texto: id, ...o });
const cifra = (actual: number) => ({ nombre: "n", unidad: "", actual, anterior: null, meta: 10, mayorMejor: true });
const fichas = [
  ficha("F1", { tipo: "cifra", cifra: cifra(12) }),
  ficha("F2", { tipo: "cifra", cifra: cifra(3) }),
  ficha("F3", { tipo: "logro" }),
  ficha("F4", { tipo: "reto", oficina: "Extensión" }),
  ficha("F5", { tipo: "evidencia" }),
  ficha("F6", {}),
];

describe("síntesis y anexos del informe rectoral", () => {
  it("Pilo también redacta la síntesis", () => {
    expect(seccionesDePilo("D").map((s) => s.tipo)).toContain("matriz");
    expect(seccionesDePilo("C").map((s) => s.tipo)).not.toContain("matriz");
  });
  it("se apoya en logros, acciones, cifras y retos", () => {
    expect(paraSintesis(fichas).map((f) => f.id)).toEqual(["F1", "F2", "F3", "F4"]);
  });
  it("las tablas salen de lo que escribió cada oficina", () => {
    const [retos] = tablasDeSintesis(fichas) as { titulo: string; filas: string[][] }[];
    expect(retos.filas).toEqual([["Extensión", "F4", ""]]);
    expect(tablaDeAnexos(fichas)).toHaveLength(1);
  });
  it("van dos retos por oficina, con su oportunidad", () => {
    const muchas = [1, 2, 3].flatMap((i) => [ficha(`L${i}`, { tipo: "logro" }), ficha(`R${i}`, { tipo: "reto", texto: `Reto: r${i} · Aprendizaje: a · Oportunidad: o${i} · Propuesta: p` })]);
    const [retos] = tablasDeSintesis(muchas) as { filas: string[][] }[];
    expect(retos.filas).toEqual([["Investigación", "r1", "o1"], ["Investigación", "r2", "o2"]]);
  });
  it("volver a pasar las tablas no las duplica ni borra las propias", () => {
    const propia = { id: "m", tipo: "tabla" as const, titulo: "Mía", nota: "", origen: "", cargada: "", encabezados: ["a"], filas: [["1"]] };
    const una = conTablas({ bloques: [propia] }, tablasDeSintesis(fichas));
    expect(conTablas(una, tablasDeSintesis(fichas)).bloques).toHaveLength(2);
  });
  it("quita la tabla de logros por oficina que quedó guardada", () => {
    const vieja = { id: "v", tipo: "tabla" as const, titulo: "Logros por oficina", nota: "", origen: "Consolidador", cargada: "", encabezados: ["a"], filas: [["1"]] };
    expect(conTablas({ bloques: [vieja] }, tablasDeSintesis(fichas)).bloques).toHaveLength(1);
  });
});
