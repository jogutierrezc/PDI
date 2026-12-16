/* PODIFyT 2026–2035 · versión breve (8 láminas), a partir de «Plan_Operativo_Infraestructura_2026-2035.pptx».
   Sustituye a la presentación larga de rendición de cuentas. Se respetan sus títulos, textos y cifras; las notas son
   las del orador de la presentación original. `bloque` es lo que se inserta en la presentación única. */

const portadaPlan = {
  tipo: "seccion",
  animo: "idea",
  numero: "04",
  kicker: "PODIFyT · Vicerrectoría Admin. y Financiera",
  titulo: "PODIFyT 2026–2035",
  bajada: "Plan Operativo de Desarrollo de Infraestructura Física y Tecnológica. Resolución 023-A del 25 de junio de 2026.",
  notas: "Presentación del Plan Operativo de Desarrollo de Infraestructura Física y Tecnológica 2026–2035, aprobado mediante la Resolución 023-A del 25 de junio de 2026.",
};

export const bloque: any[] = [
  portadaPlan,
  {
    tipo: "tarjetas",
    animo: "idea",
    titulo: "Qué es el Plan",
    titular: "Un plan construido por la VAF y Planeación Institucional, con la NTC 6714:2023 como referencia",
    tarjetas: [
      { titulo: "Responsables de su construcción", texto: "Vicerrectoría Administrativa y Financiera y Planeación Institucional, en trabajo conjunto." },
      { titulo: "Aprobación", texto: "Resolución 023-A del 25 de junio de 2026." },
      { titulo: "Lineamientos para su construcción", texto: "NTC 6714:2023, elaboración de planes de infraestructura física para Instituciones de Educación Superior. Requisitos." },
    ],
    notas: "El Plan es resultado del trabajo conjunto de la VAF y Planeación Institucional. Se aprobó con la Resolución 023-A y toma como referencia la NTC 6714:2023.",
  },
  {
    tipo: "agenda",
    animo: "piensa",
    titulo: "Por qué se formuló el Plan",
    items: [
      { titulo: "Ambientes de aprendizaje más flexibles", detalle: "" },
      { titulo: "Espacios accesibles", detalle: "" },
      { titulo: "Recursos tecnológicos integrados", detalle: "" },
      { titulo: "Experiencias formativas colaborativas", detalle: "Dentro y fuera del aula" },
    ],
    notas: "La formulación responde a una realidad de la educación superior: ambientes más flexibles, accesibles, con tecnología integrada y espacios para el trabajo colaborativo.",
  },
  {
    tipo: "tarjetas",
    titulo: "Articulación con el PDI",
    titular: "Articulación con el PDI 2024–2028: 76 proyectos en cuatro pilares",
    intro: "Proyecto No. 02 del PDI: Modernización y flexibilidad administrativa institucional, con el subproyecto Modernización de ambientes de aprendizaje.",
    tarjetas: [
      { titulo: "Ambiente Tecnológico", cifra: "28", texto: "proyectos" },
      { titulo: "Gobernanza para el buen Gobierno", cifra: "44", texto: "proyectos" },
      { titulo: "Apropiación Social", cifra: "3", texto: "proyectos" },
      { titulo: "Entorno Emprendedor", cifra: "1", texto: "proyecto" },
    ],
    notas: "El Plan se articula con cuatro pilares del PDI 2024–2028 y con el Proyecto No. 02, en el subproyecto de modernización de ambientes de aprendizaje.",
  },
  {
    tipo: "agenda",
    animo: "feliz",
    titulo: "Una metodología participativa",
    items: [
      { titulo: "Unidades académicas", detalle: "" },
      { titulo: "Alta Dirección", detalle: "" },
      { titulo: "Áreas técnicas", detalle: "Planta Física y Taller de Arquitectura" },
    ],
    notas: "La construcción fue participativa: unidades académicas, Alta Dirección y recomendaciones técnicas de Planta Física y del Taller de Arquitectura.",
  },
  {
    tipo: "tarjetas",
    titulo: "Fuentes del diagnóstico",
    titular: "Una lectura más amplia de las condiciones actuales y de lo que la Universidad deberá atender",
    tarjetas: [
      { titulo: "Inventarios", texto: "De infraestructura física y tecnológica." },
      { titulo: "Utilización de aulas", texto: "Registros de utilización." },
      { titulo: "Percepción", texto: "Encuestas del Sistema de Gestión de Calidad VAF." },
      { titulo: "Sostenibilidad", texto: "Insumos según los informes de Gestión Ambiental." },
    ],
    notas: "El diagnóstico usó inventarios, registros de utilización de aulas, encuestas del Sistema de Gestión de Calidad VAF e insumos de sostenibilidad de Gestión Ambiental.",
  },
  {
    tipo: "agenda",
    animo: "piensa",
    titulo: "Principios que guían las necesidades",
    items: [
      { titulo: "Centralidad en el estudiante", detalle: "" },
      { titulo: "Planeación basada en datos", detalle: "" },
      { titulo: "Accesibilidad e inclusión", detalle: "" },
      { titulo: "Sostenibilidad integral", detalle: "" },
      { titulo: "Participación institucional", detalle: "" },
      { titulo: "Innovación y transformación digital", detalle: "" },
    ],
    notas: "Las necesidades que se identifican deben responder a estos seis principios.",
  },
  {
    tipo: "cifras",
    titulo: "Dashboard institucional",
    titular: "El dashboard complementa el Plan: permite consultar, seguir las iniciativas y priorizar con datos",
    cifras: [
      { valor: "76", etiqueta: "proyectos registrados y priorizados", detalle: "23 PMC y 53 transversales" },
      { valor: "64", etiqueta: "proyectos evaluados y aprobados", detalle: "19 PMC y 45 transversales" },
      { valor: "$79,6 MM", etiqueta: "monto de proyectos aprobados", detalle: "64 proyectos aprobados" },
      { valor: "$55,3 MM", etiqueta: "monto de proyectos pendientes", detalle: "12 proyectos pendientes" },
    ],
    nota: "Fuente: tablero ejecutivo del PODIFyT, cargado el 18 de noviembre de 2026.",
    notas: "El dashboard complementa el Plan. Permite consultar la información, seguir las iniciativas y analizar datos como insumo para priorizar.",
  },
];

export const deck: unknown = {
  titulo: "PODIFyT 2026–2035 · Plan Operativo de Desarrollo de Infraestructura Física y Tecnológica",
  diapositivas: [...bloque, { tipo: "cierre", titulo: "Gracias", contacto: "Vicerrectoría Administrativa y Financiera · Universidad de Santander" }],
};
