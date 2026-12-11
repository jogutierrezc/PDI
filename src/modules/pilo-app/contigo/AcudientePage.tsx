/* Pilo contigo · el padre, madre o acudiente (/pilo-contigo).
   Confirma su correo, pide permiso al estudiante y, si lo aprueban, lee cómo va. */

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ContigoError, contigo, guardarToken, leerToken } from "./api";
import type { Lectura, MiSolicitud, Parentesco } from "./api";
import { Acceso, Marco, usePedido } from "./Marco";

const PARENTESCOS: { id: Parentesco; label: string }[] = [
  { id: "padre", label: "Padre" },
  { id: "madre", label: "Madre" },
  { id: "acudiente", label: "Acudiente" },
];

export function AcudientePage() {
  const [token, setToken] = useState(() => leerToken("acudiente"));
  const salir = useCallback(() => {
    guardarToken("acudiente", "");
    setToken("");
  }, []);

  return (
    <Marco
      titulo="Acompañar a un estudiante"
      cara="feliz"
      encabezado="Acompáñele, con su permiso"
      texto="Sepa en palabras cómo va su hijo o hija en la universidad y cómo puede apoyarle."
      nota="El estudiante decide si comparte. Nunca se muestran notas, materias, salud, contacto ni ubicación."
    >
      {token ? (
        <Panel token={token} onSalir={salir} />
      ) : (
        <Acceso rol="acudiente" titulo="Padre, madre o acudiente" texto="Entre o cree su cuenta con su correo personal." etiqueta="Su correo" ejemplo="nombre@correo.com" onEntrar={setToken} />
      )}
    </Marco>
  );
}

function Panel({ token, onSalir }: { token: string; onSalir: () => void }) {
  const [lista, setLista] = useState<MiSolicitud[] | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const [enviada, setEnviada] = useState(false);
  const [falla, setFalla] = useState("");

  const cargar = useCallback(async () => {
    setFalla("");
    try {
      setLista((await contigo<{ solicitudes: MiSolicitud[] }>({ action: "mias", token })).solicitudes);
    } catch (err) {
      if ((err as ContigoError).code === "sesion") onSalir();
      else setFalla((err as Error).message);
    }
  }, [token, onSalir]);
  useEffect(() => void cargar(), [cargar]);

  const salir = () => {
    void contigo({ action: "salir", token }).catch(() => undefined);
    onSalir();
  };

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

  if (pidiendo || (lista.length === 0 && !enviada)) {
    return (
      <Pedir
        token={token}
        onEnviada={() => {
          setPidiendo(false);
          setEnviada(true);
          void cargar();
        }}
        onCancelar={lista.length ? () => setPidiendo(false) : salir}
      />
    );
  }

  return (
    <div className="pe-step">
      {enviada && (
        <p className="pc-aviso" role="status">
          Si ese correo es de un estudiante de la UDES mayor de edad, le llegó su solicitud. Tiene 7 días para responder.
        </p>
      )}
      {lista.map((s) => (
        <Estudiante key={s.id} token={token} solicitud={s} />
      ))}
      <div className="pe-actions">
        <button className="pe-main-btn" type="button" onClick={() => setPidiendo(true)}>
          Acompañar a otro estudiante
        </button>
        <button className="pe-text-btn" type="button" onClick={salir}>
          Salir
        </button>
      </div>
    </div>
  );
}

function Estudiante({ token, solicitud }: { token: string; solicitud: MiSolicitud }) {
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const [falla, setFalla] = useState("");
  const aprobada = solicitud.estado === "aprobado";

  useEffect(() => {
    if (!aprobada) return;
    let vivo = true;
    contigo<Lectura>({ action: "ver", token, id: solicitud.id }).then(
      (r) => vivo && setLectura(r),
      (e: Error) => vivo && setFalla(e.message),
    );
    return () => {
      vivo = false;
    };
  }, [aprobada, token, solicitud.id]);

  return (
    <section className="pc-bloque">
      <h2>{lectura ? `Cómo va ${lectura.nombre}` : solicitud.estudiante}</h2>
      {solicitud.estado === "pendiente" && <p className="pe-sub">Esperando respuesta. Todavía no hay nada que mostrar.</p>}
      {solicitud.estado === "inactiva" && <p className="pe-sub">La solicitud no está activa. Lo mejor es conversarlo directamente.</p>}
      {aprobada && !lectura && !falla && <p role="status">Consultando…</p>}
      {falla && <p className="pe-error">{falla}</p>}
      {lectura && (
        <>
          {lectura.estado && (
            <div className="pc-estado" data-nivel={lectura.estado.nivel}>
              <h3>{lectura.estado.titulo}</h3>
              <p>{lectura.estado.texto}</p>
            </div>
          )}
          {lectura.consejo && (
            <div className="pc-caja">
              <b>Cómo puede apoyarle</b>
              <p>{lectura.consejo}</p>
            </div>
          )}
          <p className="pe-help">Orientativo: no es un certificado ni una evaluación oficial.</p>
        </>
      )}
    </section>
  );
}

function Pedir({ token, onEnviada, onCancelar }: { token: string; onEnviada: () => void; onCancelar: () => void }) {
  const [nombre, setNombre] = useState("");
  const [estudiante, setEstudiante] = useState("");
  const [parentesco, setParentesco] = useState<Parentesco>("padre");
  const [acepta, setAcepta] = useState(false);
  const { busy, error, setError, run } = usePedido();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!acepta) return setError("Marque la casilla para continuar.");
    void run(async () => {
      await contigo({ action: "pedir", token, nombre, parentesco, estudiante: estudiante.trim().toLowerCase() });
      onEnviada();
    });
  };

  return (
    <form className="pe-step" noValidate onSubmit={submit}>
      <h2>¿A quién acompaña?</h2>
      <p className="pe-sub">El estudiante decide si comparte con usted cómo le va.</p>
      <label className="pe-label" htmlFor="pc-nombre">
        Su nombre y apellido
      </label>
      <input className="pe-input" id="pc-nombre" autoComplete="name" maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      <label className="pe-label pc-arriba" htmlFor="pc-estudiante">
        Correo estudiantil de su hijo o hija
      </label>
      <input className="pe-input" id="pc-estudiante" type="email" inputMode="email" placeholder="nombre@mail.udes.edu.co" value={estudiante} onChange={(e) => setEstudiante(e.target.value)} />
      <fieldset className="pc-arriba">
        <legend className="pe-label">Usted es su</legend>
        <div className="pc-seg">
          {PARENTESCOS.map((p) => (
            <button key={p.id} type="button" aria-pressed={parentesco === p.id} onClick={() => setParentesco(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="pe-option">
        <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
        <span>
          <small>Usaré la información solo para acompañarle y no la compartiré.</small>
        </span>
      </label>
      <p className="pe-error" role="alert">
        {error}
      </p>
      <div className="pe-actions">
        <button className="pe-main-btn" type="submit" disabled={busy}>
          {busy ? "Enviando…" : "Enviar solicitud"}
        </button>
        <button className="pe-text-btn" type="button" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
