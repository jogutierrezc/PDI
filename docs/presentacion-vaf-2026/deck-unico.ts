/* Presentación única de la Vicerrectoría Administrativa y Financiera · Consejo Superior, diciembre de 2026.
   Une, en este orden, las tres presentaciones: Informe de gestión (con el CDT y UDES Virtual como bloques propios),
   Gestión Administrativa y Financiera y PODIFyT. Se respeta el contenido de cada una; se fusionan las láminas que
   decían lo mismo o que cabían en una sola, y se retiran las portadas, los cierres y las citas repetidas. */

import { deck as informe } from "./deck";
import { deck as financiera } from "./deck-financiera";
import * as podifyt from "./deck-podifyt";

const A = (informe as any).diapositivas as any[];
const B = (financiera as any).diapositivas as any[];

/* índices de cada deck de origen */
const a = (...i: number[]) => i.map((n) => A[n]);
const b = (...i: number[]) => i.map((n) => B[n]);

export const deck: unknown = {
  titulo: "Informe de gestión 2026 · Vicerrectoría Administrativa y Financiera",
  diapositivas: [
    {
      tipo: "portada",
      etiqueta: "Consejo Superior · Diciembre 2026",
      titulo: "Informe de gestión 2026",
      subtitulo: "Vicerrectoría Administrativa y Financiera · Rendición de cuentas al Consejo Superior",
      notas: A[0].notas,
    },
    {
      tipo: "agenda",
      animo: "feliz",
      titulo: "Contenido",
      items: [
        { titulo: "Balance y resultados del año", detalle: "Seis pilares del PDI y 42 indicadores" },
        { titulo: "CDT UDES Magdalena Medio", detalle: "Investigación, alianzas y obras de la Finca Santa Rita" },
        { titulo: "UDES Virtual · Innovación Educativa", detalle: "Producción de recursos y formación profesoral" },
        { titulo: "Gestión Administrativa y Financiera", detalle: "Solidez financiera, créditos y modernización" },
        { titulo: "PODIFyT 2026–2035", detalle: "Plan operativo de infraestructura física y tecnológica" },
        { titulo: "Retos y hoja de ruta 2027", detalle: "Lo que viene y cómo lo abordamos" },
      ],
      notas: "Cada bloque tiene a su responsable: el CDT (doctor Omar Camilo), UDES Virtual (ingeniera Maya Siam), la gestión financiera (doctora Angélica María) y el PODIFyT (ingeniera Gloria Liliana). Al final, los retos y la hoja de ruta de 2027.",
    },

    /* ---------- 1 · Informe de gestión ---------- */
    ...a(2, 3, 5, 6, 7, 8),

    /* ---------- CDT ---------- */
    ...a(9, 10, 11, 12, 13),

    /* ---------- UDES Virtual ---------- */
    ...a(14, 15, 16, 17),

    /* ---------- Gestión Administrativa y Financiera ---------- */
    {
      tipo: "seccion",
      animo: "excelente",
      numero: "03",
      kicker: "Gestión Administrativa y Financiera UDES 2026",
      titulo: "De la Operación al Respaldo Estratégico",
      bajada: "La solidez organizacional sostiene el crecimiento académico. ICETEX y Fondo de Sostenibilidad.",
      notas: B[0].notas,
    },
    ...b(1, 2),
    {
      tipo: "tabla",
      titulo: "Programa UDES PRO",
      titular: "Créditos con 0 % de intereses a estudiantes UDES: 485 créditos aprobados",
      columnas: ["Campus", "Pregrado y posgrado 2026", "Técnicos 2027", "Total"],
      filas: [
        ["Bucaramanga", "169", "41", "210 (43 %)"],
        ["Cúcuta", "145", "14", "159 (33 %)"],
        ["Valledupar", "104", "12", "116 (24 %)"],
        ["Total", "418", "67", "485"],
      ],
      nota: "418 créditos de pregrado y posgrado (86 % del total) y 67 de técnicos laborales (14 %; Bucaramanga concentra el 61 %, 41 créditos). Apoyo financiero directo en los tres campus.",
    },
    ...b(5, 6, 7),

    /* ---------- PODIFyT ---------- */
    /* Versión breve del PODIFyT (Plan_Operativo_Infraestructura_2026-2035.pptx) */
    ...podifyt.bloque,

    /* ---------- Retos, hoja de ruta y cierre ---------- */
    ...a(18, 19, 20, 21, 22),
  ],
};
