/* Migración 0310: quién puede anotar y ver tareas, y que la cola solo la
   atiende quien tiene el secreto. */

import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { errorOf, type TestDb } from "../db/harness";
import { abrirFacultad, escenario, P } from "../informes/fixtures";

let t: TestDb;
let fac = "";
const SECRETO = "secreto-de-prueba";

const crear = (quien: typeof P.rector, pedido: object) =>
  t.asUser(quien, async (q) => (await q<{ id: string }>("select public.pilo_tarea_crear('compilador', $1, $2::jsonb) as id", [fac, JSON.stringify(pedido)]))[0].id, { commit: true });
const tomar = (secreto = SECRETO) =>
  t.asUser(null, async (q) => (await q<{ r: { id: string; tipo: string } | null }>("select public.pilo_trabajador_tomar($1) as r", [secreto]))[0].r, { commit: true });

beforeAll(async () => {
  const e = await escenario();
  t = e.t;
  fac = await abrirFacultad(t, e.ciclo);
  await t.q("insert into public.pilo_trabajador (id, secreto_hash) values (1, $1)", [createHash("sha256").update(SECRETO).digest("hex")]);
}, 180_000);

afterAll(async () => t?.close());

describe("0310 · tareas de Pilo", () => {
  it("quien no ve el informe no puede anotar una tarea", async () => {
    expect(await errorOf(crear(P.ajeno, { a: 0 }))).toMatch(/Sin permiso/);
  });

  it("el mismo pedido sin entregar se reutiliza; cada quien ve solo lo suyo", async () => {
    const id = await crear(P.gestor, { a: 1 });
    expect(await crear(P.gestor, { a: 1 })).toBe(id);
    expect(await t.asUser(P.gestor, (q) => q("select id from public.pilo_tareas"))).toHaveLength(1);
    expect(await t.asUser(P.ajeno, (q) => q("select id from public.pilo_tareas"))).toEqual([]);
  });

  it("sin el secreto no se toma nada; con él se toma, avanza y termina", async () => {
    expect(await errorOf(tomar("otro"))).toMatch(/Secreto/);
    const tarea = await tomar();
    expect(tarea?.tipo).toBe("compilador");
    expect(await tomar()).toBeNull();
    const sigue = await t.asUser(null, async (q) => (await q<{ r: boolean }>("select public.pilo_trabajador_avance($1, $2, '[\"Leyendo\"]'::jsonb, 'pienso', 6, 0) as r", [SECRETO, tarea!.id]))[0].r, { commit: true });
    expect(sigue).toBe(true);
    await t.asUser(null, (q) => q("select public.pilo_trabajador_terminar($1, $2, '{\"texto\":\"hola\"}'::jsonb, null)", [SECRETO, tarea!.id]), { commit: true });
    const [fila] = await t.asUser(P.gestor, (q) => q<{ estado: string; pasos: string[] }>("select estado, pasos from public.pilo_tareas where id = $1", [tarea!.id]));
    expect(fila).toEqual({ estado: "lista", pasos: ["Leyendo"] });
    expect(await t.asUser(P.gestor, async (q) => (await q<{ r: boolean }>("select public.pilo_trabajador_activo() as r"))[0].r)).toBe(true);
  });

  it("una tarea cancelada avisa al proceso para que la suelte", async () => {
    const id = await crear(P.gestor, { a: 2 });
    await tomar();
    await t.asUser(P.gestor, (q) => q("select public.pilo_tarea_cancelar($1)", [id]), { commit: true });
    const sigue = await t.asUser(null, async (q) => (await q<{ r: boolean }>("select public.pilo_trabajador_avance($1, $2, '[]'::jsonb, '', 0, 0) as r", [SECRETO, id]))[0].r, { commit: true });
    expect(sigue).toBe(false);
  });
});
