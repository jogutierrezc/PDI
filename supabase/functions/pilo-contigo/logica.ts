/* Pilo contigo · lo que decide algo, sin red ni base: se prueba en node. */

export type Rol = "acudiente" | "estudiante";
export type Parentesco = "padre" | "madre" | "acudiente";
export type Nivel = "bien" | "acompanar" | "conversar" | "sin_datos";
export type Tendencia = "mejoro" | "bajo" | "estable";

export const DIAS_PARA_RESPONDER = 7;

export const esRol = (v: unknown): v is Rol => v === "acudiente" || v === "estudiante";
export const esParentesco = (v: unknown): v is Parentesco => v === "padre" || v === "madre" || v === "acudiente";
export const correoValido = (v: string) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(v);
export const correoEstudiante = (v: string) => /^[a-z0-9._%+-]+@mail\.udes\.edu\.co$/.test(v);

/** El permiso vale hasta que termina el semestre: 30 de junio o 31 de diciembre (hora de Colombia). */
export function finDeSemestre(ahora: Date): string {
  const d = new Date(ahora.getTime() - 5 * 3600_000);
  return d.getUTCMonth() < 6 ? `${d.getUTCFullYear()}-06-30` : `${d.getUTCFullYear()}-12-31`;
}

export interface Fila {
  estado: "pendiente" | "aprobado" | "rechazado" | "revocado";
  responder_antes: string;
  vence: string | null;
}
export type Vigente = "pendiente" | "aprobado" | "inactiva";

/** Lo que de verdad vale hoy: una solicitud sin respuesta o un permiso pasado ya no sirven. */
export function vigencia(f: Fila, ahora: Date): Vigente {
  const hoy = new Date(ahora.getTime() - 5 * 3600_000).toISOString().slice(0, 10);
  if (f.estado === "pendiente") return new Date(f.responder_antes) > ahora ? "pendiente" : "inactiva";
  if (f.estado === "aprobado") return f.vence && f.vence >= hoy ? "aprobado" : "inactiva";
  return "inactiva";
}

/** «carlos.gomez@gmail.com» → «ca•••@gmail.com». */
export const ocultar = (correo: string) => {
  const [usuario, dominio] = correo.split("@");
  return `${usuario.slice(0, 2)}•••@${dominio ?? ""}`;
};

/** Un nombre no puede traer enlaces ni marcas: va dentro de un correo. */
export const limpiarNombre = (v: unknown) =>
  (typeof v === "string" ? v : "")
    .replace(/[^\p{L}\s'’-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);

export const TERMINOS_VERSION = "1";
export type TipoDocumento = "CC" | "CE" | "PPT" | "PA";
export interface DatosAcudiente {
  nombre: string;
  tipo_documento: TipoDocumento;
  documento: string;
  ciudad: string;
  barrio: string;
}

/** Ciudad y barrio: texto corto, sin enlaces ni marcas. */
const lugar = (v: unknown) =>
  (typeof v === "string" ? v : "")
    .replace(/[^\p{L}\p{N}\s.,#'’-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);

/** El registro del acudiente. `campo` dice qué corregir. */
export function validarRegistro(b: Record<string, unknown>): { ok: true; datos: DatosAcudiente } | { ok: false; campo: string; error: string } {
  const mal = (campo: string, error: string) => ({ ok: false as const, campo, error });
  const nombre = limpiarNombre(b.nombre);
  if (nombre.split(" ").length < 2) return mal("nombre", "Escriba sus nombres y apellidos.");
  const tipo = b.tipo_documento;
  if (tipo !== "CC" && tipo !== "CE" && tipo !== "PPT" && tipo !== "PA") return mal("tipo_documento", "Elija el tipo de documento.");
  const documento = (typeof b.documento === "string" ? b.documento : "").replace(/[\s.]/g, "").toUpperCase();
  if (!(tipo === "CC" ? /^[0-9]{5,12}$/ : /^[A-Z0-9-]{4,20}$/).test(documento)) return mal("documento", "Revise el número de documento.");
  const ciudad = lugar(b.ciudad);
  if (ciudad.length < 2) return mal("ciudad", "Escriba su ciudad de residencia.");
  const barrio = lugar(b.barrio);
  if (barrio.length < 2) return mal("barrio", "Escriba su barrio.");
  if (b.acepta !== true || b.version !== TERMINOS_VERSION) return mal("acepta", "Para continuar, acepte los términos de Pilo contigo.");
  return { ok: true, datos: { nombre, tipo_documento: tipo, documento, ciudad, barrio } };
}

export interface Resumen {
  nivel: Nivel;
  titulo: string;
  estado: string;
  consejo: string;
}

const TEXTOS: Record<Nivel, { titulo: string; estado: (n: string) => string; consejo: string }> = {
  bien: {
    titulo: "Va bien",
    estado: (n) => `Según su historial académico, ${n} va por buen camino.`,
    consejo: "Reconózcale el esfuerzo. Pregúntele qué ha sido lo más interesante de este periodo.",
  },
  acompanar: {
    titulo: "Conviene acompañar",
    estado: (n) => `Según su historial académico, ${n} avanza, aunque con algo de dificultad.`,
    consejo: "Pregúntele cómo va con sus horarios y en qué le puede ayudar, sin presionar.",
  },
  conversar: {
    titulo: "Mejor conversarlo",
    estado: (n) => `Según su historial académico, a ${n} se le ha dificultado.`,
    consejo: "Busquen un momento tranquilo para hablar. Bienestar Universitario puede acompañarlos.",
  },
  sin_datos: {
    titulo: "Todavía no hay información suficiente",
    estado: (n) => `Aún no hay un historial académico de ${n} del que hablar.`,
    consejo: "Pregúntele cómo se ha sentido en la universidad y escuche con calma.",
  },
};

/** Lo que lee el acudiente. Textos fijos: la regla decide, nada se inventa. */
export function resumen(nivel: Nivel, tendencia: Tendencia, nombre: string): Resumen {
  const t = TEXTOS[nivel] ?? TEXTOS.sin_datos;
  const extra = nivel === "sin_datos" ? "" : tendencia === "mejoro" ? " En el último periodo mejoró." : tendencia === "bajo" ? " En el último periodo bajó un poco." : "";
  return { nivel, titulo: t.titulo, estado: t.estado(nombre) + extra, consejo: t.consejo };
}
