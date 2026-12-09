import { describe, expect, it } from "vitest";
import { CONFIG_BASE, destinoSimple } from "../supabase/functions/pilo-work/proveedor";

const admin = (tablas: Record<string, Record<string, unknown>>) =>
  ({ from: (t: string) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: tablas[t] ?? null, error: null }) }) }) }) }) as never;

const puente = { provider: "otro", base_url: "https://puente.test/v1", chat_path: "/chat/completions", text_model: "qwen2.5:7b", enabled: true };
const secreto = { otro_key: "k", speech_key: "k", api_key: "k" };

describe("modelo simple por el puente", () => {
  it("usa el «rápido» de Pilo (qwen) por el puente", async () => {
    const d = await destinoSimple(admin({ pilo_ai_settings: puente, pilo_ai_secret: secreto }), CONFIG_BASE);
    expect(d?.model).toBe("qwen2.5:7b");
    expect(d?.url).toContain("puente.test");
  });
  it("nunca devuelve Astra como simple", async () => {
    const d = await destinoSimple(admin({ pilo_ai_settings: { ...puente, text_model: "pilo-astra:1.0" }, pilo_ai_secret: secreto }), CONFIG_BASE);
    expect(d).toBeNull();
  });
  it("no usa Mistral", async () => {
    const d = await destinoSimple(admin({ pilo_ai_settings: { provider: "mistral", text_model: "mistral-small-latest" }, pilo_ai_secret: { mistral_key: "m" } }), CONFIG_BASE);
    expect(d).toBeNull();
  });
  it("el modelo de pw_config.rapido_modelo sale por el servidor de Astra", async () => {
    const d = await destinoSimple(
      admin({ pilo_ai_settings: { provider: "mistral", text_model: "x" }, pilo_ai_secret: { otro_key: "k" }, pw_config: {} }),
      { ...CONFIG_BASE, rapido_modelo: "qwen2.5:14b", astra_base_url: "https://puente.test/v1" },
    );
    expect(d).toMatchObject({ model: "qwen2.5:14b", provider: "otro" });
  });
});
