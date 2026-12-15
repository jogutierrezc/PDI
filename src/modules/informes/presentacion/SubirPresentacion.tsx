/* =============================================================================
   Presentaciones subidas · el receptor (cajón) y la lista (migración 0317).

   Receptor: zona para soltar o elegir un .pptx (hasta 100 MB), título y nota, y una barra de avance
   que se puede cancelar. Lista: las presentaciones subidas a este informe, con descarga y borrado.
   Movimiento (GSAP, solo transform y opacidad, en reposo con «reducir movimiento»): la barra de
   avance se desliza hasta su valor y las filas nuevas entran una a una.
   ========================================================================== */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Icon } from "../../../components/ui/Icon";
import { Cajon } from "../ui/Responsables";
import { Cargando, fmtFecha, mensajeDe } from "../ui/comunes";
import { reducirMovimiento } from "./animar";
import { SubidaCancelada, descargarSubida, useEliminarSubida, useSubidas, useSubirPresentacion } from "./datosSubidas";
import type { PresentacionSubida } from "./datosSubidas";
import { MAX_BYTES, esPptx, formatoTamano, tituloDe, validarArchivo } from "./subidas";

type Gsap = typeof import("gsap")["gsap"];
const cargarGsap = (): Promise<Gsap> => import("gsap").then((m) => m.gsap);

/* ---------- Receptor ---------- */

export function SubirPresentacion({ instanciaId, onCerrar }: { instanciaId: string; onCerrar: () => void }) {
  const subir = useSubirPresentacion(instanciaId);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [problema, setProblema] = useState("");
  const [titulo, setTitulo] = useState("");
  const [nota, setNota] = useState("");
  const [encima, setEncima] = useState(false);
  const [avance, setAvance] = useState(0);
  const [cancelada, setCancelada] = useState(false);
  const control = useRef<AbortController | null>(null);
  const barra = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const idT = useId();
  const idN = useId();

  const elegir = useCallback(async (f: File | undefined | null) => {
    setCancelada(false);
    subir.reset();
    if (!f) return;
    const mal = validarArchivo(f) ?? ((await esPptx(f)) ? null : "El archivo no es una presentación de PowerPoint válida (¿se renombró otro tipo de archivo?).");
    if (mal) {
      setArchivo(null);
      setProblema(mal);
      return;
    }
    setProblema("");
    setArchivo(f);
    setTitulo((t) => t || tituloDe(f.name));
  }, [subir]);

  // La barra se desliza hasta su valor: transform, nunca el ancho.
  useEffect(() => {
    const el = barra.current;
    if (!el) return;
    if (reducirMovimiento()) {
      el.style.transform = `scaleX(${avance})`;
      return;
    }
    let vivo = true;
    void cargarGsap().then((gsap) => {
      if (vivo) gsap.to(el, { scaleX: avance, duration: 0.25, ease: "power2.out", overwrite: true });
    });
    return () => {
      vivo = false;
    };
  }, [avance]);

  useEffect(() => () => control.current?.abort(), []);

  const enviando = subir.isPending;
  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!archivo || enviando || !titulo.trim()) return;
    setAvance(0);
    setCancelada(false);
    control.current = new AbortController();
    subir.mutate(
      { instanciaId, archivo, titulo, nota, alAvanzar: setAvance, signal: control.current.signal },
      {
        onSuccess: () => onCerrar(),
        onError: (er) => er instanceof SubidaCancelada && setCancelada(true),
      },
    );
  };

  const errorSubida = subir.error && !(subir.error instanceof SubidaCancelada) ? mensajeDe(subir.error) : "";
  const pct = Math.round(avance * 100);

  return (
    <Cajon titulo="Subir presentación" subtitulo="PowerPoint (.pptx) · hasta 100 MB" onCerrar={() => { control.current?.abort(); onCerrar(); }}>
      <form onSubmit={enviar} className="pr-sub">
        <input ref={entrada} type="file" accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" hidden onChange={(e) => { void elegir(e.target.files?.[0]); e.target.value = ""; }} />

        <button
          type="button"
          data-cajon-foco
          className={`pr-sub-zona${encima ? " es-encima" : ""}${archivo ? " tiene-archivo" : ""}`}
          disabled={enviando}
          onClick={() => entrada.current?.click()}
          onDragEnter={(e) => { e.preventDefault(); setEncima(true); }}
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={() => setEncima(false)}
          onDrop={(e) => { e.preventDefault(); setEncima(false); void elegir(e.dataTransfer.files?.[0]); }}
          aria-describedby={problema ? `${idT}-mal` : undefined}
        >
          <span className="pr-sub-icono" aria-hidden="true"><Icon name={archivo ? "check" : "upload"} size={22} /></span>
          {archivo ? (
            <span className="pr-sub-texto">
              <b>{archivo.name}</b>
              <span>{formatoTamano(archivo.size)} · toque para cambiar de archivo</span>
            </span>
          ) : (
            <span className="pr-sub-texto">
              <b>Suelte aquí su presentación</b>
              <span>o toque para elegirla · .pptx · máximo {formatoTamano(MAX_BYTES)}</span>
            </span>
          )}
        </button>
        {problema && <p id={`${idT}-mal`} className="inf-error" role="alert">{problema}</p>}

        <div className="pr-sub-campo">
          <label htmlFor={idT} className="inf-eyebrow">Título</label>
          <input id={idT} value={titulo} maxLength={200} onChange={(e) => setTitulo(e.target.value)} disabled={enviando} placeholder="Ej.: Informe de gestión 2026 · Programa de Derecho" />
        </div>
        <div className="pr-sub-campo">
          <label htmlFor={idN} className="inf-eyebrow">Nota (opcional)</label>
          <textarea id={idN} value={nota} maxLength={500} rows={2} onChange={(e) => setNota(e.target.value)} disabled={enviando} placeholder="Para qué se usó, ante quién, versión…" />
          <span className="inf-hint">{nota.length}/500</span>
        </div>

        {(enviando || cancelada) && (
          <div className="pr-sub-avance" role="status" aria-live="polite">
            <div className="pr-sub-pista" aria-hidden="true"><div ref={barra} className="pr-sub-barra" /></div>
            <span>{enviando ? (pct >= 100 ? "Guardando el registro…" : `Subiendo… ${pct} %`) : "Subida cancelada. Puede volver a intentarlo."}</span>
          </div>
        )}
        {errorSubida && <p className="inf-error" role="alert">{errorSubida}</p>}

        <div className="pr-sub-acciones">
          {enviando ? (
            <button type="button" className="inf-btn" onClick={() => control.current?.abort()}>Cancelar subida</button>
          ) : (
            <button type="button" className="inf-btn" onClick={onCerrar}>Cerrar</button>
          )}
          <button type="submit" className="inf-btn inf-btn--pri" disabled={!archivo || !titulo.trim() || enviando}>
            <Icon name="upload" size={16} /> Subir
          </button>
        </div>
      </form>
    </Cajon>
  );
}

/* ---------- Lista ---------- */

export function ListaSubidas({ instanciaId, onSubir }: { instanciaId: string; onSubir: () => void }) {
  const q = useSubidas(instanciaId);
  const eliminar = useEliminarSubida(instanciaId);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const lista = useRef<HTMLUListElement>(null);
  const vistos = useRef<Set<string>>(new Set());

  // Las filas que aparecen por primera vez entran con un desplazamiento corto y escalonado.
  const filas = q.data ?? [];
  useEffect(() => {
    const el = lista.current;
    if (!el) return;
    const nuevas = [...el.querySelectorAll<HTMLElement>("[data-fila]")].filter((n) => !vistos.current.has(n.dataset.fila ?? ""));
    nuevas.forEach((n) => vistos.current.add(n.dataset.fila ?? ""));
    if (!nuevas.length || reducirMovimiento()) return;
    void cargarGsap().then((gsap) => gsap.fromTo(nuevas, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.22, ease: "power2.out", stagger: 0.04, clearProps: "opacity,visibility,transform" }));
  }, [filas]);

  const bajar = async (p: PresentacionSubida) => {
    setAviso("");
    try {
      await descargarSubida(p);
    } catch (e) {
      setAviso(mensajeDe(e));
    }
  };

  return (
    <section className="pr-sub-lista" aria-label="Presentaciones subidas">
      <header className="pr-sub-cab">
        <h4>Subidas por la unidad</h4>
        <button type="button" className="inf-btn inf-btn--sm" onClick={onSubir}><Icon name="upload" size={14} /> Subir presentación</button>
      </header>
      {q.isPending ? (
        <Cargando texto="Cargando las presentaciones subidas…" />
      ) : q.error ? (
        <p className="inf-error" role="alert">{mensajeDe(q.error)}</p>
      ) : !filas.length ? (
        <p className="inf-sub">Aún no hay presentaciones subidas. Suba la suya en .pptx para tenerla junto a este informe.</p>
      ) : (
        <ul ref={lista} className="pr-sub-filas">
          {filas.map((f) => (
            <li key={f.id} data-fila={f.id}>
              <span className="pr-sub-dato">
                <b>{f.titulo}</b>
                <span className="inf-hint">{f.archivo_nombre} · {formatoTamano(f.tamano_bytes)} · {fmtFecha(f.subido_en)}</span>
                {f.nota && <span className="pr-sub-nota">{f.nota}</span>}
              </span>
              <span className="pr-sub-botones">
                <button type="button" className="inf-btn inf-btn--sm" onClick={() => void bajar(f)}><Icon name="download" size={14} /> Descargar</button>
                {confirmando === f.id ? (
                  <>
                    <button type="button" className="inf-btn inf-btn--sm" disabled={eliminar.isPending} onClick={() => eliminar.mutate(f, { onSettled: () => setConfirmando(null) })}>Sí, eliminar</button>
                    <button type="button" className="inf-btn inf-btn--sm" onClick={() => setConfirmando(null)}>No</button>
                  </>
                ) : (
                  <button type="button" className="inf-btn inf-btn--sm" onClick={() => setConfirmando(f.id)}>Eliminar</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {(aviso || eliminar.error) && <p className="inf-error" role="alert">{aviso || mensajeDe(eliminar.error)}</p>}
    </section>
  );
}
