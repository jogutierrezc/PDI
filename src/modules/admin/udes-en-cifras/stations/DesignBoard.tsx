/* El tablero de Diseño visual: la ficha como secciones que se pliegan y
   bloques de una sola línea.

   Tres maneras de ordenar, las tres sobre la misma lista:
   - marcar varios (o una sección entera) y decir dónde van, con «Mover aquí»
     en el mapa de secciones o en la sección, o con «Elegir el lugar»;
   - arrastrar un bloque, lo marcado o una sección;
   - las flechas, para quien trabaja con teclado.

   Los ajustes de cada bloque se abren solo cuando se piden. */

import { useEffect, useRef, useState } from "react";
import type { DragEvent, ReactNode } from "react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { useGSAP } from "@gsap/react";
import { Icon } from "../../../../components/ui/Icon";
import { moveBlocks, placeSection, stepBlocks, stepSection, toSections } from "./design-order";
import type { Section, Target } from "./design-order";
import "./design-board.css";

gsap.registerPlugin(useGSAP, Flip);

export type BoardBlock = { tempId: string; kind: string; visible: boolean };

/** Clave de la sección de antes del primer separador. */
const TOP = "inicio";
const keyOf = (s: Section<BoardBlock>) => s.header?.tempId ?? TOP;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Drag = { section: string } | { blocks: Set<string> };

export function DesignBoard<T extends BoardBlock>({
  blocks,
  canEdit,
  collapsed,
  onCollapsed,
  nameOf,
  typeOf,
  noteOf,
  settingsOf,
  onReorder,
  onVisible,
  onRemove,
  onNewSection,
  canUndo,
  onUndo,
  dirty,
  saving,
  onSave,
  children,
}: {
  blocks: T[];
  canEdit: boolean;
  /** Secciones plegadas (viven fuera para que guardar no las vuelva a abrir). */
  collapsed: ReadonlySet<string>;
  onCollapsed: (next: Set<string>) => void;
  nameOf: (block: T) => string;
  typeOf: (block: T) => string;
  /** Aviso corto en la línea del bloque (p. ej. se muestra dentro de otro). */
  noteOf: (block: T) => string | null;
  settingsOf: (block: T) => ReactNode;
  onReorder: (next: T[]) => void;
  onVisible: (ids: Set<string>, visible: boolean) => void;
  onRemove: (ids: Set<string>) => void;
  /** Crea un separador al final con esos bloques debajo y devuelve su clave. */
  onNewSection: (ids: Set<string>) => string;
  canUndo: boolean;
  onUndo: () => void;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  /** Arma la pantalla alrededor del tablero. */
  children: (board: ReactNode, map: ReactNode) => ReactNode;
}) {
  const sections = toSections(blocks);
  const named = sections.filter((s) => s.header);
  const shown = sections.filter((s) => s.header || s.items.length || named.length === 0);

  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [placing, setPlacing] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [moved, setMoved] = useState<Set<string>>(new Set());
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const lastPicked = useRef<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const flip = useRef<Flip.FlipState | null>(null);

  // Lo marcado que sigue existiendo (deshacer o quitar pueden dejar claves viejas).
  const selected = new Set(blocks.filter((b) => b.kind !== "separador" && picked.has(b.tempId)).map((b) => b.tempId));
  const clear = () => {
    setPicked(new Set());
    setPlacing(false);
    lastPicked.current = null;
  };

  useEffect(() => {
    if (!selected.size) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (placing) setPlacing(false);
      else clear();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (!moved.size) return;
    const timer = window.setTimeout(() => setMoved(new Set()), 1400);
    return () => window.clearTimeout(timer);
  }, [moved]);

  // Cada fila llega desde donde estaba: así se ve a dónde fue lo que se movió.
  const orderKey = blocks.map((b) => b.tempId).join("|");
  useGSAP(
    () => {
      const state = flip.current;
      flip.current = null;
      if (!state || !root.current) return;
      Flip.from(state, {
        targets: root.current.querySelectorAll("[data-flip-id]"),
        duration: 0.28,
        ease: "power3.out",
        nested: true,
        onEnter: (els) => gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.2 }),
      });
    },
    { dependencies: [orderKey], scope: root },
  );

  const reorder = (next: T[]) => {
    if (next.every((b, i) => b === blocks[i])) return;
    if (root.current && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      flip.current = Flip.getState(root.current.querySelectorAll("[data-flip-id]"));
    }
    onReorder(next);
  };

  const expandSection = (key: string) => {
    if (!collapsed.has(key)) return;
    const next = new Set(collapsed);
    next.delete(key);
    onCollapsed(next);
  };
  const toggleSection = (key: string) => {
    const next = new Set(collapsed);
    if (!next.delete(key)) next.add(key);
    onCollapsed(next);
  };

  /** Lleva bloques a un destino, abre esa sección y los deja señalados un momento. */
  const send = (ids: Set<string>, target: Target) => {
    reorder(moveBlocks(blocks, ids, target));
    const key = "before" in target ? keyOf(sections.find((s) => s.items.some((b) => b.tempId === target.before)) ?? sections[0]) : (target.section ?? TOP);
    expandSection(key);
    setMoved(new Set(ids));
    clear();
  };

  const pick = (id: string, range: boolean) => {
    const next = new Set(selected);
    const on = !next.has(id);
    const visibleOrder = shown.filter((s) => !collapsed.has(keyOf(s))).flatMap((s) => s.items.map((b) => b.tempId));
    const a = lastPicked.current ? visibleOrder.indexOf(lastPicked.current) : -1;
    const b = visibleOrder.indexOf(id);
    const ids = range && a >= 0 && b >= 0 ? visibleOrder.slice(Math.min(a, b), Math.max(a, b) + 1) : [id];
    for (const x of ids) if (on) next.add(x); else next.delete(x);
    lastPicked.current = id;
    setPicked(next);
    if (!next.size) setPlacing(false);
  };

  const pickSection = (section: Section<T>, on: boolean) => {
    const next = new Set(selected);
    for (const b of section.items) if (on) next.add(b.tempId); else next.delete(b.tempId);
    setPicked(next);
    if (!next.size) setPlacing(false);
  };

  const endDrag = () => {
    setDrag(null);
    setOver(null);
  };
  const startDrag = (e: DragEvent, value: Drag) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", "");
    setDrag(value);
  };
  const allow = (e: DragEvent, mark: string) => {
    if (!drag) return;
    e.preventDefault();
    if (over !== mark) setOver(mark);
  };

  const dropOnSection = (section: Section<T>) => {
    if (!drag) return;
    if ("blocks" in drag) send(drag.blocks, { section: section.header?.tempId ?? null, at: "end" });
    else if (section.header) {
      // Hacia abajo cae después de la sección apuntada; hacia arriba, antes.
      const from = named.findIndex((s) => s.header!.tempId === drag.section);
      const to = named.findIndex((s) => s.header!.tempId === section.header!.tempId);
      reorder(placeSection(blocks, drag.section, from < to ? (named[to + 1]?.header!.tempId ?? null) : section.header.tempId));
    }
    endDrag();
  };

  const slot = (target: Target, label: string, key: string) => (
    <li key={key} className="odb-slot">
      <button type="button" onClick={() => send(selected, target)} aria-label={label}>
        <span>Colocar aquí</span>
      </button>
    </li>
  );

  const sectionName = (s: Section<T>) => (s.header ? nameOf(s.header) : named.length ? "Antes de la primera sección" : "Bloques de la ficha");

  const allCollapsed = shown.every((s) => collapsed.has(keyOf(s)));

  const row = (block: T, section: Section<T>) => {
    const id = block.tempId;
    const isOpen = open.has(id);
    const isPicked = selected.has(id);
    const note = noteOf(block);
    const name = nameOf(block);
    return (
      <li
        key={id}
        className="odb-row"
        data-flip-id={id}
        data-picked={isPicked || undefined}
        data-hidden={!block.visible || undefined}
        data-moved={moved.has(id) || undefined}
        data-dragging={(drag && "blocks" in drag && drag.blocks.has(id)) || undefined}
        data-over={over === id || undefined}
        onDragOver={(e) => allow(e, id)}
        onDrop={(e) => {
          e.preventDefault();
          if (drag && "blocks" in drag) send(drag.blocks, { before: id });
          else dropOnSection(section);
          endDrag();
        }}
      >
        <div
          className="odb-row__line"
          draggable={canEdit}
          onDragStart={(e) => startDrag(e, { blocks: isPicked ? new Set(selected) : new Set([id]) })}
          onDragEnd={endDrag}
        >
          {canEdit && (
            <>
              <span className="odb-grip" aria-hidden="true"><Icon name="grip" size={15} /></span>
              <label className="odb-check">
                <input type="checkbox" checked={isPicked} onChange={() => {}} onClick={(e) => pick(id, e.shiftKey)} aria-label={`Marcar ${name}`} />
              </label>
            </>
          )}
          <button
            type="button"
            className="odb-row__name"
            aria-expanded={isOpen}
            onClick={() => {
              const next = new Set(open);
              if (!next.delete(id)) next.add(id);
              setOpen(next);
            }}
          >
            <strong>{name}</strong>
            <small>
              {typeOf(block) !== name && <span>{typeOf(block)}</span>}
              {note && <em>{note}</em>}
            </small>
            <span className="odb-row__more">{isOpen ? "Cerrar" : "Ajustes"} <Icon name="chevron-down" size={14} /></span>
          </button>
          <button
            type="button"
            className="odb-icon"
            disabled={!canEdit}
            aria-pressed={!block.visible}
            title={block.visible ? "Visible. Toca para ocultar" : "Oculto. Toca para mostrar"}
            aria-label={block.visible ? `Ocultar ${name}` : `Mostrar ${name}`}
            onClick={() => onVisible(new Set([id]), !block.visible)}
          >
            <Icon name={block.visible ? "eye" : "eye-off"} size={16} />
          </button>
        </div>
        {isOpen && (
          <div className="odb-row__panel">
            {settingsOf(block)}
            {canEdit && (
              <div className="odb-row__actions">
                <button type="button" className="button-ghost" onClick={() => reorder(stepBlocks(blocks, new Set([id]), -1))} disabled={blocks[0] === block}>
                  <Icon name="chevron-down" size={14} style={{ transform: "rotate(180deg)" }} /> Subir
                </button>
                <button type="button" className="button-ghost" onClick={() => reorder(stepBlocks(blocks, new Set([id]), 1))} disabled={blocks[blocks.length - 1] === block}>
                  <Icon name="chevron-down" size={14} /> Bajar
                </button>
                <button type="button" className="button-ghost" onClick={() => onRemove(new Set([id]))}>
                  <Icon name="trash" size={14} /> Quitar de la ficha
                </button>
              </div>
            )}
          </div>
        )}
      </li>
    );
  };

  const board = (
    <div className="odb" ref={root} data-placing={placing || undefined}>
      <div className="odb-toolbar">
        <p>{canEdit ? "Marca uno o varios bloques y elige a qué sección van. También puedes arrastrarlos." : "La ficha, sección por sección."}</p>
        {shown.length > 1 && (
          <button type="button" className="button-ghost" onClick={() => onCollapsed(allCollapsed ? new Set() : new Set(shown.map(keyOf)))}>
            {allCollapsed ? "Abrir todas" : "Plegar todas"}
          </button>
        )}
      </div>

      {shown.map((section) => {
        const key = keyOf(section);
        const header = section.header;
        const isCollapsed = collapsed.has(key);
        const chosen = section.items.filter((b) => selected.has(b.tempId)).length;
        const hidden = section.items.filter((b) => !b.visible).length;
        const position = header ? named.findIndex((s) => s.header === header) : -1;
        const settingsOpen = header ? open.has(header.tempId) : false;
        return (
          <section key={key} className="odb-section" id={`odb-${key}`} data-flip-id={`sec-${key}`} data-hidden={(header && !header.visible) || undefined}>
            <div
              className="odb-section__head"
              data-over={over === `sec:${key}` || undefined}
              draggable={canEdit && Boolean(header)}
              onDragStart={(e) => header && startDrag(e, { section: header.tempId })}
              onDragEnd={endDrag}
              onDragOver={(e) => allow(e, `sec:${key}`)}
              onDrop={(e) => {
                e.preventDefault();
                dropOnSection(section);
              }}
            >
              {canEdit && (
                <>
                  <span className="odb-grip" aria-hidden="true">{header && <Icon name="grip" size={15} />}</span>
                  <label className="odb-check">
                    <input
                      type="checkbox"
                      disabled={!section.items.length}
                      checked={section.items.length > 0 && chosen === section.items.length}
                      ref={(el) => {
                        if (el) el.indeterminate = chosen > 0 && chosen < section.items.length;
                      }}
                      onChange={(e) => pickSection(section, e.target.checked)}
                      aria-label={`Marcar todos los bloques de ${sectionName(section)}`}
                    />
                  </label>
                </>
              )}
              <button type="button" className="odb-section__title" aria-expanded={!isCollapsed} onClick={() => toggleSection(key)}>
                <Icon name="chevron-down" size={16} />
                <h3>{sectionName(section)}</h3>
                <small>
                  {count(section.items.length, "bloque", "bloques")}
                  {hidden > 0 && ` · ${count(hidden, "oculto", "ocultos")}`}
                  {header && !header.visible && " · separador oculto"}
                </small>
              </button>
              {selected.size > 0 && chosen < selected.size ? (
                <button type="button" className="odb-here" onClick={() => send(selected, { section: header?.tempId ?? null, at: "end" })}>
                  Mover aquí
                </button>
              ) : (
                header &&
                canEdit && (
                  <span className="odb-section__tools">
                    <button type="button" className="odb-icon" aria-label={`Subir la sección ${sectionName(section)}`} disabled={position === 0} onClick={() => reorder(stepSection(blocks, header.tempId, -1))}>
                      <Icon name="chevron-down" size={15} style={{ transform: "rotate(180deg)" }} />
                    </button>
                    <button type="button" className="odb-icon" aria-label={`Bajar la sección ${sectionName(section)}`} disabled={position === named.length - 1} onClick={() => reorder(stepSection(blocks, header.tempId, 1))}>
                      <Icon name="chevron-down" size={15} />
                    </button>
                    <button
                      type="button"
                      className="odb-icon"
                      aria-expanded={settingsOpen}
                      aria-label={`Editar la sección ${sectionName(section)}`}
                      onClick={() => {
                        const next = new Set(open);
                        if (!next.delete(header.tempId)) next.add(header.tempId);
                        setOpen(next);
                      }}
                    >
                      <Icon name="pen" size={15} />
                    </button>
                  </span>
                )
              )}
            </div>
            {header && settingsOpen && (
              <div className="odb-row__panel odb-section__panel">
                {settingsOf(header)}
                <div className="odb-row__actions">
                  <button type="button" className="button-ghost" onClick={() => onVisible(new Set([header.tempId]), !header.visible)}>
                    <Icon name={header.visible ? "eye-off" : "eye"} size={14} /> {header.visible ? "Ocultar el separador" : "Mostrar el separador"}
                  </button>
                  <button type="button" className="button-ghost" onClick={() => onRemove(new Set([header.tempId]))}>
                    <Icon name="trash" size={14} /> Quitar la sección (sus bloques se quedan)
                  </button>
                </div>
              </div>
            )}
            <div className="odb-section__body" data-open={!isCollapsed || undefined}>
              <ol>
                {section.items.map((block) => [
                  placing && !selected.has(block.tempId) ? slot({ before: block.tempId }, `Colocar antes de ${nameOf(block)}`, `slot-${block.tempId}`) : null,
                  row(block, section),
                ])}
                {placing && slot({ section: header?.tempId ?? null, at: "end" }, `Colocar al final de ${sectionName(section)}`, "slot-fin")}
                {!section.items.length && !placing && <li className="odb-empty">Sección vacía. Marca bloques y toca «Mover aquí», o arrástralos a su título.</li>}
              </ol>
            </div>
          </section>
        );
      })}

      {(selected.size > 0 || dirty) && canEdit && (
        <div className="odb-bar" role="toolbar" aria-label={selected.size ? "Acciones para lo marcado" : "Cambios sin guardar"}>
          {selected.size > 0 ? (
            <>
              <strong aria-live="polite">{placing ? "Toca «Colocar aquí» en el lugar" : count(selected.size, "bloque marcado", "bloques marcados")}</strong>
              <button type="button" className="button-primary" aria-pressed={placing} onClick={() => {
                if (!placing) onCollapsed(new Set());
                setPlacing(!placing);
              }}>
                {placing ? "Cancelar" : "Elegir el lugar"}
              </button>
              <button
                type="button"
                className="button-secondary"
                onClick={() => {
                  const key = onNewSection(selected);
                  setOpen(new Set([...open, key]));
                  setMoved(new Set(selected));
                  clear();
                  window.setTimeout(() => document.getElementById(`odb-${key}`)?.scrollIntoView({ block: "center" }), 0);
                }}
              >
                Nueva sección
              </button>
              <span className="odb-bar__icons">
                <button type="button" className="odb-icon" title="Mostrar" aria-label="Mostrar lo marcado" onClick={() => onVisible(selected, true)}><Icon name="eye" size={16} /></button>
                <button type="button" className="odb-icon" title="Ocultar" aria-label="Ocultar lo marcado" onClick={() => onVisible(selected, false)}><Icon name="eye-off" size={16} /></button>
                <button type="button" className="odb-icon" title="Quitar de la ficha" aria-label="Quitar lo marcado de la ficha" onClick={() => { onRemove(selected); clear(); }}><Icon name="trash" size={16} /></button>
                <button type="button" className="odb-icon" title="Desmarcar (Esc)" aria-label="Desmarcar todo" onClick={clear}><Icon name="close" size={16} /></button>
              </span>
            </>
          ) : (
            <>
              <strong>Cambios sin guardar</strong>
              {canUndo && (
                <button type="button" className="button-secondary" onClick={onUndo}>
                  <Icon name="undo" size={14} /> Deshacer
                </button>
              )}
              <button type="button" className="button-primary" disabled={saving} onClick={onSave}>
                {saving ? "Guardando…" : "Guardar diseño"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  const map = (
    <nav className="odb-map" aria-label="Secciones de la ficha">
      <span className="odb-map__label">{selected.size ? `¿A dónde van los ${selected.size}?` : "Secciones"}</span>
      <ol>
        {shown.map((section) => {
          const key = keyOf(section);
          return (
            <li
              key={key}
              data-over={over === `map:${key}` || undefined}
              onDragOver={(e) => allow(e, `map:${key}`)}
              onDrop={(e) => {
                e.preventDefault();
                dropOnSection(section);
              }}
            >
              <button
                type="button"
                data-target={selected.size > 0 || undefined}
                onClick={() => {
                  if (selected.size) send(selected, { section: section.header?.tempId ?? null, at: "end" });
                  else expandSection(key);
                  const behavior = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
                  window.setTimeout(() => document.getElementById(`odb-${key}`)?.scrollIntoView({ behavior, block: "start" }), 0);
                }}
              >
                <span>{sectionName(section)}</span>
                <small>{selected.size ? <Icon name="arrow-right" size={13} /> : section.items.length}</small>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );

  return <>{children(board, map)}</>;
}
