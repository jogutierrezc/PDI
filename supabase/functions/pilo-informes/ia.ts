/* =============================================================================
   Las llamadas al proveedor de IA (el mismo de pilo-rankingsod: proveedor.ts).
   No se empieza otra llamada pasados 50 s; tope de 95 s por llamada. Un 429
   espera hasta 3 s y reintenta una vez; 401/403, 5xx o un segundo 429 detienen
   con un mensaje claro. La clave nunca sale de aquí.
   ========================================================================== */

import { foldSystem, roleRejected } from "../noticias-pilo/logica.ts";
import { esperaTras429, type DestinoIA } from "../pilo-rankingsod/proveedor.ts";
import { mensajesReintento, type Lectura, type Mensaje } from "./redaccion.ts";
import { ErrorAstra, llamarAstra } from "../pilo-presentaciones/astra.ts";

/** Modelos que razonan antes de responder (por el nombre del modelo). */
export const RAZONA = /astra|reason|think|deepseek-r|qwq|qwen3|gpt-oss|magistral/i;

export const PRESUPUESTO_MS = 50_000;
export const TOPE_LLAMADA_MS = 130_000;
/** Astra: espera de SILENCIO entre fragmentos (se reinicia con cada uno) y techo total de la llamada. */
export const SILENCIO_ASTRA_MS = 60_000;
const FIN_MS = 180_000;

/** El proveedor falló: se detiene todo y se dice por qué. */
export class AltoProveedor extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function detalle(r: Response): Promise<string> {
  try {
    const t = await r.text();
    if (/^\s*</.test(t)) return "respondió una página web, no la API";
    try {
      const d = JSON.parse(t);
      return String(d?.message ?? d?.error?.message ?? d?.error ?? d?.detail ?? t).slice(0, 200);
    } catch {
      return t.slice(0, 200);
    }
  } catch {
    return "";
  }
}

/** `simple`: modelo sin razonamiento por el puente (qwen): siempre en streaming (el puente corta a ~100 s sin bytes) y sin `reasoning_effort`. */
export function crearIA(destino: DestinoIA, plegar: boolean, simple = false) {
  const inicio = Date.now();
  let llamadas = 0;
  const hayTiempo = () => Date.now() - inicio < PRESUPUESTO_MS;

  const enviar = async (cuerpo: Record<string, unknown>): Promise<Response> => {
    const init = (): RequestInit => ({
      method: "POST",
      headers: { Authorization: `Bearer ${destino.clave}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(Math.max(10_000, Math.min(TOPE_LLAMADA_MS, FIN_MS - (Date.now() - inicio)))),
      body: JSON.stringify(cuerpo),
    });
    llamadas++;
    const primera = await fetch(destino.url, init());
    if (primera.status !== 429) return primera;
    const espera = esperaTras429(primera.headers.get("retry-after"));
    await primera.body?.cancel();
    await dormir(espera);
    return fetch(destino.url, init());
  };

  const llamar = async (mensajes: Mensaje[], maxTokens: number): Promise<string> => {
    // Un modelo que razona (p. ej. pilo-astra, local) gasta el tope pensando y deja el contenido vacío (finish=length):
    // a esos no se les pone tope de tokens. Sí se les pide poco razonamiento (no es un límite de tokens): redactar una
    // sección no necesita pensar mucho y así termina dentro del tiempo de la llamada.
    const razona = RAZONA.test(destino.model) && !simple;
    const cuerpo = (doblar: boolean) => ({
      model: destino.model,
      messages: doblar ? foldSystem(mensajes) : mensajes,
      temperature: 0.3,
      ...(razona ? {} : { max_tokens: maxTokens }),
      ...(destino.json ? { response_format: { type: "json_object" } } : {}),
    });
    // Astra (y los modelos que razonan): el mismo camino del compilador (pilo-presentaciones/astra.ts): streaming, espera por
    // silencio (no un tope total), sin tope de tokens y con poco razonamiento. Sin streaming el proxy corta a los ~100 s (524).
    if (razona || simple) {
      const pedir = (msgs: Mensaje[], effort: "low" | "none") =>
        llamarAstra({
          dest: { url: destino.url, model: destino.model, key: destino.clave },
          mensajes: msgs,
          effort,
          sinRazonamiento: simple,
          maxTokens: 0,
          esperaMs: SILENCIO_ASTRA_MS,
          techoMs: Math.max(30_000, FIN_MS - (Date.now() - inicio)),
          // Si piensa tanto sin escribir, es que está en bucle: se corta y se reintenta (como el compilador).
          pensamientoMaxChars: effort === "none" ? 4_000 : 12_000,
        });
      try {
        let a;
        try {
          a = await pedir(mensajes, "low");
        } catch (e) {
          if (!(e instanceof ErrorAstra) || e.code !== "bucle") throw e;
          // Se quedó repitiendo su razonamiento: un reintento sin razonamiento y con una nota de brevedad.
          console.log(`[pilo-informes] razonamiento en bucle en ${destino.model}: reintento sin razonamiento`);
          const ult = mensajes.length - 1;
          const breve = mensajes.map((m, i) => (i === ult ? { ...m, content: `${m.content}\n\nNo razones ni repitas las reglas: escribe de inmediato el JSON con el texto de la sección.` } : m));
          a = await pedir(breve, "none");
        }
        llamadas++;
        if (a.texto.trim()) return a.texto;
        console.log(`[pilo-informes] respuesta vacía de ${destino.proveedor}/${destino.model}: finish=${a.finish || "?"} razonamiento=${a.pensamiento.length} caracteres`);
        return a.pensamiento.includes("{") ? a.pensamiento : "";
      } catch (e) {
        if (e instanceof ErrorAstra) {
          if (e.code === "tiempo") throw new AltoProveedor("El proveedor de IA tardó demasiado en responder. Intenta de nuevo.", "proveedor", 502);
          if (e.code === "clave") throw new AltoProveedor(`El proveedor rechazó la clave: la administración debe revisarla en Mr. Pilo con IA › Conexión.`, "clave", 502);
          if (e.code === "limite_proveedor") throw new AltoProveedor("El proveedor limitó los pedidos (429): espera un minuto y sigue.", "limite_proveedor", 429);
          throw new AltoProveedor(e.message, "proveedor", e.status);
        }
        throw new AltoProveedor("No se pudo llegar al proveedor de IA.", "proveedor", 502);
      }
    }
    let r: Response;
    try {
      r = await enviar(cuerpo(plegar));
      if (!r.ok && !plegar && (r.status === 400 || r.status === 422) && roleRejected(r.status, await detalle(r.clone()))) {
        await r.body?.cancel();
        r = await enviar(cuerpo(true));
      }
    } catch (e) {
      const tiempo = e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError");
      throw new AltoProveedor(tiempo ? "El proveedor de IA tardó demasiado en responder. Intenta de nuevo." : "No se pudo llegar al proveedor de IA.", "proveedor", 502);
    }
    if (!r.ok) {
      const d = await detalle(r);
      if (r.status === 429) throw new AltoProveedor("El proveedor limitó los pedidos (429) aun después de esperar: espera un minuto y sigue.", "limite_proveedor", 429);
      if (r.status === 401 || r.status === 403) throw new AltoProveedor(`El proveedor rechazó la clave (${r.status}): la administración debe revisarla en Mr. Pilo con IA › Conexión.`, "clave", 502);
      throw new AltoProveedor(`El proveedor respondió ${r.status}${d ? `: ${d}` : ""}.`, "proveedor", 502);
    }
    try {
      const j = await r.json();
      const eleccion = j?.choices?.[0];
      const m = eleccion?.message ?? {};
      // Algunos proveedores compatibles devuelven el contenido en partes ([{ type: "text", text }]).
      const contenido = Array.isArray(m.content) ? m.content.map((x: { text?: unknown }) => String(x?.text ?? "")).join("") : String(m.content ?? "");
      if (contenido.trim()) return contenido;
      // Un modelo que razona puede dejar el contenido vacío y el texto en su razonamiento (o gastar todo el tope pensando).
      const razonado = String(m.reasoning_content ?? m.reasoning ?? "");
      console.log(`[pilo-informes] respuesta vacía de ${destino.proveedor}/${destino.model}: finish=${eleccion?.finish_reason ?? "?"} razonamiento=${razonado.length} caracteres`);
      return razonado.includes("{") ? razonado : "";
    } catch {
      return "";
    }
  };

  /** Una llamada, su lectura y, si no pasa, un reintento con el error (si hay tiempo). */
  const llamarVerificado = async <T>(mensajes: Mensaje[], maxTokens: number, leer: (crudo: string) => Lectura<T>): Promise<Lectura<T>> => {
    const crudo = await llamar(mensajes, maxTokens);
    const primera = leer(crudo);
    if (primera.ok) return primera;
    if (!hayTiempo()) return { ok: false, error: `${primera.error} No hubo tiempo de reintentar.` };
    const segunda = leer(await llamar(mensajesReintento(mensajes, crudo, primera.error), maxTokens));
    return segunda.ok ? segunda : { ok: false, error: segunda.error };
  };

  return { llamarVerificado, inicio, llamadas: () => llamadas };
}
