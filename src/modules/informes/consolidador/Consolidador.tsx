/* =============================================================================
   Consolidador de rectorías · la pantalla.

   Tres pasos: los informes que llegan, sus cifras con la procedencia de cada
   una, y la redacción con Pilo que se pasa al informe de la rectoría.
   Con la vista previa entran también los informes en borrador o en revisión.
   Los textos de Pilo viven en esta pantalla hasta que se pasan al informe.
   ========================================================================== */

import { Fragment, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useGuardarSeccion, useSecciones } from "../datos";
import type { CicloRow, SeccionDef } from "../types";
import { Aviso, Cargando, EstadoPill, fmtFecha, Vacio } from "../ui/comunes";
import { redactarConsolidado, useConsolidadores, useFuentesConsolidado, type Consolidador as Informe } from "./datos";
import {
  aprobadas,
  consolidarCifras,
  datosParaPilo,
  formatear,
  fusionar,
  indiceDe,
  queEntran,
  seccionesDePilo,
  tieneContenido,
  textoFinal,
  type CifraConsolidada,
  type Eleccion,
  type ModoPaso,
  type Paquete,
} from "./logica";
import "./consolidador.css";

type Paso = "informes" | "cifras" | "redactar";
const PASOS: [Paso, string][] = [
  ["informes", "1 · Informes recibidos"],
  ["cifras", "2 · Cifras y su fuente"],
  ["redactar", "3 · Redactar con Pilo"],
];
const TIPOS = { vicerrectoria: "Vicerrectoría", programa: "Decanatura o programa", oficina: "Oficina", campus: "Rectoría de campus", sede: "Sede de la Rectoría General" };

export function Consolidador({ ciclo }: { ciclo: CicloRow }) {
  const lista = useConsolidadores(ciclo.id);
  const [params, setParams] = useSearchParams();
  if (lista.error) return <Aviso error={lista.error as Error} />;
  if (lista.isPending) return <Cargando texto="Buscando los informes de rectoría…" />;
  const informes = lista.data ?? [];
  const informe = informes.find((i) => i.instancia_id === params.get("informe")) ?? informes[0];
  if (!informe) return <Vacio>Todavía no hay un informe de rectoría abierto en este ciclo. Ábralo en Mi informe (plantilla C o D) y vuelva aquí.</Vacio>;

  return (
    <div className="cons">
      {informes.length > 1 && (
        <label className="cons-elegir">
          <span className="inf-muted">Informe que se consolida</span>
          <select
            className="inf-in"
            value={informe.instancia_id}
            onChange={(e) => {
              const p = new URLSearchParams(params);
              p.set("informe", e.target.value);
              setParams(p, { replace: true });
            }}
          >
            {informes.map((i) => (
              <option key={i.instancia_id} value={i.instancia_id}>
                {i.unit_nombre}
              </option>
            ))}
          </select>
        </label>
      )}
      {/* Al cambiar de informe se empieza de cero: los borradores son de uno solo. */}
      <Mesa key={informe.instancia_id} informe={informe} ciclo={ciclo} />
    </div>
  );
}

function Mesa({ informe, ciclo }: { informe: Informe; ciclo: CicloRow }) {
  const fuentes = useFuentesConsolidado(informe.instancia_id);
  const [paso, setPaso] = useState<Paso>("informes");
  const [elecciones, setElecciones] = useState<Record<string, Eleccion>>({});
  const [previa, setPrevia] = useState(false);
  // Lo redactado en vista previa y lo redactado solo con lo aprobado no se mezclan.
  const [oficiales, setOficiales] = useState<Record<string, string>>({});
  const [preliminares, setPreliminares] = useState<Record<string, string>>({});

  if (fuentes.error) return <Aviso error={fuentes.error as Error} />;
  if (!fuentes.data) return <Cargando texto="Leyendo los informes…" />;
  const paquete = fuentes.data;
  const cifras = consolidarCifras(paquete.fuentes, elecciones, previa);
  const ok = aprobadas(paquete.fuentes).length;
  const entran = queEntran(paquete.fuentes, previa).length;

  return (
    <>
      <p className="inf-muted">
        {paquete.nivel === "general"
          ? "La Rectoría General consolida las vicerrectorías, decanaturas y oficinas que le entregan, y las rectorías de campus."
          : "La rectoría consolida los informes de las vicerrectorías, decanaturas y oficinas asociadas."}{" "}
        <b>
          {ok} de {paquete.fuentes.length}
        </b>{" "}
        informes aprobados.
      </p>
      <label className="cons-previa">
        <input type="checkbox" checked={previa} onChange={(e) => setPrevia(e.target.checked)} />
        <span>
          <b>Vista previa con borradores</b>
          <span className="cons-sub">Incluye también lo que las unidades todavía no han enviado o está en revisión.</span>
        </span>
      </label>
      {previa && (
        <p className="cons-banda" role="status">
          Vista previa: entran {entran} informes y {entran - ok} no están aprobados. Las cifras pueden cambiar.
        </p>
      )}
      <div className="cons-pasos" role="tablist" aria-label="Pasos del consolidador">
        {PASOS.map(([id, nombre]) => (
          <button key={id} type="button" role="tab" aria-selected={paso === id} className={`inf-btn${paso === id ? " inf-btn--pri" : ""}`} onClick={() => setPaso(id)}>
            {nombre}
          </button>
        ))}
      </div>
      {paso === "informes" && <Recibidos paquete={paquete} previa={previa} />}
      {paso === "cifras" && <Cifras cifras={cifras} elegir={(clave, e) => setElecciones((x) => ({ ...x, [clave]: e }))} />}
      {paso === "redactar" &&
        (entran ? (
          <Redactar
            key={String(previa)}
            informe={informe}
            ciclo={ciclo}
            paquete={paquete}
            cifras={cifras}
            previa={previa}
            borradores={previa ? preliminares : oficiales}
            setBorradores={previa ? setPreliminares : setOficiales}
          />
        ) : (
          <Vacio>
            {previa ? "Ninguna unidad ha escrito todavía." : "Aún no hay informes aprobados. Active la vista previa para trabajar con los borradores."}
          </Vacio>
        ))}
    </>
  );
}

function Recibidos({ paquete, previa }: { paquete: Paquete; previa: boolean }) {
  if (!paquete.fuentes.length)
    return <Vacio>Ningún informe le llega todavía a esta rectoría. Revise en la estructura institucional de quién depende cada unidad.</Vacio>;
  return (
    <div className="inf-card cons-tabla">
      <table>
        <thead>
          <tr>
            <th>Informe</th>
            <th>Origen</th>
            <th>Estado</th>
            <th>Lo que Pilo lee</th>
          </tr>
        </thead>
        <tbody>
          {paquete.fuentes.map((f) => (
            <tr key={f.instancia_id}>
              <td>
                <b>{f.nombre}</b>
              </td>
              <td>
                {TIPOS[f.tipo]}
                {f.campus && <span className="inf-muted"> · {f.campus}</span>}
              </td>
              <td>
                <EstadoPill estado={f.estado} />
                {f.estado === "ok" && f.aprobado_en && <span className="inf-muted"> {fmtFecha(f.aprobado_en)}</span>}
              </td>
              <td>
                {f.estado === "ok" || (previa && tieneContenido(f)) ? (
                  <details>
                    <summary>Ver el texto literal</summary>
                    <pre>{indiceDe(f) || "El informe no tiene contenido escrito."}</pre>
                  </details>
                ) : (
                  <span className="inf-muted">{tieneContenido(f) ? "No entra hasta que se apruebe (actívelo en la vista previa)" : "Todavía no ha escrito nada"}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Cifras({ cifras, elegir }: { cifras: CifraConsolidada[]; elegir: (clave: string, e: Eleccion) => void }) {
  if (!cifras.length) return <Vacio>Los informes que entran no traen cifras del catálogo. Pilo trabajará con lo que escribieron.</Vacio>;
  return (
    <div className="inf-card cons-tabla">
      <table>
        <thead>
          <tr>
            <th>Cifra</th>
            <th className="cons-num">Consolidado</th>
            <th>De dónde sale</th>
          </tr>
        </thead>
        <tbody>
          {cifras.map((c) => (
            <Fragment key={c.clave}>
              <tr>
                <td>
                  <b>{c.nombre}</b>
                  <span className="cons-sub">{c.regla === "suma" ? "Suma" : "Promedio"}</span>
                </td>
                <td className="cons-num">
                  {c.estado === "cuadra" ? (
                    <b>{formatear(c.valor, c.unidad)}</b>
                  ) : (
                    <span className={`inf-pill ${c.estado === "parcial" ? "is-mid" : "is-bad"}`}>{c.estado === "parcial" ? "Falta un dato" : "Por definir"}</span>
                  )}
                </td>
                <td>
                  <ul className="cons-aportes">
                    {c.aportes.map((a) => (
                      <li key={a.origen}>
                        <span>
                          {a.nombre}
                          {a.fuente && <span className="inf-muted"> · {a.fuente}</span>}
                        </span>
                        <b>{formatear(a.valor, c.unidad)}</b>
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
              {c.repetido !== null && c.suma !== null && (
                <tr className="cons-aviso">
                  <td colSpan={3}>
                    Varias unidades traen el mismo valor de la misma fuente. ¿Cuál es el total?{" "}
                    <button type="button" className="inf-btn inf-btn--sm" onClick={() => elegir(c.clave, "unico")}>
                      {formatear(c.repetido, c.unidad)} (es el mismo dato)
                    </button>{" "}
                    <button type="button" className="inf-btn inf-btn--sm" onClick={() => elegir(c.clave, "suma")}>
                      {formatear(c.suma, c.unidad)} (se suman)
                    </button>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Redactar({
  informe,
  ciclo,
  paquete,
  cifras,
  previa,
  borradores,
  setBorradores,
}: {
  informe: Informe;
  ciclo: CicloRow;
  paquete: Paquete;
  cifras: CifraConsolidada[];
  previa: boolean;
  borradores: Record<string, string>;
  setBorradores: (f: (b: Record<string, string>) => Record<string, string>) => void;
}) {
  const secciones = seccionesDePilo(informe.plantilla);
  const actuales = useSecciones(informe.instancia_id);
  const guardar = useGuardarSeccion(ciclo.id);
  const [modo, setModo] = useState<ModoPaso>("vacio");
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [avance, setAvance] = useState("");
  const [avisos, setAvisos] = useState<Record<string, string>>({});
  const editable = (informe.estado === "draft" || informe.estado === "back") && ciclo.estado === "abierto";
  const avisar = (clave: string, t: string) => setAvisos((a) => ({ ...a, [clave]: t }));

  const redactar = async (def: SeccionDef) => {
    setOcupada(def.clave);
    setAvance("Enviando los informes a Pilo…");
    avisar(def.clave, "");
    try {
      const r = await redactarConsolidado(
        { instancia_id: informe.instancia_id, nivel: paquete.nivel, datos: datosParaPilo(paquete, ciclo.anio, informe.plantilla, def, cifras, previa) },
        { onStep: (s) => setAvance(s.label), onPart: (p) => setAvance(`Escribiendo: ${p.palabras} palabras`) },
      );
      setBorradores((b) => ({ ...b, [def.clave]: r.texto }));
      if (r.no_verificado.length) avisar(def.clave, `Revise estas cifras que Pilo escribió a mano: ${r.no_verificado.join(", ")}`);
    } catch (e) {
      avisar(def.clave, e instanceof Error ? e.message : "No se pudo redactar la sección.");
    } finally {
      setOcupada(null);
    }
  };

  const pasar = async (def: SeccionDef) => {
    const contenido = actuales.data?.find((s) => s.clave === def.clave)?.contenido ?? {};
    const nuevo = textoFinal(borradores[def.clave] ?? "", cifras);
    const texto = fusionar(contenido.texto ?? "", nuevo, modo);
    if (texto === null) return avisar(def.clave, "La sección ya tiene texto. Elija «Agregar al final» o «Reemplazar».");
    try {
      await guardar.mutateAsync({ instancia: informe.instancia_id, clave: def.clave, contenido: { ...contenido, texto, borrador_pilo: nuevo }, listo: false });
      avisar(def.clave, "Quedó en el informe. Revísela en Mi informe.");
    } catch (e) {
      avisar(def.clave, e instanceof Error ? e.message : "No se pudo guardar la sección.");
    }
  };

  return (
    <>
      <label className="cons-elegir">
        <span className="inf-muted">Si la sección ya tiene texto</span>
        <select className="inf-in" value={modo} onChange={(e) => setModo(e.target.value as ModoPaso)}>
          <option value="vacio">No tocarla</option>
          <option value="agregar">Agregar al final</option>
          <option value="reemplazar">Reemplazar</option>
        </select>
      </label>
      {previa && <p className="inf-muted">Lo que redacte aquí usa información sin aprobar. Si lo pasa al informe, revíselo antes de enviarlo.</p>}
      {!editable && <p className="inf-muted">El informe ya se envió o el ciclo está cerrado: puede redactar y leer, pero no guardar.</p>}
      {secciones.map((def) => {
        const borrador = borradores[def.clave];
        return (
          <section key={def.clave} className="inf-card inf-pad cons-sec">
            <div className="cons-sec__cab">
              <h3 className="inf-t">{def.titulo}</h3>
              <button type="button" className={`inf-btn${borrador ? "" : " inf-btn--pri"}`} disabled={ocupada !== null} onClick={() => void redactar(def)}>
                {ocupada === def.clave ? "Redactando…" : borrador ? "Redactar de nuevo" : "Redactar con Pilo"}
              </button>
            </div>
            {ocupada === def.clave && (
              <p className="inf-muted" role="status">
                {avance}
              </p>
            )}
            {borrador !== undefined && (
              <>
                <textarea
                  className="inf-in cons-texto"
                  rows={10}
                  value={borrador}
                  aria-label={`Borrador de ${def.titulo}`}
                  onChange={(e) => setBorradores((b) => ({ ...b, [def.clave]: e.target.value }))}
                />
                <details>
                  <summary>Ver con las cifras puestas</summary>
                  <p className="cons-vista">{textoFinal(borrador, cifras)}</p>
                </details>
                <button type="button" className="inf-btn inf-btn--pri" disabled={!editable || actuales.isPending || guardar.isPending} onClick={() => void pasar(def)}>
                  Pasar al informe
                </button>
              </>
            )}
            {avisos[def.clave] && <p role="status">{avisos[def.clave]}</p>}
          </section>
        );
      })}
    </>
  );
}
