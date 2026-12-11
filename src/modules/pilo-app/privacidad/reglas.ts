/* Lo que dice el formulario web de eliminación, sin pantalla. */

import type { Alcance, Recibo } from "./api";

export const ELIMINAR_PATH = "/pilo-eliminar-cuenta";
export const HABEAS = "habeasdata@udes.edu.co";
export const HABEAS_TEL = "(607) 651 6500, ext. 1653";

export const limpiarCorreo = (v: string) => v.trim().toLowerCase();

export function problemaCorreo(v: string): string {
  const correo = limpiarCorreo(v);
  if (!correo) return "Escriba su correo para enviarle el código.";
  return /^[^\s@]+@([a-z0-9-]+\.)?udes\.edu\.co$/.test(correo) ? "" : "Use un correo de la UDES, por ejemplo nombre@mail.udes.edu.co.";
}

export function balance(alcance: Alcance): { borra: string[]; queda: string[] } {
  return alcance === "cuenta"
    ? {
        borra: ["Su cuenta y su usuario", "Nombre, perfil, sede y preferencias", "Datos del carnet digital", "Respuestas guardadas"],
        queda: ["Su correo institucional y su cuenta de Microsoft", "Sus registros académicos y laborales en la Universidad", "Preguntas anónimas que ya no pueden asociarse a usted", "La constancia de esta solicitud"],
      }
    : { borra: ["Respuestas guardadas", "Datos del carnet digital"], queda: ["Su cuenta, su perfil y sus preferencias", "La constancia de esta solicitud"] };
}

/** «2026-12-31» → «31 de diciembre de 2026», sin que la zona horaria corra el día. */
export const fechaLarga = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** El título y la explicación del comprobante: dicen lo que de verdad pasó. */
export function resultado(recibo: Recibo, alcance: Alcance): { titulo: string; texto: string } {
  if (recibo.estado === "pendiente") return { titulo: "Recibimos su solicitud", texto: `La revisará una persona y le responderemos a más tardar el ${fechaLarga(recibo.limite)}.` };
  if (recibo.estado === "sin_cuenta") return { titulo: "No había nada que borrar", texto: "No encontramos una cuenta de Mr. Pilo con ese correo." };
  return alcance === "cuenta"
    ? { titulo: "Su cuenta quedó eliminada", texto: "La cuenta y sus datos ya no están en Mr. Pilo." }
    : { titulo: "Sus datos quedaron borrados", texto: "Borramos sus respuestas guardadas y los datos del carnet. La cuenta sigue activa." };
}
