/* Lo que decide la eliminación de cuentas, sin red ni base: se prueba en node. */

export type Alcance = "cuenta" | "datos";
export type Estado = "completada" | "pendiente" | "sin_cuenta";
export type Borrado = "usuario" | "solo_pilo" | "datos" | "nada";

export const esAlcance = (v: unknown): v is Alcance => v === "cuenta" || v === "datos";

/** El plazo de un reclamo (Ley 1581, art. 15). */
export const DIAS_HABILES = 15;

/** La fecha (AAAA-MM-DD, hora de Colombia) que queda `n` días hábiles después. No descuenta festivos. */
export function sumarHabiles(desde: Date, n: number = DIAS_HABILES): string {
  const d = new Date(desde.getTime() - 5 * 3600_000);
  let faltan = n;
  while (faltan > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) faltan--;
  }
  return d.toISOString().slice(0, 10);
}

export const nuevoRadicado = (ahora: Date, bytes: Uint8Array): string =>
  `PILO-${ahora.getUTCFullYear()}-${[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase()}`;

export type Perfil = { role: string; is_active: boolean };

/** El «invitado» inactivo que se crea solo al entrar con Microsoft (0163) no es una cuenta de la intranet. */
export const esDeIntranet = (p: Perfil | null): boolean => Boolean(p) && (p!.is_active || p!.role !== "consulta");

/**
 * Qué se borra y en qué estado queda la solicitud.
 * Una cuenta de la intranet nunca se borra desde aquí: la usa para trabajar y la atiende una persona.
 */
export function plan(tienePilo: boolean, tieneIntranet: boolean, alcance: Alcance): { borrado: Borrado; estado: Estado } {
  if (!tienePilo) return { borrado: "nada", estado: tieneIntranet ? "pendiente" : "sin_cuenta" };
  if (alcance === "datos") return { borrado: "datos", estado: "completada" };
  // Quien además tiene perfil de intranet pierde Pilo, pero conserva su ingreso.
  return { borrado: tieneIntranet ? "solo_pilo" : "usuario", estado: "completada" };
}

/** El correo que recibe la persona como comprobante. */
export function comprobante(radicado: string, alcance: Alcance, estado: Estado, limite: string) {
  const pedido = alcance === "cuenta" ? "eliminar su cuenta" : "borrar algunos de sus datos";
  const dicho =
    estado === "completada"
      ? alcance === "cuenta"
        ? "Su cuenta de Mr. Pilo y sus datos quedaron eliminados."
        : "Sus respuestas guardadas y los datos de su carnet quedaron borrados. La cuenta sigue activa."
      : estado === "pendiente"
        ? `La revisará una persona y le responderemos a más tardar el ${limite}.`
        : "No encontramos una cuenta de Mr. Pilo con este correo, así que no había nada que borrar.";
  return {
    asunto: `Su solicitud de datos, radicado ${radicado}`,
    titulo: estado === "completada" ? "Solicitud cumplida" : "Recibimos su solicitud",
    mensaje: `Pidió ${pedido}.\n${dicho}\nRadicado: ${radicado}.`,
    nota: "Si usted no hizo esta solicitud, escriba de inmediato a habeasdata@udes.edu.co.",
  };
}
