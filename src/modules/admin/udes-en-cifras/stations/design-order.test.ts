import { describe, expect, it } from "vitest";
import { moveBlocks, placeSection, stepBlocks, stepSection, toSections } from "./design-order";

// «S» abre sección; el resto son bloques.
const list = (...ids: string[]) => ids.map((id) => ({ tempId: id, kind: id.startsWith("S") ? "separador" : "kpis" }));
const ids = (blocks: { tempId: string }[]) => blocks.map((b) => b.tempId).join(" ");
const base = list("a", "S1", "b", "c", "S2", "d", "S3", "e");

describe("orden de Diseño visual", () => {
  it("agrupa por separador y conserva la sección inicial aunque esté vacía", () => {
    expect(toSections(base).map((s) => `${s.header?.tempId ?? "-"}:${ids(s.items)}`)).toEqual(["-:a", "S1:b c", "S2:d", "S3:e"]);
    expect(toSections(list("S1", "b"))[0]).toEqual({ header: null, items: [] });
  });

  it("mueve varios de distintas secciones al final o al principio de otra", () => {
    const chosen = new Set(["a", "c", "e"]);
    expect(ids(moveBlocks(base, chosen, { section: "S2", at: "end" }))).toBe("S1 b S2 d a c e S3");
    expect(ids(moveBlocks(base, chosen, { section: "S2", at: "start" }))).toBe("S1 b S2 a c e d S3");
    expect(ids(moveBlocks(base, chosen, { section: null, at: "end" }))).toBe("a c e S1 b S2 d S3");
    expect(ids(moveBlocks(base, chosen, { section: "S3", at: "end" }))).toBe("S1 b S2 d S3 a c e");
  });

  it("coloca antes de un bloque, también si ese bloque es de los elegidos", () => {
    expect(ids(moveBlocks(base, new Set(["e", "a"]), { before: "c" }))).toBe("S1 b a e c S2 d S3");
    expect(ids(moveBlocks(base, new Set(["b", "d"]), { before: "d" }))).toBe("a S1 c S2 b d S3 e");
  });

  it("no pierde ni duplica bloques y no arrastra separadores", () => {
    expect(ids(moveBlocks(base, new Set(["S1"]), { section: "S3", at: "end" }))).toBe(ids(base));
    expect(moveBlocks(base, new Set(["a"]), { before: "no-existe" })).toBe(base);
  });

  it("sube y baja los elegidos sin que se adelanten entre sí", () => {
    expect(ids(stepBlocks(base, new Set(["b", "c"]), -1))).toBe("a b c S1 S2 d S3 e");
    expect(ids(stepBlocks(base, new Set(["b", "c"]), 1))).toBe("a S1 S2 b c d S3 e");
    expect(ids(stepBlocks(base, new Set(["a"]), -1))).toBe(ids(base));
  });

  it("mueve una sección entera", () => {
    expect(ids(stepSection(base, "S2", -1))).toBe("a S2 d S1 b c S3 e");
    expect(ids(stepSection(base, "S1", -1))).toBe(ids(base));
    expect(ids(stepSection(base, "S3", 1))).toBe(ids(base));
    expect(ids(placeSection(base, "S3", "S1"))).toBe("a S3 e S1 b c S2 d");
    expect(ids(placeSection(base, "S1", null))).toBe("a S2 d S3 e S1 b c");
  });
});
