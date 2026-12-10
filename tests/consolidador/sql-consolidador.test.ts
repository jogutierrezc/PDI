/* Migración 0309 (consolidador de rectorías): quién alimenta a quién, que los
   borradores llegan marcados con su estado y que un ajeno no consolida. */

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { errorOf, type Query, type TestDb } from "../db/harness";
import { abrirFacultad, cifra, escenario, P, seccion, U } from "../informes/fixtures";

let t: TestDb;
let ciclo = "";
let fac = "";
let rect = "";

interface Paquete {
  nivel: string;
  fuentes: { nombre: string; tipo: string; estado: string; secciones: unknown[]; cifras: { clave: string; valor: number | null }[] }[];
}
const fuentes = (q: Query, inst: string) =>
  q<{ r: Paquete }>("select public.informe_consolidador_fuentes($1) as r", [inst]).then((x) => x[0].r);

beforeAll(async () => {
  ({ t, ciclo } = await escenario());
  fac = await abrirFacultad(t, ciclo);
  rect = await t.asUser(P.rector, async (q) => (await q<{ id: string }>("select public.informe_abrir($1, $2, 'C') as id", [ciclo, U.rectoria]))[0].id, { commit: true });
  await t.asUser(
    P.gestor,
    async (q) => {
      await seccion(q, fac, "s1", true, "La facultad creció.");
      await cifra(q, fac, "ejec", { fuente_tipo: "manual", valor: 91, fuente_nombre: "Dirección financiera" });
    },
    { commit: true },
  );
}, 180_000);

afterAll(async () => t?.close());

describe("0309 · consolidador", () => {
  it("un borrador llega con su contenido y marcado como borrador", async () => {
    const p = await t.asUser(P.rector, (q) => fuentes(q, rect));
    expect(p.nivel).toBe("campus");
    expect(p.fuentes).toHaveLength(1);
    expect(p.fuentes[0]).toMatchObject({ tipo: "programa", estado: "draft" });
    expect(p.fuentes[0].secciones).toHaveLength(1);
    expect(p.fuentes[0].cifras).toMatchObject([{ clave: "ejec", valor: 91 }]);
  });

  it("una vicerrectoría que le entrega a la rectoría es fuente", async () => {
    const vice = "00000000-0000-4000-b000-000000000002";
    await t.q("insert into public.informe_instancias (ciclo_id, unit_id, plantilla, destino) values ($1, $2, 'B', $3)", [ciclo, vice, U.rectoria]);
    const p = await t.asUser(P.rector, (q) => fuentes(q, rect));
    expect(p.fuentes.map((f) => f.tipo).sort()).toEqual(["programa", "vicerrectoria"]);
  });

  it("la rectoría ve su consolidador; un ajeno no", async () => {
    const mios = await t.asUser(P.rector, (q) => q<{ instancia_id: string }>("select * from public.informe_consolidadores($1)", [ciclo]));
    expect(mios.map((m) => m.instancia_id)).toEqual([rect]);
    expect(await t.asUser(P.ajeno, (q) => q("select * from public.informe_consolidadores($1)", [ciclo]))).toEqual([]);
    expect(await errorOf(t.asUser(P.ajeno, (q) => fuentes(q, rect)))).toMatch(/Sin permiso/);
    expect(await errorOf(t.asUser(null, (q) => fuentes(q, rect)))).toMatch(/permission denied/);
  });

  it("un informe que no es de rectoría no consolida", async () => {
    expect(await errorOf(t.asUser(P.planeacion, (q) => fuentes(q, fac)))).toMatch(/plantillas C y D/);
  });
});
