import type {
  ArrowHead,
  Canvas,
  CanvasElement,
  ConnectorElement,
  ImageElement,
  ShapeElement,
  TextElement,
} from "../format/types";
import { expandGroups } from "./model";
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon } from "./icons";

export interface PanelActions {
  style(patch: { fill?: string; stroke?: string; strokeWidth?: number }, coalesce: string): void;
  text(patch: { fontSize?: number; align?: "left" | "center" | "right" }, coalesce: string): void;
  arrows(patch: { startArrow?: ArrowHead; endArrow?: ArrowHead }): void;
  rotate(degrees: number, coalesce: string): void;
  size(w: number, h: number, coalesce: string): void;
  group(): void;
  ungroup(): void;
  routing(routing: "straight" | "orthogonal"): void;
  resetRoute(): void;
  front(): void;
  back(): void;
  remove(): void;
}

const MIN_DIMENSION = 4;
const MAX_DIMENSION = 4000;
const HEX = /^#[0-9a-f]{6}$/i;
const colorValue = (v: string | undefined, fallback: string) => (v && HEX.test(v) ? v : fallback);

function describe(elements: CanvasElement[]): string {
  if (elements.length === 0) return "Nothing selected";
  if (elements.length > 1) return `${elements.length} elements`;
  switch (elements[0].type) {
    case "shape":
      return "Shape";
    case "connector":
      return "Line";
    case "text":
      return "Text";
    default:
      return "Image";
  }
}

export function PropertiesPanel({
  canvas,
  selection,
  actions,
}: {
  canvas: Canvas;
  selection: string[];
  actions: PanelActions;
}) {
  const elements = selection.map((id) => canvas.elements[id]).filter(Boolean);
  const shapes = elements.filter((e): e is ShapeElement => e.type === "shape");
  const connectors = elements.filter((e): e is ConnectorElement => e.type === "connector");
  const texty = elements.filter((e): e is ShapeElement | TextElement => e.type === "shape" || e.type === "text");
  const stroked = [...shapes, ...connectors];

  const firstBox = elements.find((e): e is ShapeElement | TextElement | ImageElement => e.type !== "connector");
  const grouped = elements.some((e) => e.groupId !== undefined);
  const members = expandGroups(canvas, selection);
  const first = canvas.elements[members[0]]?.groupId;
  // Nothing to do for a selection that already is exactly one group.
  const groupable = members.length >= 2 && !(first !== undefined && members.every((id) => canvas.elements[id].groupId === first));

  const firstShape = shapes[0];
  const firstStroked = stroked[0];
  const firstText = texty[0]?.text;
  const firstLine = connectors[0];

  const fill = firstShape?.style.fill;
  const hasFill = fill !== undefined && fill !== "none" && fill !== "transparent";
  const align = firstText?.align ?? "center";

  return (
    <aside className="cv-panel" aria-label="Selection properties">
      <h2 className="cv-panel__title">{describe(elements)}</h2>
      {elements.length === 0 && (
        <p className="cv-panel__hint">Select an element to change its style, or pick a tool and drag on the canvas.</p>
      )}

      {firstBox && (
        <div className="cv-field">
          <label htmlFor="cv-rotation">Rotation (degrees)</label>
          <input
            id="cv-rotation"
            type="number"
            name="rotation"
            autoComplete="off"
            inputMode="numeric"
            min={0}
            max={359}
            step={1}
            value={Math.round((firstBox.rotation ?? 0) * 100) / 100}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (e.target.value !== "" && Number.isFinite(v)) actions.rotate(v, "rot");
            }}
          />
        </div>
      )}

      {elements.length === 1 && firstBox && (
        <div className="cv-field cv-field--pair">
          {(
            [
              ["w", "Width"],
              ["h", "Height"],
            ] as const
          ).map(([dim, label]) => (
            <div key={dim}>
              <label htmlFor={`cv-${dim}`}>{label}</label>
              <input
                id={`cv-${dim}`}
                type="number"
                name={label.toLowerCase()}
                autoComplete="off"
                inputMode="numeric"
                min={MIN_DIMENSION}
                max={MAX_DIMENSION}
                step={1}
                value={Math.round(firstBox[dim])}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (e.target.value === "" || !Number.isFinite(v) || v < MIN_DIMENSION) return;
                  const next = Math.min(v, MAX_DIMENSION);
                  actions.size(dim === "w" ? next : firstBox.w, dim === "h" ? next : firstBox.h, dim);
                }}
              />
            </div>
          ))}
        </div>
      )}

      {shapes.length > 0 && (
        <div className="cv-field">
          <label htmlFor="cv-fill">Fill</label>
          <div className="cv-field__row">
            <input
              id="cv-fill"
              type="color"
              name="fill"
              value={colorValue(fill, "#ffffff")}
              disabled={!hasFill}
              onChange={(e) => actions.style({ fill: e.target.value }, "fill")}
            />
            <label className="cv-check">
              <input
                type="checkbox"
                checked={!hasFill}
                onChange={(e) => actions.style({ fill: e.target.checked ? "none" : "#ffffff" }, "fill-toggle")}
              />
              No fill
            </label>
          </div>
        </div>
      )}

      {firstStroked && (
        <>
          <div className="cv-field">
            <label htmlFor="cv-stroke">{connectors.length > 0 && shapes.length === 0 ? "Color" : "Stroke"}</label>
            <input
              id="cv-stroke"
              type="color"
              name="stroke"
              value={colorValue(firstStroked.style.stroke, "#000000")}
              onChange={(e) => actions.style({ stroke: e.target.value }, "stroke")}
            />
          </div>
          <div className="cv-field">
            <label htmlFor="cv-sw">Stroke width</label>
            <input
              id="cv-sw"
              type="number"
              name="stroke-width"
              autoComplete="off"
              inputMode="numeric"
              min={0}
              max={24}
              step={1}
              value={firstStroked.style.strokeWidth}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0) actions.style({ strokeWidth: Math.min(v, 24) }, "sw");
              }}
            />
          </div>
        </>
      )}

      {shapes.some((s) => s.shape === "uml.class") && (
        <p className="cv-panel__hint cv-field">Separate the name, attributes and methods with a line that contains only ---.</p>
      )}

      {firstText && (
        <>
          <div className="cv-field">
            <label htmlFor="cv-fs">Font size</label>
            <input
              id="cv-fs"
              type="number"
              name="font-size"
              autoComplete="off"
              inputMode="numeric"
              min={6}
              max={120}
              step={1}
              value={firstText.fontSize}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 6) actions.text({ fontSize: Math.min(v, 120) }, "fs");
              }}
            />
          </div>
          <div className="cv-field">
            <span id="cv-align-label">Text alignment</span>
            <div className="cv-seg" role="group" aria-labelledby="cv-align-label">
              {(
                [
                  ["left", "Align left", <AlignLeftIcon key="l" />],
                  ["center", "Align center", <AlignCenterIcon key="c" />],
                  ["right", "Align right", <AlignRightIcon key="r" />],
                ] as const
              ).map(([value, label, icon]) => (
                <button
                  key={value}
                  type="button"
                  className="cv-seg__btn"
                  aria-label={label}
                  title={label}
                  aria-pressed={align === value}
                  onClick={() => actions.text({ align: value }, "align")}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {firstLine && (
        <div className="cv-field">
          <span id="cv-routing-label">Routing</span>
          <div className="cv-seg cv-seg--text" role="group" aria-labelledby="cv-routing-label">
            {(
              [
                ["straight", "Straight"],
                ["orthogonal", "Orthogonal"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className="cv-seg__btn"
                aria-pressed={firstLine.routing === value}
                onClick={() => actions.routing(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {firstLine.routing === "orthogonal" && (
            <button
              type="button"
              className="cv-btn"
              disabled={!connectors.some((c) => (c.waypoints?.length ?? 0) > 0)}
              onClick={actions.resetRoute}
            >
              Reset route
            </button>
          )}
          {firstLine.routing === "orthogonal" && (
            <p className="cv-panel__hint">Drag a handle on the line to bend it.</p>
          )}
        </div>
      )}

      {firstLine && (
        <div className="cv-field cv-field--pair">
          <div>
            <label htmlFor="cv-start">Start arrowhead</label>
            <ArrowSelect id="cv-start" value={firstLine.startArrow} onChange={(v) => actions.arrows({ startArrow: v })} />
          </div>
          <div>
            <label htmlFor="cv-end">End arrowhead</label>
            <ArrowSelect id="cv-end" value={firstLine.endArrow} onChange={(v) => actions.arrows({ endArrow: v })} />
          </div>
        </div>
      )}

      {elements.length > 0 && (
        <div className="cv-field">
          <span id="cv-group-label">Group</span>
          <div className="cv-field__row cv-field__row--even" role="group" aria-labelledby="cv-group-label">
            <button type="button" className="cv-btn" disabled={!groupable} title="Group (Ctrl+G)" onClick={actions.group}>
              Group
            </button>
            <button type="button" className="cv-btn" disabled={!grouped} title="Ungroup (Ctrl+Shift+G)" onClick={actions.ungroup}>
              Ungroup
            </button>
          </div>
        </div>
      )}

      {elements.length > 0 && (
        <div className="cv-field">
          <span id="cv-arrange-label">Arrange</span>
          <div className="cv-field__row cv-field__row--even" role="group" aria-labelledby="cv-arrange-label">
            <button type="button" className="cv-btn" onClick={actions.front}>
              Bring to front
            </button>
            <button type="button" className="cv-btn" onClick={actions.back}>
              Send to back
            </button>
          </div>
          <button type="button" className="cv-btn cv-btn--danger" onClick={actions.remove}>
            Delete
          </button>
        </div>
      )}
    </aside>
  );
}

function ArrowSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: ArrowHead;
  onChange(v: ArrowHead): void;
}) {
  return (
    <select id={id} name={id} value={value} onChange={(e) => onChange(e.target.value as ArrowHead)}>
      <option value="none">None</option>
      <option value="arrow">Arrow</option>
      <option value="triangle">Triangle</option>
      <option value="circle">Circle</option>
    </select>
  );
}
