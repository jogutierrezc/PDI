/* =============================================================================
   Boletín · cuándo se descargó (o imprimió) el documento.

   El PDF sale del diálogo de impresión del navegador, así que el momento de la
   descarga es el de abrir el documento: se fija una vez y todas las páginas
   (portada y pies) dicen la misma fecha y hora.
   ========================================================================== */

import { createContext, useContext } from "react";

export const GeneratedAtContext = createContext<Date | null>(null);

const full = new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeStyle: "short" });
const short = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" });

export const stampLong = (date: Date) => `Descargado el ${full.format(date)}`;
export const stampShort = (date: Date) => `Descargado ${short.format(date)}`;

export const useGeneratedAt = () => useContext(GeneratedAtContext);
