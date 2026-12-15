/* =============================================================================
   Presentación con Pilo · las diapositivas, dibujadas sobre los seis fondos de la
   plantilla institucional «Bucaramanga 2026» en un lienzo de 1920×1080.

   Diseño aprobado (artifact de referencia): Montserrat, azules #0A47A1/#072B63/#1B7FD0,
   tarjetas, tablas, gráfica de cumplimiento con barras apiladas verde/amarillo/gris y
   leyenda; los estados siempre con su palabra. El logo de la plantilla ocupa la esquina
   inferior derecha: el contenido no pasa de y≈900. Los bloques animables llevan
   `data-a` (orden de entrada); la animación la pone el Visor con GSAP.
   ========================================================================== */

import { createContext, useContext, useEffect, useLayoutEffect, useRef } from "react";
import type { CSSProperties, ElementType, ReactNode } from "react";
import { bandaCorta, fondoDe } from "../../../../supabase/functions/pilo-presentaciones/esquema";
import type { Diapositiva } from "../../../../supabase/functions/pilo-presentaciones/esquema";
import { COLORES_GRAFICA, anchosPareados, partesDistribucion, porcentajeDe, tonoEstado, IMAGEN_ANIMO, TEXTO_ANIMO, arcosDona, claseEstado, cuerpoCifra, cuerpoTitulo, descripcionGrafica, filaTotal, fondoUrl, fraccionProgreso, lineasDe, medidasTabla, partesBarra, partirEtiqueta, textoValor, topeEscala } from "./modelo";
import type { Ruta } from "./modelo";
import "./presentacion.css";

export const ANCHO = 1920;
export const ALTO = 1080;

interface Edicion {
  activa: boolean;
  editar?: (ruta: Ruta, valor: string) => void;
}
const EdicionCtx = createContext<Edicion>({ activa: false });
export const ProveedorEdicion = EdicionCtx.Provider;

/** Un texto de la diapositiva: en modo edición, un campo en línea (texto plano); si no, texto. */
function Ed({ r, v, as: Tag = "span", className, style, a }: { r: Ruta; v: string; as?: ElementType; className?: string; style?: CSSProperties; a?: number }) {
  const { activa, editar } = useContext(EdicionCtx);
  const extra = a === undefined ? {} : { "data-a": a };
  if (!activa || !editar) {
    return (
      <Tag className={className} style={style} {...extra}>
        {v}
      </Tag>
    );
  }
  return (
    <Tag
      className={`${className ?? ""} pr-ed`}
      style={style}
      {...extra}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      role="textbox"
      aria-label="Editar texto"
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
        if (e.key === "Escape") {
          e.currentTarget.textContent = v;
          e.currentTarget.blur();
        }
      }}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const t = (e.currentTarget.textContent ?? "").replace(/\s+/g, " ").trim();
        if (t && t !== v) editar(r, t);
        else if (!t) e.currentTarget.textContent = v;
      }}
    >
      {v}
    </Tag>
  );
}

function Pilo({ d, x, y, w }: { d: Diapositiva; x: number; y: number; w: number }) {
  if (!d.animo) return null;
  return <img className="pr-pilo" data-a={20} src={IMAGEN_ANIMO[d.animo]} alt={TEXTO_ANIMO[d.animo]} style={{ left: x, top: y, width: w, height: w }} />;
}

const useLayoutIso = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** Menor escala a la que se permite achicar un contenido que no cabe (más abajo ya no se lee). */
export const ESCALA_MIN = 0.6;

/**
 * El contenido en flujo de una diapositiva con márgenes (franja o banda). Si no cabe en la zona
 * segura (por encima del logo de la plantilla), se achica en pasos de 5 % hasta que quepa: el texto
 * nunca se corta ni invade el logo. El ancho se compensa para que la tabla o las tarjetas sigan
 * ocupando todo el ancho útil.
 */
function Flujo({ alto, d, children }: { alto: number; d: Diapositiva; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutIso(() => {
    const el = ref.current;
    if (!el) return;
    const ajustar = () => {
      let k = 1;
      el.style.transform = "";
      el.style.width = "";
      while (el.offsetHeight > alto + 1 && k > ESCALA_MIN) {
        k = Math.round((k - 0.05) * 100) / 100;
        el.style.width = `${100 / k}%`;
        el.style.transform = `scale(${k})`;
        el.style.transformOrigin = "0 0";
        // Con la escala, la caja ocupa lo mismo que antes: el alto que cuenta es el escalado.
        if (el.offsetHeight * k <= alto + 1) break;
      }
      el.dataset.escala = String(k);
    };
    ajustar();
    // Si la tipografía llega después, se vuelve a medir.
    void document.fonts?.ready.then(ajustar);
  }, [d, alto]);
  return (
    <div ref={ref} className="pr-flujo">
      {children}
    </div>
  );
}

/** Marco de una diapositiva: el fondo de la plantilla; lo absoluto (`fijos`) fuera del flujo, lo demás dentro. */
function Marco({ d, fondo, children, fijos, clase }: { d: Diapositiva; fondo: number; children: ReactNode; fijos?: ReactNode; clase?: string }) {
  const alto = clase === "pr-l2" ? 760 : clase === "pr-l3" ? 654 : 0;
  return (
    <section className={`pr-sl ${clase ?? ""}`} data-fondo={fondo} data-tipo={d.tipo} style={{ width: ANCHO, height: ALTO }}>
      <img className="pr-bg" src={fondoUrl(fondo)} alt="" draggable={false} />
      {fijos}
      {alto ? <Flujo alto={alto} d={d}>{children}</Flujo> : children}
      {d.parte && d.tipo !== "tabla" && <p className="pr-parte" data-a={9}>Parte {d.parte.n} de {d.parte.de}</p>}
    </section>
  );
}

/** El título de la banda azul (fondos 3 y 4), con el aviso de «parte n/de» de las tablas partidas. */
const Banda = ({ titulo, corta }: { titulo: string; corta: boolean }) => (
  <Ed r={["titulo"]} v={titulo} as="h2" className={`pr-band ${corta ? "pr-band--s" : ""}`} a={0} />
);

export const textoEstado = { ok: "Completadas", pr: "En proceso", pe: "Pendientes" };

/* ---------- Una por tipo ---------- */

function Portada({ d }: { d: Extract<Diapositiva, { tipo: "portada" }> }) {
  const cuerpo = cuerpoTitulo(d.titulo.length, [[28, 92], [48, 76]], 62);
  return (
    <Marco d={d} fondo={1}>
      <div className="pr-portada">
        {d.etiqueta && <Ed r={["etiqueta"]} v={d.etiqueta} as="p" className="pr-pill" a={0} />}
        <Ed r={["titulo"]} v={d.titulo} as="h1" className="pr-h1" style={{ fontSize: cuerpo }} a={1} />
        <Ed r={["subtitulo"]} v={d.subtitulo} as="p" className="pr-sub" a={2} />
      </div>
      <Pilo d={d} x={1500} y={250} w={300} />
    </Marco>
  );
}

function Agenda({ d }: { d: Extract<Diapositiva, { tipo: "agenda" }> }) {
  const n = d.items.length;
  const cuerpo = n <= 5 ? 36 : n === 6 ? 32 : 29;
  const hueco = n <= 4 ? 38 : n === 5 ? 30 : n === 6 ? 20 : 14;
  return (
    <Marco d={d} fondo={2} clase="pr-l2" fijos={<Pilo d={d} x={1500} y={300} w={260} />}>
      <p className="pr-eye" data-a={0}>Recorrido</p>
      <Ed r={["titulo"]} v={d.titulo} as="h2" className="pr-t" a={1} />
      <div className="pr-agenda" style={{ gap: hueco }}>
        {d.items.map((it, i) => (
          <div className="pr-ag" data-a={2 + i} key={i}>
            <p className="pr-num">{String(i + 1).padStart(2, "0")}</p>
            <div>
              <Ed r={["items", i, "titulo"]} v={it.titulo} as="h3" style={{ fontSize: cuerpo }} />
              {it.detalle && <Ed r={["items", i, "detalle"]} v={it.detalle} as="p" style={{ fontSize: Math.round(cuerpo * 0.72) }} />}
            </div>
          </div>
        ))}
      </div>
    </Marco>
  );
}

function Seccion({ d }: { d: Extract<Diapositiva, { tipo: "seccion" }> }) {
  const cuerpo = cuerpoTitulo(d.titulo.length, [[36, 104], [60, 84]], 68);
  return (
    <Marco d={d} fondo={5}>
      <div className="pr-seccion">
        {(d.kicker || d.numero) && <Ed r={["kicker"]} v={d.kicker ?? d.numero ?? ""} as="p" className="pr-kick" a={0} />}
        <Ed r={["titulo"]} v={d.titulo} as="h1" className="pr-h1 pr-h1--sec" style={{ fontSize: cuerpo }} a={1} />
        {d.bajada && <Ed r={["bajada"]} v={d.bajada} as="p" className="pr-baj" a={2} />}
      </div>
      <Pilo d={d} x={1400} y={300} w={340} />
    </Marco>
  );
}

function Tabla({ d }: { d: Extract<Diapositiva, { tipo: "tabla" }> }) {
  const corta = bandaCorta(d.titulo);
  const { cuerpo, relleno, anchos } = medidasTabla(d.columnas, d.filas, 1630, (d.intro ? 520 : 590) - (d.titular ? 90 : 0));
  const nota = [d.nota, d.parte ? `Parte ${d.parte.n} de ${d.parte.de}` : ""].filter(Boolean).join(" · ");
  return (
    <Marco d={d} fondo={corta ? 4 : 3} clase="pr-l3" fijos={<><Banda titulo={d.titulo} corta={corta} /><Pilo d={d} x={1560} y={64} w={150} /></>}>
      {d.titular && <Ed r={["titular"]} v={d.titular} as="h3" className="pr-titular" a={1} />}
      {d.intro && <Ed r={["intro"]} v={d.intro} as="p" className="pr-lead" a={1} />}
      <table className="pr-tab" data-a={2} style={{ fontSize: cuerpo }}>
        <thead>
          <tr>
            {d.columnas.map((c, i) => (
              <th key={i} style={{ width: `${anchos[i]}%`, padding: `${relleno}px 24px` }}>
                <Ed r={["columnas", i]} v={c} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {d.filas.map((f, i) => (
            <tr key={i}>
              {f.map((c, j) => (
                <td key={j} className={claseEstado(c) ? `pr-${claseEstado(c)}` : ""} style={{ padding: `${relleno}px 24px` }}>
                  <Ed r={["filas", i, j]} v={c} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {nota && (d.nota ? <Ed r={["nota"]} v={nota} as="p" className="pr-note" a={3} /> : <p className="pr-note" data-a={3}>{nota}</p>)}
    </Marco>
  );
}

function Tarjetas({ d }: { d: Extract<Diapositiva, { tipo: "tarjetas" }> }) {
  const corta = bandaCorta(d.titulo);
  const n = d.tarjetas.length;
  const ancho = (1630 - (n - 1) * 32) / n - 88;
  const conCifra = d.tarjetas.some((t) => t.cifra);
  // Una sola medida para todas las cifras (la menor), y dos líneas de título si alguna lo necesita: así las tarjetas se alinean.
  const cuerpoGrande = Math.min(...d.tarjetas.filter((t) => t.cifra).map((t) => cuerpoCifra(t.cifra!, ancho)), 104);
  const tituloLargo = d.tarjetas.some((t) => lineasDe(t.titulo.length, 38, ancho) > 1);
  return (
    <Marco d={d} fondo={corta ? 4 : 3} clase="pr-l3" fijos={<><Banda titulo={d.titulo} corta={corta} /><Pilo d={d} x={1560} y={64} w={150} /></>}>
      {d.titular && <Ed r={["titular"]} v={d.titular} as="h3" className="pr-titular" a={1} />}
      {d.intro && <Ed r={["intro"]} v={d.intro} as="p" className="pr-lead" a={1} />}
      <div className="pr-row">
        {d.tarjetas.map((t, i) => (
          <div className="pr-card" data-a={2 + i} key={i}>
            <Ed r={["tarjetas", i, "titulo"]} v={t.titulo} as="h3" style={tituloLargo && conCifra ? { minHeight: "2.4em" } : undefined} />
            {t.cifra && <Ed r={["tarjetas", i, "cifra"]} v={t.cifra} as="p" className="pr-big" style={{ fontSize: cuerpoGrande }} />}
            <Ed r={["tarjetas", i, "texto"]} v={t.texto} as="p" style={conCifra ? undefined : { fontSize: 32 }} />
            {t.pie && <Ed r={["tarjetas", i, "pie"]} v={t.pie} as="p" className="pr-ph" />}
          </div>
        ))}
      </div>
      {d.destacado && (
        <div className="pr-dest" data-a={2 + n}>
          <Ed r={["destacado", "etiqueta"]} v={d.destacado.etiqueta} as="p" />
          <Ed r={["destacado", "valor"]} v={d.destacado.valor} as="p" className="pr-dest__v" />
        </div>
      )}
    </Marco>
  );
}

function Cifras({ d }: { d: Extract<Diapositiva, { tipo: "cifras" }> }) {
  const corta = bandaCorta(d.titulo);
  const n = d.cifras.length;
  const ancho = (1630 - (n - 1) * 32) / n - 88;
  const cuerpoGrande = Math.min(...d.cifras.map((c) => cuerpoCifra(c.valor, ancho)));
  const etiquetaLarga = d.cifras.some((c) => lineasDe(c.etiqueta.length, 34, ancho) > 1);
  return (
    <Marco d={d} fondo={corta ? 4 : 3} clase="pr-l3" fijos={<><Banda titulo={d.titulo} corta={corta} /><Pilo d={d} x={1560} y={64} w={150} /></>}>
      {d.titular && <Ed r={["titular"]} v={d.titular} as="h3" className="pr-titular" a={1} />}
      {d.intro && <Ed r={["intro"]} v={d.intro} as="p" className="pr-lead" a={1} />}
      <div className="pr-row">
        {d.cifras.map((c, i) => (
          <div className="pr-card pr-card--cifra" data-a={2 + i} key={i}>
            <Ed r={["cifras", i, "valor"]} v={c.valor} as="p" className="pr-big" style={{ fontSize: cuerpoGrande }} />
            <Ed r={["cifras", i, "etiqueta"]} v={c.etiqueta} as="h3" style={etiquetaLarga ? { minHeight: "3.6em" } : undefined} />
            {c.detalle && <Ed r={["cifras", i, "detalle"]} v={c.detalle} as="p" />}
          </div>
        ))}
      </div>
      {d.nota && <Ed r={["nota"]} v={d.nota} as="p" className="pr-note" a={3 + n} />}
    </Marco>
  );
}

function Cumplimiento({ d }: { d: Extract<Diapositiva, { tipo: "cumplimiento" }> }) {
  const corta = bandaCorta(d.titulo);
  const total = filaTotal(d.filas);
  const filas = total ? [...d.filas, total] : d.filas;
  const resumen = d.resumen ?? [];
  const hueco = filas.length > 5 ? 18 : 30;
  return (
    <Marco d={d} fondo={corta ? 4 : 3} clase="pr-l3" fijos={<><Banda titulo={d.titulo} corta={corta} /><Pilo d={d} x={1560} y={64} w={150} /></>}>
      <div className="pr-split">
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="pr-eye" data-a={1}>Cumplimiento por dimensión</p>
          <div className="pr-gr" data-a={2} style={{ gap: hueco }} role="img" aria-label={`Cumplimiento: ${filas.map((f) => `${f.dimension}, ${f.completadas} completadas, ${f.en_proceso} en proceso, ${f.pendientes} pendientes`).join("; ")}`}>
            {filas.map((f, i) => {
              const b = partesBarra(f);
              const esTotal = total && i === filas.length - 1;
              return (
                <div className={`pr-gr-r ${esTotal ? "pr-gr-r--t" : ""}`} key={i}>
                  {esTotal ? <p className="pr-gr-n">{f.dimension}</p> : <Ed r={["filas", i, "dimension"]} v={f.dimension} as="p" className="pr-gr-n" />}
                  <div className="pr-gr-b">
                    {b.ok > 0 && <div className="pr-s-ok" style={{ flex: f.completadas }}><span>{f.completadas}</span></div>}
                    {b.pr > 0 && <div className="pr-s-pr" style={{ flex: f.en_proceso }}><span>{f.en_proceso}</span></div>}
                    {b.pe > 0 && <div className="pr-s-pe" style={{ flex: f.pendientes }}><span>{f.pendientes}</span></div>}
                    {b.total === 0 && <div className="pr-s-pe" style={{ flex: 1 }} />}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pr-lg" data-a={3}>
            <div><i className="pr-s-ok" /><p>{textoEstado.ok}</p></div>
            <div><i className="pr-s-pr" /><p>{textoEstado.pr}</p></div>
            <div><i className="pr-s-pe" /><p>{textoEstado.pe}</p></div>
          </div>
          {d.nota && <Ed r={["nota"]} v={d.nota} as="p" className="pr-note" a={4} />}
        </div>
        {resumen.length > 0 && (
          <div className="pr-minis">
            {resumen.map((r, i) => (
              <div className="pr-card pr-card--mini" data-a={3 + i} key={i}>
                <Ed r={["resumen", i, "valor"]} v={r.valor} as="p" className="pr-big" style={{ fontSize: cuerpoCifra(r.valor, 330, 68) }} />
                <Ed r={["resumen", i, "etiqueta"]} v={r.etiqueta} as="p" />
              </div>
            ))}
          </div>
        )}
      </div>
    </Marco>
  );
}

/* ---------- Gráfica: SVG propio, con el valor escrito en cada barra y una tabla de datos para lectores de pantalla ---------- */

const ANCHO_GRAFICA = 1630;
const TINTA = "#072b63";
const PISTA = "#e6eef9";
const AZUL = "#0a47a1";
const VERDE = "#12833a";

type SerieG = Extract<Diapositiva, { tipo: "grafica" }>["series"][number];

/** Barras horizontales (y barras de progreso frente a su meta): etiqueta a la izquierda, valor escrito al final de la barra. */
function BarrasSvg({ d, progreso }: { d: Extract<Diapositiva, { tipo: "grafica" }>; progreso: boolean }) {
  const n = d.series.length;
  const fila = Math.max(46, Math.min(72, Math.floor(500 / Math.max(n, 1))));
  const etiqueta = 480;
  const pista = ANCHO_GRAFICA - etiqueta - 360;
  const alto = n * fila;
  const tope = topeEscala(d.series);
  const barra = Math.round(fila * 0.52);
  return (
    <svg className="pr-svg" viewBox={`0 0 ${ANCHO_GRAFICA} ${alto}`} width={ANCHO_GRAFICA} height={alto} aria-hidden="true" focusable="false">
      {d.series.map((s: SerieG, i: number) => {
        const y = i * fila;
        const u = s.unidad ?? d.unidad;
        const frac = progreso ? fraccionProgreso(s, d.unidad, tope) : s.valor / tope;
        const largo = Math.max(s.valor > 0 ? 6 : 0, frac * pista);
        const lineas = partirEtiqueta(s.etiqueta, 30);
        const cy = y + fila / 2;
        const texto = progreso && s.meta !== undefined ? `${textoValor(s.valor, u)} de ${textoValor(s.meta, u)}` : `${textoValor(s.valor, u)}${!progreso && s.meta !== undefined ? ` · meta ${textoValor(s.meta, u)}` : ""}`;
        return (
          <g key={i} data-a={2 + i}>
            {lineas.map((l, k) => (
              <text key={k} x={0} y={cy + (k - (lineas.length - 1) / 2) * 30 + 9} fontSize={27} fontWeight={700} fill={TINTA}>{l}</text>
            ))}
            <rect x={etiqueta} y={cy - barra / 2} width={pista} height={barra} rx={barra / 2} fill={PISTA} />
            <rect x={etiqueta} y={cy - barra / 2} width={largo} height={barra} rx={barra / 2} fill={progreso && frac >= 1 ? VERDE : AZUL} />
            {!progreso && s.meta !== undefined && <rect x={etiqueta + Math.min(1, s.meta / tope) * pista - 2} y={cy - barra / 2 - 8} width={4} height={barra + 16} rx={2} fill={TINTA} />}
            <text x={etiqueta + (progreso ? pista : Math.max(largo, 0)) + 18} y={cy + 10} fontSize={28} fontWeight={800} fill={TINTA}>{texto}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Columnas verticales: el valor sobre cada columna y la etiqueta debajo. */
function ColumnasSvg({ d }: { d: Extract<Diapositiva, { tipo: "grafica" }> }) {
  const n = d.series.length;
  const alto = 500;
  const arriba = 56;
  const plano = 330;
  const base = arriba + plano;
  const ancho = ANCHO_GRAFICA / n;
  const columna = Math.min(150, ancho * 0.56);
  const tope = topeEscala(d.series);
  return (
    <svg className="pr-svg" viewBox={`0 0 ${ANCHO_GRAFICA} ${alto}`} width={ANCHO_GRAFICA} height={alto} aria-hidden="true" focusable="false">
      <line x1={0} y1={base} x2={ANCHO_GRAFICA} y2={base} stroke="#c9d6ea" strokeWidth={3} />
      {d.series.map((s: SerieG, i: number) => {
        const u = s.unidad ?? d.unidad;
        const cx = ancho * i + ancho / 2;
        const h = Math.max(s.valor > 0 ? 6 : 0, (s.valor / tope) * plano);
        const lineas = partirEtiqueta(s.etiqueta, Math.max(10, Math.floor(ancho / 14.5)), 3);
        return (
          <g key={i} data-a={2 + i}>
            <rect x={cx - columna / 2} y={base - h} width={columna} height={h} rx={10} fill={AZUL} />
            <text x={cx} y={base - h - 14} textAnchor="middle" fontSize={28} fontWeight={800} fill={TINTA}>{textoValor(s.valor, u)}</text>
            {s.meta !== undefined && <rect x={cx - columna / 2 - 12} y={base - (s.meta / tope) * plano - 2} width={columna + 24} height={4} rx={2} fill={TINTA} />}
            {lineas.map((l, k) => (
              <text key={k} x={cx} y={base + 34 + k * 28} textAnchor="middle" fontSize={24} fontWeight={600} fill={TINTA}>{l}</text>
            ))}
            {s.meta !== undefined && <text x={cx} y={base + 34 + lineas.length * 28} textAnchor="middle" fontSize={22} fontWeight={600} fill="#44556d">{`meta ${textoValor(s.meta, u)}`}</text>}
          </g>
        );
      })}
    </svg>
  );
}

/** Dona: las partes sobre un todo; la leyenda escribe cada parte con su valor (el color no es la única pista). */
function DonaSvg({ d }: { d: Extract<Diapositiva, { tipo: "grafica" }> }) {
  const n = d.series.length;
  const alto = 480;
  const r = 170;
  const grosor = 74;
  const cx = 250;
  const cy = alto / 2;
  const c = 2 * Math.PI * r;
  const arcos = arcosDona(d.series);
  const fila = Math.min(72, Math.floor(420 / n));
  const y0 = (alto - n * fila) / 2;
  return (
    <svg className="pr-svg" viewBox={`0 0 ${ANCHO_GRAFICA} ${alto}`} width={ANCHO_GRAFICA} height={alto} aria-hidden="true" focusable="false">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={PISTA} strokeWidth={grosor} />
      <g transform={`rotate(-90 ${cx} ${cy})`} data-a={2}>
        {arcos.map((a, i) => {
          if (a.fraccion <= 0) return null;
          const largo = a.fraccion * c;
          const hueco = arcos.filter((x) => x.fraccion > 0).length > 1 ? Math.min(5, largo * 0.2) : 0;
          return <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={COLORES_GRAFICA[i % COLORES_GRAFICA.length]} strokeWidth={grosor} strokeDasharray={`${Math.max(0.5, largo - hueco)} ${c}`} strokeDashoffset={-a.inicio * c} />;
        })}
      </g>
      {d.series.map((s: SerieG, i: number) => {
        const y = y0 + i * fila + fila / 2;
        const lineas = partirEtiqueta(s.etiqueta, 34);
        return (
          <g key={i} data-a={3 + i}>
            <rect x={560} y={y - 16} width={32} height={32} rx={8} fill={COLORES_GRAFICA[i % COLORES_GRAFICA.length]} />
            {lineas.map((l, k) => (
              <text key={k} x={614} y={y + (k - (lineas.length - 1) / 2) * 30 + 9} fontSize={28} fontWeight={600} fill={TINTA}>{l}</text>
            ))}
            <text x={1250} y={y + 10} fontSize={30} fontWeight={800} fill={TINTA}>{textoValor(s.valor, s.unidad ?? d.unidad)}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Grafica({ d }: { d: Extract<Diapositiva, { tipo: "grafica" }> }) {
  const corta = bandaCorta(d.titulo);
  const conMeta = d.series.some((s) => s.meta !== undefined);
  return (
    <Marco d={d} fondo={corta ? 4 : 3} clase="pr-l3" fijos={<><Banda titulo={d.titulo} corta={corta} /><Pilo d={d} x={1560} y={64} w={150} /></>}>
      {d.titular && <Ed r={["titular"]} v={d.titular} as="h3" className="pr-titular" a={1} />}
      {d.intro && <Ed r={["intro"]} v={d.intro} as="p" className="pr-lead" a={1} />}
      <figure className="pr-fig" role="group" aria-label={descripcionGrafica(d)} data-forma={d.forma}>
        {d.forma === "columnas" ? <ColumnasSvg d={d} /> : d.forma === "dona" ? <DonaSvg d={d} /> : <BarrasSvg d={d} progreso={d.forma === "progreso"} />}
        <table className="pr-sr">
          <caption>{d.titulo}</caption>
          <thead>
            <tr>
              <th scope="col">Dato</th>
              <th scope="col">Valor</th>
              {conMeta && <th scope="col">Meta</th>}
            </tr>
          </thead>
          <tbody>
            {d.series.map((s, i) => (
              <tr key={i}>
                <th scope="row">{s.etiqueta}</th>
                <td>{textoValor(s.valor, s.unidad ?? d.unidad)}</td>
                {conMeta && <td>{s.meta === undefined ? "" : textoValor(s.meta, s.unidad ?? d.unidad)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </figure>
      {d.nota && <Ed r={["nota"]} v={d.nota} as="p" className="pr-note" a={3 + d.series.length} />}
    </Marco>
  );
}

function Logros({ d }: { d: Extract<Diapositiva, { tipo: "logros" }> }) {
  const corta = bandaCorta(d.titulo);
  return (
    <Marco d={d} fondo={corta ? 4 : 3} clase="pr-l3" fijos={<><Banda titulo={d.titulo} corta={corta} /><Pilo d={d} x={1560} y={64} w={150} /></>}>
      {d.titular && <Ed r={["titular"]} v={d.titular} as="h3" className="pr-titular" a={1} />}
      {d.intro && <Ed r={["intro"]} v={d.intro} as="p" className="pr-lead" a={1} />}
      <div className="pr-row">
        {d.logros.map((l, i) => (
          <div className="pr-card" data-a={2 + i} key={i}>
            <p className="pr-num">{String(i + 1).padStart(2, "0")}</p>
            <Ed r={["logros", i, "titulo"]} v={l.titulo} as="h3" />
            <Ed r={["logros", i, "resultado"]} v={l.resultado} as="p" />
            {l.evidencia && <Ed r={["logros", i, "evidencia"]} v={l.evidencia} as="p" className="pr-ph" />}
          </div>
        ))}
      </div>
    </Marco>
  );
}

function Evidencias({ d }: { d: Extract<Diapositiva, { tipo: "evidencias" }> }) {
  const corta = bandaCorta(d.titulo);
  const hayTabla = d.anexos.length > 0;
  const hayLado = d.fuentes.length > 0 || (d.enlaces?.length ?? 0) > 0;
  const cuerpo = d.anexos.length > 5 ? 26 : 28;
  return (
    <Marco d={d} fondo={corta ? 4 : 3} clase="pr-l3" fijos={<><Banda titulo={d.titulo} corta={corta} /><Pilo d={d} x={1560} y={64} w={150} /></>}>
      <div className="pr-split" style={{ marginTop: 8 }}>
        {hayTabla && (
          <div style={{ flex: 3, minWidth: 0 }}>
            <p className="pr-eye" data-a={1}>Anexos del informe</p>
            <table className="pr-tab" data-a={2} style={{ fontSize: cuerpo }}>
              <thead>
                <tr>
                  <th style={{ width: "12%" }}>N.º</th>
                  <th style={{ width: "46%" }}>Documento</th>
                  <th style={{ width: "42%" }}>Descripción</th>
                </tr>
              </thead>
              <tbody>
                {d.anexos.map((a, i) => (
                  <tr key={i}>
                    <td><Ed r={["anexos", i, "n"]} v={a.n} /></td>
                    <td><Ed r={["anexos", i, "documento"]} v={a.documento} /></td>
                    <td>{a.descripcion ? <Ed r={["anexos", i, "descripcion"]} v={a.descripcion} /> : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {hayLado && (
          <div style={{ flex: 2, minWidth: 0 }}>
            <p className="pr-eye" data-a={3}>Fuentes de los datos</p>
            <div className="pr-card" data-a={4}>
              {d.fuentes.map((f, i) => (
                <Ed r={["fuentes", i]} v={f} as="p" key={i} />
              ))}
              {(d.enlaces ?? []).map((l, i) => (
                <p className="pr-enl" key={`e${i}`}>
                  <Ed r={["enlaces", i, "texto"]} v={l.texto} />
                  <span className="pr-url">{l.url}</span>
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    </Marco>
  );
}

function Texto({ d }: { d: Extract<Diapositiva, { tipo: "texto" }> }) {
  const ancho = d.animo ? 1130 : 1300;
  const lineas = (d.parrafos ?? []).reduce((a, p) => a + lineasDe(p.length, 32, ancho), 0) + (d.puntos ?? []).reduce((a, p) => a + lineasDe(p.length, 34, ancho - 60), 0);
  const cuerpo = lineas > 9 ? 28 : 32;
  return (
    <Marco d={d} fondo={2} clase="pr-l2" fijos={<Pilo d={d} x={1500} y={300} w={260} />}>
      {d.eyebrow && <Ed r={["eyebrow"]} v={d.eyebrow} as="p" className="pr-eye" a={0} />}
      <Ed r={["titulo"]} v={d.titulo} as="h2" className="pr-t" a={1} />
      <div className={`pr-texto ${d.animo ? "pr-texto--pilo" : ""}`} style={{ fontSize: cuerpo }}>
        {(d.parrafos ?? []).map((p, i) => (
          <Ed r={["parrafos", i]} v={p} as="p" className="pr-par" a={2 + i} key={`p${i}`} />
        ))}
        {(d.puntos ?? []).length > 0 && (
          <ul className="pr-pts" data-a={3}>
            {(d.puntos ?? []).map((p, i) => (
              <li key={i}>
                <Ed r={["puntos", i]} v={p} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Marco>
  );
}

function Cierre({ d }: { d: Extract<Diapositiva, { tipo: "cierre" }> }) {
  return (
    <Marco d={d} fondo={6}>
      <Ed r={["titulo"]} v={d.titulo} as="h1" className="pr-cierre" a={0} />
      {d.contacto && <Ed r={["contacto"]} v={d.contacto} as="p" className="pr-contacto" a={1} />}
    </Marco>
  );
}

const Titular = ({ d }: { d: { titular?: string } }) => (d.titular ? <Ed r={["titular"]} v={d.titular} as="h3" className="pr-titular" a={1} /> : null);

function Comparativo({ d }: { d: Extract<Diapositiva, { tipo: "comparativo" }> }) {
  const corta = bandaCorta(d.titulo);
  const w = anchosPareados(d.actual.valor, d.anterior.valor);
  return (
    <Marco d={d} fondo={corta ? 4 : 3} clase="pr-l3" fijos={<><Banda titulo={d.titulo} corta={corta} /><Pilo d={d} x={1560} y={64} w={150} /></>}>
      <Titular d={d} />
      <div className="pr-cmp">
        <div className="pr-cmp-g">
          <Ed r={["etiqueta"]} v={d.etiqueta} as="p" className="pr-cmp-cap" a={2} />
          {([["anterior", d.anterior, w.anterior, "pr-cmp-b--ant"], ["actual", d.actual, w.actual, "pr-cmp-b--act"]] as const).map(([k, x, ancho, cl], i) => (
            <div className="pr-cmp-f" data-a={3 + i} key={k}>
              <Ed r={[k, "periodo"]} v={x.periodo} as="span" className="pr-cmp-y" />
              <div className="pr-cmp-p">
                <div className={`pr-cmp-b ${cl}`} data-barra style={{ width: `${Math.max(2, ancho * 0.74)}%` }} />
                <span className="pr-cmp-v">{textoValor(x.valor, d.unidad)}</span>
              </div>
            </div>
          ))}
          {d.cambio && <Ed r={["cambio"]} v={d.cambio} as="p" className="pr-cmp-d" a={5} />}
        </div>
        {!!d.lectura?.length && (
          <div className="pr-cmp-l" data-a={6}>
            {d.lectura.map((t, i) => <Ed key={i} r={["lectura", i]} v={t} as="p" />)}
          </div>
        )}
      </div>
      {d.fuente && <Ed r={["fuente"]} v={d.fuente} as="p" className="pr-note" a={7} />}
    </Marco>
  );
}

function Pilar({ d }: { d: Extract<Diapositiva, { tipo: "pilar" }> }) {
  const corta = bandaCorta(d.titulo);
  const pct = porcentajeDe(d.avance);
  return (
    <Marco d={d} fondo={corta ? 4 : 3} clase="pr-l3" fijos={<><Banda titulo={d.titulo} corta={corta} /><Pilo d={d} x={1560} y={64} w={150} /></>}>
      <Titular d={d} />
      <div className="pr-pil">
        <div className="pr-pil-i" data-a={2}>
          <Ed r={["avance"]} v={d.avance} as="p" className="pr-pil-n" />
          <Ed r={["etiqueta_avance"]} v={d.etiqueta_avance ?? "Avance del pilar"} as="p" className="pr-pil-l" />
          {pct !== null && <div className="pr-pil-pista"><i data-barra style={{ width: `${pct}%` }} /></div>}
        </div>
        <div className="pr-pil-d">
          <p className="pr-pil-h" data-a={3}>Aporte de la unidad</p>
          <Ed r={["aporte"]} v={d.aporte} as="p" className="pr-just" a={4} />
          {!!d.filas?.length && (
            <div className="pr-pil-f" data-a={5}>
              {d.filas.map((f, i) => (
                <div key={i}>
                  <Ed r={["filas", i, "valor"]} v={f.valor} as="b" />
                  <Ed r={["filas", i, "texto"]} v={f.texto} as="span" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Marco>
  );
}

function Indicadores({ d }: { d: Extract<Diapositiva, { tipo: "indicadores" }> }) {
  const corta = bandaCorta(d.titulo);
  const nota = [d.nota, d.parte ? `Parte ${d.parte.n} de ${d.parte.de}` : ""].filter(Boolean).join(" · ");
  return (
    <Marco d={d} fondo={corta ? 4 : 3} clase="pr-l3" fijos={<><Banda titulo={d.titulo} corta={corta} /><Pilo d={d} x={1560} y={64} w={150} /></>}>
      <Titular d={d} />
      <table className="pr-tab pr-ind" data-a={2}>
        <colgroup><col style={{ width: "38%" }} /><col style={{ width: "13%" }} /><col style={{ width: "15%" }} /><col style={{ width: "14%" }} /><col style={{ width: "20%" }} /></colgroup>
        <thead>
          <tr><th>Indicador</th><th className="n">Año anterior</th><th className="n">Meta</th><th className="n">Resultado</th><th>Frente a la meta</th></tr>
        </thead>
        <tbody>
          {d.filas.map((f, i) => {
            const pct = porcentajeDe(f.frente);
            const tono = tonoEstado(f.estado);
            return (
              <tr key={i}>
                <td>
                  <Ed r={["filas", i, "nombre"]} v={f.nombre} as="b" />
                  {f.nota && <Ed r={["filas", i, "nota"]} v={f.nota} as="span" className="pr-ind-nota" />}
                </td>
                <td className="n">{f.anterior ?? "—"}</td>
                <td className="n">{f.meta ?? "—"}{f.meta && f.unidad ? <i className="pr-ind-u">{f.unidad}</i> : null}</td>
                <td className="n"><Ed r={["filas", i, "resultado"]} v={f.resultado} as="b" /></td>
                <td>
                  <div className="pr-ind-fr">
                    {pct !== null && <div className="pr-ind-pista"><i data-barra className={`pr-t-${tono || "sin"}`} style={{ width: `${pct}%` }} /></div>}
                    <span className={`pr-ind-e pr-t-${tono || "sin"}`}>{[f.frente, f.estado].filter(Boolean).join(" · ") || "—"}</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {nota && <Ed r={["nota"]} v={nota} as="p" className="pr-note" a={3} />}
    </Marco>
  );
}

function Distribucion({ d }: { d: Extract<Diapositiva, { tipo: "distribucion" }> }) {
  const corta = bandaCorta(d.titulo);
  const partes = partesDistribucion(d.categorias);
  return (
    <Marco d={d} fondo={corta ? 4 : 3} clase="pr-l3" fijos={<><Banda titulo={d.titulo} corta={corta} /><Pilo d={d} x={1560} y={64} w={150} /></>}>
      <Titular d={d} />
      <div className="pr-dis">
        {d.etiqueta && <Ed r={["etiqueta"]} v={d.etiqueta} as="p" className="pr-dis-cap" a={2} />}
        <div className="pr-dis-b" data-a={3}>
          {d.categorias.map((c, i) => (
            <div key={i} data-barra className={`pr-d-${c.tono}`} style={{ flex: `${Math.max(partes[i], 3)} 1 0` }} title={`${c.etiqueta}: ${c.valor}`}>{c.valor}</div>
          ))}
        </div>
        <div className="pr-dis-l" data-a={4}>
          {d.categorias.map((c, i) => <div key={i}><i className={`pr-d-${c.tono}`} /><Ed r={["categorias", i, "etiqueta"]} v={c.etiqueta} as="span" /></div>)}
        </div>
        {d.lectura && <Ed r={["lectura"]} v={d.lectura} as="p" className="pr-dis-lec" a={5} />}
      </div>
      {d.nota && <Ed r={["nota"]} v={d.nota} as="p" className="pr-note" a={6} />}
    </Marco>
  );
}

/** Una diapositiva, dibujada a 1920×1080. */
export function Lamina({ d, editable = false, onEditar }: { d: Diapositiva; editable?: boolean; onEditar?: (ruta: Ruta, valor: string) => void }) {
  const cuerpo = (() => {
    switch (d.tipo) {
      case "portada": return <Portada d={d} />;
      case "agenda": return <Agenda d={d} />;
      case "seccion": return <Seccion d={d} />;
      case "tabla": return <Tabla d={d} />;
      case "tarjetas": return <Tarjetas d={d} />;
      case "cifras": return <Cifras d={d} />;
      case "cumplimiento": return <Cumplimiento d={d} />;
      case "grafica": return <Grafica d={d} />;
      case "logros": return <Logros d={d} />;
      case "evidencias": return <Evidencias d={d} />;
      case "texto": return <Texto d={d} />;
      case "cierre": return <Cierre d={d} />;
      case "comparativo": return <Comparativo d={d} />;
      case "pilar": return <Pilar d={d} />;
      case "indicadores": return <Indicadores d={d} />;
      case "distribucion": return <Distribucion d={d} />;
    }
  })();
  return <ProveedorEdicion value={{ activa: editable, editar: onEditar }}>{cuerpo}</ProveedorEdicion>;
}

export { fondoDe };
