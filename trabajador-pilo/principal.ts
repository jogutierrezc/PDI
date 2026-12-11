/* =============================================================================
   Trabajador de Pilo · el proceso que queda corriendo en la Mac (launchd).

   Cada pocos segundos pregunta a la base si hay una tarea, la ejecuta con el
   Ollama local y guarda el resultado. Solo hace conexiones de salida.
   Se instala con: bash supabase/instalar-compilador-en-mac.sh
   Configuración: ~/.pilo-trabajador/config.json  { url, anonKey, secreto, ollama?, modelo? }
   ========================================================================== */

import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { atender, type Base, type Llamar, type Tarea } from "./ejecutar.ts";
import { llamarOllama } from "./ollama.ts";

const cfg = JSON.parse(readFileSync(join(homedir(), ".pilo-trabajador", "config.json"), "utf8")) as {
  url: string;
  anonKey: string;
  secreto: string;
  ollama?: string;
  modelo?: string;
};

async function rpc<T>(nombre: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${cfg.url}/rest/v1/rpc/${nombre}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}` },
    body: JSON.stringify({ p_secreto: cfg.secreto, ...args }),
    signal: AbortSignal.timeout(30_000),
  });
  const cuerpo = await r.text();
  if (!r.ok) throw new Error(`${nombre}: ${r.status} ${cuerpo.slice(0, 200)}`);
  return (cuerpo ? JSON.parse(cuerpo) : null) as T;
}

const base: Base = {
  tomar: () => rpc<Tarea | null>("pilo_trabajador_tomar", {}),
  avance: (id, pasos, pensamiento, n, palabras) =>
    rpc<boolean>("pilo_trabajador_avance", { p_id: id, p_pasos: pasos, p_pensamiento: pensamiento, p_pensamiento_n: n, p_palabras: palabras }),
  terminar: (id, resultado, error) => rpc<void>("pilo_trabajador_terminar", { p_id: id, p_resultado: resultado, p_error: error }),
};

const llamar: Llamar = (mensajes, o) => llamarOllama({ base: cfg.ollama ?? "http://127.0.0.1:11434", modelo: cfg.modelo ?? "pilo-astra:1.0", mensajes, ...o });

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));
const anotar = (t: string) => console.log(`${new Date().toISOString()} ${t}`);

anotar("Trabajador de Pilo en marcha.");
let ultimoError = "";
for (;;) {
  try {
    const t = await base.tomar();
    ultimoError = "";
    if (!t) {
      await dormir(4000);
      continue;
    }
    anotar(`Tarea ${t.id} (${t.tipo})`);
    const t0 = Date.now();
    await atender(t, base, llamar);
    anotar(`Tarea ${t.id} terminada en ${Math.round((Date.now() - t0) / 1000)} s`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg !== ultimoError) anotar(`Error: ${msg}`);
    ultimoError = msg;
    await dormir(15_000);
  }
}
