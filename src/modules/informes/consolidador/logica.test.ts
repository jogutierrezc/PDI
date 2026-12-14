import { describe, expect, it } from "vitest";
import { leerPedido } from "../../../../supabase/functions/pilo-consolidador/pedido";
import { cifrasSinFicha, indexar, leerCifra, porcentajeEscrito, revisarConCodigo, sePuedeUsar } from "./fichas";
import { enTrozos, datosParaPilo, enDuda, fusionar, seccionesDePilo, type Fuente, type Paquete } from "./logica";

const indicador = (nombre: string, actual: number | null, extra = {}) => ({ id: nombre, criterio: "inv", nombre, unidad: "", mayorMejor: true, actual, anterior: null, meta: null, fuente: "", nota: "", ...extra });

const fuente = (nombre: string, extra: Partial<Fuente> = {}): Fuente => ({
  instancia_id: nombre,
  unit_id: nombre,
  nombre,
  tipo: "vicerrectoria",
  campus: "",
  plantilla: "B",
  estado: "draft",
  aprobado_en: null,
  secciones: [],
  cifras: [],
  anexos: [],
  ...extra,
});

const investigacion = fuente("Vicerrectoría de Investigación", {
  secciones: [
    { clave: "s1", contenido: { texto: "Un año de avances.\n\nSeguimos creciendo." } },
    { clave: "s4", contenido: { indicadores: [indicador("Grupos categorizados", 12, { anterior: 10, meta: 14 }), { ...indicador("Ruta de categorización", null), tipo: "accion" as const, avance_texto: "Dos talleres" }] } },
    { clave: "s5", contenido: { logros: [{ titulo: "Semillero", resultado: "Se creó en salud pública", anexo: null }] } },
    { clave: "s6", contenido: { filas: [["Financiación", "", "Convocatorias", ""]] } },
  ],
  anexos: [{ n: 1, nombre: "Resolución", descripcion: "Creación del semillero" }],
});

describe("indexar", () => {
  const fichas = indexar([investigacion]);

  it("desarma el informe en fichas con su oficina", () => {
    expect(fichas.map((f) => f.tipo)).toEqual(["texto", "texto", "cifra", "accion", "logro", "reto", "evidencia"]);
    expect(fichas.map((f) => f.id)).toEqual(["F1", "F2", "F3", "F4", "F5", "F6", "F7"]);
    expect(fichas.every((f) => f.oficina === "Vicerrectoría de Investigación")).toBe(true);
    expect(fichas[5].texto).toBe("Reto: Financiación · Oportunidad: Convocatorias");
  });

  it("las cuentas ya vienen hechas", () => {
    expect(fichas[2].texto).toBe("Grupos categorizados: 12; meta 14 (no cumplida, diferencia 2); año anterior 10 (subió 2)");
    expect(leerCifra({ nombre: "Deserción", unidad: "%", actual: 8, meta: 9, anterior: null, mayorMejor: false })).toBe("Deserción: 8 %; meta 9 % (cumplida)");
  });
});

describe("qué informe se puede usar", () => {
  it("entra todo informe con algo escrito, también por enviar; el vacío no", () => {
    // s1, s4, s5, s6 y s7 (evidencias) de 8 secciones.
    expect(porcentajeEscrito(investigacion)).toBe(63);
    expect(sePuedeUsar(investigacion)).toBe(true);
    expect(sePuedeUsar({ ...investigacion, secciones: [], cifras: [], anexos: [] })).toBe(false);
  });

  it("un informe largo llega completo, en varias lecturas", () => {
    const lineas = Array.from({ length: 300 }, (_, i) => `[F${i}] ${"x".repeat(300)}`);
    const trozos = enTrozos(lineas);
    expect(trozos.length).toBeGreaterThan(1);
    expect(trozos.every((x) => x.length <= 40_000)).toBe(true);
    expect(trozos.join("\n")).toBe(lineas.join("\n"));
  });
});

describe("revisión sin IA", () => {
  it("avisa cuando dos oficinas dan valores distintos y cuando falta la cifra", () => {
    const planeacion = fuente("Planeación", { secciones: [{ clave: "s4", contenido: { indicadores: [indicador("Grupos Categorizados", 15), indicador("Convenios", null)] } }] });
    const h = revisarConCodigo(indexar([investigacion, planeacion]));
    expect(h.map((x) => x.tipo).sort()).toEqual(["contradiccion", "incompleto"]);
    expect(h.find((x) => x.tipo === "contradiccion")?.problema).toContain("dice 15");
  });

  it("señala los números del texto que no salen de ninguna ficha", () => {
    expect(cifrasSinFicha("En 2026 hubo 12 grupos de 14 y 37 convenios.", indexar([investigacion]))).toEqual(["37"]);
  });
});

describe("pedido a Pilo", () => {
  const paquete: Paquete = { nivel: "general", unidad: "Rectoría General", fuentes: [investigacion, fuente("Planeación")] };

  it("solo van las fichas elegidas y las oficinas que aportan alguna; la función lo acepta", () => {
    const logros = indexar(paquete.fuentes).filter((f) => f.tipo === "logro");
    const d = datosParaPilo(paquete, 2026, "D", seccionesDePilo("D")[0], logros);
    expect(d.origenes.map((o) => o.nombre)).toEqual(["Vicerrectoría de Investigación"]);
    expect(d.indice[0].texto).toBe("[F5] Logro · Logros: Semillero: Se creó en salud pública");
    expect(d.pendientes).toEqual(["Vicerrectoría de Investigación: información preliminar, informe sin aprobar"]);
    expect(leerPedido({ instancia_id: "00000000-0000-4000-a000-000000000001", nivel: "general", datos: d }).ok).toBe(true);
  });

  it("lo que está en duda no llega a Pilo: sale el texto que contradice la cifra, o las dos cifras que chocan", () => {
    const todas = indexar([investigacion]);
    const enviado = (h: Parameters<typeof datosParaPilo>[5]) => datosParaPilo(paquete, 2026, "D", seccionesDePilo("D")[0], todas, h).indice[0].texto;
    const choque = enviado([{ tipo: "contradiccion", fichas: ["F1", "F3"], problema: "No cumplió la meta." }]);
    expect(choque).not.toContain("[F1]");
    expect(choque).toContain("[F3]");
    expect(enviado([{ tipo: "sin_respaldo", fichas: ["F5"], problema: "Sin cifra." }])).not.toContain("[F5]");
    const dosCifras = [...todas, { ...todas[2], id: "F99" }];
    expect([...enDuda(dosCifras, [{ tipo: "contradiccion", fichas: ["F3", "F99"], problema: "Valores distintos." }])]).toEqual(["F3", "F99"]);
  });

  it("no pisa lo escrito sin permiso", () => {
    expect(fusionar("ya había", "nuevo", "vacio")).toBeNull();
    expect(fusionar("ya había", "nuevo", "agregar")).toBe("ya había\n\nnuevo");
    expect(fusionar("", "nuevo", "vacio")).toBe("nuevo");
  });
});
