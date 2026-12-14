/* =============================================================================
   Consolidador de la Rectoría · la pantalla.

   Cinco pasos: elegir las oficinas, revisar el índice (las fichas que salen de
   sus informes), validar la información, aprobar el plan que propone Pilo y
   redactar según esa orden.
   Los textos de Pilo viven en esta pantalla hasta que se pasan al informe.
   ========================================================================== */

import { useMemo, useState } from "react";
import { useGuardarSeccion, useSecciones } from "../datos";
import { plantillaDe } from "../plantillas";
import type { BloqueLibre, CicloRow, SeccionDef } from "../types";
import { Aviso, Cargando, EstadoPill, Vacio } from "../ui/comunes";
import { planearConPilo, redactarConsolidado, useConsolidadores, useFuentesConsolidado, validarConPilo, type Consolidador as Informe } from "./datos";
import { cifrasSinFicha, indexar, NOMBRE_HALLAZGO, NOMBRE_TIPO, porcentajeEscrito, revisarConCodigo, sePuedeUsar, type Ficha, type Hallazgo, type TipoFicha } from "./fichas";
import { datosParaPilo, enDuda, fusionar, seccionesDePilo, type ModoPaso, type Paquete } from "./logica";
import { fichasDeOrden, ordenDe, type PlanSeccion } from "./plan";
import { resumir, TOPE_REVISION } from "./resumen";
import { conTablas, GUIA_SINTESIS, INSTRUCCION_SINTESIS, paraSintesis, tablaDeAnexos, tablasDeSintesis } from "./sintesis";
import "./consolidador.css";

type Paso = "oficinas" | "indice" | "validar" | "plan" | "redactar";
const PASOS: [Paso, string][] = [
  ["oficinas", "1 · Oficinas"],
  ["indice", "2 · Índice"],
  ["validar", "3 · Validar"],
  ["plan", "4 · Plan"],
  ["redactar", "5 · Redactar"],
];

export function Consolidador({ ciclo }: { ciclo: CicloRow }) {
  const lista = useConsolidadores(ciclo.id);
  if (lista.error) return <Aviso error={lista.error as Error} />;
  if (lista.isPending) return <Cargando texto="Buscando el informe de la Rectoría…" />;
  const informe = lista.data?.[0];
  if (!informe) return <Vacio>Falta abrir el informe de la Rectoría General en este ciclo, con la plantilla D. Ábralo desde el Tablero del ciclo y vuelva aquí.</Vacio>;
  return (
    <div className="cons">
      <Mesa key={informe.instancia_id} informe={informe} ciclo={ciclo} />
    </div>
  );
}

function alternar(s: Set<string>, id: string) {
  const n = new Set(s);
  if (!n.delete(id)) n.add(id);
  return n;
}

function Mesa({ informe, ciclo }: { informe: Informe; ciclo: CicloRow }) {
  const fuentes = useFuentesConsolidado(informe.instancia_id);
  const [paso, setPaso] = useState<Paso>("oficinas");
  const [sinOficina, setSinOficina] = useState<Set<string>>(new Set());
  const [quitadas, setQuitadas] = useState<Set<string>>(new Set());
  const [dePilo, setDePilo] = useState<Hallazgo[] | null>(null);
  const [borradores, setBorradores] = useState<Record<string, string>>({});
  const [plan, setPlan] = useState<PlanSeccion[] | null>(null);
  const [ordenes, setOrdenes] = useState<Record<string, string>>({});
  const [aprobado, setAprobado] = useState(false);
  const todas = useMemo(() => indexar(fuentes.data?.fuentes ?? []), [fuentes.data]);

  if (fuentes.error) return <Aviso error={fuentes.error as Error} />;
  if (!fuentes.data) return <Cargando texto="Leyendo los informes…" />;
  const paquete = fuentes.data;
  const dentro = paquete.fuentes.filter((f) => sePuedeUsar(f) && !sinOficina.has(f.instancia_id));
  const ids = new Set(dentro.map((f) => f.instancia_id));
  const disponibles = todas.filter((f) => ids.has(f.origen));
  const fichas = disponibles.filter((f) => !quitadas.has(f.id));
  const usadas = new Set(fichas.map((f) => f.id));
  const hallazgos = [...revisarConCodigo(fichas), ...(dePilo ?? []).filter((h) => h.fichas.every((id) => usadas.has(id)))];
  const sinAprobar = dentro.filter((f) => f.estado !== "ok").length;

  return (
    <>
      <p className="inf-muted">
        El informe de la Rectoría se arma con las vicerrectorías, Internacionalización y Planeación. Hay <b>{dentro.length}</b>{" "}
        {dentro.length === 1 ? "oficina elegida" : "oficinas elegidas"} y <b>{fichas.length}</b> fichas en uso.
      </p>
      {sinAprobar > 0 && (
        <p className="cons-banda" role="status">
          Vista previa: {sinAprobar} de los informes elegidos no están aprobados. Pilo los presentará como información preliminar.
        </p>
      )}
      <div className="cons-pasos" role="tablist" aria-label="Pasos del consolidador">
        {PASOS.map(([id, nombre]) => (
          <button key={id} type="button" role="tab" aria-selected={paso === id} className={`inf-btn${paso === id ? " inf-btn--pri" : ""}`} onClick={() => setPaso(id)}>
            {nombre}
            {id === "validar" && hallazgos.length > 0 && ` (${hallazgos.length})`}
          </button>
        ))}
      </div>
      {paso === "oficinas" && <Oficinas paquete={paquete} sin={sinOficina} cambiar={(id) => setSinOficina((s) => alternar(s, id))} />}
      {paso !== "oficinas" && !disponibles.length && <Vacio>Elija en el paso 1 al menos una oficina con información.</Vacio>}
      {paso === "indice" && disponibles.length > 0 && <Indice fichas={disponibles} quitadas={quitadas} cambiar={(id) => setQuitadas((s) => alternar(s, id))} />}
      {paso === "validar" && disponibles.length > 0 && (
        <Validar instancia={informe.instancia_id} fichas={fichas} hallazgos={hallazgos} revisado={dePilo !== null} alRevisar={setDePilo} quitar={(id) => setQuitadas((s) => alternar(s, id))} />
      )}
      {paso === "plan" && disponibles.length > 0 && (
        <Plan
          informe={informe}
          fichas={fichas}
          hallazgos={hallazgos}
          plan={plan}
          ordenes={ordenes}
          alPlanear={(p) => {
            setPlan(p);
            setOrdenes(Object.fromEntries(p.map((s) => [s.clave, ordenDe(s)])));
            setAprobado(false);
          }}
          cambiar={(clave, t) => setOrdenes((o) => ({ ...o, [clave]: t }))}
          aprobar={() => {
            setAprobado(true);
            setPaso("redactar");
          }}
        />
      )}
      {paso === "redactar" && disponibles.length > 0 && (
        <Redactar
          informe={informe}
          ciclo={ciclo}
          paquete={paquete}
          fichas={fichas}
          hallazgos={hallazgos}
          ordenes={aprobado ? ordenes : {}}
          irAlPlan={() => setPaso("plan")}
          borradores={borradores}
          setBorradores={setBorradores}
        />
      )}
    </>
  );
}

function Oficinas({ paquete, sin, cambiar }: { paquete: Paquete; sin: Set<string>; cambiar: (id: string) => void }) {
  const faltan = paquete.sin_informe ?? [];
  if (!paquete.fuentes.length && !faltan.length) return <Vacio>Ninguna vicerrectoría, ni Internacionalización ni Planeación, ha abierto su informe en este ciclo.</Vacio>;
  return (
    <div className="inf-card cons-tabla">
      <table>
        <thead>
          <tr>
            <th>Usar</th>
            <th>Oficina</th>
            <th>Estado</th>
            <th className="cons-num">Escrito</th>
          </tr>
        </thead>
        <tbody>
          {paquete.fuentes.map((f) => {
            const puede = sePuedeUsar(f);
            return (
              <tr key={f.instancia_id}>
                <td>
                  <input type="checkbox" className="cons-check" aria-label={`Usar el informe de ${f.nombre}`} disabled={!puede} checked={puede && !sin.has(f.instancia_id)} onChange={() => cambiar(f.instancia_id)} />
                </td>
                <td>
                  <b>{f.nombre}</b>
                  {f.campus && <span className="cons-sub">{f.campus}</span>}
                  {!puede && <span className="cons-sub">Todavía no tiene nada escrito.</span>}
                </td>
                <td>
                  <EstadoPill estado={f.estado} />
                </td>
                <td className="cons-num">{porcentajeEscrito(f)} %</td>
              </tr>
            );
          })}
          {faltan.map((nombre) => (
            <tr key={nombre}>
              <td>
                <input type="checkbox" className="cons-check" aria-label={`Usar el informe de ${nombre}`} disabled checked={false} readOnly />
              </td>
              <td>
                <b>{nombre}</b>
                <span className="cons-sub">No ha abierto su informe en este ciclo. Ábralo desde el Tablero del ciclo.</span>
              </td>
              <td>Sin informe</td>
              <td className="cons-num">—</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Indice({ fichas, quitadas, cambiar }: { fichas: Ficha[]; quitadas: Set<string>; cambiar: (id: string) => void }) {
  const [tipo, setTipo] = useState<TipoFicha | "todas">("todas");
  const vistas = fichas.filter((f) => tipo === "todas" || f.tipo === tipo);
  const oficinas = [...new Set(vistas.map((f) => f.oficina))];
  const tipos = (Object.keys(NOMBRE_TIPO) as TipoFicha[]).filter((t) => fichas.some((f) => f.tipo === t));
  return (
    <>
      <div className="cons-pasos" role="group" aria-label="Filtrar por tipo">
        {(["todas", ...tipos] as const).map((t) => (
          <button key={t} type="button" aria-pressed={tipo === t} className={`inf-btn inf-btn--sm${tipo === t ? " inf-btn--pri" : ""}`} onClick={() => setTipo(t)}>
            {t === "todas" ? `Todas (${fichas.length})` : `${NOMBRE_TIPO[t]} (${fichas.filter((f) => f.tipo === t).length})`}
          </button>
        ))}
      </div>
      <p className="inf-muted">Desmarque lo que no quiera en el informe rectoral.</p>
      {oficinas.map((o) => (
        <details key={o} className="inf-card inf-pad cons-oficina" open={oficinas.length === 1}>
          <summary>
            <b>{o}</b> <span className="inf-muted">· {vistas.filter((f) => f.oficina === o).length} fichas</span>
          </summary>
          <ul className="cons-fichas">
            {vistas
              .filter((f) => f.oficina === o)
              .map((f) => (
                <li key={f.id}>
                  <label>
                    <input type="checkbox" className="cons-check" checked={!quitadas.has(f.id)} onChange={() => cambiar(f.id)} />
                    <span>
                      <span className="cons-sub">
                        {f.id} · {NOMBRE_TIPO[f.tipo]} · {f.seccion}
                      </span>
                      {f.texto}
                    </span>
                  </label>
                </li>
              ))}
          </ul>
        </details>
      ))}
    </>
  );
}

/** Cuando no cabe todo, se dice cuánto lee Pilo. */
function Alcance({ de, tope, nota }: { de: Ficha[]; tope?: number; nota: string }) {
  const lee = resumir(de, tope).length;
  if (lee === de.length) return null;
  return (
    <p className="inf-muted">
      Pilo leerá {lee} de {de.length} fichas: el balance de cada oficina, sus logros y retos, y las cifras que más se apartan de la meta. {nota}
    </p>
  );
}

function Validar({
  instancia,
  fichas,
  hallazgos,
  revisado,
  alRevisar,
  quitar,
}: {
  instancia: string;
  fichas: Ficha[];
  hallazgos: Hallazgo[];
  revisado: boolean;
  alRevisar: (h: Hallazgo[]) => void;
  quitar: (id: string) => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  const [avance, setAvance] = useState("");
  const [error, setError] = useState("");
  const porId = new Map(fichas.map((f) => [f.id, f]));

  const revisar = async () => {
    setOcupado(true);
    setError("");
    setAvance("Enviando las fichas a Pilo…");
    try {
      alRevisar(await validarConPilo(instancia, resumir(fichas, TOPE_REVISION), { onStep: (s) => setAvance(s.label) }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo validar.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <>
      <div className="inf-card inf-pad cons-sec">
        <p>Pilo busca afirmaciones que las cifras desmienten, oficinas que no coinciden y datos incompletos. Puede tardar varios minutos.</p>
        <Alcance de={fichas} tope={TOPE_REVISION} nota="Los indicadores repetidos con valores distintos y las cifras vacías ya se revisan sobre todas." />
        <button type="button" className="inf-btn inf-btn--pri" disabled={ocupado || !fichas.length} onClick={() => void revisar()}>
          {ocupado ? "Pilo está revisando…" : revisado ? "Revisar de nuevo" : "Revisar con Pilo"}
        </button>
        {ocupado && (
          <p className="inf-muted" role="status">
            {avance}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {revisado && !hallazgos.length && <p role="status">No se encontraron problemas.</p>}
      </div>
      {hallazgos.map((h) => (
        <section key={`${h.tipo}-${h.fichas.join()}`} className="inf-card inf-pad cons-hallazgo">
          <p>
            <span className={`inf-pill ${h.tipo === "contradiccion" ? "is-bad" : "is-mid"}`}>{NOMBRE_HALLAZGO[h.tipo]}</span> {h.problema}
          </p>
          <ul className="cons-fichas">
            {h.fichas.map((id) => {
              const f = porId.get(id);
              return (
                f && (
                  <li key={id} className="cons-fila">
                    <span>
                      <span className="cons-sub">
                        {f.id} · {f.oficina} · {f.seccion}
                      </span>
                      {f.texto}
                    </span>
                    <button type="button" className="inf-btn inf-btn--sm" onClick={() => quitar(id)}>
                      No usar esta
                    </button>
                  </li>
                )
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

function Plan({
  informe,
  fichas,
  hallazgos,
  plan,
  ordenes,
  alPlanear,
  cambiar,
  aprobar,
}: {
  informe: Informe;
  fichas: Ficha[];
  hallazgos: Hallazgo[];
  plan: PlanSeccion[] | null;
  ordenes: Record<string, string>;
  alPlanear: (p: PlanSeccion[]) => void;
  cambiar: (clave: string, texto: string) => void;
  aprobar: () => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  const [avance, setAvance] = useState("");
  const [error, setError] = useState("");
  const secciones = seccionesDePilo(informe.plantilla);
  const porId = new Map(fichas.map((f) => [f.id, f]));
  const duda = enDuda(fichas, hallazgos);

  const planear = async () => {
    setOcupado(true);
    setError("");
    setAvance("Enviando las fichas a Pilo…");
    try {
      alPlanear(
        await planearConPilo(
          informe.instancia_id,
          secciones.map((s) => ({ clave: s.clave, titulo: s.titulo, guia: s.tipo === "matriz" ? GUIA_SINTESIS : (s.extension ?? "") })),
          resumir(fichas.filter((f) => !duda.has(f.id))),
          { onStep: (s) => setAvance(s.label) },
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo planear.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <>
      <div className="inf-card inf-pad cons-sec">
        <p>Antes de redactar, Pilo propone qué va en cada sección y con qué información. Usted corrige y aprueba. Puede tardar varios minutos.</p>
        <Alcance de={fichas.filter((f) => !duda.has(f.id))} nota="Para darle prioridad a algo, desmarque lo demás en el índice." />
        <button type="button" className={`inf-btn${plan ? "" : " inf-btn--pri"}`} disabled={ocupado || !fichas.length} onClick={() => void planear()}>
          {ocupado ? "Pilo está planeando…" : plan ? "Planear de nuevo" : "Planear con Pilo"}
        </button>
        {ocupado && (
          <p className="inf-muted" role="status">
            {avance}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      {plan?.map((p) => {
        const titulo = secciones.find((s) => s.clave === p.clave)?.titulo ?? p.clave;
        const oficinas = [...new Set(p.puntos.flatMap((x) => x.fichas).flatMap((id) => porId.get(id)?.oficina ?? []))];
        return (
          <section key={p.clave} className="inf-card inf-pad cons-sec">
            <h3 className="inf-t">{titulo}</h3>
            <p className="inf-muted">{oficinas.length ? `Con información de: ${oficinas.join(", ")}` : "Ninguna oficina aporta información a esta sección."}</p>
            {p.vacios.length > 0 && (
              <div className="cons-banda">
                <b>Le falta:</b>
                <ul>
                  {p.vacios.map((v) => (
                    <li key={v}>{v}</li>
                  ))}
                </ul>
              </div>
            )}
            <label className="cons-orden">
              <span className="inf-muted">Orden para Pilo. Borre o corrija lo que quiera.</span>
              <textarea className="inf-in cons-texto" rows={Math.max(4, p.puntos.length * 2 + 3)} value={ordenes[p.clave] ?? ""} onChange={(e) => cambiar(p.clave, e.target.value)} />
            </label>
            <details>
              <summary>Ver las fichas en que se apoya</summary>
              <ul className="cons-fichas">
                {[...new Set(p.puntos.flatMap((x) => x.fichas))].map((id) => {
                  const f = porId.get(id);
                  return (
                    f && (
                      <li key={id}>
                        <span className="cons-sub">
                          {f.id} · {f.oficina} · {f.seccion}
                        </span>
                        {f.texto}
                      </li>
                    )
                  );
                })}
              </ul>
            </details>
          </section>
        );
      })}
      {plan && (
        <button type="button" className="inf-btn inf-btn--pri cons-aprobar" disabled={ocupado} onClick={aprobar}>
          Aprobar el plan y pasar a redactar
        </button>
      )}
    </>
  );
}

function Redactar({
  informe,
  ciclo,
  paquete,
  fichas,
  hallazgos,
  ordenes,
  irAlPlan,
  borradores,
  setBorradores,
}: {
  informe: Informe;
  ciclo: CicloRow;
  paquete: Paquete;
  fichas: Ficha[];
  hallazgos: Hallazgo[];
  /** Vacío si el plan no se ha aprobado. */
  ordenes: Record<string, string>;
  irAlPlan: () => void;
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
  const duda = enDuda(fichas, hallazgos);
  const fuera = duda.size;
  const firmes = fichas.filter((f) => !duda.has(f.id));

  const redactar = async (def: SeccionDef) => {
    setOcupada(def.clave);
    setAvance("Enviando las fichas a Pilo…");
    avisar(def.clave, "");
    try {
      const orden = ordenes[def.clave]?.trim();
      const sintesis = def.tipo === "matriz";
      const usadas = resumir(orden ? fichasDeOrden(orden, firmes) : sintesis ? paraSintesis(firmes) : firmes);
      const r = await redactarConsolidado(
        { instancia_id: informe.instancia_id, nivel: paquete.nivel, orden: orden || undefined, instruccion: sintesis ? INSTRUCCION_SINTESIS : undefined, datos: datosParaPilo(paquete, ciclo.anio, informe.plantilla, def, usadas) },
        { onStep: (s) => setAvance(s.label), onPart: (p) => setAvance(`Escribiendo: ${p.palabras} palabras`) },
      );
      setBorradores((b) => ({ ...b, [def.clave]: r.texto }));
    } catch (e) {
      avisar(def.clave, e instanceof Error ? e.message : "No se pudo redactar la sección.");
    } finally {
      setOcupada(null);
    }
  };

  const pasar = async (def: SeccionDef) => {
    const contenido = actuales.data?.find((s) => s.clave === def.clave)?.contenido ?? {};
    const nuevo = (borradores[def.clave] ?? "").trim();
    const texto = fusionar(contenido.texto ?? "", nuevo, modo);
    if (texto === null) return avisar(def.clave, "La sección ya tiene texto. Elija «Agregar al final» o «Reemplazar».");
    try {
      await guardar.mutateAsync({ instancia: informe.instancia_id, clave: def.clave, contenido: { ...contenido, texto, borrador_pilo: nuevo }, listo: false });
      avisar(def.clave, "Quedó en el informe. Revísela en Mi informe.");
    } catch (e) {
      avisar(def.clave, e instanceof Error ? e.message : "No se pudo guardar la sección.");
    }
  };

  const ponerTablas = async (clave: string, tablas: BloqueLibre[]) => {
    const contenido = actuales.data?.find((s) => s.clave === clave)?.contenido ?? {};
    try {
      await guardar.mutateAsync({ instancia: informe.instancia_id, clave, contenido: conTablas(contenido, tablas), listo: false });
      avisar(`t:${clave}`, "Las tablas quedaron en el informe. Revíselas en Mi informe.");
    } catch (e) {
      avisar(`t:${clave}`, e instanceof Error ? e.message : "No se pudieron guardar las tablas.");
    }
  };
  const botonTablas = (clave: string, tablas: BloqueLibre[], texto: string) =>
    tablas.length > 0 && (
      <>
        <p className="inf-muted">{tablas.map((b) => (b.tipo === "tabla" ? `${b.titulo} (${b.filas.length})` : "")).join(" · ")}</p>
        <button type="button" className="inf-btn" disabled={!editable || actuales.isPending || guardar.isPending} onClick={() => void ponerTablas(clave, tablas)}>
          {texto}
        </button>
        {avisos[`t:${clave}`] && <p role="status">{avisos[`t:${clave}`]}</p>}
      </>
    );
  const anexos = plantillaDe(informe.plantilla).secciones.find((s) => s.tipo === "anexos");
  const tablasAnexos = tablaDeAnexos(firmes);

  return (
    <>
      {fuera > 0 && (
        <p className="cons-banda" role="status">
          {fuera === 1 ? "1 ficha en duda queda" : `${fuera} fichas en duda quedan`} por fuera de la redacción. Resuélvalo en el paso 3 con «No usar esta» sobre la que esté mal.
        </p>
      )}
      {!Object.keys(ordenes).length && (
        <p className="inf-muted">
          Todavía no ha aprobado un plan: Pilo decidirá solo cómo organizar cada sección.{" "}
          <button type="button" className="inf-btn inf-btn--sm" onClick={irAlPlan}>
            Ir al plan
          </button>
        </p>
      )}
      <label className="cons-elegir">
        <span className="inf-muted">Si la sección ya tiene texto</span>
        <select className="inf-in" value={modo} onChange={(e) => setModo(e.target.value as ModoPaso)}>
          <option value="vacio">No tocarla</option>
          <option value="agregar">Agregar al final</option>
          <option value="reemplazar">Reemplazar</option>
        </select>
      </label>
      {!editable && <p className="inf-muted">El informe ya se envió o el ciclo está cerrado: puede redactar y leer, pero no guardar.</p>}
      {secciones.map((def) => {
        const borrador = borradores[def.clave];
        const sueltas = borrador ? cifrasSinFicha(borrador, fichas) : [];
        return (
          <section key={def.clave} className="inf-card inf-pad cons-sec">
            <div className="cons-sec__cab">
              <div>
                <h3 className="inf-t">{def.titulo}</h3>
                {ordenes[def.clave]?.trim() && <span className="cons-sub">Sigue el plan aprobado</span>}
              </div>
              <button type="button" className={`inf-btn${borrador ? "" : " inf-btn--pri"}`} disabled={ocupada !== null || !fichas.length} onClick={() => void redactar(def)}>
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
                {sueltas.length > 0 && <p className="cons-banda">Revise estas cifras, que no aparecen en ninguna ficha: {sueltas.join(", ")}</p>}
                <button type="button" className="inf-btn inf-btn--pri" disabled={!editable || actuales.isPending || guardar.isPending} onClick={() => void pasar(def)}>
                  Pasar al informe
                </button>
              </>
            )}
            {avisos[def.clave] && <p role="status">{avisos[def.clave]}</p>}
            {def.tipo === "matriz" && botonTablas(def.clave, tablasDeSintesis(firmes), "Pasar las tablas al informe")}
          </section>
        );
      })}
      {anexos && tablasAnexos.length > 0 && (
        <section className="inf-card inf-pad cons-sec">
          <h3 className="inf-t">{anexos.titulo}</h3>
          {botonTablas(anexos.clave, tablasAnexos, "Pasar los anexos al informe")}
        </section>
      )}
    </>
  );
}
