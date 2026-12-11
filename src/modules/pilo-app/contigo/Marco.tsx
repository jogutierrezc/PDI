/* El marco de las dos páginas de Pilo contigo y la puerta por código. */

import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { POLICY_PATH } from "../terms/policy";
import { contigo, guardarToken } from "./api";
import type { Rol } from "./api";
import "../privacidad/eliminar.css";
import "./contigo.css";

export function Marco({ titulo, cara, encabezado, texto, nota, children }: { titulo: string; cara: string; encabezado: string; texto: string; nota: ReactNode; children: ReactNode }) {
  useEffect(() => {
    const before = document.title;
    document.title = `${titulo} · Pilo contigo · Universidad de Santander`;
    return () => {
      document.title = before;
    };
  }, [titulo]);
  return (
    <div className="pe">
      <header className="pe-top">
        <p className="pe-brand">
          <img src="/pilo-moods/feliz-160.webp" alt="" />
          <span>
            Pilo contigo<small>Universidad de Santander</small>
          </span>
        </p>
        <Link to={POLICY_PATH}>Política de privacidad</Link>
      </header>
      <main className="pe-main">
        <div className="pe-scene">
          <div className="pe-scene__in">
            <img className="pe-face" src={`/pilo-moods/${cara}-320.webp`} alt="" />
            <h1>{encabezado}</h1>
            <p>{texto}</p>
            <p className="pe-term">{nota}</p>
          </div>
        </div>
        <div className="pe-panel">
          <div className="pe-panel__in">{children}</div>
        </div>
      </main>
    </div>
  );
}

/** Corre un pedido, con su espera y su error. */
export function usePedido() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
  return { busy, error, setError, run };
}

export function Acceso({ rol, titulo, texto, etiqueta, ejemplo, onEntrar }: { rol: Rol; titulo: string; texto: string; etiqueta: string; ejemplo: string; onEntrar: (token: string) => void }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [enviado, setEnviado] = useState(false);
  const { busy, error, setError, run } = usePedido();
  const limpio = email.trim().toLowerCase();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (!enviado) {
        await contigo({ action: "codigo", email: limpio, rol });
        setEnviado(true);
        return;
      }
      const { token } = await contigo<{ token: string }>({ action: "entrar", email: limpio, rol, code });
      guardarToken(rol, token);
      onEntrar(token);
    });
  };

  return (
    <form className="pe-step" noValidate onSubmit={submit}>
      <h2>{enviado ? "Revise su correo" : titulo}</h2>
      <p className="pe-sub">{enviado ? `Enviamos un código de 6 cifras a ${limpio}. Vence en 10 minutos.` : texto}</p>
      <label className="pe-label" htmlFor="pc-acceso">
        {enviado ? "Código" : etiqueta}
      </label>
      {enviado ? (
        <input key="code" className="pe-input pe-code" id="pc-acceso" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-describedby="pc-error" autoFocus />
      ) : (
        <input key="email" className="pe-input" id="pc-acceso" type="email" inputMode="email" autoComplete="email" placeholder={ejemplo} value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby="pc-error" />
      )}
      <p className="pe-error" id="pc-error" role="alert">
        {error}
      </p>
      <div className="pe-actions">
        <button className="pe-main-btn" type="submit" disabled={busy}>
          {busy ? "Un momento…" : enviado ? "Entrar" : "Enviarme el código"}
        </button>
        {enviado && (
          <button
            className="pe-text-btn"
            type="button"
            onClick={() => {
              setEnviado(false);
              setCode("");
              setError("");
            }}
          >
            Cambiar el correo
          </button>
        )}
      </div>
    </form>
  );
}
