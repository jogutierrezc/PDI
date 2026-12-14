/* =============================================================================
   Mr. Pilo · términos y política de uso · el texto, en un solo sitio.

   De aquí leen la aceptación de la app («Antes de empezar»), el paso de
   términos del registro y la página pública de la política. No hay otro
   texto: quien cambie una regla o una sección la cambia aquí, y sube
   POLICY_VERSION para que la app vuelva a pedir la aceptación.

   El texto es el del diseño aprobado por el dueño (docs/pilo-privacidad),
   adaptado de la política institucional REG-PI-001-UDES, y dice solo lo que
   Pilo cumple de verdad: no se le agregan promesas. Antes de publicarse lo
   revisan jurídica y el responsable de protección de datos de la universidad.

   Marcas del texto: **negrita**, {canal} (el canal de protección de datos) y
   [[lo que falta por definir]].

   Puro: se prueba en node.
   ========================================================================== */

/** La versión de la política. Al cambiar el texto, súbala: la app vuelve a pedir la aceptación. */
export const POLICY_VERSION = "3";

/** La fecha de esta versión, como se le muestra a la persona («1 de noviembre de 2026»). */
// POR DEFINIR por el dueño
export const POLICY_DATE: string | null = null;

/** El canal de protección de datos de la UDES (un correo o una dirección), para ejercer los derechos. */
export const DATA_CHANNEL: string | null = "habeasdata@udes.edu.co";

/** La página pública de la política. */
export const POLICY_PATH = "/pilo-politica";

export const POLICY_TITLE = "Política de privacidad y uso de Mr. Pilo";
/** Como se llama el enlace en el menú de la app y en las páginas de Pilo. */
export const POLICY_MENU_LABEL = "Política de uso";
export const POLICY_LEAD = "Cómo tratan sus datos Mr. Pilo y las aplicaciones móviles de la Universidad de Santander (UDES), y las condiciones para usarlos. Adaptada de la Política institucional REG-PI-001-UDES, versión 03.";

/** «Versión 1 · fecha por definir». */
export const versionLine = (version: string = POLICY_VERSION, date: string | null = POLICY_DATE): string => `Versión ${version} · ${date?.trim() || "fecha por definir"}`;

/* --- La aceptación: «Antes de empezar» -------------------------------------------------------- */

export const GATE_TITLE = "Antes de empezar";
export const GATE_LEAD = "Soy Mr. Pilo, la Inteligencia Artificial de la Universidad de Santander. Cuatro reglas de oro y conversamos.";
/** Lo que dice Pilo cuando la política cambió desde la última aceptación (la última sección promete avisarlo). */
export const GATE_CHANGED_LEAD = "La política de uso de Mr. Pilo cambió. Revise las cuatro reglas de oro y acéptela de nuevo para seguir conversando.";
export const RULES_TITLE = "Las cuatro reglas de oro";
export const CONSENT_LABEL = "He leído y acepto los términos y la política de uso de Mr. Pilo.";
export const ACCEPT_LABEL = "Aceptar y conversar";
export const POLICY_LINK_LABEL = "Leer la política completa";
export const ONCE_NOTE = "Se pide una sola vez en cada dispositivo, y otra vez si la política cambia.";
/** Por qué el botón no deja seguir todavía. */
export const ACCEPT_WHY = "Para continuar, marque la casilla de aceptación.";

export type RuleIcon = "guia" | "lupa" | "balanza" | "candado";

export interface GoldenRule {
  id: string;
  icon: RuleIcon;
  title: string;
  text: string;
}

export const GOLDEN_RULES: GoldenRule[] = [
  {
    id: "apoyo",
    icon: "guia",
    title: "Pilo es un apoyo, no un experto infalible",
    text: "Sirve para aprender, orientarse y hacer seguimiento. No reemplaza su criterio ni el de sus profesores.",
  },
  {
    id: "verificar",
    icon: "lupa",
    title: "Verifique siempre las respuestas",
    text: "La inteligencia artificial puede equivocarse o estar desactualizada. Revise y contraste lo que Pilo le diga.",
  },
  {
    id: "decisiones",
    icon: "balanza",
    title: "Las decisiones son suyas",
    text: "La UDES no responde por errores o imprecisiones de Pilo. Lo que haga con sus respuestas es bajo su propio criterio.",
  },
  {
    id: "privacidad",
    icon: "candado",
    title: "Su privacidad está protegida",
    text: "Sus conversaciones se guardan en su dispositivo, no en la universidad. Pilo no las asocia a su nombre.",
  },
];

/* --- La política completa ---------------------------------------------------------------------- */

export type PolicyBlock =
  | { kind: "p"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "facts"; items: { term: string; text: string }[] };

export interface PolicySection {
  /** El ancla de la sección en la página (#p1, #p2…). */
  id: string;
  n: number;
  /** Como se llama en el índice. */
  short: string;
  title: string;
  blocks: PolicyBlock[];
  /** Un paso que se puede dar desde la sección. */
  link?: { to: string; label: string };
}

const p = (text: string): PolicyBlock => ({ kind: "p", text });
const list = (...items: string[]): PolicyBlock => ({ kind: "list", items });
const facts = (...items: [string, string][]): PolicyBlock => ({ kind: "facts", items: items.map(([term, text]) => ({ term, text })) });

type Draft = Omit<PolicySection, "id" | "n">;

/* El orden manda: el número y el ancla salen de la posición. Génesis y Moodle
   va de cuarta porque la tarjeta de autorización enlaza a #p4. */
const DRAFTS: Draft[] = [
  {
    short: "Responsable",
    title: "Quién responde por sus datos",
    blocks: [
      p("**Universidad de Santander (UDES)**, institución de educación superior de derecho privado, sin ánimo de lucro, con personería jurídica 810 de 1996 y reconocida como universidad por la Resolución 6216 de 2005 del Ministerio de Educación Nacional."),
      list(
        "Domicilio: Calle 70 No. 55-210, Lagos del Cacique, Bucaramanga, Colombia.",
        "Correo de protección de datos: {canal}.",
        "Teléfono: (607) 651 6500, ext. 1653.",
        "Oficial de Protección de Datos Personales: Dirección de Gestión Documental.",
      ),
    ],
  },
  {
    short: "Qué es y a qué aplica",
    title: "Qué es Pilo y a qué aplica esta política",
    blocks: [
      p("Mr. Pilo es una herramienta basada en un modelo de lenguaje grande (LLM), adaptada y personalizada por la Universidad de Santander. Su propósito es **académico**: un instrumento para el aprendizaje, la guía, el apoyo y el seguimiento de la comunidad universitaria."),
      p("Esta política rige a Mr. Pilo en Android, iPhone, iPad, Mac y Apple Watch, su versión web y las demás aplicaciones móviles que la Universidad publique con ella. Complementa la política institucional; en lo no previsto aquí, rige aquella."),
      p("Cumple la Constitución Política (artículo 15), la Ley 1581 de 2012, el Decreto 1377 de 2013 y el Decreto 1074 de 2015. Para las personas que estén en el Espacio Económico Europeo aplica además el Reglamento (UE) 2016/679 (RGPD)."),
    ],
  },
  {
    short: "Qué datos tratamos",
    title: "Qué datos tratamos y para qué",
    blocks: [
      facts(
        ["Sus conversaciones", "Se guardan en **su dispositivo**. La universidad no conserva el historial de sus conversaciones."],
        ["Su identidad", "Las preguntas no se asocian a su nombre ni a su cuenta. Los límites de uso se llevan con una huella que cambia cada día y no permite identificarlo."],
        ["Para responderle", "El texto de su pregunta se envía a un proveedor de inteligencia artificial que redacta la respuesta. No se le envía su nombre ni su correo."],
        ["Para mejorar a Pilo", "Se conservan, sin su nombre, preguntas que Pilo no supo responder y respuestas verificadas con fuentes de la universidad, que pueden servirle a otra persona."],
        ["Si tiene cuenta", "Se guardan en los servidores de la Universidad su nombre, correo institucional, usuario, perfil, sede, preferencias y **solo las respuestas que usted decida guardar**. Las ve únicamente usted."],
        ["Su carnet digital", "Lo que usted agregue: programa, semestre, cargo, código, contacto y, si quiere, el grupo sanguíneo."],
        ["Archivos que adjunte", "Se leen en su dispositivo. A la IA viajan solo los pasajes necesarios, sin correos, teléfonos ni documentos. El archivo no se guarda."],
        ["Su voz", "Al dictar o llamar a Pilo, el teléfono o el navegador la convierte en texto; el audio puede pasar por el servicio de reconocimiento de su proveedor. Pilo no graba ni guarda su audio."],
        ["Seguridad", "La fecha del último ingreso y los intentos fallidos de entrar a su cuenta."],
      ),
    ],
  },
  {
    short: "Génesis y Moodle",
    title: "Conexión con Génesis y Moodle",
    blocks: [
      {
        kind: "p",
        text: "Algunas funciones leen información suya en plataformas de la universidad: en Génesis, sus notas del periodo y su récord académico por periodo (promedios, créditos y la definitiva de cada materia); en Moodle, sus cursos. Para eso rigen estas reglas:",
      },
      {
        kind: "list",
        items: [
          "**Siempre con su autorización.** Ninguna consulta se hace sin que el estudiante o el profesor la autorice de forma expresa, y puede retirarla cuando quiera.",
          "**Solo lectura.** Pilo consulta; no escribe, no entrega tareas, no presenta exámenes ni cambia nada en esas plataformas.",
          "**Nada se aloja en Pilo.** Sus notas, su récord académico y los contenidos de sus cursos permanecen en la plataforma institucional. Pilo los consulta en el momento y no los guarda en sus servidores. Si usted le pide recomendaciones sobre sus notas, y solo al pedirlas, Pilo envía a la IA un resumen de ellas sin su nombre ni su código; ese resumen no se guarda.",
          "**Solo para usted.** Ni la universidad ni otra persona usa o ve esa información a través de Pilo.",
          "**La conexión es suya.** Si decide mantenerla, queda guardada en su dispositivo. Al desconectar, se borra.",
        ],
      },
    ],
  },
  {
    short: "Permisos del teléfono",
    title: "Permisos del teléfono",
    blocks: [
      list(
        "**Internet:** para consultar a Pilo.",
        "**Micrófono y reconocimiento de voz:** solo mientras usted dicta o habla con Pilo. Puede negarlos y escribir.",
        "**Notificaciones:** solo si activa las alertas de emergencia del campus; su dispositivo queda registrado para recibirlas y puede desactivarlas cuando quiera.",
      ),
    ],
  },
  {
    short: "Autorización",
    title: "Su autorización y los principios que seguimos",
    blocks: [
      p("Tratamos sus datos con su consentimiento previo, expreso e informado, que otorga al aceptar esta política y al crear su cuenta. No se necesita autorización en los casos que señala la ley, como una orden judicial, una urgencia médica o fines estadísticos sin identificarlo."),
      p("Seguimos los principios de legalidad, finalidad, libertad, veracidad, transparencia, acceso y circulación restringida, seguridad y confidencialidad."),
      p("Según el RGPD, las bases del tratamiento son la prestación del servicio que usted pide (su cuenta), su consentimiento (micrófono, notificaciones, Génesis, Moodle y datos del carnet) y el interés legítimo en mantener el servicio seguro."),
    ],
  },
  {
    short: "Datos sensibles",
    title: "Datos sensibles",
    blocks: [
      p("El único dato sensible que la app le ofrece guardar es el **grupo sanguíneo** del carnet. Es opcional, no está obligado a darlo y puede borrarlo cuando quiera."),
      p("No escriba en el chat datos personales sensibles (salud, orientación política o sexual, creencias, datos financieros y similares), propios o de terceros, conforme al artículo 5 de la Ley 1581 de 2012."),
    ],
  },
  {
    short: "Menores de edad",
    title: "Niños, niñas y adolescentes",
    blocks: [
      p("Respetamos su interés superior y sus derechos prevalentes. El tratamiento de datos de menores requiere la autorización de su representante legal, a quien informamos los riesgos y el uso responsable de los datos."),
      p("[[Por definir: edad mínima de uso y cómo se recoge la autorización del representante.]]"),
    ],
  },
  {
    short: "Pilo contigo",
    title: "Pilo contigo: padres, madres y acudientes",
    blocks: [
      p("Un padre, madre o acudiente puede pedir un resumen de cómo le va a un estudiante **mayor de edad**. Solo se muestra si el estudiante lo aprueba, confirmando su correo institucional."),
      list(
        "**Qué puede ver, si el estudiante lo marca:** una frase sobre cómo va en general, calculada a partir de su historial académico, y consejos para apoyarlo.",
        "**Qué nunca ve:** notas, promedios, materias, asistencia, salud, contacto, ubicación ni sus conversaciones con Pilo.",
        "**El estudiante manda:** puede rechazar sin dar explicaciones, cambiar lo que comparte y quitar el permiso cuando quiera. El permiso termina con el semestre.",
        "**Si no responde en 7 días,** no se comparte nada.",
      ),
      p("Para crear su cuenta, el acudiente entrega y guardamos sus nombres y apellidos, el tipo y número de su documento, su correo, su ciudad y barrio de residencia, la versión de los términos que aceptó y el parentesco que declara. Puede eliminar la cuenta desde la app. De cada permiso, qué se compartió y las fechas en que se pidió, se respondió y se consultó. El resumen no se guarda: se calcula cada vez."),
    ],
    link: { to: "/pilo-contigo/permiso", label: "Ver quién puede ver cómo voy" },
  },
  {
    short: "Con quién se comparten",
    title: "Con quién se comparten",
    blocks: [
      p("Con proveedores que procesan datos por encargo de la Universidad, como los de inteligencia artificial para texto y voz. Algunos están fuera de Colombia, así que hay transmisión internacional, sujeta a la Ley 1581 de 2012 (artículo 26), al Decreto 1377 de 2013 y, cuando aplique, a las garantías del capítulo V del RGPD. [[Por confirmar: lista de proveedores y países.]]"),
      p("También con autoridades judiciales o administrativas cuando la ley lo exija. No vendemos ni alquilamos datos personales."),
    ],
  },
  {
    short: "Cuánto se conservan",
    title: "Cuánto tiempo se conservan",
    blocks: [
      p("Mientras su cuenta esté activa y siga vigente la relación con la Universidad, salvo que pida eliminarlos antes. Lo que la ley obligue a conservar se guarda por el tiempo que ella fije."),
      p("Las copias de seguridad se sobrescriben en un máximo de [[por definir: número de días]]."),
    ],
  },
  {
    short: "Sus derechos",
    title: "Sus derechos",
    blocks: [
      list(
        "Conocer, actualizar y rectificar sus datos.",
        "Pedir prueba de la autorización que dio y saber qué uso se les ha dado.",
        "Revocar la autorización, total o parcialmente, y pedir que se supriman.",
        "Acceder gratis a sus datos.",
        "Presentar una queja ante la Superintendencia de Industria y Comercio, después de reclamar ante la Universidad.",
      ),
      p("Si le aplica el RGPD, además puede pedir una copia portable de sus datos, limitar u oponerse al tratamiento y reclamar ante la autoridad de protección de datos de su país."),
      p("Pueden ejercerlos usted, sus causahabientes o su representante, acreditando la calidad en que actúan."),
    ],
  },
  {
    short: "Cómo ejercerlos",
    title: "Cómo ejercerlos y en cuánto tiempo",
    blocks: [
      p("Escriba a {canal}, radique una comunicación en Gestión Documental o use el formulario de eliminación. Indique quién es, qué pide y adjunte lo que quiera hacer valer."),
      facts(
        ["Consulta", "10 días hábiles, prorrogables por 5 más."],
        ["Reclamo, corrección o supresión", "15 días hábiles, prorrogables por 8 más."],
        ["Solicitudes bajo el RGPD", "1 mes, prorrogable por 2 más si es compleja."],
      ),
      p("Si al reclamo le falta información, se la pedimos dentro de los 5 días siguientes. Si pasan dos meses sin respuesta, se entiende desistido. Cuando le apliquen los dos regímenes, cumplimos el plazo más corto."),
    ],
  },
  {
    short: "Eliminar la cuenta",
    title: "Eliminar su cuenta",
    blocks: [
      p("Puede hacerlo en la app (en su perfil, **Eliminar mi cuenta**) o en el formulario web, sin tener la app instalada. Se borran la cuenta, el perfil, los datos del carnet y las respuestas guardadas."),
      p("No se borra: su cuenta institucional de correo o Microsoft; sus registros académicos y laborales en la Universidad; lo que la ley obligue a conservar; las preguntas anónimas que ya no pueden asociarse a usted; y la constancia de su solicitud. Si además usa la intranet de la Universidad con ese correo, ese ingreso se conserva."),
      p("La Universidad puede negar una supresión cuando exista un deber legal o contractual de conservar el dato, cuando borrarlo obstaculice actuaciones judiciales o administrativas, o cuando sea necesario para proteger sus propios intereses o el interés público. En ese caso le explicamos el motivo."),
    ],
    link: { to: "/pilo-eliminar-cuenta", label: "Ir al formulario de eliminación" },
  },
  {
    short: "Seguridad",
    title: "Seguridad",
    blocks: [
      p("Aplicamos medidas técnicas, humanas y administrativas para evitar la pérdida, alteración, consulta o uso no autorizado de los datos. Cada persona solo puede leer los suyos, y quienes administran las bases de datos están obligados a guardar reserva. Si ocurre un incidente que los ponga en riesgo, lo informamos a la autoridad competente y, cuando corresponda, a usted."),
    ],
  },
  {
    short: "Uso responsable",
    title: "Uso responsable y exención de responsabilidad",
    blocks: [
      {
        kind: "p",
        text: "Pilo genera respuestas con algoritmos predictivos que pueden incurrir en «alucinaciones» (respuestas con apariencia lógica pero falsas), omisiones o imprecisiones. Por eso:",
      },
      {
        kind: "list",
        items: [
          "Es obligación del usuario **revisar, verificar y validar** cualquier dato, código o texto generado antes de usarlo.",
          "La Universidad de Santander se exime de responsabilidad civil, administrativa o disciplinaria por errores, fallas del sistema, sesgos o lógicas erradas de Pilo.",
          "El uso de lo que Pilo genera es bajo el propio riesgo del usuario.",
          "Pilo es un tutor: explica y orienta. No resuelve exámenes ni tareas calificables por el estudiante.",
        ],
      },
    ],
  },
  {
    short: "Propiedad intelectual",
    title: "Propiedad intelectual y probidad académica",
    blocks: [
      {
        kind: "p",
        text: "Los textos que genera Pilo no constituyen creaciones con derechos de autor a favor del usuario. Su uso en trabajos, proyectos de grado o investigaciones debe citarse según las normas institucionales y de estilo (APA, IEEE u otras) sobre asistencia por inteligencia artificial, para garantizar la probidad académica y evitar el fraude.",
      },
    ],
  },
  {
    short: "Aceptación y cambios",
    title: "Aceptación, cambios y vigencia",
    blocks: [
      p("Al usar a Pilo, el usuario declara haber leído, entendido y aceptado esta política, y se somete a los lineamientos éticos, disciplinarios y legales de la Universidad de Santander y de la República de Colombia."),
      p("Pilo no sustituye el juicio crítico, la investigación rigurosa ni las fuentes académicas oficiales."),
      p("Si la política cambia, Pilo lo avisa y pide aceptarla de nuevo antes de continuar. Rige desde [[por definir: fecha de aprobación]]."),
    ],
  },
];

export const POLICY_SECTIONS: PolicySection[] = DRAFTS.map((d, i) => ({ id: `p${i + 1}`, n: i + 1, ...d }));

/* --- El índice -------------------------------------------------------------------------------- */

export interface IndexEntry {
  id: string;
  href: string;
  label: string;
}

/** El índice lateral: «1. Qué es Pilo» … en el orden del documento. */
export const policyIndex = (sections: PolicySection[] = POLICY_SECTIONS): IndexEntry[] => sections.map((s) => ({ id: s.id, href: `#${s.id}`, label: `${s.n}. ${s.short}` }));

/** La sección que pide un ancla (#p3); null si no es de la política. */
export function sectionFromHash(hash: string, sections: PolicySection[] = POLICY_SECTIONS): string | null {
  const id = hash.replace(/^#/, "");
  return sections.some((s) => s.id === id) ? id : null;
}

/**
 * La sección que se está leyendo: la última cuyo comienzo ya pasó la línea de
 * lectura (`tops` va en el orden del documento, `top` medido desde el borde de
 * la ventana). Al final de la página es la última, aunque no alcance la línea.
 */
export function readingSection(tops: { id: string; top: number }[], line: number, atBottom = false): string | null {
  if (!tops.length) return null;
  if (atBottom) return tops[tops.length - 1].id;
  let current = tops[0].id;
  for (const s of tops) if (s.top <= line) current = s.id;
  return current;
}

/* --- El texto con sus marcas ------------------------------------------------------------------ */

export interface RichPart {
  text: string;
  strong?: boolean;
  /** Algo que el dueño aún no ha definido: se muestra sobrio, sin inventarlo. */
  pending?: boolean;
}

/** Cómo se nombra el canal de protección de datos: el definido, o que está por definir. */
export const dataChannel = (channel: string | null = DATA_CHANNEL): RichPart =>
  channel?.trim() ? { text: channel.trim() } : { text: "el canal de protección de datos de la UDES (por definir)", pending: true };

/** Parte un texto en trozos: lo normal, lo que va en **negrita** y {canal}. */
export function richParts(text: string, channel: string | null = DATA_CHANNEL): RichPart[] {
  const parts: RichPart[] = [];
  for (const piece of text.split(/(\*\*[^*]+\*\*|\{canal\}|\[\[[^\]]+\]\])/)) {
    if (!piece) continue;
    if (piece === "{canal}") parts.push(dataChannel(channel));
    else if (piece.startsWith("[[")) parts.push({ text: piece.slice(2, -2), pending: true });
    else if (piece.startsWith("**")) parts.push({ text: piece.slice(2, -2), strong: true });
    else parts.push({ text: piece });
  }
  return parts;
}

/** El texto sin marcas (para buscar, o para leerlo en voz alta). */
export const plainText = (text: string, channel: string | null = DATA_CHANNEL): string =>
  richParts(text, channel)
    .map((p) => p.text)
    .join("");

/* --- De dónde se llega a la política, para volver --------------------------------------------- */

export type PolicyOrigin = "app" | "pregunta" | "ensenanza";

const ORIGINS: Record<PolicyOrigin, { href: string; label: string }> = {
  app: { href: "/app", label: "Volver a Mr. Pilo" },
  pregunta: { href: "/pregunta", label: "Volver a Pregúntele a Pilo" },
  ensenanza: { href: "/pilo-ensenanza", label: "Volver a Pilo en Enseñanza" },
};

/** El enlace a la política desde una superficie de Pilo: la página sabe a dónde volver. */
export const policyHref = (from: PolicyOrigin = "app"): string => (from === "app" ? POLICY_PATH : `${POLICY_PATH}?desde=${from}`);

/** A dónde vuelve la página de la política, según `?desde=`; sin nada (o con algo desconocido), a la app. */
export function policyBack(search: string): { href: string; label: string } {
  const from = new URLSearchParams(search).get("desde");
  return from === "pregunta" || from === "ensenanza" ? ORIGINS[from] : ORIGINS.app;
}
