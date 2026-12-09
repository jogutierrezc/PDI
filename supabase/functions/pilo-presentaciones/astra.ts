/* =============================================================================
   Pilo presentaciones · la llamada a Pilo Astra 1.0.

   Misma forma que pilo-ia (chat de OpenAI con `reasoning_effort`, SSE con
   `delta.content` y `delta.reasoning_content` o `reasoning`), con su propio
   lector porque pilo-ia/index.ts arranca un servidor al cargarse. Si el
   proveedor ignora `stream` y manda el JSON entero, también sirve. El
   razonamiento llega aparte y se entrega tal cual (en inglés); nunca entra en
   la respuesta. `fetchFn` se inyecta para las pruebas.
   ========================================================================== */

import type { Mensaje } from "./prompt.ts";

export interface DestinoAstra {
  url: string;
  model: string;
  key: string;
}

export type CodigoAstra = "proveedor" | "tiempo" | "cancelado" | "limite_proveedor" | "clave" | "vacio" | "bucle";

export class ErrorAstra extends Error {
  constructor(message: string, readonly code: CodigoAstra, readonly status = 502) {
    super(message);
  }
}

export interface OpcionesLlamada {
  dest: DestinoAstra;
  mensajes: Mensaje[];
  effort: "low" | "medium" | "high" | "none";
  maxTokens: number;
  esperaMs: number;
  signal?: AbortSignal;
  onThinking?: (texto: string) => void;
  fetchFn?: typeof fetch;
  /** Techo total de ESTA llamada en ms (por defecto TECHO_TOTAL_MS). */
  techoMs?: number;
  /** Si el razonamiento pasa de tantos caracteres sin haber escrito texto, se corta como «bucle». 0 = sin tope. */
  pensamientoMaxChars?: number;
  /** Modelo simple (sin razonamiento): no se manda `reasoning_effort`, que un proveedor como Mistral no conoce. */
  sinRazonamiento?: boolean;
}

export interface RespuestaAstra {
  texto: string;
  pensamiento: string;
  finish: string;
}

const PENSAMIENTO_MAX = 40_000;

/**
 * ¿El razonamiento se quedó repitiendo lo mismo? Un modelo en bucle escribe una y otra vez el mismo trozo
 * (p. ej. «único - word.») sin llegar nunca al texto. Si el final de la cola aparece varias veces dentro de
 * la propia cola, es un bucle; el razonamiento legítimo no repite 160 caracteres iguales cuatro veces.
 */
export function enBucle(cola: string): boolean {
  if (cola.length < 1200) return false;
  const fin = cola.slice(-160);
  let veces = 0;
  for (let i = cola.indexOf(fin); i >= 0 && veces < 4; i = cola.indexOf(fin, i + 1)) veces++;
  return veces >= 4;
}

const pieza = (v: unknown): string =>
  typeof v === "string" ? v : Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : String((x as { text?: unknown })?.text ?? ""))).join("") : "";

/** Un objeto de chat (trozo `delta` o respuesta entera `message`) a texto, razonamiento y fin. */
function leerTrozo(json: unknown): { texto: string; pensamiento: string; finish: string; error: string } | null {
  if (!json || typeof json !== "object") return null;
  const j = json as Record<string, unknown>;
  if (j.error) {
    const e = j.error as { message?: unknown };
    return { texto: "", pensamiento: "", finish: "", error: String(e?.message ?? (typeof j.error === "string" ? j.error : JSON.stringify(j.error))).slice(0, 240) };
  }
  const choice = (Array.isArray(j.choices) ? j.choices[0] : null) as { delta?: Record<string, unknown>; message?: Record<string, unknown>; finish_reason?: unknown } | null;
  if (!choice) return null;
  const parte = choice.delta ?? choice.message ?? {};
  return {
    texto: pieza(parte.content),
    pensamiento: pieza(parte.reasoning_content) || pieza(parte.reasoning),
    finish: typeof choice.finish_reason === "string" ? choice.finish_reason : "",
    error: "",
  };
}

/** Sin el rol `system` (un proveedor que no lo acepta): la persona va dentro del primer mensaje del usuario. */
export function plegarSistema(m: Mensaje[]): Mensaje[] {
  const sistema = m.filter((x) => x.role === "system").map((x) => x.content).join("\n\n");
  const resto = m.filter((x) => x.role !== "system");
  const i = resto.findIndex((x) => x.role === "user");
  if (!sistema) return resto;
  if (i < 0) return [{ role: "user", content: sistema }, ...resto];
  return resto.map((x, k) => (k === i ? { ...x, content: `${sistema}\n\n---\n\n${x.content}` } : x));
}

const rolRechazado = (status: number, detalle: string) => (status === 400 || status === 422) && /\bsystem\b|\broles?\b|developer instruction|must alternate/i.test(detalle);

/** Lo que el modelo escribió entre <think>…</think> es razonamiento, no respuesta. */
export function separarPensamiento(crudo: string): { texto: string; pensamiento: string } {
  let pensamiento = "";
  const texto = crudo.replace(/<(think|thinking)>([\s\S]*?)<\/\1>/gi, (_m, _t, dentro: string) => {
    pensamiento += dentro;
    return "";
  });
  const abierto = texto.search(/<(think|thinking)>/i);
  return abierto >= 0 ? { texto: texto.slice(0, abierto), pensamiento: pensamiento + texto.slice(abierto).replace(/<\/?(think|thinking)>/gi, "") } : { texto, pensamiento };
}

/** Techo total de una llamada, llegue lo que llegue (la función de borde no vive más). */
const TECHO_TOTAL_MS = 540_000;

export async function llamarAstra(o: OpcionesLlamada): Promise<RespuestaAstra> {
  const f = o.fetchFn ?? fetch;
  const control = new AbortController();
  let venció = false;
  // La espera es de SILENCIO: se reinicia con cada fragmento (razonamiento o texto) que llega.
  // Un techo total evita que una generación sin fin ocupe la función para siempre.
  const silencioMs = Math.max(1000, o.esperaMs);
  const venceYa = () => {
    venció = true;
    control.abort();
  };
  let reloj = setTimeout(venceYa, silencioMs);
  const techo = setTimeout(venceYa, Math.max(1000, o.techoMs ?? TECHO_TOTAL_MS));
  let bucle = false;
  const reiniciar = () => {
    clearTimeout(reloj);
    reloj = setTimeout(venceYa, silencioMs);
  };
  const cancelar = () => control.abort();
  if (o.signal?.aborted) cancelar();
  o.signal?.addEventListener("abort", cancelar, { once: true });

  const enviar = (mensajes: Mensaje[]) =>
    f(o.dest.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${o.dest.key}`, "Content-Type": "application/json" },
      signal: control.signal,
      body: JSON.stringify({ model: o.dest.model, messages: mensajes, temperature: 0.3, max_tokens: o.maxTokens > 0 ? o.maxTokens : undefined, stream: true, ...(o.sinRazonamiento ? (/qwen3/i.test(o.dest.model) ? { chat_template_kwargs: { enable_thinking: false } } : {}) : { reasoning_effort: o.effort }) }),
    });

  try {
    let r = await enviar(o.mensajes);
    // 524/522/523/504: Cloudflare (o el borde) se cansó de esperar la PRIMERA respuesta del servidor local, que seguía leyendo
    // el pedido. El servidor local suele conservar lo ya leído, así que un reintento llega mucho más rápido. Hasta 2 reintentos.
    for (let intento = 0; intento < 2 && [504, 522, 523, 524].includes(r.status); intento++) {
      await r.body?.cancel().catch(() => {});
      console.log(`[astra] ${r.status} del borde: reintento ${intento + 1}`);
      r = await enviar(o.mensajes);
    }
    if (!r.ok && (r.status === 400 || r.status === 422) && o.mensajes.some((m) => m.role === "system")) {
      const detalle = await r.clone().text().catch(() => "");
      if (rolRechazado(r.status, detalle)) {
        await r.body?.cancel().catch(() => {});
        r = await enviar(plegarSistema(o.mensajes));
      }
    }
    if (!r.ok) {
      const detalle = (await r.text().catch(() => "")).slice(0, 200);
      if (r.status === 429) throw new ErrorAstra("Astra limitó los pedidos (429): espere un minuto y vuelva a intentar.", "limite_proveedor", 429);
      if (r.status === 401 || r.status === 403) throw new ErrorAstra(`Astra rechazó la clave (${r.status}): la administración debe revisarla en Pilo Work.`, "clave", 502);
      if ([504, 522, 523, 524].includes(r.status)) throw new ErrorAstra(`Astra no alcanzó a responder a tiempo (${r.status}): el servidor local está ocupado o apagado. Revise que esté encendido y sin otra tarea larga, y vuelva a intentar; si es una sección muy larga, compile primero con menos contenido.`, "proveedor", 502);
      throw new ErrorAstra(`Astra respondió ${r.status}${detalle && !/^\s*<(!doctype|html)/i.test(detalle) ? `: ${detalle}` : ""}.`, "proveedor", 502);
    }

    let texto = "";
    let pensamiento = "";
    let finish = "";
    let error = "";
    let eventos = 0;
    let crudo = "";
    let pensTotal = 0;
    let cola = "";
    const decoder = new TextDecoder();
    let resto = "";
    const lector = r.body?.getReader();
    const linea = (l: string) => {
      const m = /^data:\s?(.*)$/.exec(l.trim());
      if (!m) return;
      const dato = m[1].trim();
      if (!dato || dato === "[DONE]") return;
      let json: unknown;
      try {
        json = JSON.parse(dato);
      } catch {
        return;
      }
      const t = leerTrozo(json);
      if (!t) return;
      eventos++;
      if (t.error) error = t.error;
      if (t.finish) finish = t.finish;
      texto += t.texto;
      if (t.pensamiento && pensamiento.length < PENSAMIENTO_MAX) {
        pensamiento += t.pensamiento;
        o.onThinking?.(t.pensamiento);
      }
      if (t.pensamiento && !texto && !bucle) {
        pensTotal += t.pensamiento.length;
        cola = (cola + t.pensamiento).slice(-4000);
        const pasado = o.pensamientoMaxChars && o.pensamientoMaxChars > 0 && pensTotal > o.pensamientoMaxChars;
        if (pasado || (pensTotal % 7 < t.pensamiento.length + 7 && enBucle(cola))) {
          bucle = true;
          control.abort();
        }
      }
    };
    while (lector) {
      const { value, done } = await lector.read();
      if (done) break;
      reiniciar();
      const s = decoder.decode(value, { stream: true });
      if (crudo.length < 600_000) crudo += s;
      resto += s;
      const partes = resto.split(/\r?\n/);
      resto = partes.pop() ?? "";
      for (const l of partes) linea(l);
    }
    if (resto) linea(resto);
    if (!eventos) {
      // El proveedor no hizo streaming: el cuerpo es un JSON entero.
      try {
        const t = leerTrozo(JSON.parse(crudo));
        if (t) {
          texto = t.texto;
          pensamiento = t.pensamiento.slice(0, PENSAMIENTO_MAX);
          finish = t.finish;
          error = t.error;
          if (pensamiento) o.onThinking?.(pensamiento);
        }
      } catch {
        /* cuerpo ilegible: se informa abajo */
      }
    }
    const sep = separarPensamiento(texto);
    if (sep.pensamiento && !pensamiento) {
      pensamiento = sep.pensamiento.slice(0, PENSAMIENTO_MAX);
      o.onThinking?.(pensamiento);
    }
    texto = sep.texto.trim();
    if (!texto) {
      if (error) throw new ErrorAstra(`Astra respondió con un error: ${error}`, "proveedor", 502);
      throw new ErrorAstra(`Astra no devolvió texto (finish_reason=${finish || "?"}${pensamiento ? "; solo llegó razonamiento: suba el tope de tokens en Pilo Work" : ""}).`, "vacio", 502);
    }
    return { texto, pensamiento, finish };
  } catch (e) {
    if (e instanceof ErrorAstra) throw e;
    if (bucle) throw new ErrorAstra("Astra se quedó repitiendo su razonamiento sin llegar a escribir el texto.", "bucle", 502);
    if (venció) throw new ErrorAstra("Astra tardó más de lo que se puede esperar. Pruebe con menos duración o inténtelo de nuevo.", "tiempo", 504);
    if (o.signal?.aborted || control.signal.aborted) throw new ErrorAstra("Se canceló la presentación.", "cancelado", 499);
    // Falló la conexión (no una respuesta HTTP): DNS, TLS, puente caído o corte a mitad del stream.
    const causa = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    let host = "?";
    try { host = new URL(o.dest.url).host; } catch { /* dirección inválida */ }
    console.error(`[pilo-presentaciones] no se pudo llegar a Astra (${host}): ${causa}`);
    throw new ErrorAstra(`No se pudo llegar a Astra (${causa.slice(0, 160)}). Revise que el servidor de Astra esté encendido y que la dirección de Pilo Work sea alcanzable desde el servidor.`, "proveedor", 502);
  } finally {
    clearTimeout(reloj);
    clearTimeout(techo);
    o.signal?.removeEventListener("abort", cancelar);
  }
}
