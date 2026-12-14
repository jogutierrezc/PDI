/* Migración 0311 (consolidador de la Rectoría): solo la Rectoría lo usa, entran
   las vicerrectorías, Internacionalización y Planeación (no las facultades) y
   las cifras son las que escribió cada oficina. */

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { errorOf, type Query, type TestDb } from "../db/harness";
import { abrirFacultad, escenario, P, U } from "../informes/fixtures";

let t: TestDb;
let ciclo = "";
let fac = "";
let rect = "";
const VICE = "00000000-0000-4000-b000-000000000002";
const INTER = "00000000-0000-4000-b000-0000000000d1";

interface Paquete {
  sin_informe: string[];
  fuentes: { nombre: string; tipo: string; estado: string; secciones: unknown[]; cifras: { clave: string; valor: number | null; meta: number | null }[]; anexos: unknown[] }[];
}
const fuentes = (q: Query, inst: string) =>
  q<{ r: Paquete }>("select public.informe_consolidador_fuentes($1) as r", [inst]).then((x) => x[0].r);

beforeAll(async () => {
  ({ t, ciclo } = await escenario());
  fac = await abrirFacultad(t, ciclo);
  rect = await t.asUser(P.rector, async (q) => (await q<{ id: string }>("select public.informe_abrir($1, $2, 'D') as id", [ciclo, U.rectoria]))[0].id, { commit: true });
  await t.q("insert into public.units (id, kind, code, name, slug) values ($1, 'oficina', 'PR-INT', 'Oficina de Relaciones Internacionales (prueba)', 'prueba-internacional')", [INTER]);
  const abrir = async (unidad: string) =>
    (await t.q<{ id: string }>("insert into public.informe_instancias (ciclo_id, unit_id, plantilla) values ($1, $2, 'B') returning id", [ciclo, unidad]))[0].id;
  const vice = await abrir(VICE);
  await abrir(INTER);
  await t.q("insert into public.informe_secciones (instancia_id, clave, orden, contenido) values ($1, 's1', 1, '{\"texto\":\"Avanzamos.\"}')", [vice]);
  await t.q(
    `insert into public.informe_cifras (instancia_id, clave, etiqueta, fuente_tipo, fuente_nombre, valor, meta, incluida) values
       ($1, 'gru', 'Grupos categorizados', 'manual', 'Vicerrectoría', 12, 14, true),
       ($1, 'matric', 'Matrícula total', 'auto', '', null, null, true)`,
    [vice],
  );
}, 180_000);

afterAll(async () => t?.close());

describe("0311 · consolidador de la Rectoría", () => {
  it("entran vicerrectorías e Internacionalización; las facultades no", async () => {
    const p = await t.asUser(P.rector, (q) => fuentes(q, rect));
    expect(p.fuentes.map((f) => f.tipo).sort()).toEqual(["oficina", "vicerrectoria"]);
  });

  it("llega el borrador con su contenido y solo las cifras escritas por la oficina", async () => {
    const p = await t.asUser(P.rector, (q) => fuentes(q, rect));
    const vice = p.fuentes.find((f) => f.tipo === "vicerrectoria")!;
    expect(vice.estado).toBe("draft");
    expect(vice.secciones).toHaveLength(1);
    expect(vice.cifras.map((c) => [c.clave, Number(c.valor), Number(c.meta)])).toEqual([["gru", 12, 14]]);
    expect(vice.anexos).toEqual([]);
  });

  it("nombra las vicerrectorías que no han abierto su informe", async () => {
    await t.q("insert into public.units (id, kind, code, name, slug, substantive_function) values (gen_random_uuid(), 'vicerrectoria', 'PR-VSI', 'Vicerrectoría sin informe (prueba)', 'prueba-vice-sin', 'ensenanza')");
    const p = await t.asUser(P.rector, (q) => fuentes(q, rect));
    expect(p.sin_informe).toContain("Vicerrectoría sin informe (prueba)");
    expect(p.fuentes.map((f) => f.nombre)).not.toContain("Vicerrectoría sin informe (prueba)");
  });

  it("solo la Rectoría lo usa", async () => {
    const mios = await t.asUser(P.rector, (q) => q<{ instancia_id: string }>("select * from public.informe_consolidadores($1)", [ciclo]));
    expect(mios.map((m) => m.instancia_id)).toEqual([rect]);
    for (const quien of [P.ajeno, P.gestor, P.planeacion]) {
      expect(await t.asUser(quien, (q) => q("select * from public.informe_consolidadores($1)", [ciclo]))).toEqual([]);
      expect(await errorOf(t.asUser(quien, (q) => fuentes(q, rect)))).toMatch(/Sin permiso/);
    }
    expect(await errorOf(t.asUser(null, (q) => fuentes(q, rect)))).toMatch(/permission denied/);
  });

  it("un informe que no es el de la Rectoría no consolida", async () => {
    expect(await errorOf(t.asUser(P.gestor, (q) => fuentes(q, fac)))).toMatch(/plantilla D/);
  });
});
