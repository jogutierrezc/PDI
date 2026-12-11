/* Mantener pulsado para hacer algo que no se puede deshacer: soltar antes no hace nada.
   Sirve con el dedo, el ratón y el teclado (Espacio o Intro). */

import { useCallback, useEffect, useRef, useState } from "react";
import "./mantener.css";

/** Lo mismo que dura el relleno en mantener.css. */
export const MANTENER_MS = 1800;

export function Mantener({ label, holding, busy, busyLabel, onDone }: { label: string; holding: string; busy?: boolean; busyLabel: string; onDone: () => void }) {
  const [on, setOn] = useState(false);
  const timer = useRef<number>();

  const release = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    setOn(false);
  }, []);
  const press = () => {
    if (busy || timer.current !== undefined) return;
    setOn(true);
    timer.current = window.setTimeout(() => {
      release();
      onDone();
    }, MANTENER_MS);
  };
  useEffect(() => release, [release]);

  const isKey = (key: string) => key === " " || key === "Enter";

  return (
    <button
      type="button"
      className="mt"
      data-on={on || undefined}
      aria-disabled={busy || undefined}
      onPointerDown={(e) => e.button === 0 && press()}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onBlur={release}
      onKeyDown={(e) => {
        if (!isKey(e.key)) return;
        e.preventDefault();
        if (!e.repeat) press();
      }}
      onKeyUp={(e) => isKey(e.key) && release()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span>{busy ? busyLabel : label}</span>
      <span className="mt-fill" aria-hidden="true">
        {holding}
      </span>
    </button>
  );
}
