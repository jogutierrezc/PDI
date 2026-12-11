/* =============================================================================
   Mr. Pilo · eliminar la cuenta desde la web (/pilo-eliminar-cuenta).

   Página pública: la exigen Google Play y App Store para quien ya no tiene la
   app, y sirve para ejercer la supresión (Ley 1581 de 2012 y RGPD). Cuatro
   pasos: qué eliminar y con qué correo, el código, la confirmación (mantener
   pulsado) y el comprobante.
   ========================================================================== */

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { POLICY_PATH } from "../terms/policy";
import { eliminarConTiquete, pedirCodigo, verificarCodigo } from "./api";
import type { Alcance, Recibo } from "./api";
import { Mantener } from "./Mantener";
import { HABEAS, HABEAS_TEL, balance, fechaLarga, limpiarCorreo, problemaCorreo, resultado } from "./reglas";
import "./eliminar.css";

gsap.registerPlugin(useGSAP);

const PASOS = ["Su solicitud", "Verificación", "Confirmación", "Comprobante"];
const ESCENAS = [
  { cara: "feliz", titulo: "Su cuenta y sus datos son suyos", texto: "Desde aquí elimina su cuenta de Mr. Pilo y de las aplicaciones móviles de la UDES. No necesita tener la app instalada." },
  { cara: "piensa", titulo: "Primero, saber que es usted", texto: "El código evita que otra persona borre su cuenta." },
  { cara: "cuidado", titulo: "Un momento antes de seguir", texto: "Lea qué se borra y qué se queda. Después no hay forma de recuperarlo." },
  { cara: "bien", titulo: "Listo", texto: "Le enviamos el comprobante a su correo." },
];

export function EliminarPage() {
  const [paso, setPaso] = useState(0);
  const [alcance, setAlcance] = useState<Alcance>("cuenta");
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [tiquete, setTiquete] = useState("");
  const [recibo, setRecibo] = useState<Recibo | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const seen = useRef(0);

  useEffect(() => {
    const before = document.title;
    document.title = "Eliminar mi cuenta · Mr. Pilo · Universidad de Santander";
    return () => {
      document.title = before;
    };
  }, []);

  /* Al cambiar de paso, el foco va a su título y el paso entra. */
  useGSAP(
    () => {
      if (seen.current === paso) return;
      seen.current = paso;
      const panel = root.current?.querySelector<HTMLElement>(".pe-panel");
      if (panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView();
      root.current?.querySelector<HTMLElement>(".pe-step h2")?.focus({ preventScroll: true });
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.from(".pe-step", { opacity: 0, x: 18, duration: 0.3, ease: "power3.out", clearProps: "all" });
      gsap.from(".pe-face", { opacity: 0, y: 8, scale: 0.92, duration: 0.3, ease: "power3.out", clearProps: "all" });
      gsap.from(".pe-step li, .pe-receipt > div", { opacity: 0, y: 6, duration: 0.3, ease: "power3.out", stagger: 0.04, clearProps: "all" });
    },
    { dependencies: [paso], scope: root },
  );

  const ir = (n: number) => {
    setError("");
    setPaso(n);
  };

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const problema = problemaCorreo(correo);
    if (problema) {
      setError(problema);
      document.getElementById("pe-correo")?.focus();
      return;
    }
    void run(async () => {
      await pedirCodigo(limpiarCorreo(correo));
      setCodigo("");
      ir(1);
    });
  };

  const verificar = (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(codigo)) {
      setError("El código tiene 6 cifras. Revise el correo que le enviamos.");
      return;
    }
    void run(async () => {
      setTiquete(await verificarCodigo(limpiarCorreo(correo), codigo));
      ir(2);
    });
  };

  const eliminar = () =>
    void run(async () => {
      setRecibo(await eliminarConTiquete(limpiarCorreo(correo), tiquete, alcance));
      ir(3);
    });

  const escena = ESCENAS[paso];
  const lista = balance(alcance);
  const final = recibo && resultado(recibo, alcance);
  const falla = (
    <p className="pe-error" id="pe-error" role="alert">
      {error}
    </p>
  );

  return (
    <div className="pe" ref={root}>
      <header className="pe-top">
        <p className="pe-brand">
          <img src="/pilo-moods/feliz-160.webp" alt="" />
          <span>
            Mr. Pilo<small>Universidad de Santander</small>
          </span>
        </p>
        <Link to={POLICY_PATH}>Política de privacidad</Link>
      </header>

      <main className="pe-main">
        <div className="pe-scene">
          <div className="pe-scene__in">
            <img className="pe-face" src={`/pilo-moods/${escena.cara}-320.webp`} alt="" />
            <h1>{escena.titulo}</h1>
            <p>{escena.texto}</p>
            <p className="pe-term">
              Es gratis. La eliminación es inmediata; si su caso necesita revisión, respondemos en un máximo de <strong>15 días hábiles</strong>.
            </p>
          </div>
        </div>

        <div className="pe-panel">
          <div className="pe-panel__in">
            <ol className="pe-progress">
              {PASOS.map((nombre, i) => (
                <li key={nombre} data-done={i < paso || undefined} aria-current={i === paso ? "step" : undefined}>
                  <span>{nombre}</span>
                </li>
              ))}
            </ol>

            {paso === 0 && (
              <form className="pe-step" noValidate onSubmit={enviar}>
                <h2 tabIndex={-1}>¿Qué quiere eliminar?</h2>
                <p className="pe-sub">Elija una opción y escriba el correo con el que usa Pilo.</p>
                <fieldset>
                  <legend className="pe-hidden">Qué eliminar</legend>
                  <label className="pe-option">
                    <input type="radio" name="alcance" checked={alcance === "cuenta"} onChange={() => setAlcance("cuenta")} />
                    <span>
                      <b>Mi cuenta y todos mis datos</b>
                      <small>Perfil, carnet, respuestas guardadas y acceso. No se puede deshacer.</small>
                    </span>
                  </label>
                  <label className="pe-option">
                    <input type="radio" name="alcance" checked={alcance === "datos"} onChange={() => setAlcance("datos")} />
                    <span>
                      <b>Solo algunos datos</b>
                      <small>Borra las respuestas guardadas y los datos del carnet. La cuenta sigue activa.</small>
                    </span>
                  </label>
                </fieldset>
                <label className="pe-label" htmlFor="pe-correo">
                  Correo institucional
                </label>
                <input
                  className="pe-input"
                  id="pe-correo"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="nombre@mail.udes.edu.co"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  aria-invalid={Boolean(error) || undefined}
                  aria-describedby="pe-error"
                />
                {falla}
                <div className="pe-actions">
                  <button className="pe-main-btn" type="submit" disabled={busy}>
                    {busy ? "Enviando…" : "Enviarme el código"}
                  </button>
                </div>
              </form>
            )}

            {paso === 1 && (
              <form className="pe-step" noValidate onSubmit={verificar}>
                <h2 tabIndex={-1}>Confirme que es usted</h2>
                <p className="pe-sub">
                  Enviamos un código de 6 cifras a <b>{limpiarCorreo(correo)}</b>. Vence en 10 minutos.
                </p>
                <label className="pe-label" htmlFor="pe-codigo">
                  Código
                </label>
                <input
                  className="pe-input pe-code"
                  id="pe-codigo"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
                  aria-invalid={Boolean(error) || undefined}
                  aria-describedby="pe-error"
                />
                {falla}
                <div className="pe-actions">
                  <button className="pe-main-btn" type="submit" disabled={busy}>
                    {busy ? "Verificando…" : "Verificar código"}
                  </button>
                  <button className="pe-text-btn" type="button" onClick={() => ir(0)}>
                    Cambiar el correo
                  </button>
                </div>
              </form>
            )}

            {paso === 2 && (
              <div className="pe-step">
                <h2 tabIndex={-1}>Revise antes de eliminar</h2>
                <h3>Se elimina</h3>
                <ul className="pe-list pe-list--gone">
                  {lista.borra.map((t) => (
                    <li key={t}>
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="m6 6 8 8m0-8-8 8" />
                      </svg>
                      {t}
                    </li>
                  ))}
                </ul>
                <h3>Se conserva</h3>
                <ul className="pe-list">
                  {lista.queda.map((t) => (
                    <li key={t}>
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M4 9h12v8H4zM7 9V7a3 3 0 0 1 6 0v2" />
                      </svg>
                      {t}
                    </li>
                  ))}
                </ul>
                {falla}
                <div className="pe-actions">
                  <Mantener label="Mantenga pulsado para eliminar" holding="Siga pulsando…" busy={busy} busyLabel="Eliminando…" onDone={eliminar} />
                  <button className="pe-text-btn" type="button" onClick={() => ir(0)} disabled={busy}>
                    Cancelar
                  </button>
                </div>
                <p className="pe-help">Mantenga el botón (o la tecla Espacio) durante dos segundos.</p>
              </div>
            )}

            {paso === 3 && recibo && final && (
              <div className="pe-step">
                <h2 tabIndex={-1}>{final.titulo}</h2>
                <p className="pe-sub">{final.texto} Guarde este comprobante.</p>
                <dl className="pe-receipt">
                  <div>
                    <dt>Radicado</dt>
                    <dd>{recibo.radicado}</dd>
                  </div>
                  <div>
                    <dt>Correo</dt>
                    <dd>{limpiarCorreo(correo)}</dd>
                  </div>
                  <div>
                    <dt>Pedido</dt>
                    <dd>{alcance === "cuenta" ? "Eliminar la cuenta" : "Borrar algunos datos"}</dd>
                  </div>
                  {recibo.estado === "pendiente" && (
                    <div>
                      <dt>Respuesta a más tardar</dt>
                      <dd>{fechaLarga(recibo.limite)}</dd>
                    </div>
                  )}
                </dl>
              </div>
            )}

            <p className="pe-other">
              ¿Ya no tiene acceso a ese correo? Escriba a <a href={`mailto:${HABEAS}`}>{HABEAS}</a> o llame al {HABEAS_TEL}.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
