/* =============================================================================
   Presentaciones subidas · reglas del archivo (puras, sin red ni React).

   Las unidades suben su .pptx al informe: hasta 100 MB. Se valida antes de enviar para decirlo
   en claro (tipo, tamaño, que de verdad sea un PowerPoint) y no gastar la subida en un archivo
   que el bucket (migración 0317) rechazaría igual.
   ========================================================================== */

export const MAX_BYTES = 100 * 1024 * 1024;
export const MIME_PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
export const BUCKET_SUBIDAS = "informe-presentaciones";

export function formatoTamano(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10} MB`.replace(".", ",");
}

/** Motivo por el que el archivo no sirve, o null. Mira nombre y tamaño; el contenido, `esPptx`. */
export function validarArchivo(f: { name: string; size: number }): string | null {
  if (!/\.pptx$/i.test(f.name)) {
    if (/\.ppt$/i.test(f.name)) return "Ese es un PowerPoint antiguo (.ppt). Ábralo en PowerPoint y guárdelo como .pptx.";
    return "Solo se reciben presentaciones de PowerPoint (.pptx).";
  }
  if (f.size <= 0) return "El archivo está vacío.";
  if (f.size > MAX_BYTES) return `El archivo pesa ${formatoTamano(f.size)} y el máximo es ${formatoTamano(MAX_BYTES)}. Comprima las imágenes o el video y vuelva a intentarlo.`;
  return null;
}

/** Un .pptx es un zip: empieza con «PK\x03\x04». Evita subir un archivo renombrado. */
export async function esPptx(f: Blob): Promise<boolean> {
  const b = new Uint8Array(await f.slice(0, 4).arrayBuffer());
  return b.length === 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
}

/** Título sugerido desde el nombre del archivo: sin extensión, con espacios. */
export function tituloDe(nombre: string): string {
  return nombre.replace(/\.pptx$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
}

/** Ruta en el bucket: <instancia>/<uuid>.pptx. El nombre original va en la tabla. */
export const rutaDe = (instanciaId: string, uuid: string) => `${instanciaId}/${uuid}.pptx`;
