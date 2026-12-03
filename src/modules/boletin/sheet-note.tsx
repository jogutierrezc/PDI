/* =============================================================================
   Boletín · la nota de procedencia y el tipo de corte de una hoja (0300).

   `compose` envuelve cada hoja con lo que la intranet escribió para su conjunto
   (`note`) y con el tipo de corte que sale de cómo se reporta (`cut`: anual o
   semestral). `DatasetSheet` e `IndicatorSheet` lo leen aquí y lo ponen en su
   franja de notas. Sin nada que decir, la hoja queda como antes.
   ========================================================================== */

import { createContext, useContext } from "react";
import type { ReactNode } from "react";

export interface SheetNoteValue {
  note?: string;
  cut?: string;
}

const SheetNoteContext = createContext<SheetNoteValue>({});

export function SheetNote({ text, cut, children }: { text: string | undefined; cut?: string; children: ReactNode }) {
  if (!text && !cut) return <>{children}</>;
  return <SheetNoteContext.Provider value={{ note: text, cut }}>{children}</SheetNoteContext.Provider>;
}

export const useSheetNote = () => useContext(SheetNoteContext);
