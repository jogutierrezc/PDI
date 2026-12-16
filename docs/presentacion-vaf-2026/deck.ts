/* Informe de gestión 2026 · Vicerrectoría Administrativa y Financiera — versión breve (19 láminas).
   Fuentes: Informe Final (PDF), Principales logros y retos (DOCX), PODIFyT 2026–2035 (PPTX),
   Gestión Administrativa y Financiera UDES 2026 (PPTX) y las palabras de la Vicerrectora al Consejo Superior. */

import type { Presentacion } from "../../supabase/functions/pilo-presentaciones/esquema";

const FUENTE = "Informe de gestión 2026 · VAF";

export const deck: unknown = {
  titulo: "Informe de gestión 2026 · Vicerrectoría Administrativa y Financiera",
  diapositivas: [
    {
      tipo: "portada",
      etiqueta: "Consejo Superior · Diciembre 2026",
      titulo: "Informe de gestión 2026",
      subtitulo: "Vicerrectoría Administrativa y Financiera · Rendición de cuentas al Consejo Superior",
      notas: "Presentar los resultados de la Vicerrectoría es compartir cómo, desde la gestión administrativa, financiera y tecnológica, contribuimos a que la Universidad funcione, crezca y avance en su misión. Al final, la ingeniera Maya Siam y el doctor Omar Camilo compartirán los avances de la Dirección de Innovación Educativa y del CDT.",
    },
    {
      tipo: "agenda",
      animo: "feliz",
      titulo: "Contenido",
      items: [
        { titulo: "Balance del año", detalle: "Una capacidad institucional al servicio de la misión" },
        { titulo: "Aporte al PDI y resultados", detalle: "Seis pilares y 42 indicadores" },
        { titulo: "CDT UDES Magdalena Medio", detalle: "Investigación, alianzas y obras de la Finca Santa Rita" },
        { titulo: "UDES Virtual · Innovación Educativa", detalle: "Producción de recursos y formación profesoral" },
        { titulo: "Retos y hoja de ruta 2027", detalle: "Lo que viene y cómo lo abordamos" },
      ],
      notas: "Después de esta presentación, la doctora Angélica María presentará la gestión financiera y la ingeniera Gloria Liliana el Plan Operativo de Desarrollo de Infraestructura Física y Tecnológica (PODIFyT); ambos tienen su propia presentación.",
    },
    {
      tipo: "cifras",
      titulo: "Balance en cifras",
      titular: "7 de las 14 metas definidas se cumplieron, y 28 indicadores abren la línea base de 2027",
      cifras: [
        { valor: "42", etiqueta: "indicadores medidos en 2026", detalle: "14 con meta definida y 28 sin meta previa" },
        { valor: "7", etiqueta: "indicadores con meta cumplida", detalle: "De los 14 que tenían meta" },
        { valor: "64", etiqueta: "proyectos del PODIFyT con evaluación favorable", detalle: "De 76 consolidados (84,2 %)" },
        { valor: "$79.637 M", etiqueta: "inversión aprobada 2027–2035", detalle: "En infraestructura física y tecnológica" },
      ],
      nota: `Fuente: ${FUENTE}.`,
      notas: "Los resultados no son acciones aisladas: son el reflejo de equipos que conocen sus responsabilidades, procesos que se articulan y decisiones con seguimiento. El Sistema de Gestión de Calidad, certificado desde 2015, es una forma de trabajar. Que 28 indicadores se hayan medido sin meta previa es una oportunidad: ya hay línea base para gestionar por metas en 2027.",
    },
    {
      tipo: "tarjetas",
      animo: "excelente",
      titulo: "Tres frentes de gestión",
      titular: "Finanzas sólidas, modernización tecnológica y respaldo directo al crecimiento académico",
      tarjetas: [
        { titulo: "Finanzas y control interno", cifra: "100 %", texto: "Flujo de caja positivo todo el año y revisión de todos los descuentos de crédito y cartera, con hallazgos menores al 1 %.", pie: "Descuentos de cartera revisados" },
        { titulo: "Tecnología e infraestructura", cifra: "300", texto: "Computadores nuevos, salas renovadas en los tres campus, aplicativos propios y un plan de infraestructura al 2035.", pie: "Computadores adquiridos" },
        { titulo: "Crecimiento académico", cifra: "74", texto: "Estudiantes reincorporados con Reintégrate, más de 100 en UDESTEC, nueva tipología profesoral y apoyo al CDT y a la oferta virtual.", pie: "Récord de Reintégrate" },
      ],
      notas: "En lo financiero: liquidez, diversificación de inversiones y patrimonio; la doctora Angélica María profundizará. En tecnología: 300 computadores, EVALPRO, ALUNA y carné virtual. En lo académico: tipología profesoral, UDESTEC, Reintégrate, el CDT y la oferta virtual.",
    },
    {
      tipo: "grafica",
      forma: "barras",
      titulo: "Avance por pilar",
      titular: "Gobernanza (13 %) y Personalización (12 %) son los pilares con mayor avance reportado",
      unidad: "%",
      series: [
        { etiqueta: "I. Personalización", valor: 12 },
        { etiqueta: "II. Ambiente tecnológico", valor: 8 },
        { etiqueta: "III. Entorno emprendedor", valor: 3 },
        { etiqueta: "IV. Gobernanza", valor: 13 },
        { etiqueta: "V. Sostenibilidad", valor: 9 },
        { etiqueta: "VI. Apropiación social", valor: 2 },
      ],
      nota: `Fuente: ${FUENTE}, alineación con el PDI.`,
    },
    {
      tipo: "tabla",
      titulo: "Aporte por pilar",
      titular: "En cada pilar, un resultado concreto de la Vicerrectoría",
      columnas: ["Pilar", "Avance", "Aporte principal de la VAF"],
      filas: [
        ["I. Personalización", "12 %", "74 reincorporados (Reintégrate), 485 créditos PROUDES al 0 % y más de 100 en UDESTEC."],
        ["II. Ambiente tecnológico", "8 %", "300 computadores, 12 salas renovadas, EVALPRO, ALUNA y carné virtual."],
        ["III. Entorno emprendedor", "3 %", "Dos modelos de negocio del CDT listos para aprobación en 2027."],
        ["IV. Gobernanza", "13 %", "PODIFyT: 64 de 76 proyectos con evaluación favorable; auditoría del 100 % de descuentos."],
        ["V. Sostenibilidad", "9 %", "Flujo de caja positivo, rendimientos +439 % y $12,4 M de ahorro mensual en nómina."],
        ["VI. Apropiación social", "2 %", "485 créditos en los tres campus y UDES Radio unificada."],
      ],
      nota: `Fuente: ${FUENTE}, alineación con el PDI.`,
    },
    {
      tipo: "distribucion",
      titulo: "Estado de los indicadores",
      titular: "7 indicadores cumplieron su meta y 28 se midieron por primera vez sin una meta previa",
      etiqueta: "42 indicadores por estado frente a la meta",
      categorias: [
        { etiqueta: "Cumplida", valor: 7, tono: "cumplida" },
        { etiqueta: "Parcial", valor: 3, tono: "parcial" },
        { etiqueta: "Rezagada", valor: 4, tono: "rezagada" },
        { etiqueta: "Sin meta", valor: 28, tono: "sin_meta" },
      ],
      lectura: "Parcial: entre 70 % y la meta. Rezagada: menos de 70 %.",
      nota: `Fuente: ${FUENTE}.`,
    },
    {
      tipo: "indicadores",
      titulo: "Indicadores destacados",
      titular: "Control interno al 100 % y portafolio del CDT cumplido; el tiempo de entrega de recursos sigue rezagado",
      filas: [
        { nombre: "Revisión de descuentos de crédito y cartera por Auditoría Interna", meta: "100 %", resultado: "100 %", estado: "Cumplida", nota: "Hallazgos menores al 1 %." },
        { nombre: "Proyectos de I+D+i activos en el portafolio del CDT", unidad: "proyectos", anterior: "6", meta: "11", resultado: "11", estado: "Cumplida" },
        { nombre: "Proyectos del CDT vinculados al sistema SIGIIP", unidad: "proyectos", anterior: "0", meta: "11", resultado: "3", frente: "27 % de la meta", estado: "Rezagada" },
        { nombre: "Tiempo real de entrega de recursos (mediana)", unidad: "días", meta: "145", resultado: "228", frente: "64 % de la meta", estado: "Rezagada", nota: "En noviembre la mediana fue de 13 días." },
        { nombre: "Cobertura de notificaciones automáticas de pago a proveedores", meta: "100 %", resultado: "98 %", frente: "98 % de la meta", estado: "Parcial" },
      ],
    },
    {
      tipo: "tarjetas",
      animo: "idea",
      titulo: "Tecnología e infraestructura",
      titular: "Equipos, aplicativos propios y obras que mejoran el día a día de la comunidad",
      tarjetas: [
        { titulo: "Equipos y conectividad", cifra: "300", texto: "Computadores para 12 salas y áreas administrativas; red LAN de 10 Gbps en Bucaramanga y Wi-Fi de 1 Gbps en Cúcuta.", pie: "Computadores nuevos" },
        { titulo: "Aplicativos propios", texto: "EVALPRO con plan de mejora asistido por IA, ALUNA en pruebas (asistencia y emergencias) y carné virtual en Play Store." },
        { titulo: "Obras en los campus", texto: "Valledupar: cubierta, subestación y tanque de 100 m³. Bucaramanga: bloque de Medicina Veterinaria. Cúcuta: ascensor en Chitareros." },
        { titulo: "Conectividad al límite", cifra: "98 %", texto: "Del ancho de banda contratado está en uso en Bucaramanga y Valledupar: es la base del plan de 2027.", pie: "Diagnóstico del PODIFyT" },
      ],
    },
    /* ---------------- CDT UDES Magdalena Medio (individual) ---------------- */
    { tipo: "seccion", animo: "idea", numero: "01", kicker: "Unidad · Centro de Desarrollo Tecnológico", titulo: "CDT UDES Magdalena Medio", bajada: "Marco estratégico, portafolio de I+D+i y obras de la Finca Santa Rita, con el acompañamiento administrativo, presupuestal y tecnológico de la VAF." },
    {
      tipo: "cifras",
      titulo: "CDT: resultados",
      titular: "El Centro cumplió su portafolio de 11 proyectos y avanzó 80 % en las obras hídricas de la Finca Santa Rita",
      cifras: [
        { valor: "11", etiqueta: "proyectos activos de I+D+i", detalle: "6 en el ciclo anterior: meta cumplida" },
        { valor: "12", etiqueta: "trabajos de grado dirigidos", detalle: "5 en el periodo anterior; todos aprobados" },
        { valor: "$7.593 M", etiqueta: "presupuesto proyectado para equipos, laboratorios e infraestructura" },
        { valor: "80 %", etiqueta: "de avance físico del sistema hídrico", detalle: "Obras por $612,8 millones; la red eléctrica va en 30 %" },
      ],
      notas: "El doctor Omar Camilo compartirá los avances del CDT. Con acompañamiento de la VAF, el Centro consolidó la versión 12 de su Marco Estratégico, ordenó su seguimiento en Kawak y SIGIIP y proyectó su visibilidad con el programa Raíz y Energía. El inventario de la Finca Santa Rita registra 255 bienes por $2.022.776.142.",
    },
    {
      tipo: "indicadores",
      titulo: "CDT: indicadores",
      titular: "Cumplido el portafolio de proyectos; la vinculación a SIGIIP y la producción científica van por detrás",
      filas: [
        { nombre: "Proyectos de I+D+i activos en el portafolio del Centro", unidad: "proyectos", anterior: "6", meta: "11", resultado: "11", estado: "Cumplida", nota: "Primer ciclo de medición del Centro." },
        { nombre: "Proyectos vinculados al sistema SIGIIP", unidad: "proyectos", anterior: "0", meta: "11", resultado: "3", frente: "27 % de la meta", estado: "Rezagada" },
        { nombre: "Artículos científicos derivados de los proyectos", unidad: "artículos", anterior: "0", meta: "5", resultado: "3", frente: "60 % de la meta", estado: "Rezagada", nota: "1 aprobado en Applied Sciences y 2 sometidos." },
        { nombre: "Capítulos de libro coautorados por el Centro", unidad: "capítulos", anterior: "0", meta: "3", resultado: "2", frente: "67 % de la meta", estado: "Rezagada" },
        { nombre: "Profesores vinculados a actividades de I+D+i", unidad: "profesores", anterior: "67", meta: "12", resultado: "10", frente: "83 % de la meta", estado: "Parcial", nota: "134 horas semanales: 13,40 por profesor." },
      ],
    },
    {
      tipo: "cifras",
      titulo: "CDT: alianzas",
      titular: "Dos alianzas en ejecución, ocho iniciativas más en camino y dos modelos de negocio listos para aprobación",
      cifras: [
        { valor: "2", etiqueta: "alianzas de cooperación en ejecución", detalle: "Antioquia Gold y AGROSAVIA" },
        { valor: "6", etiqueta: "iniciativas adicionales en formulación o postulación" },
        { valor: "3", etiqueta: "propuestas a convocatorias externas", detalle: "2 en la Convocatoria 54 del SGR y 1 en la 48 de Minciencias" },
        { valor: "2", etiqueta: "modelos de negocio evaluados financieramente", detalle: "Forrajes conservados y genética bovina" },
      ],
    },
    {
      tipo: "tabla",
      titulo: "CDT: retos 2027",
      titular: "Cinco retos para pasar de formular iniciativas a consolidarlas y transferirlas",
      columnas: ["Reto", "Propuesta 2027"],
      filas: [
        ["Vincular los 11 proyectos de I+D+i a SIGIIP (hoy 3)", "Cronograma de acompañamiento para los 8 restantes, con responsable y fecha de corte."],
        ["Formalizar el acuerdo marco con AGROSAVIA", "Suscribir el acuerdo de cooperación en el primer semestre de 2027."],
        ["Implementar y financiar dos modelos de negocio", "Gestionar la aprobación y el financiamiento de forrajes conservados y genética bovina."],
        ["Precisar el registro de talento humano (de 67 a 10 profesores)", "Depurar con Planeación los códigos de carga y confirmar nuevas horas en 2027."],
        ["Imprevistos de sitio en la obra de la PTAP y la PTAR", "Mayor contingencia en valor y plazo y registro fotográfico del avance de las obras."],
      ],
    },

    /* ---------------- UDES Virtual · Innovación Educativa (individual) ---------------- */
    { tipo: "seccion", animo: "piensa", numero: "02", kicker: "Unidad · Dirección de Innovación Educativa", titulo: "UDES Virtual · Innovación Educativa", bajada: "Una oferta virtual dinámica, flexible y autogestionable, apoyada desde la planeación de recursos, el soporte tecnológico y el trabajo con las unidades académicas." },
    {
      tipo: "cifras",
      titulo: "UDES Virtual: resultados",
      titular: "La DIE entregó 807 recursos educativos frente a 456 un año antes y acortó su ruta de virtualización",
      cifras: [
        { valor: "807", etiqueta: "recursos educativos entregados (enero a noviembre)", detalle: "456 en el mismo periodo de 2025" },
        { valor: "33", etiqueta: "cursos virtuales finalizados en 2026-B", detalle: "82 cursos únicos acumulados al 14 de diciembre" },
        { valor: "524", etiqueta: "profesores formados en Aulas Extendidas", detalle: "Profesores únicos en tres jornadas" },
        { valor: "145", etiqueta: "días de duración prevista de la ruta de virtualización", detalle: "Antes 177; 13 instrumentos de calidad elaborados" },
      ],
      notas: "La ingeniera Maya Siam presentará los avances y retos de este proyecto. Se incorporó inteligencia artificial con validación de expertos en el diseño y la mejora de cursos, se crearon 8 plantillas con la identidad visual vigente y se habilitaron 6 usuarios con cuentas de IA para diseño instruccional.",
    },
    {
      tipo: "indicadores",
      titulo: "UDES Virtual: indicadores",
      titular: "La producción creció, pero el tiempo real de entrega todavía duplica casi el previsto por la ruta",
      filas: [
        { nombre: "Recursos educativos entregados (enero a noviembre)", unidad: "recursos", anterior: "456", resultado: "807", estado: "Sin meta", nota: "Ritmo mensual similar antes y después de mayo (72 y 74)." },
        { nombre: "Tiempo real de solicitud a entrega de recursos (mediana)", unidad: "días", meta: "145", resultado: "228", frente: "64 % de la meta", estado: "Rezagada", nota: "En noviembre la mediana fue de 13 días." },
        { nombre: "Recursos pendientes por producir", unidad: "recursos", anterior: "509", resultado: "263", estado: "Sin meta", nota: "Eran 509 al 17 de junio de 2026." },
        { nombre: "Recursos pendientes con fecha solicitada vencida", unidad: "recursos", resultado: "245", estado: "Sin meta", nota: "211 llevan más de seis meses vencidos." },
        { nombre: "Cursos con entregas de recursos en 2026", unidad: "cursos", resultado: "63", estado: "Sin meta", nota: "Corresponden a 20 programas académicos." },
      ],
    },
    {
      tipo: "tabla",
      titulo: "UDES Virtual: retos 2027",
      titular: "El rezago de producción es el principal reto: 263 recursos pendientes y una mediana de 228 días",
      columnas: ["Reto", "Propuesta 2027"],
      filas: [
        ["Rezago: 263 recursos pendientes, 245 con fecha vencida", "Plan de cierre por curso con responsable y fecha; cierre proyectado para abril de 2027."],
        ["Tiempo real de entrega (228 días) frente a la ruta (145)", "Indicador trimestral de tiempo real frente al previsto desde marzo de 2027."],
        ["Cuello de botella en la revisión final de cursos", "Dos revisores y lista de chequeo obligatoria desde febrero de 2027."],
        ["Uso responsable de la inteligencia artificial", "Lineamientos de uso de IA en el diseño de cursos, para aprobación en el primer semestre de 2027."],
        ["Registros de seguimiento poco confiables", "Depurar la base y migrar a un aplicativo de gestión de cursos en el primer semestre de 2027."],
        ["Equipos, licencias y dependencias de TI", "Presupuesto 2027 de $116.867.000 y mesa técnica con Gestión TIC en el primer trimestre."],
      ],
    },

    {
      tipo: "tabla",
      titulo: "Retos 2027",
      titular: "Cuatro retos institucionales, cada uno con su propuesta de acción",
      columnas: ["Reto", "Propuesta 2027"],
      filas: [
        ["Superar el 98 % de uso del ancho de banda", "35 puntos Wi-Fi en Cúcuta (+50 %) y nuevo servidor en Valledupar."],
        ["Financiar y ejecutar los 64 proyectos del PODIFyT", "Combinar presupuesto, crédito, financiación mixta y leasing."],
        ["Automatizar lo financiero y prepararse para la NIIF 18", "Nómina unificada al ERP, conciliaciones automáticas y liquidez superior a 1,0."],
        ["Consolidar la calidad y el talento humano", "Ampliar el SGC-VAF, integrarlo con el SIAC y homogeneizar la tipología profesoral."],
      ],
    },
    {
      tipo: "tarjetas",
      titulo: "Hoja de ruta 2027",
      titular: "Cuatro subproyectos del Proyecto 2 del PDI orientan la gestión de 2027",
      tarjetas: [
        { titulo: "Transformación digital e IA", cifra: "1", texto: "Automatizar trámites para reducir tiempos y mejorar la trazabilidad." },
        { titulo: "Inteligencia institucional", cifra: "2", texto: "Gobernanza de TI y analítica integrada, con Planeación Institucional." },
        { titulo: "Ambientes de aprendizaje", cifra: "3", texto: "Inversión priorizada por el PODIFyT; hito: bloque de investigación de Ciencias Médicas." },
        { titulo: "Talento humano y permanencia", cifra: "4", texto: "Competencias, bienestar y tipología profesoral homogénea entre campus." },
      ],
      notas: "El Proyecto 2 del PDI es «Modernización y flexibilidad administrativa». No se trata solo de incorporar tecnología, sino de revisar cómo trabajamos, cómo prestamos los servicios y cómo aprovechamos la información.",
    },
    {
      tipo: "texto",
      animo: "feliz",
      eyebrow: "Conclusiones",
      titulo: "Lo que deja 2026",
      puntos: [
        "La solidez administrativa, financiera y tecnológica sostiene las funciones sustantivas de la Universidad.",
        "En 2027 pasamos de medir a gestionar por metas claras, trazables y alineadas con el PDI.",
        "«La gestión tiene sentido cuando facilita el trabajo de quienes enseñan e investigan y mejora las condiciones de quienes estudian y trabajan en la Universidad.»",
      ],
      notas: "Una Universidad no crece solamente por los proyectos que emprende, sino por la solidez de la organización que los hace posibles. Detrás de cada resultado hay un equipo que lo construye. Muchas gracias.",
    },
    {
      tipo: "evidencias",
      titulo: "Evidencias y fuentes",
      anexos: [{ n: "1", documento: "ANEXOS.zip", descripcion: "13 documentos de respaldo del CDT Magdalena Medio, entregados aparte" }],
      fuentes: [
        "Informe de gestión 2026 · Vicerrectoría Administrativa y Financiera",
        "Principales logros y retos de la VAF 2026",
        "PODIFyT 2026–2035 · Rendición de cuentas al Consejo Superior",
        "Gestión Administrativa y Financiera UDES 2026",
      ],
      enlaces: [{ texto: "Tablero de inversión del PODIFyT 2027–2035", url: "https://claude.ai/artifact/UZ7YcEjpvH13wCwQHkQSzW" }],
    },
    { tipo: "cierre", titulo: "Gracias", contacto: "Vicerrectoría Administrativa y Financiera · Universidad de Santander" },
  ],
};

export type { Presentacion };
