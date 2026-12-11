/* Pilo contigo · el estudiante (/pilo-contigo/permiso).
   Aquí llega desde el correo o desde su perfil: aprueba, rechaza o quita el permiso.
   Abrir el enlace no aprueba nada: primero confirma su correo con un código. */

import { useCallback, useEffect, useState } from "react";
import { ContigoError, contigo, guardarToken, leerToken } from "./api";
import type { Pedido } from "./api";
import { Acceso, Marco, usePedido } from "./Marco";
import { fechaLarga } from "../privacidad/reglas";
import { resumen } from "../../../../supabase/functions/pilo-contigo/logica";

export function PermisoPage() {
  const [token, setToken] = useState(() => leerToken("estudiante"));
  const salir = useCallback(() => {
    guardarToken("estudiante", "");
    setToken("");
  }, []);

  return (
    <Marco
      titulo="Quién puede ver cómo voy"
      cara="piensa"
      encabezado="Usted decide quién sabe cómo va"
      texto="Puede aceptar, rechazar o quitar el permiso cuando quiera, sin dar explicaciones."
      nota="Nunca se comparten sus notas, materias, salud, contacto ni ubicación."
    >
      {token ? (
        <Solicitudes token={token} onSalir={salir} />
      ) : (
        <Acceso rol="estudiante" titulo="Primero, saber que es usted" texto="Escriba su correo estudiantil y le enviamos un código." etiqueta="Correo estudiantil" ejemplo="nombre@mail.udes.edu.co" onEntrar={setToken} />
      )}
    </Marco>
  );
}

function Solicitudes({ token, onSalir }: { token: string; onSalir: () => void }) {
  const [lista, setLista] = useState<Pedido[] | null>(null);
  const [falla, setFalla] = useState("");

  const cargar = useCallback(async () => {
    setFalla("");
    try {
      setLista((await contigo<{ solicitudes: Pedido[] }>({ action: "quienes", token })).solicitudes);
    } catch (err) {
      if ((err as ContigoError).code === "sesion") onSalir();
      else setFalla((err as Error).message);
    }
  }, [token, onSalir]);
  useEffect(() => void cargar(), [cargar]);

  if (falla) {
    return (
      <div className="pe-step">
        <p className="pe-error" role="alert">
          {falla}
        </p>
        <button className="pe-main-btn" type="button" onClick={() => void cargar()}>
          Reintentar
        </button>
      </div>
    );
  }
  if (!lista) return <p role="status">Buscando sus solicitudes…</p>;

  return (
    <div className="pe-step">
      {lista.length === 0 && (
        <>
          <h2>Nadie puede ver cómo va</h2>
          <p className="pe-sub">No tiene solicitudes ni permisos activos. Solo usted ve su información.</p>
        </>
      )}
      {lista.map((p) => (
        <Una key={`${p.id}:${p.estado}`} token={token} pedido={p} onCambio={() => void cargar()} />
      ))}
      <div className="pe-actions">
        <button
          className="pe-text-btn"
          type="button"
          onClick={() => {
            void contigo({ action: "salir", token }).catch(() => undefined);
            onSalir();
          }}
        >
          Salir
        </button>
      </div>
    </div>
  );
}

function Una({ token, pedido, onCambio }: { token: string; pedido: Pedido; onCambio: () => void }) {
  const activa = pedido.estado === "aprobado";
  const [estado, setEstado] = useState(activa ? pedido.comparte_estado : true);
  const [consejos, setConsejos] = useState(activa ? pedido.comparte_consejos : true);
  const [quitando, setQuitando] = useState(false);
  const { busy, error, run } = usePedido();
  const ejemplo = resumen("bien", "estable", "usted");

  const decidir = (aprobar: boolean) =>
    void run(async () => {
      await contigo({ action: "decidir", token, id: pedido.id, aprobar, comparte_estado: estado, comparte_consejos: consejos });
      onCambio();
    });
  const quitar = () =>
    void run(async () => {
      await contigo({ action: "quitar", token, id: pedido.id });
      onCambio();
    });

  return (
    <section className="pc-bloque">
      <h2>{activa ? `${pedido.nombre} puede ver cómo va` : `¿Le cuenta cómo va a ${pedido.nombre}?`}</h2>
      <p className="pe-sub">
        Se identifica como su {pedido.parentesco} · {pedido.correo}
        {activa && pedido.vence ? ` · hasta el ${fechaLarga(pedido.vence)}` : ""}
        {activa && pedido.consultada_en ? ` · lo consultó el ${fechaLarga(pedido.consultada_en.slice(0, 10))}` : ""}
      </p>
      <label className="pe-option">
        <input type="checkbox" checked={estado} onChange={(e) => setEstado(e.target.checked)} />
        <span>
          <b>Cómo voy en general</b>
          <small>En una frase, según su historial. Sin notas ni materias.</small>
        </span>
      </label>
      <label className="pe-option">
        <input type="checkbox" checked={consejos} onChange={(e) => setConsejos(e.target.checked)} />
        <span>
          <b>Consejos para apoyarme</b>
          <small>Ideas para conversar con usted.</small>
        </span>
      </label>
      <div className="pc-previa" aria-live="polite">
        <b>Un ejemplo de lo que leería</b>
        {estado && <p>«{ejemplo.titulo}. Según su historial académico, va por buen camino.»</p>}
        {consejos && <p>«{ejemplo.consejo}»</p>}
        {!estado && !consejos && <p>No ha marcado nada para compartir.</p>}
      </div>
      <p className="pe-error" role="alert">
        {error}
      </p>
      {activa ? (
        <div className="pe-actions">
          <button className="pe-main-btn" type="button" disabled={busy || (estado === pedido.comparte_estado && consejos === pedido.comparte_consejos)} onClick={() => decidir(true)}>
            Guardar cambios
          </button>
          {quitando ? (
            <button className="pe-text-btn pc-peligro" type="button" disabled={busy} onClick={quitar}>
              Sí, quitar el permiso
            </button>
          ) : (
            <button className="pe-text-btn pc-peligro" type="button" onClick={() => setQuitando(true)}>
              Quitar el permiso
            </button>
          )}
        </div>
      ) : (
        <div className="pe-actions">
          <button className="pe-main-btn" type="button" disabled={busy} onClick={() => decidir(true)}>
            Compartir
          </button>
          <button className="pe-text-btn" type="button" disabled={busy} onClick={() => decidir(false)}>
            No compartir
          </button>
        </div>
      )}
    </section>
  );
}
