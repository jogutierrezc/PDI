/* =============================================================================
   Notas de procedencia (0300): de dónde viene cada cifra.

   Una caja por indicador, desglose, mapa, tabla o visor del informe. Lo que se
   escribe aquí sale bajo el bloque en la ficha pública y como fila «Nota» en la
   hoja del Boletín en PDF. Una caja vacía no publica nada.
   ========================================================================== */

import { useMemo, useState } from "react";
import { NOTE_MAX, cleanNote, noteTargets } from "../../../datos-abiertos/data/notes";
import type { Report } from "../../../datos-abiertos/data/types";
import { useSaveNotes } from "../od-data";
import { Panel, SaveState } from "../ui";

export function NotesPanel({ report, canEdit }: { report: Report; canEdit: boolean }) {
  const saved = report.notes ?? {};
  // La clave del estado cambia al releer: lo guardado reemplaza al borrador.
  const version = JSON.stringify(saved);
  return <NotesEditor key={version} report={report} saved={saved} canEdit={canEdit} />;
}

function NotesEditor({ report, saved, canEdit }: { report: Report; saved: Record<string, string>; canEdit: boolean }) {
  const save = useSaveNotes();
  const targets = useMemo(() => noteTargets(report), [report]);
  const [draft, setDraft] = useState<Record<string, string>>(saved);

  const changes = Object.fromEntries(
    [...new Set([...Object.keys(saved), ...Object.keys(draft)])]
      .filter((key) => cleanNote(draft[key]) !== cleanNote(saved[key]))
      .map((key) => [key, cleanNote(draft[key])]),
  );
  const dirty = Object.keys(changes).length;
  // Notas guardadas sobre un conjunto que ya no existe: se muestran para poder borrarlas.
  const known = new Set(targets.map((t) => t.key));
  const orphans = Object.keys(saved).filter((key) => !known.has(key));
  const groups = [...new Set(targets.map((t) => t.group))];

  const field = (key: string, label: string) => (
    <label key={key} className="oda-note">
      <span>{label}</span>
      <textarea
        rows={2}
        maxLength={NOTE_MAX}
        value={draft[key] ?? ""}
        disabled={!canEdit}
        placeholder="Ej.: Cifras del SNIES con corte a 31 de octubre; no incluye programas en convenio."
        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
      />
    </label>
  );

  return (
    <Panel
      id="notas"
      title="Notas sobre el origen de las cifras"
      description="Explican de dónde viene cada cifra. Salen bajo el bloque en la ficha pública y en la hoja del Boletín en PDF. Déjelas vacías donde no haga falta."
      actions={
        canEdit ? (
          <>
            <SaveState pending={save.isPending} error={save.error} success={save.isSuccess && dirty === 0} />
            <button type="button" className="button-primary" disabled={!dirty || save.isPending} onClick={() => save.mutate({ reportId: report.uuid!, changes })}>
              {dirty ? `Guardar ${dirty} ${dirty === 1 ? "nota" : "notas"}` : "Sin cambios"}
            </button>
          </>
        ) : null
      }
    >
      {targets.length === 0 && orphans.length === 0 && <p className="oda-block__note">Este informe aún no tiene conjuntos de datos a los que escribirles una nota.</p>}
      {groups.map((group) => (
        <fieldset key={group} className="oda-notes-group">
          <legend>{group}</legend>
          {targets.filter((t) => t.group === group).map((t) => field(t.key, t.label))}
        </fieldset>
      ))}
      {orphans.length > 0 && (
        <fieldset className="oda-notes-group">
          <legend>De conjuntos que ya no están</legend>
          {orphans.map((key) => field(key, key))}
        </fieldset>
      )}
    </Panel>
  );
}
