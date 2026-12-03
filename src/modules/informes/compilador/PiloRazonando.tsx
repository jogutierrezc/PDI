/* =============================================================================
   Compilar con Pilo · la espera mientras Pilo razona.

   Pilo puede tardar minutos (un análisis por archivo y luego la redacción), así que la
   pantalla no se queda quieta: una barra con un tramo por archivo y otro para la redacción
   final, Pilo avanzando sobre ella, el estado real arriba y, debajo, frases que rotan para
   que se vea que sigue trabajando. Cada segundo cuenta el tiempo.

   El avance es honesto: cada tramo se llena al terminar su archivo; dentro del tramo en
   curso Pilo avanza despacio hacia el final del tramo y se detiene antes (nunca marca
   «listo» antes de tiempo). Movimiento: GSAP, solo transform y opacity. Con «reducir
   movimiento» no hay vaivén ni desplazamiento: la barra y Pilo cambian de sitio sin animarse.
   ========================================================================== */

import { useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/** Frases de relleno que dicen lo que de verdad hace Pilo, con humor ligero. */
export const FRASES_PILO = [
  "Leyendo cada hoja, fila por fila, sin saltarse ninguna",
  "Subrayando cifras con el lápiz invisible de Pilo",
  "Comparando lo que dijo cada equipo",
  "Buscando números que no cuadren entre archivos",
  "Anotando de dónde viene cada dato para poder citarlo",
  "Pilo no inventa cifras: lo que falta queda como «sin dato»",
  "Ordenando las ideas: contexto, cifra, lectura y siguiente paso",
  "Los buenos informes se piensan dos veces. Pilo los piensa tres",
  "Revisando que cada logro tenga su evidencia",
  "Tomando aire antes del siguiente párrafo",
  "Con varios archivos tarda más: cada uno se analiza por separado",
];

export interface Avance {
  /** Cuántos archivos se analizan (0 si no hay fase por archivo). */
  total: number;
  /** Tramo en curso, desde 0; el último tramo es la redacción final. */
  actual: number;
  final: boolean;
}

/** Lee el avance de los pasos que manda el servidor: «Archivo 2 de 5 · …» y «Redacción final · …». */
export function avanceDe(pasos: string[]): Avance {
  let total = 0;
  let actual = 0;
  let final = false;
  for (const s of pasos) {
    const m = /^Archivo (\d+) de (\d+)/.exec(s);
    if (m) {
      actual = Number(m[1]) - 1;
      total = Number(m[2]);
    } else if (s.startsWith("Redacción final")) final = true;
  }
  return { total, actual: final ? total : actual, final };
}

const reloj = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** Cuánto del tramo en curso se da por avanzado como máximo mientras no llega su cierre. */
const TOPE_TRAMO = 0.9;
/** Segundos que tarda Pilo en acercarse al tope del tramo (más allá se queda esperando). */
const RECORRIDO_S = 150;

export function PiloRazonando({ imagen, pasos, palabras, partes }: { imagen: (mood: "piensa" | "piensa2") => string; pasos: string[]; palabras: number; partes: number }) {
  const raiz = useRef<HTMLDivElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  const pilo = useRef<HTMLDivElement>(null);
  const progreso = useRef({ v: 0 });
  const { total, actual, final } = useMemo(() => avanceDe(pasos), [pasos]);
  const tramos = total + 1;
  const estado = pasos[pasos.length - 1] ?? "Leyendo los datos organizados";

  const [segundos, setSegundos] = useState(0);
  const [frase, setFrase] = useState(0);
  const [cara, setCara] = useState<"piensa" | "piensa2">("piensa");

  useEffect(() => {
    const t = window.setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    const t = window.setInterval(() => setFrase((f) => (f + 1) % FRASES_PILO.length), 5200);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    const t = window.setInterval(() => setCara((c) => (c === "piensa" ? "piensa2" : "piensa")), 6400);
    return () => window.clearInterval(t);
  }, []);

  // Entrada: la tarjeta sube un poco y aparece; el vaivén de Pilo dura mientras está en escena.
  useGSAP(
    () => {
      const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reducir) return;
      gsap.from(".cp-rz__in", { opacity: 0, y: 8, duration: 0.32, ease: "power3.out", stagger: 0.06 });
      gsap.to(".cp-rz__pilo-in", { y: -5, rotation: 2.5, duration: 1.25, ease: "sine.inOut", yoyo: true, repeat: -1 });
      gsap.to(".cp-rz__sombra", { scaleX: 0.82, opacity: 0.5, duration: 1.25, ease: "sine.inOut", yoyo: true, repeat: -1 });
    },
    { scope: raiz },
  );

  // Avance: al cambiar de tramo, Pilo salta al inicio del nuevo tramo y luego se acerca despacio a su tope.
  useGSAP(
    () => {
      const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const mover = () => {
        const ancho = pista.current?.querySelector<HTMLElement>(".cp-rz__riel")?.clientWidth ?? 0;
        const pct = Math.min(1, progreso.current.v / tramos);
        if (pilo.current) gsap.set(pilo.current, { x: pct * ancho });
        if (pista.current) gsap.set(pista.current.querySelector(".cp-rz__lleno"), { scaleX: pct });
      };
      gsap.killTweensOf(progreso.current);
      const inicio = actual;
      if (reducir) {
        progreso.current.v = inicio + TOPE_TRAMO / 2;
        mover();
        return;
      }
      gsap.to(progreso.current, { v: inicio, duration: 0.6, ease: "power3.out", onUpdate: mover }); // el cierre del tramo anterior
      gsap.to(progreso.current, { v: inicio + TOPE_TRAMO, duration: RECORRIDO_S, ease: "power2.out", delay: 0.6, onUpdate: mover });
      const alCambiar = () => mover();
      window.addEventListener("resize", alCambiar);
      return () => window.removeEventListener("resize", alCambiar);
    },
    { scope: raiz, dependencies: [actual, tramos], revertOnUpdate: false },
  );

  const hechos = actual;
  return (
    <div ref={raiz} className="cp-rz" role="status" aria-live="polite">
      <div className="cp-rz__in cp-rz__head">
        <div className="cp-rz__pilo" ref={pilo} aria-hidden="true">
          <div className="cp-rz__pilo-in">
            <img key={cara} src={imagen(cara)} alt="" width={72} height={72} />
          </div>
          <span className="cp-rz__sombra" />
        </div>
      </div>

      <div className="cp-rz__in cp-rz__pista" ref={pista} role="progressbar" aria-label="Avance de Pilo" aria-valuemin={0} aria-valuemax={tramos} aria-valuenow={hechos} aria-valuetext={final ? "Redacción final" : total ? `Archivo ${actual + 1} de ${total}` : "Razonando"}>
        <div className="cp-rz__riel">
          <div className="cp-rz__lleno" />
          <div className="cp-rz__brillo" />
        </div>
        <ol className="cp-rz__marcas" aria-hidden="true">
          {Array.from({ length: tramos }, (_, i) => (
            <li key={i} data-estado={i < hechos ? "hecho" : i === hechos ? "curso" : "falta"}>
              <i />
              <span>{i === tramos - 1 ? "Redacción" : `Archivo ${i + 1}`}</span>
            </li>
          ))}
        </ol>
      </div>

      <p className="cp-rz__in cp-rz__estado">
        <b>Pilo está razonando…</b>
        <span>{estado}</span>
      </p>
      <p className="cp-rz__in cp-rz__frase" aria-hidden="true">
        <span key={frase}>{FRASES_PILO[frase]}</span>
      </p>
      <p className="cp-rz__in cp-rz__pie">
        <span className="cp-rz__reloj">{reloj(segundos)}</span>
        <span>{palabras ? `${palabras} palabras · parte ${partes || 1}` : "pensando antes de escribir"}</span>
        <span>No cierre esta ventana</span>
      </p>
    </div>
  );
}
