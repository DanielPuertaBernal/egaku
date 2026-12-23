import type {
  ArrowHead,
  Canvas,
  CanvasElement,
  ConnectorElement,
  ImageElement,
  LineDash,
  ShapeElement,
  TextElement,
} from "../format/types";
import { useI18n, type T } from "../i18n";
import { expandGroups } from "./model";
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon } from "./icons";

export interface PanelActions {
  style(patch: { fill?: string; stroke?: string; strokeWidth?: number; dash?: LineDash }, coalesce: string): void;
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

function describe(elements: CanvasElement[], t: T): string {
  if (elements.length === 0) return t("canvas.nothingSelected");
  if (elements.length > 1) return t("canvas.elementsCount", { count: elements.length });
  switch (elements[0].type) {
    case "shape":
      return t("canvas.kindShape");
    case "connector":
      return t("canvas.kindLine");
    case "text":
      return t("canvas.kindText");
    default:
      return t("canvas.kindImage");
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
  const { t } = useI18n();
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
    <aside className="cv-panel" aria-label={t("canvas.panel")}>
      <h2 className="cv-panel__title">{describe(elements, t)}</h2>
      {elements.length === 0 && (
        <p className="cv-panel__hint">{t("canvas.selectHint")}</p>
      )}

      {firstBox && (
        <div className="cv-field">
          <label htmlFor="cv-rotation">{t("canvas.rotation")}</label>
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
              ["w", t("canvas.width"), "width"],
              ["h", t("canvas.height"), "height"],
            ] as const
          ).map(([dim, label, name]) => (
            <div key={dim}>
              <label htmlFor={`cv-${dim}`}>{label}</label>
              <input
                id={`cv-${dim}`}
                type="number"
                name={name}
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
          <label htmlFor="cv-fill">{t("canvas.fill")}</label>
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
              {t("canvas.noFill")}
            </label>
          </div>
        </div>
      )}

      {firstStroked && (
        <>
          <div className="cv-field">
            <label htmlFor="cv-stroke">{connectors.length > 0 && shapes.length === 0 ? t("canvas.color") : t("canvas.stroke")}</label>
            <input
              id="cv-stroke"
              type="color"
              name="stroke"
              value={colorValue(firstStroked.style.stroke, "#000000")}
              onChange={(e) => actions.style({ stroke: e.target.value }, "stroke")}
            />
          </div>
          <div className="cv-field">
            <label htmlFor="cv-sw">{t("canvas.strokeWidth")}</label>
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
          <div className="cv-field">
            <label htmlFor="cv-dash">{t("canvas.lineStyle")}</label>
            <select
              id="cv-dash"
              name="line-style"
              value={firstStroked.style.dash ?? "solid"}
              onChange={(e) => actions.style({ dash: e.target.value as LineDash }, "dash")}
            >
              <option value="solid">{t("canvas.lineSolid")}</option>
              <option value="dashed">{t("canvas.lineDashed")}</option>
              <option value="dotted">{t("canvas.lineDotted")}</option>
            </select>
          </div>
        </>
      )}

      {shapes.some((s) => s.shape === "uml.class") && (
        <p className="cv-panel__hint cv-field">{t("canvas.classHint")}</p>
      )}

      {firstText && (
        <>
          <div className="cv-field">
            <label htmlFor="cv-fs">{t("canvas.fontSize")}</label>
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
            <span id="cv-align-label">{t("canvas.textAlignment")}</span>
            <div className="cv-seg" role="group" aria-labelledby="cv-align-label">
              {(
                [
                  ["left", t("canvas.alignLeft"), <AlignLeftIcon key="l" />],
                  ["center", t("canvas.alignCenter"), <AlignCenterIcon key="c" />],
                  ["right", t("canvas.alignRight"), <AlignRightIcon key="r" />],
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
          <span id="cv-routing-label">{t("canvas.routing")}</span>
          <div className="cv-seg cv-seg--text" role="group" aria-labelledby="cv-routing-label">
            {(
              [
                ["straight", t("canvas.routingStraight")],
                ["orthogonal", t("canvas.routingOrthogonal")],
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
              {t("canvas.resetRoute")}
            </button>
          )}
          {firstLine.routing === "orthogonal" && (
            <p className="cv-panel__hint">{t("canvas.bendHint")}</p>
          )}
        </div>
      )}

      {/* One end per row: names such as "Zero or many" do not fit side by side. */}
      {firstLine && (
        <>
          <div className="cv-field">
            <label htmlFor="cv-start">{t("canvas.startArrow")}</label>
            <ArrowSelect id="cv-start" value={firstLine.startArrow} onChange={(v) => actions.arrows({ startArrow: v })} />
          </div>
          <div className="cv-field">
            <label htmlFor="cv-end">{t("canvas.endArrow")}</label>
            <ArrowSelect id="cv-end" value={firstLine.endArrow} onChange={(v) => actions.arrows({ endArrow: v })} />
          </div>
        </>
      )}

      {elements.length > 0 && (
        <div className="cv-field">
          <span id="cv-group-label">{t("canvas.group")}</span>
          <div className="cv-field__row cv-field__row--even" role="group" aria-labelledby="cv-group-label">
            <button type="button" className="cv-btn" disabled={!groupable} title={t("canvas.groupTitle")} onClick={actions.group}>
              {t("canvas.group")}
            </button>
            <button type="button" className="cv-btn" disabled={!grouped} title={t("canvas.ungroupTitle")} onClick={actions.ungroup}>
              {t("canvas.ungroup")}
            </button>
          </div>
        </div>
      )}

      {elements.length > 0 && (
        <div className="cv-field">
          <span id="cv-arrange-label">{t("canvas.arrange")}</span>
          <div className="cv-field__row cv-field__row--even" role="group" aria-labelledby="cv-arrange-label">
            <button type="button" className="cv-btn" onClick={actions.front}>
              {t("canvas.front")}
            </button>
            <button type="button" className="cv-btn" onClick={actions.back}>
              {t("canvas.back")}
            </button>
          </div>
          <button type="button" className="cv-btn cv-btn--danger" onClick={actions.remove}>
            {t("canvas.delete")}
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
  const { t } = useI18n();
  return (
    <select id={id} name={id} value={value} onChange={(e) => onChange(e.target.value as ArrowHead)}>
      <optgroup label={t("canvas.arrowGroupGeneral")}>
        <option value="none">{t("canvas.arrowNone")}</option>
        <option value="arrow">{t("canvas.arrowArrow")}</option>
        <option value="triangle">{t("canvas.arrowTriangle")}</option>
        <option value="circle">{t("canvas.arrowCircle")}</option>
      </optgroup>
      <optgroup label={t("canvas.arrowGroupUml")}>
        <option value="triangleOpen">{t("canvas.arrowTriangleOpen")}</option>
        <option value="diamond">{t("canvas.arrowDiamond")}</option>
        <option value="diamondOpen">{t("canvas.arrowDiamondOpen")}</option>
      </optgroup>
      <optgroup label={t("canvas.arrowGroupEr")}>
        <option value="one">{t("canvas.arrowOne")}</option>
        <option value="onlyOne">{t("canvas.arrowOnlyOne")}</option>
        <option value="zeroOrOne">{t("canvas.arrowZeroOrOne")}</option>
        <option value="many">{t("canvas.arrowMany")}</option>
        <option value="oneOrMany">{t("canvas.arrowOneOrMany")}</option>
        <option value="zeroOrMany">{t("canvas.arrowZeroOrMany")}</option>
      </optgroup>
    </select>
  );
}
