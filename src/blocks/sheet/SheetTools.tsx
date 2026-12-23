import type { ReactNode } from "react";

import type { T } from "../../i18n";
import type { CellFormat } from "./engine";

export interface ToolState {
  format: CellFormat;
  bold: boolean;
  align: "left" | "center" | "right" | undefined;
  headerRow: boolean;
  rowCount: number;
  columnCount: number;
}

export interface ToolActions {
  insertRow(where: "above" | "below"): void;
  deleteRows(): void;
  insertColumn(where: "left" | "right"): void;
  deleteColumns(): void;
  sort(direction: "asc" | "desc"): void;
  setFormat(format: CellFormat): void;
  toggleBold(): void;
  setAlign(align: "left" | "center" | "right"): void;
  toggleHeader(): void;
}

const FORMATS: [CellFormat, string][] = [
  ["general", "sheet.formatGeneral"],
  ["number", "sheet.formatNumber"],
  ["integer", "sheet.formatInteger"],
  ["percent", "sheet.formatPercent"],
  ["currency", "sheet.formatCurrency"],
  ["date", "sheet.formatDate"],
];

function Btn(props: { label: string; onClick(): void; pressed?: boolean; children?: ReactNode }) {
  return (
    <button
      type="button"
      className="sheet__btn"
      aria-label={props.label}
      title={props.label}
      aria-pressed={props.pressed}
      // Keep the focus in the grid: the action applies to its selection.
      onMouseDown={(e) => e.preventDefault()}
      onClick={props.onClick}
    >
      {props.children ?? props.label}
    </button>
  );
}

/** A 16px grid with the row or column that an action adds (+) or removes (-) shaded. */
function Glyph({ axis, at, op }: { axis: "row" | "column"; at: "start" | "mid" | "end"; op: "add" | "del" }) {
  const lo = at === "start" ? 3 : at === "mid" ? 5.5 : 8;
  const size = at === "mid" ? 5 : 5;
  const band = axis === "row" ? { x: 2, y: lo, width: 12, height: size } : { x: lo - 1, y: 3, width: size, height: 10 };
  const cx = axis === "row" ? 8 : band.x + size / 2;
  const cy = axis === "row" ? band.y + size / 2 : 8;
  return (
    <svg className="sheet__glyph" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <rect {...band} fill="currentColor" opacity="0.28" />
      <rect x="2" y="3" width="12" height="10" rx="1" fill="none" stroke="currentColor" strokeWidth="1.2" />
      {axis === "row" ? <path d="M2 8h12" stroke="currentColor" strokeWidth="1" opacity="0.6" /> : <path d="M8 3v10" stroke="currentColor" strokeWidth="1" opacity="0.6" />}
      <path d={op === "add" ? `M${cx - 2} ${cy}h4M${cx} ${cy - 2}v4` : `M${cx - 2} ${cy}h4`} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** The toolbar above the grid. Not rendered in read-only documents. */
export function SheetTools({ t, state, actions }: { t: T; state: ToolState; actions: ToolActions }) {
  const group = (label: string, children: ReactNode) => (
    <div className="sheet__group" role="group" aria-label={label}>
      {children}
    </div>
  );
  return (
    <div className="sheet__tools" data-export-ignore="" role="toolbar" aria-label={t("sheet.toolsLabel")}>
      {group(
        t("sheet.groupRows"),
        <>
          <Btn label={t("sheet.rowAbove")} onClick={() => actions.insertRow("above")}>
            <Glyph axis="row" at="start" op="add" />
          </Btn>
          <Btn label={t("sheet.rowBelow")} onClick={() => actions.insertRow("below")}>
            <Glyph axis="row" at="end" op="add" />
          </Btn>
          <Btn
            label={state.rowCount > 1 ? t("sheet.deleteRows", { n: state.rowCount }) : t("sheet.deleteRow")}
            onClick={actions.deleteRows}
          >
            <Glyph axis="row" at="mid" op="del" />
          </Btn>
        </>,
      )}
      {group(
        t("sheet.groupColumns"),
        <>
          <Btn label={t("sheet.columnLeft")} onClick={() => actions.insertColumn("left")}>
            <Glyph axis="column" at="start" op="add" />
          </Btn>
          <Btn label={t("sheet.columnRight")} onClick={() => actions.insertColumn("right")}>
            <Glyph axis="column" at="end" op="add" />
          </Btn>
          <Btn
            label={state.columnCount > 1 ? t("sheet.deleteColumns", { n: state.columnCount }) : t("sheet.deleteColumn")}
            onClick={actions.deleteColumns}
          >
            <Glyph axis="column" at="mid" op="del" />
          </Btn>
        </>,
      )}
      {group(
        t("sheet.groupSort"),
        <>
          <Btn label={t("sheet.sortAsc")} onClick={() => actions.sort("asc")}>
            A→Z
          </Btn>
          <Btn label={t("sheet.sortDesc")} onClick={() => actions.sort("desc")}>
            Z→A
          </Btn>
        </>,
      )}
      {group(
        t("sheet.groupFormat"),
        <>
          <select
            className="sheet__select"
            aria-label={t("sheet.numberFormat")}
            value={state.format}
            onChange={(e) => actions.setFormat(e.target.value as CellFormat)}
          >
            {FORMATS.map(([value, key]) => (
              <option key={value} value={value}>
                {t(key as "sheet.formatGeneral")}
              </option>
            ))}
          </select>
          <Btn label={t("sheet.bold")} pressed={state.bold} onClick={actions.toggleBold}>
            <strong>B</strong>
          </Btn>
          <Btn label={t("sheet.alignLeft")} pressed={state.align === "left"} onClick={() => actions.setAlign("left")}>
            ≡
          </Btn>
          <Btn label={t("sheet.alignCenter")} pressed={state.align === "center"} onClick={() => actions.setAlign("center")}>
            ≣
          </Btn>
          <Btn label={t("sheet.alignRight")} pressed={state.align === "right"} onClick={() => actions.setAlign("right")}>
            ☰
          </Btn>
          <label className="sheet__check">
            <input
              type="checkbox"
              aria-label={t("sheet.headerRow")}
              checked={state.headerRow}
              onChange={actions.toggleHeader}
            />
            <span>{t("sheet.headerRow")}</span>
          </label>
        </>,
      )}
    </div>
  );
}
