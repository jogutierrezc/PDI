/* =============================================================================
   «Generar informe»: boletines publicados o un PDF nuevo.

   Dos caminos, en pestañas:
   · Boletines publicados: las ediciones en PDF que Planeación ya liberó, del
     informe que se está leyendo y del boletín global. Son la versión oficial
     para citar. Si el informe no tiene edición propia, se ofrece su boletín en
     vivo, armado con la plantilla del global.
   · Generar PDF ahora: abre el boletín en vivo con el diálogo «Guardar como
     PDF». Cada página dice cuándo se descargó (BulletinDocument).

   Nada se ofrece que Planeación no haya liberado: sin boletín publicado, la
   pestaña de generar no aparece.
   ========================================================================== */

import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Icon } from "../../../components/ui/Icon";
import { Modal } from "../../../components/ui/Modal";
import { bulletinFileUrl, usePublicBulletins } from "../../boletin/data";
import { resolvePublicBulletin } from "../../boletin/BulletinDownload";
import { bulletinSlug } from "../../boletin/model";
import type { OpenDataCatalog, Report } from "../data/types";
import "./generate-report.css";

type Tab = "publicados" | "generar";

const dateFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric" });
const when = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateFormat.format(date);
};
const size = (bytes: number) => (bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export function GenerateReportDialog({
  catalog,
  report,
  start = "publicados",
  onClose,
}: {
  catalog: OpenDataCatalog;
  report: Report;
  start?: Tab;
  onClose: () => void;
}) {
  const bundle = usePublicBulletins(catalog.period?.uuid);
  const [tab, setTab] = useState<Tab>(start);
  const id = useId();

  const own = resolvePublicBulletin(bundle.data, catalog, bulletinSlug(report.slug));
  const global = resolvePublicBulletin(bundle.data, catalog, bulletinSlug(null));
  const editionsOf = (rowId: string | undefined, derived: boolean | undefined) =>
    !rowId || derived || !bundle.data ? [] : bundle.data.editions.filter((e) => e.bulletin_id === rowId);

  const ownEditions = editionsOf(own?.row.id, own?.derived);
  const globalEditions = editionsOf(global?.row.id, global?.derived);
  const canGenerate = Boolean(own || global);
  const shown: Tab = canGenerate ? tab : "publicados";

  const live = (slug: string) => `/datos-abiertos/boletines/${slug}?imprimir`;

  return createPortal(
    <Modal
      title="Informe en PDF"
      description={`Descarga un boletín ya publicado o genera uno con ${report.name}.`}
      onClose={onClose}
      size="form"
    >
      <div className="gr">
        {canGenerate && (
          <div className="gr__tabs" role="tablist" aria-label="Qué quiere hacer">
            {(
              [
                ["publicados", "Boletines publicados"],
                ["generar", "Generar PDF ahora"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`${id}-${key}`}
                aria-selected={shown === key}
                aria-controls={`${id}-panel`}
                tabIndex={shown === key ? 0 : -1}
                className="gr__tab"
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${shown}`} className="gr__panel">
          {shown === "publicados" ? (
            <>
              {bundle.isPending && <p className="gr__note">Buscando boletines publicados…</p>}
              {!bundle.isPending && ownEditions.length + globalEditions.length === 0 && (
                <p className="gr__note">
                  {canGenerate
                    ? "Este informe todavía no tiene una edición en PDF publicada. Puede generar el boletín en vivo desde la otra pestaña."
                    : "Planeación todavía no ha publicado un boletín de este periodo."}
                </p>
              )}
              <ul className="gr__list">
                {[...ownEditions.map((e) => ({ e, scope: report.name })), ...globalEditions.map((e) => ({ e, scope: "Boletín global" }))].map(({ e, scope }) => (
                  <li key={e.id}>
                    <span className="gr__ic" aria-hidden="true">
                      PDF
                    </span>
                    <span className="gr__txt">
                      <b>{e.title || e.label}</b>
                      <small>
                        {scope} · {e.cut_label || e.period_label} · publicado el {when(e.published_at)} · {size(e.file_size)}
                      </small>
                    </span>
                    <a className="gr__go" href={bulletinFileUrl(e.file_path)} target="_blank" rel="noreferrer" aria-label={`Abrir ${e.title || e.label}`}>
                      <Icon name="download" size={16} /> Abrir
                    </a>
                  </li>
                ))}
              </ul>
              <p className="gr__foot">
                <Link to="/datos-abiertos/boletines" onClick={onClose}>
                  Ver todos los boletines
                </Link>
              </p>
            </>
          ) : (
            <>
              <p className="gr__note">
                Se abre el boletín con las cifras tal como están hoy y el diálogo para guardarlo como PDF. Cada página dice cuándo se descargó.
              </p>
              <ul className="gr__list">
                {own && (
                  <li>
                    <span className="gr__ic" aria-hidden="true">
                      PDF
                    </span>
                    <span className="gr__txt">
                      <b>Solo {report.name}</b>
                      <small>La ficha con sus indicadores, desgloses, notas y fuentes.</small>
                    </span>
                    <Link className="gr__go" to={live(own.row.slug)} target="_blank" onClick={onClose}>
                      <Icon name="download" size={16} /> Generar
                    </Link>
                  </li>
                )}
                {global && (
                  <li>
                    <span className="gr__ic" aria-hidden="true">
                      PDF
                    </span>
                    <span className="gr__txt">
                      <b>Boletín completo</b>
                      <small>Los {catalog.reports.length} informes en un solo PDF, con portada y capítulos.</small>
                    </span>
                    <Link className="gr__go" to={live(global.row.slug)} target="_blank" onClick={onClose}>
                      <Icon name="download" size={16} /> Generar
                    </Link>
                  </li>
                )}
              </ul>
            </>
          )}
        </div>
      </div>
    </Modal>,
    document.body,
  );
}
