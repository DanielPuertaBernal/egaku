import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { useI18n } from "../i18n";
import { shapeText } from "./shapeText";
import { getShape, shapesByLibrary, type LibraryId, type ShapeDef } from "./shapes";

const PREVIEW_W = 56;
const PREVIEW_H = 40;

/** A small drawing of a shape, made from the same outline the canvas uses. */
export function ShapePreview({ def, width = PREVIEW_W, height = PREVIEW_H }: { def: ShapeDef; width?: number; height?: number }) {
  const { w, h } = def.size;
  const pad = 2;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <g fill="var(--ai-soft)" stroke="var(--ai)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
        <path d={def.outline(w, h)} vectorEffect="non-scaling-stroke" />
        {(def.details?.(w, h) ?? []).map((d, i) => (
          <path key={i} d={d} fill="none" vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}

interface DragState {
  key: string;
  startX: number;
  startY: number;
  active: boolean;
}

export interface ShapeLibraryProps {
  /** `at` is the pointer position in the window when the shape was dropped, or null for a click. */
  onPlace(key: string, at: { x: number; y: number } | null): void;
  /** True when the window position is over the canvas stage. */
  isOverStage(x: number, y: number): boolean;
}

/** The searchable shape libraries. Click places a shape at the center of the view; drag drops it. */
export function ShapeLibrary({ onPlace, isOverStage }: ShapeLibraryProps) {
  const { t } = useI18n();
  const texts = useMemo(() => shapeText(t), [t]);
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<LibraryId>>(new Set());
  const [ghost, setGhost] = useState<{ key: string; x: number; y: number } | null>(null);
  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const onPlaceRef = useRef(onPlace);
  const overRef = useRef(isOverStage);
  onPlaceRef.current = onPlace;
  overRef.current = isOverStage;

  const groups = shapesByLibrary(query, texts);
  const searching = query.trim() !== "";

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      if (!d.active && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 5) return;
      d.active = true;
      setGhost({ key: d.key, x: e.clientX, y: e.clientY });
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      drag.current = null;
      setGhost(null);
      if (!d || !d.active) return;
      suppressClick.current = true;
      if (overRef.current(e.clientX, e.clientY)) onPlaceRef.current(d.key, { x: e.clientX, y: e.clientY });
    };
    const cancel = () => {
      drag.current = null;
      setGhost(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
  }, []);

  const startDrag = (e: ReactPointerEvent, key: string) => {
    if (e.button !== 0) return;
    suppressClick.current = false;
    drag.current = { key, startX: e.clientX, startY: e.clientY, active: false };
  };

  const ghostDef = ghost ? getShape(ghost.key) : undefined;

  return (
    <aside className="cv-library" aria-label={t("canvas.libraries")}>
      <div className="cv-library__search">
        <input
          type="search"
          aria-label={t("canvas.searchLabel")}
          name="shape-search"
          autoComplete="off"
          spellCheck={false}
          placeholder={t("canvas.searchPlaceholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape" && query) {
              e.preventDefault();
              setQuery("");
            }
          }}
        />
      </div>
      <div className="cv-library__list">
        {groups.length === 0 && <p className="cv-library__empty" role="status">{t("canvas.searchEmpty", { query: query.trim() })}</p>}
        {groups.map(({ library, shapes }) => {
          const open = searching || !collapsed.has(library.id);
          return (
            <section key={library.id} className="cv-library__section">
              <button
                type="button"
                className="cv-library__head"
                aria-expanded={open}
                aria-controls={`cv-lib-${library.id}`}
                onClick={() =>
                  setCollapsed((s) => {
                    const next = new Set(s);
                    if (next.has(library.id)) next.delete(library.id);
                    else next.add(library.id);
                    return next;
                  })
                }
              >
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="cv-library__chev" data-open={open}>
                  <path d="M3 1.5l4 3.5-4 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>{library.label}</span>
                <span className="cv-library__count">{shapes.length}</span>
              </button>
              {open && (
                <ul id={`cv-lib-${library.id}`} className="cv-library__grid">
                  {shapes.map((s) => (
                    <li key={s.key}>
                      <button
                        type="button"
                        className="cv-shape"
                        data-shape={s.key}
                        title={`${texts.label(s)}: ${texts.description(s)}`}
                        onPointerDown={(e) => startDrag(e, s.key)}
                        onClick={() => {
                          if (suppressClick.current) {
                            suppressClick.current = false;
                            return;
                          }
                          onPlace(s.key, null);
                        }}
                      >
                        <ShapePreview def={s} />
                        <span className="cv-shape__label">{texts.label(s)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      {ghost && ghostDef && (
        <div className="cv-ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true">
          <ShapePreview def={ghostDef} width={72} height={52} />
        </div>
      )}
    </aside>
  );
}
