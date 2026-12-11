// @vitest-environment node
import http from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { enLotes } from "../../supabase/functions/pilo-consolidador/validar";
import { ErrorAstra } from "../../supabase/functions/pilo-presentaciones/astra";
import { consumirFlujo } from "../../src/modules/informes/compilador/datos";
import { flujoDeTarea, type FilaTarea } from "../../src/modules/informes/compilador/tareas";
import { atender, type Base } from "../../trabajador-pilo/ejecutar";
import { llamarOllama, memoriaPara } from "../../trabajador-pilo/ollama";

const pedido = {
  instancia_id: "00000000-0000-4000-a000-000000000001",
  nivel: "compleja",
  datos: { unidad: "Facultad", anio: 2026, plantilla: "A", seccion: { clave: "s1", titulo: "Resumen", tipo: "narr" }, equipos: [], indicadores: [], hojas: [] },
};

function baseFalsa(sigue = true) {
  const registro = { pasos: [] as string[], pensamiento: "", fin: undefined as undefined | { resultado: unknown; error: unknown } };
  const base: Base = {
    tomar: async () => null,
    avance: async (_id, pasos, pensamiento) => {
      registro.pasos.push(...pasos);
      registro.pensamiento = pensamiento;
      return sigue;
    },
    terminar: async (_id, resultado, error) => void (registro.fin = { resultado, error }),
  };
  return { base, registro };
}

describe("trabajador de Pilo", () => {
  it("redacta una sección y guarda pasos, razonamiento y resultado", async () => {
    const { base, registro } = baseFalsa();
    await atender({ id: "1", tipo: "compilador", pedido }, base, async (_m, o) => {
      o.onThinking?.("pienso");
      return { texto: "La facultad avanzó en el periodo.", pensamiento: "pienso", finish: "stop" };
    });
    expect(registro.fin?.error).toBeNull();
    expect(registro.fin?.resultado).toMatchObject({ seccion: "s1", texto: "La facultad avanzó en el periodo." });
    expect(registro.pasos).toContain("Texto verificado");
    expect(registro.pensamiento).toBe("pienso");
  });

  it("si razona sin escribir, escribe directamente", async () => {
    const { base, registro } = baseFalsa();
    const modos: boolean[] = [];
    await atender({ id: "1", tipo: "compilador", pedido }, base, async (_m, o) => {
      modos.push(o.pensar);
      if (o.pensar) throw new ErrorAstra("sin fin", "bucle");
      return { texto: "La facultad avanzó.", pensamiento: "", finish: "stop" };
    });
    expect(modos).toEqual([true, false]);
    expect(registro.fin?.resultado).toMatchObject({ texto: "La facultad avanzó." });
  });

  it("un pedido mal formado termina con error legible", async () => {
    const { base, registro } = baseFalsa();
    await atender({ id: "1", tipo: "compilador", pedido: {} }, base, async () => ({ texto: "x", pensamiento: "", finish: "stop" }));
    expect(registro.fin?.error).toMatchObject({ code: "pedido" });
  });

  it("si la tarea se canceló, no escribe el resultado", async () => {
    const { base, registro } = baseFalsa(false);
    await atender({ id: "1", tipo: "compilador", pedido }, base, async () => ({ texto: "Listo.", pensamiento: "", finish: "stop" }));
    expect(registro.fin).toBeUndefined();
  });

  it("lee el flujo de Ollama y pide memoria según el tamaño", async () => {
    let recibido: { options?: { num_ctx: number; num_predict: number } } = {};
    const servidor = http.createServer((req, res) => {
      let cuerpo = "";
      req.on("data", (d) => (cuerpo += d));
      req.on("end", () => {
        recibido = JSON.parse(cuerpo);
        res.write('{"message":{"thinking":"mmm"}}\n{"message":{"content":"Hola "}}\n');
        res.end('{"message":{"content":"mundo"},"done":true,"done_reason":"stop"}\n');
      });
    });
    await new Promise<void>((r) => servidor.listen(0, "127.0.0.1", r));
    const r = await llamarOllama({ base: `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`, modelo: "m", mensajes: [{ role: "user", content: "hola" }], pensar: true });
    servidor.close();
    expect(r).toEqual({ texto: "Hola mundo", pensamiento: "mmm", finish: "stop" });
    expect(recibido.options).toMatchObject({ num_ctx: 65_536, num_predict: -1 });
    expect(memoriaPara([{ role: "user", content: "x".repeat(200_000) }])).toBe(131_072);
    expect(() => memoriaPara([{ role: "user", content: "x".repeat(600_000) }])).toThrow(/demasiada información/);
  });

  it("la pantalla recibe el avance y el texto como si fuera el flujo de la función", async () => {
    const filas: FilaTarea[] = [
      { estado: "en_curso", pasos: ["Leyendo"], pensamiento: "abc", pensamiento_n: 3, palabras: 0, resultado: null, error: null },
      { estado: "lista", pasos: ["Leyendo", "Texto verificado"], pensamiento: "abcdef", pensamiento_n: 6, palabras: 2, resultado: { seccion: "s1", texto: "Hola mundo" }, error: null },
    ];
    const pasos: string[] = [];
    let pensado = "";
    const r = await consumirFlujo(flujoDeTarea(async () => filas.shift() ?? null, undefined, 1), { onStep: (s) => pasos.push(s.label), onThinking: (x) => (pensado += x) });
    expect(r.texto).toBe("Hola mundo");
    expect(pasos).toEqual(["Leyendo", "Texto verificado"]);
    expect(pensado).toBe("abcdef");
  });
});

describe("validación", () => {
  const fichas = [
    { id: "F1", oficina: "Investigación", tipo: "cifra", texto: "Grupos: 12; meta 14 (no cumplida)" },
    { id: "F2", oficina: "Investigación", tipo: "logro", texto: "Cumplimos la meta" },
  ];

  it("corre como tarea y solo acepta problemas sobre fichas que existen", async () => {
    const { base, registro } = baseFalsa();
    await atender({ id: "1", tipo: "validacion", pedido: { fichas } }, base, async () => ({
      texto: '```json\n{"problemas":[{"tipo":"contradiccion","fichas":["F1","F2","F99"],"problema":"No cumplió la meta."},{"tipo":"contradiccion","fichas":["F99"],"problema":"inventado"}]}\n```',
      pensamiento: "",
      finish: "stop",
    }));
    const r = registro.fin?.resultado as { texto: string };
    expect(JSON.parse(r.texto).problemas).toEqual([{ tipo: "contradiccion", fichas: ["F1", "F2"], problema: "No cumplió la meta." }]);
  });

  it("si no responde en el formato, lo dice en vez de dar todo por bueno", async () => {
    const { base, registro } = baseFalsa();
    await atender({ id: "1", tipo: "validacion", pedido: { fichas } }, base, async () => ({ texto: "Todo se ve bien.", pensamiento: "", finish: "stop" }));
    expect(registro.fin?.error).toMatchObject({ code: "formato" });
  });

  it("las cifras van en todas las partes para poder contrastar", () => {
    const muchas = [fichas[0], ...Array.from({ length: 50 }, (_, i) => ({ id: `F${i + 3}`, oficina: "X", tipo: "texto", texto: "x".repeat(200) }))];
    const lotes = enLotes(muchas, 3000);
    expect(lotes.length).toBeGreaterThan(1);
    expect(lotes.every((l) => l.startsWith("F1 | cifra"))).toBe(true);
  });
});
