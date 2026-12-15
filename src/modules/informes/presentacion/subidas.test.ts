import { describe, expect, it } from "vitest";
import { MAX_BYTES, esPptx, formatoTamano, rutaDe, tituloDe, validarArchivo } from "./subidas";

describe("validarArchivo", () => {
  it("acepta un .pptx dentro del tope, incluido el borde de 100 MB", () => {
    expect(validarArchivo({ name: "Informe.pptx", size: 5_000_000 })).toBeNull();
    expect(validarArchivo({ name: "GRANDE.PPTX", size: MAX_BYTES })).toBeNull();
  });
  it("rechaza lo que pasa de 100 MB y lo dice en MB", () => {
    const m = validarArchivo({ name: "a.pptx", size: MAX_BYTES + 1 });
    expect(m).toContain("100 MB");
  });
  it("rechaza otros tipos y orienta con el .ppt antiguo", () => {
    expect(validarArchivo({ name: "a.pdf", size: 10 })).toContain(".pptx");
    expect(validarArchivo({ name: "a.ppt", size: 10 })).toContain("guárdelo como .pptx");
    expect(validarArchivo({ name: "a.pptx.exe", size: 10 })).not.toBeNull();
  });
  it("rechaza el archivo vacío", () => {
    expect(validarArchivo({ name: "a.pptx", size: 0 })).toContain("vacío");
  });
});

describe("esPptx", () => {
  it("reconoce la firma zip y rechaza el resto", async () => {
    expect(await esPptx(new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 9, 9])]))).toBe(true);
    expect(await esPptx(new Blob(["%PDF-1.7"]))).toBe(false);
    expect(await esPptx(new Blob([]))).toBe(false);
  });
});

describe("formato", () => {
  it("tamaños legibles", () => {
    expect(formatoTamano(512)).toBe("512 B");
    expect(formatoTamano(2048)).toBe("2 KB");
    expect(formatoTamano(5.5 * 1024 * 1024)).toBe("5,5 MB");
    expect(formatoTamano(MAX_BYTES)).toBe("100 MB");
  });
  it("título desde el nombre y ruta con la instancia", () => {
    expect(tituloDe("Informe_Gestión_2026  final.pptx")).toBe("Informe Gestión 2026 final");
    expect(rutaDe("i-1", "u-2")).toBe("i-1/u-2.pptx");
  });
});
