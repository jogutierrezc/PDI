import { describe, expect, it } from "vitest";
import { ErrorAstra, llamarAstra } from "../supabase/functions/pilo-presentaciones/astra";

const dest = { url: "https://x.test/v1/chat/completions", model: "pilo-astra", key: "k" };
const base = { dest, mensajes: [{ role: "user" as const, content: "hola" }], effort: "low" as const, maxTokens: 0, esperaMs: 5000 };
const html = () => new Response("<!DOCTYPE html><html>cloudflare</html>", { status: 524 });
const ok = () => new Response('data: {"choices":[{"delta":{"content":"listo"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n', { status: 200 });

describe("Astra ante 524", () => {
  it("reintenta y recupera la respuesta", async () => {
    let n = 0;
    const r = await llamarAstra({ ...base, fetchFn: (async () => (++n < 3 ? html() : ok())) as typeof fetch });
    expect(r.texto).toBe("listo");
    expect(n).toBe(3);
  });
  it("tras dos reintentos falla con mensaje claro, sin HTML", async () => {
    let n = 0;
    const p = llamarAstra({ ...base, fetchFn: (async () => (n++, html())) as typeof fetch });
    await expect(p).rejects.toBeInstanceOf(ErrorAstra);
    await p.catch((e) => expect(e.message).not.toMatch(/<|DOCTYPE/));
    expect(n).toBe(3);
  });
  it("un modelo simple no recibe reasoning_effort", async () => {
    const cuerpos: string[] = [];
    const f = (async (_u: string, init: RequestInit) => (cuerpos.push(String(init.body)), ok())) as unknown as typeof fetch;
    await llamarAstra({ ...base, sinRazonamiento: true, fetchFn: f });
    await llamarAstra({ ...base, fetchFn: f });
    expect(cuerpos[0]).not.toContain("reasoning_effort");
    expect(cuerpos[1]).toContain("reasoning_effort");
  });
});
