/* Mr. Pilo · «Eliminar mi cuenta», dentro de la app (lo exigen App Store y Google Play).
   Una hoja dice qué se borra; se confirma manteniendo pulsado. Con la sesión abierta no hace falta código. */

import { useState } from "react";
import { tr, useLang } from "../../../components/pilo/i18n";
import { Sheet } from "../carnet/Sheet";
import { eliminarMiCuenta } from "./api";
import type { Recibo } from "./api";
import { Mantener } from "./Mantener";
import "../carnet/carnet.css";
import "./hoja.css";

export function EliminarCuenta({ onGone }: { onGone: () => void }) {
  useLang();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recibo, setRecibo] = useState<Recibo | null>(null);
  const [failed, setFailed] = useState(false);

  const remove = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setRecibo(await eliminarMiCuenta());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  /* La sesión se cierra al cerrar la hoja: antes, la pantalla que la sostiene desaparecería. */
  const closed = () => {
    setOpen(false);
    if (recibo) onGone();
  };

  const deleted = recibo?.estado === "completada";

  return (
    <>
      <button type="button" className="pe-ask" onClick={() => setOpen(true)}>
        {tr("Eliminar mi cuenta")}
      </button>
      {open && (
        <Sheet label={tr("Eliminar mi cuenta")} onClose={closed}>
          {(close) =>
            recibo ? (
              <div className="pe-sheet" role="status">
                <img src={`/pilo-moods/${deleted ? "bien" : "piensa"}-320.webp`} alt={""} />
                <h2>{deleted ? tr("Cuenta eliminada") : tr("Recibimos su solicitud")}</h2>
                <p>{deleted ? tr("Gracias por haber estudiado con Pilo.") : tr("La revisará una persona y le responderemos al correo.")}</p>
                <p>
                  {tr("Radicado")}: {recibo.radicado}
                </p>
                <button type="button" className="pa-btn pa-btn--main" onClick={close}>
                  {tr("Cerrar")}
                </button>
              </div>
            ) : (
              <div className="pe-sheet">
                <img src="/pilo-moods/cuidado-320.webp" alt={""} />
                <h2>{tr("¿Eliminar su cuenta?")}</h2>
                <p>{tr("Se borran su perfil, su carnet y sus respuestas guardadas. Su correo de la UDES y sus notas en Génesis no cambian. No se puede deshacer.")}</p>
                {failed && (
                  <p className="pe-sheet__bad" role="alert">
                    {tr("No pudimos eliminar la cuenta. Revise su internet e intente de nuevo.")}
                  </p>
                )}
                <Mantener label={tr("Mantenga pulsado para eliminar")} holding={tr("Siga pulsando…")} busy={busy} busyLabel={tr("Eliminando…")} onDone={() => void remove()} />
                <button type="button" className="pa-btn pa-btn--line" onClick={close} disabled={busy}>
                  {tr("Conservar mi cuenta")}
                </button>
              </div>
            )
          }
        </Sheet>
      )}
    </>
  );
}
