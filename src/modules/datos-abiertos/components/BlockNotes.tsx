/* =============================================================================
   Notas de procedencia bajo un bloque de la ficha (0300).

   Cada nota explica de dónde viene la cifra del conjunto que la lleva. Salen
   bajo el bloque, con el nombre del conjunto, y no se pintan si no hay nada
   escrito: una ficha sin notas queda igual que antes.
   ========================================================================== */

import type { NoteTarget } from "../data/notes";
import "./block-notes.css";

export function BlockNotes({ notes }: { notes: (NoteTarget & { text?: string; cut?: string })[] }) {
  if (notes.length === 0) return null;
  return (
    <aside className="od-notes" aria-label="Notas sobre el origen de las cifras">
      <h3 className="od-notes__title">{notes.length === 1 ? "Nota sobre las cifras" : "Notas sobre las cifras"}</h3>
      <ul className="od-notes__list">
        {notes.map((note) => (
          <li key={note.key} className="od-notes__item">
            {notes.length > 1 || note.label ? <strong>{note.label}</strong> : null}
            {note.cut && <p className="od-notes__cut">{note.cut}</p>}
            {note.text && <p>{note.text}</p>}
          </li>
        ))}
      </ul>
    </aside>
  );
}
