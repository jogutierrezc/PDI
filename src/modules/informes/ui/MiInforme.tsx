/* =============================================================================
   Mi informe · el editor de la maqueta: secciones a la izquierda, la sección
   abierta al centro y los controles a la derecha. Guarda solo (800 ms después
   de escribir), mantiene las cifras vivas hasta enviar y marca «lista» cada
   sección según sus reglas (validacion.ts), que es lo que la base exige.
   La unidad y la sede salen de «Dónde trabaja» (nadie elige la unidad); ?unidad=<id>&sede=<slug> la fijan
   (el Tablero del ciclo); ?s=<n> la sección.
   ========================================================================== */

import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { nombreRol } from "../../rankings/reporte/envio";
import { movimientoReducido, useEntrada } from "../../rankings/movimiento";
import { CIFRAS_VIVAS_ACTIVAS, esViva } from "../cifras-vivas";
import {
  piloRedactar,
  usePlanUnidad,
  useAbrirInforme,
  useAgregarEnlace,
  useAgregarEnlaces,
  useAsegurarCifras,
  useCatalogoIndicadores,
  useEnviar,
  useFuentes,
  useGuardarCifra,
  useGuardarSeccion,
  usePilares,
  useEditarAnexo,
  useQuitarAnexo,
  useQuitarCifra,
  useResumenGestion,
  useSecciones,
  useSedesCifras,
  useSincronizarMetas,
  useSubirAnexo,
} from "../datos";
import type { CambiosAnexo, DatosCifra } from "../datos";
import { leerNota, motivosNoEnviar, puedeEditar } from "../estados";
import { claveAgregada, consultaDe, unidadDe } from "../catalogo";
import { recibeMetasDeImpacto } from "../metas-programa";
import { ImportarFilas } from "./ImportarFilas";
import { AYUDA_LOGROS, AYUDA_METAS, COLUMNAS_LOGROS, COLUMNAS_METAS, EJEMPLO_LOGROS, EJEMPLO_METAS, filasALogros, filasAMetas, logrosAFilas, metasAFilas } from "../excel-secciones";
import { CRITERIOS_BASE, opcionesPilar } from "../indicadores-manual";
import { Alineacion } from "./Alineacion";
import { hayObjetivosYMetas } from "../resumen-gestion";
import { ConexionesPilar, EvidenciasDelSistema, LoCargadoPorDimension, LogrosDelSistema } from "./ResumenSistema";
import { BloquesLibres } from "./BloquesLibres";
import { AYUDA_TIPO, DIMS, LETRAS, PLANTILLAS, cifraDef, clavesDe, plantillaSugerida } from "../plantillas";
import { controlesSeccion, ETIQUETA_AVANCE } from "../validacion";
import type { AnexoRow, CicloRow, ContenidoSeccion, InstanciaRow, PilarRef, Plantilla, RequisitoRow, ResumenGestion, RolActor, SeccionDef, SedeInforme, UnidadRef } from "../types";
import { EncabezadoObjetivo, enlaceInforme, useObjetivoInforme } from "./objetivo";
import { SedeFijaContext } from "./sede-fija";
import { CargaEvidencias, Logros, Matriz, TablaAnexos, TablaFilas, TablaMetas } from "./Bloques";
import { Dimensiones } from "./Dimensiones";
import { LibroExcel } from "./LibroExcel";
/** El compilador carga solo al abrirlo: arrastra GSAP y el lector de ZIP, que el resto de Mi informe no usa. */
const Compilador = lazy(() => import("../compilador/Compilador"));
import { ElementosDrive } from "./ElementosDrive";
import { TablaMetasPrograma } from "./MetasPrograma";
import { ResumenPlan } from "./PlanFacultad";
import { PlanUnidad } from "./PlanUnidad";
import { PiloAyuda } from "./PiloAyuda";
import { pedidoDeAccion, pedidoDeCifras } from "../analisis-pilo";
import { piloAnalizar } from "../datos";
import type { PedidoAnalisisPilo } from "../datos";
import { ResultadosManuales } from "./ResultadosManuales";
import { TodosLosInformes } from "./TodosLosInformes";
import { PanelSintesis } from "./Sintesis";
import { aprobadosPara, useCriterios, useSugerirCriterio } from "../criterios";
import { planVigente } from "../plan-importar";
import type { NuevoPropio } from "./Cifras";
import { Aviso, Barra, Cargando, Controles, EstadoPill, Tag, Vacio, fmtFecha, mensajeDe } from "./comunes";
import { useModeloInforme } from "./modelo";
import type { ModeloInforme } from "./modelo";
import { CampoTexto, resolverDe } from "./Texto";
import { AyudaPilo } from "../guia/AyudaPilo";
import { useGuia } from "../guia/contexto";

const BASE = "/admin/informes-gestion";

export function MiInforme({ ciclo, requisitos }: { ciclo: CicloRow; requisitos: RequisitoRow[] }) {
  // La unidad y la sede salen de «Dónde trabaja»; nadie las elige a mano (solo la sede, si la unidad tiene varias y no hay una asignada).
  const o = useObjetivoInforme(ciclo.id);

  if (o.tipo === "error") return <Aviso error={o.error} />;
  if (o.tipo === "cargando") return <Cargando texto="Cargando su informe…" />;
  if (o.tipo === "ajena") return <Vacio>Esa unidad no está entre las suyas. Abra el informe de la unidad donde trabaja.</Vacio>;
  if (o.tipo === "sin") {
    return (
      <Vacio>
        {o.gestiona ? (
          <>
            <TodosLosInformes ciclo={ciclo} />
            <span className="inf-hint">
              También puede elegirlo desde el <Link className="inf-link" to={BASE}>Tablero del ciclo</Link>.
            </span>
          </>
        ) : (
          "Su usuario no tiene ninguna unidad asignada en «Dónde trabaja». Pida a Planeación que se la asigne, con su sede, o que su rol le dé el informe de una."
        )}
      </Vacio>
    );
  }

  // La unidad con su sede: así se ve en el encabezado, la vista y el PDF.
  const unidad: UnidadRef = { ...o.unidad, name: o.nombre };
  return (
    <>
      {o.planeacion && <TodosLosInformes ciclo={ciclo} />}
      <EncabezadoObjetivo o={o} base={`${BASE}/mi-informe`} />
      {o.instancia ? (
        <SedeFijaContext.Provider value={o.unidad.sedeSlug ?? ""}>
          <Editor key={o.instancia.id} inst={o.instancia} ciclo={ciclo} requisitos={requisitos} unidad={unidad} sede={o.sede} actor={o.actor} soloVer={o.soloVer} />
        </SedeFijaContext.Provider>
      ) : (
        <SinAbrir ciclo={ciclo} unidad={unidad} sede={o.sede} unidadId={o.unidad.id} puedeAbrir={o.planeacion} />
      )}
    </>
  );
}

/** La unidad aún no tiene informe en el ciclo: quien gestiona lo abre aquí mismo, con la plantilla que le toca. */
function SinAbrir({ ciclo, unidad, sede, unidadId, puedeAbrir }: { ciclo: CicloRow; unidad: UnidadRef; sede: SedeInforme | null; unidadId: string; puedeAbrir: boolean }) {
  const abrir = useAbrirInforme();
  const [plantilla, setPlantilla] = useState<Plantilla>(plantillaSugerida(unidad.kind, unidad.name));
  if (!puedeAbrir) return <Vacio>Planeación todavía no abre el informe {ciclo.anio} de {unidad.name}.</Vacio>;
  return (
    <div className="inf-card inf-pad">
      <h3 className="inf-t">{unidad.name}</h3>
      <p className="inf-sub">Esta unidad aún no tiene informe {ciclo.anio}. Ábralo con la plantilla que le corresponde.</p>
      <div className="inf-row">
        <select className="inf-in" style={{ width: "auto" }} value={plantilla} onChange={(e) => setPlantilla(e.target.value as Plantilla)} aria-label={`Plantilla de ${unidad.name}`}>
          {LETRAS.map((l) => (
            <option key={l} value={l}>
              {l} · {PLANTILLAS[l].quien}
            </option>
          ))}
        </select>
        <button type="button" className="inf-btn inf-btn--pri" disabled={abrir.isPending} onClick={() => abrir.mutate({ ciclo: ciclo.id, unidad: unidadId, sede: sede?.id ?? null, plantilla })}>
          {abrir.isPending ? "Abriendo…" : "Abrir el informe"}
        </button>
        {abrir.error && (
          <span className="inf-error" role="alert">
            {mensajeDe(abrir.error)}
          </span>
        )}
      </div>
    </div>
  );
}

/* ---------- El editor ---------------------------------------------------------- */

function Editor({ inst, ciclo, requisitos, unidad, sede, actor, soloVer = false }: { inst: InstanciaRow; ciclo: CicloRow; requisitos: RequisitoRow[]; unidad: UnidadRef; sede: SedeInforme | null; actor: RolActor | null; soloVer?: boolean }) {
  // Facultad: el Plan de Trabajo (API) trae las acciones de las secciones de metas y de dimensiones.
  const esFacultad = unidad.kind === "facultad";
  const plan = usePlanUnidad(unidad.id, esFacultad);
  const [borradores, setBorradores] = useState<Record<string, ContenidoSeccion>>({});
  const filasSecciones = useSecciones(inst.id);
  const claveMetas = PLANTILLAS[inst.plantilla].secciones.find((x) => x.tipo === "metas")?.clave ?? "";
  const planLocal = (borradores[claveMetas] ?? filasSecciones.data?.find((x) => x.clave === claveMetas)?.contenido)?.plan;
  const vigente = planVigente(plan.data, planLocal);
  const m = useModeloInforme(inst, ciclo, requisitos, vigente?.acciones ?? [], vigente?.actividades ?? []);
  const editable = puedeEditar(inst.estado, actor);
  const pilares = usePilares();
  const fuentes = useFuentes();
  const guardarSeccion = useGuardarSeccion(ciclo.id);
  const criteriosLibro = useCriterios();
  const [libroAbierto, setLibroAbierto] = useState(false);
  const [compiladorAbierto, setCompiladorAbierto] = useState(false);
  const guardarCifra = useGuardarCifra(ciclo.id);
  const asegurar = useAsegurarCifras();
  const quitarCifra = useQuitarCifra();
  const sincronizarMetas = useSincronizarMetas();
  const enviar = useEnviar();
  const subir = useSubirAnexo();
  const enlazar = useAgregarEnlace();
  const enlazarVarios = useAgregarEnlaces();
  // Lo que el sistema ya sabe de la unidad (0282): en vivo en borrador, la foto del envío después.
  const resumen = useResumenGestion(inst.id, inst.estado).data?.resumen ?? null;
  // Con objetivos y metas ya dados, no se piden criterios: los avances del plan por dimensión quedan sugeridos.
  const hayMetas = hayObjetivosYMetas(resumen) || (vigente?.acciones.length ?? 0) > 0 || m.metasPrograma.length > 0;
  const quitarAnexo = useQuitarAnexo();
  const editarAnexo = useEditarAnexo();

  const [params, setParams] = useSearchParams();
  const secciones = m.plantilla.secciones;
  // La guía solo lee: cuenta qué secciones tiene la plantilla y pinta el estado de demostración sin tocar datos.
  const { registrar, demo } = useGuia();
  useEffect(() => registrar({ tipos: secciones.map((s) => s.tipo), visor: actor === "visor" }), [registrar, secciones, actor]);
  const estadoVista = demo ?? inst.estado;
  const idx = Math.min(Math.max(Number(params.get("s") ?? 1) - 1, 0), secciones.length - 1) || 0;
  const def = secciones[idx];

  const [estadoGuardado, setEstadoGuardado] = useState("");
  const pendientes = useRef(new Map<string, { def: SeccionDef; c: ContenidoSeccion; reloj: number }>());
  const sincronizando = useRef(new Set<string>());
  const asegurando = useRef(false);
  const animar = useRef(false);
  const editorRef = useRef<HTMLDivElement>(null);
  // En pantalla angosta las secciones son una tira que se desliza: la sección abierta queda a la vista.
  const tiraRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const tira = tiraRef.current;
    const activa = tira?.querySelector<HTMLElement>('button[aria-current="true"]');
    if (!tira || !activa || tira.scrollWidth <= tira.clientWidth) return;
    const destino = activa.offsetLeft - (tira.clientWidth - activa.offsetWidth) / 2;
    tira.scrollTo({ left: destino, behavior: movimientoReducido() ? "auto" : "smooth" });
  }, [idx]);
  useEntrada(editorRef, ":scope > .inf-ehd, :scope > .inf-lead, :scope > .inf-blk", idx, animar.current);

  const contenido = (clave: string): ContenidoSeccion => borradores[clave] ?? m.contenidoGuardado(clave);

  const persistir = (d: SeccionDef, c: ContenidoSeccion) => {
    pendientes.current.delete(d.clave);
    setEstadoGuardado("Guardando…");
    guardarSeccion.mutate(
      { instancia: inst.id, clave: d.clave, contenido: c, listo: m.avance(d, c) === 2 },
      {
        onSuccess: () => {
          setEstadoGuardado("Cambios guardados");
          setBorradores((b) => {
            if (b[d.clave] !== c) return b;
            const n = { ...b };
            delete n[d.clave];
            return n;
          });
        },
        onError: (e) => setEstadoGuardado(`No se guardó: ${mensajeDe(e)}`),
      },
    );
  };

  const cambiar = (d: SeccionDef, c: ContenidoSeccion) => {
    setBorradores((b) => ({ ...b, [d.clave]: c }));
    const previo = pendientes.current.get(d.clave);
    if (previo) window.clearTimeout(previo.reloj);
    pendientes.current.set(d.clave, { def: d, c, reloj: window.setTimeout(() => persistir(d, c), 800) });
  };

  /** Escribe ya una sección (el libro de Excel): lo que esperaba su turno se descarta y se guarda esto. */
  const escribirYa = (d: SeccionDef, c: ContenidoSeccion) => {
    const previo = pendientes.current.get(d.clave);
    if (previo) window.clearTimeout(previo.reloj);
    setBorradores((b) => ({ ...b, [d.clave]: c }));
    persistir(d, c);
  };

  // Al salir, lo que esperaba su turno se guarda ya.
  useEffect(
    () => () => {
      for (const p of pendientes.current.values()) {
        window.clearTimeout(p.reloj);
        guardarSeccion.mutate({ instancia: inst.id, clave: p.def.clave, contenido: p.c, listo: m.avance(p.def, p.c) === 2 });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al desmontar
    [],
  );

  // Crea las cifras de la plantilla que no tienen fila y fija el primer «visto» de las vivas.
  useEffect(() => {
    if (!editable || !m.filas.data || fuentes.isPending || asegurando.current) return;
    const existentes = new Set(m.filas.data.map((f) => f.clave));
    const faltan = clavesDe(inst.plantilla)
      .filter((k) => !existentes.has(k))
      .map((k) => {
        const d = cifraDef(k);
        const seccion = PLANTILLAS[inst.plantilla].secciones.find((s) => d && s.dims?.includes(d.dim));
        const tipo = fuentes.data?.find((f) => f.clave === k)?.tipo ?? "auto";
        return { clave: k, datos: { etiqueta: d?.etiqueta ?? k, seccion_clave: seccion?.clave ?? null, fuente_tipo: tipo, unidad: d?.unidad ?? "", incluida: true } as DatosCifra };
      });
    const sinVisto = m.filas.data
      .filter((f) => esViva(f.fuente_tipo) && f.visto === null && m.vivas.data?.[f.clave]?.valor != null)
      .map((f) => ({ clave: f.clave, datos: { visto: m.vivas.data?.[f.clave]?.valor ?? null } as DatosCifra }));
    if (!faltan.length && !sinVisto.length) return;
    asegurando.current = true;
    asegurar.mutate({ instancia: inst.id, faltan: [...faltan, ...sinVisto] }, { onSettled: () => void (asegurando.current = false) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cuenta lo leído
  }, [m.filas.data, m.vivas.data, fuentes.data, fuentes.isPending, editable]);

  // Programa o facultad: las metas se traen de los indicadores que el programa seleccionó.
  useEffect(() => {
    if (editable && recibeMetasDeImpacto(unidad.kind)) sincronizarMetas.mutate(inst.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez por informe y estado
  }, [inst.id, inst.estado, editable]);

  // «Lista» en la base sigue a las reglas (cifras justificadas, anexos cargados…), también sin escribir.
  useEffect(() => {
    if (!editable || m.cargando || !m.secciones.data) return;
    for (const d of secciones) {
      if (borradores[d.clave] || pendientes.current.has(d.clave) || sincronizando.current.has(d.clave)) continue;
      const fila = m.secciones.data.find((s) => s.clave === d.clave);
      const listo = m.avance(d) === 2;
      if ((fila?.listo ?? false) === listo) continue;
      sincronizando.current.add(d.clave);
      guardarSeccion.mutate(
        { instancia: inst.id, clave: d.clave, contenido: fila?.contenido ?? {}, listo },
        { onSettled: () => void sincronizando.current.delete(d.clave) },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cuenta lo leído
  }, [m.secciones.data, m.filas.data, m.anexos.data, m.vivas.data, plan.data, vigente?.acciones.length, editable, m.cargando]);

  if (m.error) return <Aviso error={m.error} />;
  if (m.cargando) return <Cargando texto="Cargando las secciones…" />;

  const avances = secciones.map((d) => m.avance(d, contenido(d.clave)));
  const listas = avances.filter((a) => a === 2).length;
  const motivos = motivosNoEnviar({ estado: inst.estado, rol: actor, listas, total: secciones.length, anexos: m.anexos.data?.length ?? 0 });
  const nota = leerNota(inst.nota_revision);
  const resolver = resolverDe(m.citables);
  const ctx = m.contexto(def);
  const c = contenido(def.clave);
  /** Solo lectura (0276): la pantalla bloquea a la unidad (Planeación sí la escribe) y la base también. */
  const editableSec = editable && (!def.soloLectura || actor === "planeacion");

  const irA = (i: number, puntero: boolean) => {
    animar.current = puntero;
    const p = new URLSearchParams(params);
    p.set("s", String(i + 1));
    setParams(p, { replace: true });
  };

  const guardar = (clave: string, datos: DatosCifra) => guardarCifra.mutate({ instancia: inst.id, clave, datos });
  const agregarPropio = (p: NuevoPropio) =>
    guardarCifra.mutate({
      instancia: inst.id,
      clave: `propio_${def.clave}_${Date.now().toString(36)}`,
      datos: { etiqueta: p.etiqueta, seccion_clave: def.clave, fuente_tipo: "manual", fuente_nombre: p.fuente, valor: p.valor, pilar: p.pilar, incluida: true, unidad: "" },
    });

  const enviarInforme = () => {
    // Lo que espera su turno se guarda antes de enviar.
    for (const p of pendientes.current.values()) {
      window.clearTimeout(p.reloj);
      persistir(p.def, p.c);
    }
    enviar.mutate(inst);
  };

  return (
    <div className="inf-ed">
      {/* Secciones y envío */}
      <div className="inf-card inf-rail" data-guia="estado">
        <div className="inf-unit">
          <span className="inf-eyebrow">
            {m.plantilla.nombre} · {m.plantilla.quien}
          </span>
          <b>
            {unidad.name} <AyudaPilo zona="estado" />
          </b>
          <span>
            Informe {ciclo.anio} · {soloVer ? "Administración: solo lectura" : `su papel: ${nombreRol(actor)}`}
          </span>
        </div>
        <div className="inf-row">
          <EstadoPill estado={estadoVista} />
          <span className="inf-num" style={{ fontSize: "var(--text-xs)", fontWeight: 700 }}>
            {listas} de {secciones.length} listas
          </span>
        </div>
        <Barra valor={listas / secciones.length} etiqueta="Secciones listas" />
        {(m.frio || estadoVista === "sent" || estadoVista === "ok") && <small className="inf-muted">Las cifras quedaron congeladas al enviar.</small>}
        <Link className="inf-link" to={enlaceInforme(`${BASE}/vista`, unidad.id, sede)}>
          Vista del informe en papel
        </Link>
        <button type="button" className="inf-link inf-lx-abrir" onClick={() => setLibroAbierto(true)} aria-haspopup="dialog">
          Libro de Excel
        </button>
        {!soloVer && (actor === "jefe" || actor === "planeacion") && (
          <button type="button" className="inf-link inf-lx-abrir" onClick={() => setCompiladorAbierto(true)} aria-haspopup="dialog">
            Compilar informe de colaboradores con Pilo
          </button>
        )}
        {demo && (
          <small className="inf-muted" role="status">
            Demostración de la guía: su informe no cambió.
          </small>
        )}
        {estadoVista === "back" && (nota.general || demo) && (
          <div className="inf-nota" role="note">
            <b>Planeación lo devolvió</b>
            {nota.general || "Ejemplo: falta justificar la deserción y completar los puntos críticos."}
          </div>
        )}
        <nav className="inf-secs" ref={tiraRef} aria-label="Secciones del informe" data-guia="secs">
          <AyudaPilo zona="secs" borde />
          {secciones.map((d, i) => (
            <button key={d.clave} type="button" aria-current={i === idx} onClick={(e) => irA(i, e.detail > 0)}>
              <span className="n">{i + 1}</span>
              <span>{d.titulo}</span>
              <span className={`inf-dot is-${avances[i]}`} title={ETIQUETA_AVANCE[avances[i]]}>
                <span className="inf-sr">{ETIQUETA_AVANCE[avances[i]]}</span>
              </span>
            </button>
          ))}
        </nav>
        <div className="inf-send" data-guia="enviar">
          <AyudaPilo zona="enviar" borde />
          {estadoVista === "sent" || estadoVista === "ok" ? (
            <>
              <button type="button" className="inf-btn inf-btn--pri" disabled>
                Enviado
              </button>
              <small>
                {estadoVista === "ok" ? `Enviado y aprobado${inst.aprobado_en ? ` el ${fmtFecha(inst.aprobado_en)}` : ""}. Queda congelado; Planeación o su destino pueden devolverlo para modificaciones.` : `Enviado${inst.enviado_en ? ` el ${fmtFecha(inst.enviado_en)}` : ""}.`}
              </small>
            </>
          ) : (
            <>
              <button type="button" className="inf-btn inf-btn--pri" disabled={motivos.length > 0 || enviar.isPending} onClick={enviarInforme}>
                {enviar.isPending ? "Enviando…" : "Enviar"}
              </button>
              {motivos.length ? (
                <ul>
                  {motivos.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              ) : (
                <small>Todo listo. Al enviar, el informe queda aprobado, con la foto de las cifras, y se bloquea.</small>
              )}
            </>
          )}
          {enviar.error && (
            <p className="inf-error" role="alert">
              {mensajeDe(enviar.error)}
            </p>
          )}
          {enviar.data?.avisoPilo && (
            <small role="status">El informe quedó enviado y aprobado. Pilo no pudo aprender de él esta vez: {enviar.data.avisoPilo}</small>
          )}
          {estadoGuardado && (
            <small role="status" aria-live="polite">
              {estadoGuardado}
            </small>
          )}
        </div>
      </div>

      {/* La sección abierta */}
      <div className="inf-card inf-editor" ref={editorRef} data-guia="sec-body">
        <div className="inf-ehd">
          <div>
            <span className="inf-eyebrow">
              Sección {idx + 1} de {secciones.length}
            </span>
            <h2>
              {def.titulo} <AyudaPilo zona="sec-body" />
            </h2>
          </div>
          {def.tipo !== "anexos" && <span className={`inf-pill${avances[idx] === 2 ? " is-ok" : ""}`}>{ETIQUETA_AVANCE[avances[idx]]}</span>}
        </div>
        <p className="inf-lead">
          {def.soloLectura ? "Planeación definió esta sección: se muestra lo que ya tiene, sin edición." : def.extension ? `${AYUDA_TIPO[def.tipo]} · ${def.extension}.` : `${AYUDA_TIPO[def.tipo]}.`}
        </p>
        {nota.porSeccion[def.clave] && inst.estado === "back" && (
          <div className="inf-nota inf-blk" role="note">
            <b>Planeación pide en esta sección</b>
            {nota.porSeccion[def.clave]}
          </div>
        )}
        <CuerpoSeccion
          def={def}
          c={c}
          m={m}
          inst={inst}
          anio={ciclo.anio}
          recibeMetas={recibeMetasDeImpacto(unidad.kind)}
          esFacultad={esFacultad}
          plan={plan}
          vigente={vigente}
          editable={editableSec}
          resolver={resolver}
          pilares={pilares.data ?? []}
          cambiar={(x) => cambiar(def, x)}
          guardar={guardar}
          agregarPropio={agregarPropio}
          quitarPropio={(clave) => quitarCifra.mutate({ instancia: inst.id, clave })}
          subir={async (archivos) => {
            for (const archivo of archivos) await subir.mutateAsync({ instancia: inst, archivo, anexos: m.anexos.data ?? [] });
          }}
          enlazar={(url, nombre) => enlazar.mutateAsync({ instancia: inst.id, url, nombre, anexos: m.anexos.data ?? [] })}
          quitarAnexo={(a) => quitarAnexo.mutate(a)}
          editarAnexo={(a, cambios) => editarAnexo.mutateAsync({ instancia: inst, anexo: a, cambios })}
          ocupado={subir.isPending || enlazar.isPending || enlazarVarios.isPending}
          resumen={resumen}
          hayMetas={hayMetas}
          anexarEvidencias={(enlaces) => enlazarVarios.mutateAsync({ instancia: inst.id, enlaces, anexos: m.anexos.data ?? [] })}
        />
        {def.tipo !== "anexos" && def.tipo !== "evid" && def.tipo !== "libre" && (
          <ElementosDrive elementos={c.drive ?? []} editable={editableSec} onChange={(drive) => cambiar(def, { ...c, drive })} />
        )}
        {guardarCifra.error && (
          <p className="inf-error" role="alert">
            {mensajeDe(guardarCifra.error)}
          </p>
        )}
      </div>

      {/* Controles y conexiones */}
      <aside className="inf-side" aria-label="Controles de la sección">
        <div className="inf-card" data-guia="controles">
          <h3>
            Controles <AyudaPilo zona="controles" />
          </h3>
          <Controles
            items={controlesSeccion(def, c, {
              ...ctx,
              claves: m.citables.map((x) => x.clave),
              pilares: (pilares.data ?? []).map((p) => ({ id: p.id, numeral: p.numeral })),
              congelada: m.frio,
              corte: ciclo.corte ? fmtFecha(ciclo.corte) : null,
            })}
          />
        </div>
        <div className="inf-card" data-guia="datos">
          <h3>
            Datos que puede consultar <AyudaPilo zona="datos" />
          </h3>
          <ul className="inf-conx">
            <li>
              <b>UDES en Cifras</b>
              <span>Cifras del periodo con su fuente y corte</span>
              <a className="inf-link" href="/datos-abiertos" target="_blank" rel="noopener">
                Abrir UDES en Cifras
              </a>
            </li>
            <li>
              <b>Plan de Desarrollo</b>
              <span>Pilares, proyectos y su avance</span>
              <a className="inf-link" href="/implementacion" target="_blank" rel="noopener">
                Abrir el portal de implementación
              </a>
            </li>
            <li>
              <b>Pilo</b>
              <span>Pregunte de dónde sale una cifra o pida comparar con otra unidad.</span>
              <a className="inf-link" href="/pregunta" target="_blank" rel="noopener">
                Preguntar a Pilo
              </a>
            </li>
          </ul>
        </div>
      </aside>
      {compiladorAbierto && (
        <Suspense fallback={null}>
          <Compilador
            inst={inst}
            ciclo={ciclo}
            unidad={unidad.name}
            secciones={secciones}
            contenido={contenido}
            aprobados={aprobadosPara(criteriosLibro.data?.filas ?? [], inst.plantilla, ciclo.anio)}
            pilares={pilares.data ?? []}
            anexos={m.anexos.data ?? []}
            actor={actor}
            escribir={escribirYa}
            agregarEvidencias={(enlaces) => enlazarVarios.mutateAsync({ instancia: inst.id, enlaces, anexos: m.anexos.data ?? [] })}
            onCerrar={() => setCompiladorAbierto(false)}
          />
        </Suspense>
      )}
      {libroAbierto && (
        <LibroExcel
          inst={inst}
          ciclo={ciclo}
          unidad={unidad.name}
          secciones={secciones}
          contenido={contenido}
          aprobados={aprobadosPara(criteriosLibro.data?.filas ?? [], inst.plantilla, ciclo.anio)}
          pilares={pilares.data ?? []}
          anexos={m.anexos.data ?? []}
          actor={actor}
          escribir={escribirYa}
          agregarEvidencias={(enlaces) => enlazarVarios.mutateAsync({ instancia: inst.id, enlaces, anexos: m.anexos.data ?? [] })}
          onCerrar={() => setLibroAbierto(false)}
        />
      )}
    </div>
  );
}

/* ---------- Resultados por dimensión: el catálogo de UDES en Cifras y las acciones de agregar o conectar ---------- */

function DimensionesConectadas({
  def,
  m,
  propias,
  editable,
  pilares,
  guardar,
  agregarPropio,
  quitarPropio,
}: {
  def: SeccionDef;
  m: ModeloInforme;
  propias: ModeloInforme["propias"];
  editable: boolean;
  pilares: PilarRef[];
  guardar: (clave: string, d: DatosCifra) => void;
  agregarPropio: (p: NuevoPropio) => void;
  quitarPropio: (clave: string) => void;
}) {
  const catalogo = useCatalogoIndicadores();
  const sedes = useSedesCifras();
  const nombreSede = (slug: string) => sedes.data?.find((x) => x.slug === slug)?.nombre ?? slug;
  return (
    <Dimensiones
      dims={def.dims ?? []}
      vista={m.vista}
      agregadas={m.agregadas.filter((a) => a.fila.seccion_clave === def.clave)}
      propias={propias}
      editable={editable}
      limite={m.config.limite_propios}
      exigirFuente={m.config.exigir_fuente}
      exigirPilar={m.config.exigir_pilar}
      pilares={pilares}
      catalogo={{ datos: catalogo.data ?? [], cargando: catalogo.isPending, error: catalogo.error instanceof Error ? catalogo.error : null }}
      sedes={sedes.data ?? []}
      guardar={guardar}
      agregarIndicador={(dim, i, sede) =>
        guardar(claveAgregada(i.clave, sede), {
          etiqueta: sede ? `${i.nombre} · ${nombreSede(sede)}` : i.nombre,
          seccion_clave: def.clave,
          fuente_tipo: "auto",
          consulta: consultaDe(i, sede, dim),
          unidad: unidadDe(i.unidad),
          incluida: true,
        })
      }
      conectarIndicador={(clave, dim, i, sede) => guardar(clave, { fuente_tipo: "auto", consulta: consultaDe(i, sede, dim), unidad: unidadDe(i.unidad) })}
      agregarPropio={agregarPropio}
      quitarCifra={quitarPropio}
    />
  );
}

/* ---------- El cuerpo de cada tipo de sección ---------------------------------- */

function CuerpoSeccion({
  def,
  c,
  m,
  inst,
  anio,
  recibeMetas,
  esFacultad,
  plan,
  vigente,
  editable,
  resolver,
  pilares,
  cambiar,
  guardar,
  agregarPropio,
  quitarPropio,
  subir,
  enlazar,
  quitarAnexo,
  editarAnexo,
  ocupado,
  resumen,
  hayMetas,
  anexarEvidencias,
}: {
  def: SeccionDef;
  c: ContenidoSeccion;
  m: ModeloInforme;
  inst: InstanciaRow;
  anio: number;
  /** Programa o facultad: sus metas vienen de los indicadores del programa. */
  recibeMetas: boolean;
  /** Facultad: metas y resultados por dimensión salen del Plan de Trabajo. */
  esFacultad: boolean;
  plan: ReturnType<typeof usePlanUnidad>;
  /** El plan que rige: el propio de la unidad o, si no tiene, el sincronizado. */
  vigente: ReturnType<typeof planVigente>;
  editable: boolean;
  resolver: ReturnType<typeof resolverDe>;
  pilares: PilarRef[];
  cambiar: (c: ContenidoSeccion) => void;
  guardar: (clave: string, d: DatosCifra) => void;
  agregarPropio: (p: NuevoPropio) => void;
  quitarPropio: (clave: string) => void;
  subir: (f: File[]) => Promise<void>;
  enlazar: (url: string, nombre: string) => Promise<void>;
  quitarAnexo: (a: AnexoRow) => void;
  editarAnexo: (a: AnexoRow, cambios: CambiosAnexo) => Promise<void>;
  ocupado: boolean;
  /** Lo que el sistema ya sabe de la unidad (0282); nulo si no hay migración o datos. */
  resumen: ResumenGestion | null;
  /** Ya hay objetivos y metas: no se piden criterios y el plan por dimensión queda sugerido. */
  hayMetas: boolean;
  anexarEvidencias: (enlaces: { url: string; nombre: string; descripcion: string }[]) => Promise<void>;
}) {
  const criteriosBase = useCriterios();
  const sugerirCriterio = useSugerirCriterio();
  /** Pilo redacta el análisis de este apartado; quien elabora el informe lo edita. */
  const ayudaPilo = (pedido: () => Omit<PedidoAnalisisPilo, "actual">) => (
    <PiloAyuda texto={c.texto ?? ""} onTexto={(t) => cambiar({ ...c, texto: t })} pedir={(actual) => piloAnalizar(inst.id, def.clave, { ...pedido(), actual })} />
  );
  const texto = (etiqueta: string, opciones: { minimo?: number; placeholder?: string; pilo?: boolean; analisis?: () => Omit<PedidoAnalisisPilo, "actual"> } = {}) => (
    <CampoTexto
      etiqueta={etiqueta}
      valor={c.texto ?? ""}
      onChange={(t) => cambiar({ ...c, texto: t })}
      cifras={m.citables}
      resolver={resolver}
      editable={editable}
      minimo={opciones.minimo}
      placeholder={opciones.placeholder}
      pie={editable ? (opciones.pilo ? <PiloRedacta inst={inst} def={def} c={c} cambiar={cambiar} /> : opciones.analisis ? ayudaPilo(opciones.analisis) : undefined) : undefined}
    />
  );
  const anexos = m.anexos.data ?? [];

  switch (def.tipo) {
    case "narr":
      return (
        <div className="inf-blk">
          <div className="inf-blk__lab">
            <Tag />
            <span className="inf-src">{def.extension}</span>
          </div>
          {texto(def.titulo, { minimo: def.minimo, pilo: true })}
        </div>
      );
    case "pdi":
      return (
        <div className="inf-blk">
          <div className="inf-blk__lab">
            <Tag />
            <span className="inf-src">Plan de Desarrollo · elija un pilar y redacte el aporte de su unidad, con sus acciones, tablas y gráficas</span>
          </div>
          <Alineacion
            pilares={pilares}
            c={c}
            cambiar={cambiar}
            editable={editable}
            cifras={m.citables}
            resolver={resolver}
            insumos={{ cifras: m.manuales.map((x) => ({ ind: x.ind, vista: x.vista })), acciones: m.accionesManuales.map((x) => x.ind) }}
            conexiones={(pilarId) => <ConexionesPilar resumen={resumen} pilarId={pilarId} />}
            redactar={editable ? async (pedido, actual) => (await piloAnalizar(inst.id, def.clave, { ...pedido, actual })).texto : undefined}
          />
        </div>
      );
    case "metas": {
      const delPrograma = recibeMetas || m.metasPrograma.length > 0;
      return (
        <>
          {(esFacultad || editable || c.plan) && (
            <div className="inf-blk">
              <div className="inf-blk__lab">
                <Tag auto={!c.plan} />
                <span className="inf-src">
                  Plan de Trabajo 2026 · {c.plan ? "plan propio de la unidad: se importa o se escribe aquí y se corrige fila por fila" : "sincronizado con el plan; importe el seguimiento (JSON o PDF) o edítelo a mano"}
                </span>
              </div>
              <PlanUnidad
                api={{ data: plan.data, isPending: plan.isPending, error: plan.error instanceof Error ? plan.error : null, activo: esFacultad }}
                local={c.plan}
                editable={editable}
                observaciones={c.observaciones ?? {}}
                cambiarObservacion={(clave, t) => cambiar({ ...c, observaciones: { ...c.observaciones, [clave]: t } })}
                cambiarPlan={(p) => cambiar({ ...c, plan: p })}
                redactarAccion={editable ? async (a, acts, actual) => (await piloAnalizar(inst.id, def.clave, { ...pedidoDeAccion(a, acts), actual })).texto : undefined}
              />
            </div>
          )}
          {delPrograma && (
            <div className="inf-blk">
              <div className="inf-blk__lab">
                <Tag auto />
                <span className="inf-src">
                  {m.frio ? "Foto tomada al enviar · " : ""}Indicadores del programa en Impacto. Las filas no se editan; añada su análisis.
                </span>
              </div>
              <TablaMetasPrograma
                filas={m.metasPrograma}
                observaciones={c.observaciones ?? {}}
                editable={editable}
                cambiarObservacion={(clave, t) => cambiar({ ...c, observaciones: { ...c.observaciones, [clave]: t } })}
                aceptar={(clave, valor) => guardar(clave, { visto: valor })}
                esperaIndicadores={recibeMetas}
              />
            </div>
          )}
          <div className="inf-blk">
            <div className="inf-blk__lab">
              <Tag />
              <span className="inf-src">
                {delPrograma ? "Meta adicional: solo lo que no está en los indicadores del programa. El resultado se calcula solo." : "El resultado se calcula solo. Nada de tablas pegadas desde Excel."}
              </span>
            </div>
            <ImportarFilas
              columnas={[...COLUMNAS_METAS]}
              filas={metasAFilas(c.metas ?? [])}
              editable={editable}
              archivo="objetivos-y-metas-anuales"
              ejemplo={EJEMPLO_METAS}
              ayuda={AYUDA_METAS}
              cambiar={(filas) => cambiar({ ...c, metas: filasAMetas(filas) })}
            />
            <TablaMetas metas={c.metas ?? []} editable={editable} cambiar={(metas) => cambiar({ ...c, metas })} />
          </div>
        </>
      );
    }
    case "dim": {
      const propias = m.propias.filter((p) => p.fila.seccion_clave === def.clave);
      return (
        <>
          <div className="inf-blk">
            <div className="inf-blk__lab">
              <Tag />
              <span className="inf-src">Indicadores que escribe la unidad: cifra actual, anterior y meta. El estado se calcula solo.</span>
            </div>
            <ResultadosManuales
              pilares={opcionesPilar(pilares)}
              def={def}
              c={c}
              editable={editable}
              aprobados={aprobadosPara(criteriosBase.data?.filas ?? [], inst.plantilla, anio)}
              exigirFuente={m.config.exigir_fuente}
              cambiar={cambiar}
              puedeSugerir={!criteriosBase.data?.falta}
              requeridos={m.requeridosDe(def)}
              anexos={anexos}
              criteriosPedidos={m.contexto(def).cifras.filter((x) => x.condicion === "justificar").map((x) => cifraDef(x.clave)?.dim ?? "").filter(Boolean)}
              ocultarCriterios={hayMetas}
              sugerir={(p) => sugerirCriterio.mutateAsync({ nombre: p.nombre, descripcion: "", unidad: inst.unit_id })}
            />
          </div>
          {CIFRAS_VIVAS_ACTIVAS && (
          <details className="inf-blk inf-sug">
            <summary>Conectar indicadores de UDES en Cifras o del PDI (opcional)</summary>
            <div className="inf-blk__lab">
              <Tag auto />
              <span className="inf-src">{m.frio ? "Foto tomada al enviar · " : ""}UDES en Cifras y PDI</span>
            </div>
            <DimensionesConectadas def={def} m={m} propias={propias} editable={editable} pilares={pilares} guardar={guardar} agregarPropio={agregarPropio} quitarPropio={quitarPropio} />
          </details>
          )}
          <LoCargadoPorDimension resumen={resumen} editable={editable} usarEnTexto={(p) => cambiar({ ...c, texto: [c.texto?.trim(), p].filter(Boolean).join("\n\n") })} />
          {vigente && vigente.acciones.length > 0 && (
            <div className="inf-blk">
              <div className="inf-blk__lab">
                <Tag auto />
                <span className="inf-src">Avance del Plan de Trabajo por dimensión · sugerido</span>
              </div>
              <ResumenPlan
                plan={{ facultad: "", decano: vigente.decano, plan: null, acciones: vigente.acciones, actividades: vigente.actividades, seguimientos: [], traido_en: vigente.traido_en ?? "" }}
                cargando={false}
                error={null}
              />
            </div>
          )}
          {def.consolida && (
            <div className="inf-blk">
              <div className="inf-blk__lab">
                <Tag auto />
                <span className="inf-src">Aportes aprobados de las unidades</span>
              </div>
              <p className="inf-muted">Los aportes aprobados de las unidades que le entregan se reúnen en la pestaña Consolidador.</p>
            </div>
          )}
          <div className="inf-blk">
            <div className="inf-blk__lab">
              <Tag />
              <span className="inf-src">{def.consolida ? "Análisis de la rectoría" : "Logros y lo que las cifras no cuentan"}</span>
            </div>
            {texto(`Análisis de ${def.titulo}`, {
              placeholder: "Escriba su lectura de estos resultados…",
              analisis: () => {
                const ctx = m.contexto(def);
                const cifras = [...ctx.cifras.filter((x) => x.incluida && m.conectada(x)), ...ctx.propias];
                const notas = cifras.filter((x) => x.justificacion.trim()).map((x) => `Nota de la unidad sobre «${x.etiqueta}»: ${x.justificacion.trim()}`);
                return pedidoDeCifras(`Análisis de ${def.titulo}`, cifras, notas);
              },
            })}
          </div>
        </>
      );
    }
    case "matriz":
      return (
        <>
          <div className="inf-blk">
            <div className="inf-blk__lab">
              <Tag auto />
              <span className="inf-src">Se arma sola con Objetivos y metas y con Resultados por dimensión.</span>
            </div>
            <PanelSintesis s={m.sintesis} />
          </div>
          <div className="inf-blk">
            <div className="inf-blk__lab">
              <Tag auto />
              <span className="inf-src">Matriz de indicadores con las cifras incluidas</span>
            </div>
            <Matriz cifras={m.incluidas} />
          </div>
          <div className="inf-blk">
            <div className="inf-blk__lab">
              <Tag />
              <span className="inf-src">Comentario de media página (mínimo 10 palabras)</span>
            </div>
            {texto("Comentario de la matriz", {
              minimo: 10,
              placeholder: "¿Qué explica los semáforos amarillos y rojos?",
              analisis: () =>
                pedidoDeCifras(
                  def.titulo,
                  m.citables.filter((x) => x.clave.startsWith("sint_")),
                  m.sintesis.criterios.map((g) =>
                    g.conteo.rezagada ? `En «${g.nombre}» hay indicadores rezagados frente a su meta` : g.conteo.parcial ? `En «${g.nombre}» hay indicadores con cumplimiento parcial` : `En «${g.nombre}» los indicadores con meta la cumplen o superan`,
                  ),
                ),
            })}
          </div>
          {Boolean(c.bloques?.length) && <BloquesLibres bloques={c.bloques ?? []} editable={editable} cambiar={(bloques) => cambiar({ ...c, bloques })} cifras={m.citables} resolver={resolver} />}
        </>
      );
    case "filas":
      return (
        <div className="inf-blk">
          <div className="inf-blk__lab">
            <Tag />
            <span className="inf-src">Una fila por punto. Se recomienda con acción y fecha.</span>
          </div>
          <ImportarFilas
            columnas={def.columnas ?? []}
            filas={c.filas ?? []}
            editable={editable}
            archivo={def.columnas?.[0] === "Dimensión" ? "puntos-criticos" : "retos-oportunidades"}
            dimensiones={def.columnas?.[0] === "Dimensión" ? CRITERIOS_BASE.map((d) => d.nombre) : undefined}
            cambiar={(filas) => cambiar({ ...c, filas })}
          />
          <TablaFilas columnas={def.columnas ?? []} filas={c.filas ?? []} editable={editable} cambiar={(filas) => cambiar({ ...c, filas })} />
        </div>
      );
    case "logros":
      return (
        <div className="inf-blk">
          <div className="inf-blk__lab">
            <Tag />
            <span className="inf-src">{(c.logros ?? []).length} {(c.logros ?? []).length === 1 ? "logro" : "logros"} · todos los que haya, cada uno con su evidencia y, si quiere, tablas de UDrive</span>
          </div>
          <ImportarFilas
            columnas={[...COLUMNAS_LOGROS]}
            filas={logrosAFilas(c.logros ?? [])}
            editable={editable}
            archivo="logros"
            ejemplo={EJEMPLO_LOGROS}
            ayuda={AYUDA_LOGROS}
            cambiar={(filas) => cambiar({ ...c, logros: filasALogros(filas, c.logros ?? []) })}
          />
          <Logros logros={c.logros ?? []} anexos={anexos} editable={editable} cambiar={(logros) => cambiar({ ...c, logros })} />
          <LogrosDelSistema
            resumen={resumen}
            editable={editable}
            yaEstan={(c.logros ?? []).map((x) => x.titulo)}
            agregar={(l) => cambiar({ ...c, logros: [...(c.logros ?? []), { titulo: l.titulo, resultado: l.resultado, anexo: anexos.find((a) => a.tipo === "url" && a.ruta === l.evidencia)?.n ?? null }] })}
          />
        </div>
      );
    case "evid":
      return (
        <div className="inf-blk">
          <div className="inf-blk__lab">
            <Tag />
            <span className="inf-src">Cargue aquí cada archivo una sola vez; se numeran como anexos</span>
          </div>
          {editable && <CargaEvidencias subir={subir} enlazar={enlazar} ocupado={ocupado} />}
          <TablaAnexos anexos={anexos} quitar={editable ? quitarAnexo : undefined} editar={editable ? editarAnexo : undefined} />
          <EvidenciasDelSistema resumen={resumen} editable={editable} enlazarTodas={anexarEvidencias} />
        </div>
      );
    case "anexos":
      return (
        <div className="inf-blk">
          <div className="inf-blk__lab">
            <Tag auto />
            <span className="inf-src">Lista numerada con los archivos y enlaces cargados</span>
          </div>
          <TablaAnexos anexos={anexos} />
          {Boolean(c.bloques?.length) && <BloquesLibres bloques={c.bloques ?? []} editable={editable} cambiar={(bloques) => cambiar({ ...c, bloques })} cifras={m.citables} resolver={resolver} />}
        </div>
      );
    case "libre":
      return <BloquesLibres bloques={c.bloques ?? []} editable={editable} cambiar={(bloques) => cambiar({ ...c, bloques })} cifras={m.citables} resolver={resolver} />;
  }
}

/* ---------- Pilo redacta -------------------------------------------------------- */

function PiloRedacta({ inst, def, c, cambiar }: { inst: InstanciaRow; def: SeccionDef; c: ContenidoSeccion; cambiar: (c: ContenidoSeccion) => void }) {
  const [estado, setEstado] = useState<{ cargando: boolean; avisos: string[]; error: string }>({ cargando: false, avisos: [], error: "" });
  const esDePilo = Boolean(c.borrador_pilo) && c.borrador_pilo === c.texto;
  const pedir = async () => {
    if ((c.texto ?? "").trim() && !window.confirm("El borrador de Pilo reemplaza el texto de esta sección. ¿Continuar?")) return;
    setEstado({ cargando: true, avisos: [], error: "" });
    try {
      const r = await piloRedactar(inst.id, def.clave);
      cambiar({ ...c, texto: r.texto, borrador_pilo: r.texto });
      const guia = r.ejemplos_usados?.length ? [`Se guió por ${r.ejemplos_usados.length} ${r.ejemplos_usados.length === 1 ? "informe aprobado" : "informes aprobados"}`] : [];
      setEstado({ cargando: false, avisos: [...guia, ...(r.avisos ?? [])], error: "" });
    } catch (e) {
      setEstado({ cargando: false, avisos: [], error: mensajeDe(e) });
    }
  };
  return (
    <span className="inf-row" style={{ justifyContent: "flex-end" }} data-guia="pilo-btn">
      {esDePilo && <span className="inf-pill is-teal">Borrador de Pilo · confirme cada cifra</span>}
      <button type="button" className="inf-btn inf-btn--sm" onClick={() => void pedir()} disabled={estado.cargando}>
        {estado.cargando ? "Pilo está escribiendo…" : "Pilo redacta un borrador"}
      </button>
      {estado.error && (
        <span className="inf-error" role="alert">
          {estado.error}
        </span>
      )}
      {estado.avisos.length > 0 && <span className="inf-hint">{estado.avisos.join(" · ")}</span>}
    </span>
  );
}
