import type { MouseEvent as ReactMouseEvent, KeyboardEvent, ReactNode, RefCallback } from "react";

import {
  columnToName,
  formatValue,
  isError,
  toAddress,
  type CellRange,
  type Locale,
  type SheetAttrs,
  type Value,
} from "../engine";
import type { T } from "../../../i18n";
import { ROW_H, ROWNUM_W, colWidth } from "./layout";
import type { Pos } from "./ops";

export interface EditorProps {
  pos: Pos;
  value: string;
  inputRef: RefCallback<HTMLInputElement>;
  onChange(value: string): void;
  onKeyDown(e: KeyboardEvent<HTMLInputElement>): void;
  onBlur(): void;
  label: string;
}

interface Props {
  attrs: SheetAttrs;
  values: Map<string, Value>;
  locale: Locale;
  t: T;
  idPrefix: string;
  range: CellRange;
  active: Pos;
  firstRow: number;
  lastRow: number;
  editor: EditorProps | null;
  readOnly: boolean;
  onCell(kind: "down" | "over" | "dblclick" | "context", pos: Pos, e: ReactMouseEvent): void;
  onColHeader(col: number, e: ReactMouseEvent): void;
  onRowHeader(row: number, e: ReactMouseEvent): void;
  onCorner(e: ReactMouseEvent): void;
  onResize(col: number, e: ReactMouseEvent): void;
}

const within = (r: CellRange, col: number, row: number) => col >= r.col1 && col <= r.col2 && row >= r.row1 && row <= r.row2;

function alignOf(value: Value, explicit?: string): string {
  if (explicit) return explicit;
  if (typeof value === "number") return "right";
  if (typeof value === "boolean" || isError(value)) return "center";
  return "left";
}

/** The visible rows of the table. Rows outside `firstRow..lastRow` are replaced by spacers. */
export function GridTable(p: Props): ReactNode {
  const { attrs } = p;
  const cols = Array.from({ length: attrs.columns }, (_, c) => c);
  const rows: ReactNode[] = [];
  for (let row = p.firstRow; row <= p.lastRow; row++) {
    const header = attrs.headerRow && row === 0;
    const rowSelected = p.range.row1 <= row && row <= p.range.row2;
    rows.push(
      <tr key={row} role="row" className={header ? "sheet__row sheet__row--header" : "sheet__row"}>
        <th
          scope="row"
          role="rowheader"
          data-row-header={row + 1}
          className={`sheet__rowhead${rowSelected ? " is-hot" : ""}`}
          onMouseDown={(e) => p.onRowHeader(row, e)}
        >
          {row + 1}
        </th>
        {cols.map((col) => {
          const key = toAddress(col, row);
          const def = attrs.cells[key];
          const value = p.values.get(key) ?? null;
          const inRange = within(p.range, col, row);
          const isActive = p.active.col === col && p.active.row === row;
          const editing = p.editor && p.editor.pos.col === col && p.editor.pos.row === row;
          const cls = ["sheet__cell"];
          if (inRange) cls.push("is-selected");
          if (isActive) cls.push("is-active");
          if (isError(value)) cls.push("sheet__cell--error");
          if (def?.bold) cls.push("sheet__cell--bold");
          if (header) cls.push("sheet__cell--header");
          return (
            <td
              key={col}
              id={`${p.idPrefix}-${key}`}
              role="gridcell"
              data-addr={key}
              aria-selected={inRange}
              className={cls.join(" ")}
              style={{ textAlign: alignOf(value, def?.align) as "left" }}
              onMouseDown={(e) => p.onCell("down", { col, row }, e)}
              onMouseOver={(e) => p.onCell("over", { col, row }, e)}
              onDoubleClick={(e) => p.onCell("dblclick", { col, row }, e)}
              onContextMenu={(e) => p.onCell("context", { col, row }, e)}
            >
              {editing ? (
                <input
                  className="sheet__editor"
                  ref={p.editor!.inputRef}
                  value={p.editor!.value}
                  aria-label={p.editor!.label}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(e) => p.editor!.onChange(e.target.value)}
                  onKeyDown={p.editor!.onKeyDown}
                  onBlur={p.editor!.onBlur}
                />
              ) : (
                formatValue(value, def?.format, p.locale)
              )}
            </td>
          );
        })}
      </tr>,
    );
  }
  return (
    <table className="sheet__table" role="presentation">
      <colgroup>
        <col style={{ width: ROWNUM_W }} />
        {cols.map((c) => (
          <col key={c} style={{ width: colWidth(attrs, c) }} />
        ))}
      </colgroup>
      <thead>
        <tr role="row">
          <th className="sheet__corner" aria-label={p.t("sheet.selectAll")} onMouseDown={p.onCorner} />
          {cols.map((c) => {
            const name = columnToName(c);
            return (
              <th
                key={c}
                scope="col"
                role="columnheader"
                data-col-header={name}
                className={`sheet__colhead${p.range.col1 <= c && c <= p.range.col2 ? " is-hot" : ""}`}
                onMouseDown={(e) => p.onColHeader(c, e)}
              >
                {name}
                {!p.readOnly && (
                  <span
                    className="sheet__resize"
                    data-resize={name}
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={p.t("sheet.resizeColumn", { name })}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      p.onResize(c, e);
                    }}
                  />
                )}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {p.firstRow > 0 && (
          <tr aria-hidden="true" style={{ height: p.firstRow * ROW_H }}>
            <td colSpan={attrs.columns + 1} />
          </tr>
        )}
        {rows}
        {p.lastRow < attrs.rows - 1 && (
          <tr aria-hidden="true" style={{ height: (attrs.rows - 1 - p.lastRow) * ROW_H }}>
            <td colSpan={attrs.columns + 1} />
          </tr>
        )}
      </tbody>
    </table>
  );
}
