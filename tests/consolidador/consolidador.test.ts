import { describe, expect, it } from "vitest";
import { crearManejador } from "../../supabase/functions/pilo-consolidador/handler";
import type { DepsManejador } from "../../supabase/functions/pilo-consolidador/handler";
import { generar } from "../../supabase/functions/pilo-consolidador/nucleo";
import { leerPedido, motorPorDefecto } from "../../supabase/functions/pilo-consolidador/pedido";
import { mensajesSistema, mensajesUsuario } from "../../supabase/functions/pilo-consolidador/prompt";

const ID = "11111111-1111-4111-8111-111111111111";
const origenesGeneral = [
  { id: "BGA", nombre: "Bucaramanga", tipo: "sede", campus: "BGA", aprobado_en: "2026-11-18" },
  { id: "CUC", nombre: "Cúcuta", tipo: "campus", campus: "CUC", aprobado_en: "2026-11-19" },
];
const datos = (origenes: unknown[] = origenesGeneral, tipo = "dim") => ({
  unidad: "Rectoría General",
  anio: 2026,
  plantilla: "D",
  seccion: { clave: "s3", titulo: "I. Investigación", tipo, funciones: ["inv"] },
  origenes,
  cifras: [
    { clave: "inv_proy", nombre: "Proyectos activos", funcion: "inv", unidad: "proyectos", regla: "suma", valor: 189, conflicto: false, aportes: [{ origen: "BGA", valor: 148 }, { origen: "CUC", valor: 41 }] },
    { clave: "inv_gru", nombre: "Grupos categorizados", funcion: "inv", unidad: "grupos", regla: "suma", valor: null, conflicto: true, aportes: [{ origen: "BGA", valor: 36 }, { origen: "CUC", valor: 9 }] },
  ],
  indice: [{ origen: "BGA", texto: "HOJA «Consolidado»\n- Fila 1 · Valor: 148 proyectos" }],
  pendientes: ["Valledupar"],
});
const pedido = (extra: object = {}, o?: unknown[], tipo?: string) => ({ instancia_id: ID, nivel: "general", datos: datos(o, tipo), ...extra });

describe("pedido: de quién se consolida", () => {
  it("la Rectoría General acepta campus y la sede (Bucaramanga)", () => {
    expect(leerPedido(pedido()).ok).toBe(true);
  });
  it("rechaza vicerrectorías como origen, en ambos niveles", () => {
    const vice = [{ id: "VAC", nombre: "Vicerrectoría Académica", tipo: "vicerrectoria", campus: "INS", aprobado_en: "x" }];
    const g = leerPedido(pedido({}, vice));
    expect(g.ok).toBe(false);
    if (!g.ok) expect(g.code).toBe("origen_no_permitido");
    const c = leerPedido(pedido({ nivel: "campus" }, vice));
    expect(c.ok).toBe(false);
  });
  it("la rectoría de campus acepta programas y oficinas, no campus", () => {
    const prog = [{ id: "FIN", nombre: "Ingeniería de Sistemas", tipo: "programa", campus: "CUC", aprobado_en: "x" }, { id: "BIE", nombre: "Bienestar", tipo: "oficina", campus: "CUC", aprobado_en: "x" }];
    expect(leerPedido(pedido({ nivel: "campus" }, prog)).ok).toBe(true);
    expect(leerPedido(pedido({ nivel: "campus" })).ok).toBe(false);
  });
  it("sin informes aprobados no hay qué consolidar", () => {
    const r = leerPedido(pedido({}, []));
    expect(!r.ok && r.code).toBe("sin_origenes");
  });
  it("descarta aportes de orígenes que no existen", () => {
    const r = leerPedido(pedido());
    const p = r.ok ? r.pedido : null;
    expect(p?.datos.cifras[0].aportes.length).toBe(2);
    const x = pedido();
    (x.datos.cifras[0].aportes as unknown[]).push({ origen: "ZZZ", valor: 1 });
    const r2 = leerPedido(x);
    expect(r2.ok && r2.pedido.datos.cifras[0].aportes.length).toBe(2);
  });
});

describe("motor por defecto", () => {
  const base = (tipo: string, conflicto = false) => ({ seccion: { clave: "a", titulo: "a", tipo, funciones: [] }, cifras: [{ conflicto }] as never });
  it("rápido para lo calculado, Astra para narrar, con conflicto o en investigación", () => {
    expect(motorPorDefecto(base("dim"), false)).toBe("rapido");
    expect(motorPorDefecto(base("narr"), false)).toBe("astra");
    expect(motorPorDefecto(base("dim", true), false)).toBe("astra");
    expect(motorPorDefecto(base("dim"), true)).toBe("astra");
  });
  it("la persona puede forzar el motor", () => {
    const r = leerPedido(pedido({ motor: "rapido" }));
    expect(r.ok && r.pedido.motor).toBe("rapido");
    expect(r.ok && r.pedido.motorAutomatico).toBe(false);
    const r2 = leerPedido(pedido());
    expect(r2.ok && r2.pedido.motorAutomatico).toBe(true);
  });
});

describe("prompt", () => {
  it("pide atribuir al campus y nombra a Bucaramanga como sede; los programas en el nivel de campus", () => {
    const r = leerPedido(pedido());
    if (!r.ok) throw new Error("x");
    expect(mensajesSistema(r.pedido.datos, "general", "astra")).toMatch(/Bucaramanga es la sede de la Rectoría General/);
    expect(mensajesSistema(r.pedido.datos, "campus", "rapido")).toMatch(/programas y las oficinas de su campus/);
    const u = mensajesUsuario(r.pedido.datos);
    expect(u).toContain("Bucaramanga: 148");
  });
});

describe("generar", () => {
  const p = () => {
    const r = leerPedido(pedido({ motor: "rapido" }));
    if (!r.ok) throw new Error("x");
    return r.pedido;
  };
  it("verifica tokens: acepta [[inv_proy]] y rechaza citar la cifra en conflicto", async () => {
    const eventos: string[] = [];
    const ok = await generar({ emitir: (e) => eventos.push(e), llamar: async () => ({ texto: "Bucaramanga aportó la mayor parte de [[inv_proy]] proyectos. Cúcuta también aportó.", finish: "stop" }) }, p());
    expect(ok.usados).toEqual(["inv_proy"]);
    expect(ok.origenes_citados).toContain("BGA");
    let n = 0;
    await expect(generar({ emitir: () => {}, llamar: async () => (++n, { texto: "Hay [[inv_gru]] grupos.", finish: "stop" }) }, p())).rejects.toMatchObject({ code: "verificacion" });
    expect(n).toBe(2);
  });
  it("corrige con un reintento cuando la primera versión escribe dígitos o un token inexistente", async () => {
    const respuestas = ["Hubo [[no_existe]] proyectos.", "Hubo [[inv_proy]] proyectos en Bucaramanga y Cúcuta."];
    const r = await generar({ emitir: () => {}, llamar: async () => ({ texto: respuestas.shift()!, finish: "stop" }) }, p());
    expect(r.reintento).toBe(true);
  });
});

describe("manejador", () => {
  const deps = (extra: Partial<DepsManejador> = {}): DepsManejador => ({
    configurado: true,
    anonKey: "anon",
    sal: "s",
    usuarioDe: async () => "u1",
    visible: async () => true,
    astra: async () => ({ habilitado: false, destino: null, esperaMs: 1000, limiteHora: 10 }),
    rapido: async () => ({ texto: "Bucaramanga aportó [[inv_proy]] proyectos.", finish: "stop" }),
    golpe: async () => 1,
    ...extra,
  });
  const llamar = (h: ReturnType<typeof crearManejador>, cuerpo: unknown, token = "Bearer tok") => h(new Request("http://x", { method: "POST", headers: { Authorization: token }, body: JSON.stringify(cuerpo) }));
  it("sin sesión 401; sin acceso 403; origen no permitido 422", async () => {
    const h = crearManejador(deps());
    expect((await llamar(h, pedido(), "Bearer anon")).status).toBe(401);
    expect((await llamar(crearManejador(deps({ visible: async () => false })), pedido())).status).toBe(403);
    const vice = [{ id: "VAC", nombre: "Vicerrectoría", tipo: "vicerrectoria", campus: "INS", aprobado_en: "x" }];
    expect((await llamar(h, pedido({}, vice))).status).toBe(422);
  });
  it("el modelo rápido funciona aunque Astra esté apagado; Astra apagado responde 503 si se pide", async () => {
    const h = crearManejador(deps());
    const r = await llamar(h, pedido({ motor: "rapido" }));
    expect(r.status).toBe(200);
    const t = await r.text();
    expect(t).toContain("event: done");
    expect(t).toContain('"id":"rapido"');
    expect((await llamar(h, pedido({ motor: "astra" }))).status).toBe(503);
  });
});
