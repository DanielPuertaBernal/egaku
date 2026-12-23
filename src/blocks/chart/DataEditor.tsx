import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";

import { useI18n } from "../../i18n";
import type { ChartAttrs, ChartKind, ChartTable } from "../../format/types";
import { applyGrid, parseClipboard } from "./clipboard";
import { kindOption } from "./summary";
import { addColumn, addRow, removeColumn, removeRow, setCell, setHeader } from "./table";

const KINDS: ChartKind[] = ["bar", "line", "area", "pie", "scatter"];

interface Props {
  /** DOM id, referenced by the toggle's `aria-controls`. */
  id: string;
  attrs: ChartAttrs;
  onChange(patch: Partial<ChartAttrs>): void;
}

const show = (cell: string | number | null) => (cell === null ? "" : String(cell));

export function DataEditor({ id, attrs, onChange }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const { t } = useI18n();
  const { table } = attrs;
  const setTable = (next: ChartTable) => {
    if (next !== table) onChange({ table: next });
  };

  /** Moves focus to the cell at matrix position (row, col), where row 0 is the header. */
  const focusCell = (row: number, col: number) => {
    const el = root.current?.querySelector<HTMLInputElement>(`input[data-r="${row}"][data-c="${col}"]`);
    el?.focus();
    el?.select();
  };

  const commit = (row: number, col: number, text: string) => {
    if (row === 0) {
      if (text !== table.columns[col]) setTable(setHeader(table, col, text));
    } else if (text !== show(table.rows[row - 1][col])) {
      setTable(setCell(table, row - 1, col, text));
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>, row: number, col: number) => {
    const input = e.currentTarget;
    const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
    const atEnd = input.selectionStart === input.value.length && input.selectionEnd === input.value.length;
    const lastRow = table.rows.length;
    const lastCol = table.columns.length - 1;
    let target: [number, number] | null = null;
    if (e.key === "Enter") target = [Math.min(row + (e.shiftKey ? -1 : 1), lastRow), col];
    else if (e.key === "ArrowDown") target = [Math.min(row + 1, lastRow), col];
    else if (e.key === "ArrowUp") target = [Math.max(row - 1, 0), col];
    else if (e.key === "ArrowLeft" && atStart && col > 0) target = [row, col - 1];
    else if (e.key === "ArrowRight" && atEnd && col < lastCol) target = [row, col + 1];
    else if (e.key === "Escape") input.blur();
    if (target) {
      e.preventDefault();
      commit(row, col, input.value);
      focusCell(target[0], target[1]);
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>, row: number, col: number) => {
    const grid = parseClipboard(e.clipboardData.getData("text/plain"));
    if (grid.length === 0 || (grid.length === 1 && grid[0].length === 1)) return;
    e.preventDefault();
    setTable(applyGrid(table, row, col, grid));
  };

  const cell = (row: number, col: number, value: string, label: string) => (
    <input
      name={`chart-cell-${row}-${col}`}
      autoComplete="off"
      inputMode={row > 0 && col > 0 ? "decimal" : undefined}
      key={`${row}:${col}:${value}`}
      className={`chart-editor__cell${row > 0 && col > 0 ? " chart-editor__cell--num" : ""}`}
      data-r={row}
      data-c={col}
      defaultValue={value}
      aria-label={label}
      spellCheck={false}
      onBlur={(e) => commit(row, col, e.currentTarget.value)}
      onKeyDown={(e) => onKeyDown(e, row, col)}
      onPaste={(e) => onPaste(e, row, col)}
      onFocus={(e) => e.currentTarget.select()}
    />
  );

  const stackable = attrs.kind === "bar" || attrs.kind === "line" || attrs.kind === "area";

  return (
    <div id={id} className="chart-editor" role="group" aria-label={t("chart.editorLabel")} data-chart-editor data-export-ignore contentEditable={false} ref={root}>
      <div className="chart-editor__row">
        <label className="chart-editor__field">
          <span>{t("chart.type")}</span>
          <select name="chart-kind" value={attrs.kind} onChange={(e) => onChange({ kind: e.target.value as ChartKind })}>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {kindOption(k, t)}
              </option>
            ))}
          </select>
        </label>
        <label className="chart-editor__field chart-editor__field--grow">
          <span>{t("chart.title")}</span>
          <input
            type="text"
            name="chart-title"
            autoComplete="off"
            key={attrs.title}
            defaultValue={attrs.title}
            placeholder={t("chart.titlePlaceholder")}
            onBlur={(e) => e.target.value !== attrs.title && onChange({ title: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
        </label>
        <label className="chart-editor__check">
          <input
            type="checkbox"
            name="chart-stacked"
            checked={attrs.options.stacked}
            disabled={!stackable}
            onChange={(e) => onChange({ options: { ...attrs.options, stacked: e.target.checked } })}
          />
          {t("chart.stacked")}
        </label>
        <label className="chart-editor__check">
          <input
            type="checkbox"
            name="chart-legend"
            checked={attrs.options.legend}
            onChange={(e) => onChange({ options: { ...attrs.options, legend: e.target.checked } })}
          />
          {t("chart.legend")}
        </label>
      </div>

      <div className="chart-editor__scroll">
        <table className="chart-editor__table">
          <caption className="chart-block__sr">{t("chart.tableCaption")}</caption>
          <thead>
            <tr>
              {table.columns.map((name, c) => (
                <th key={c} scope="col">
                  <div className="chart-editor__head">
                    {cell(0, c, name, c === 0 ? t("chart.categoryColumnName") : t("chart.seriesName", { n: c }))}
                    {c > 0 && (
                      <button
                        type="button"
                        className="chart-editor__icon"
                        aria-label={t("chart.removeColumnNamed", { name: name || t("chart.seriesDefault", { n: c }) })}
                        title={t("chart.removeColumn")}
                        disabled={table.columns.length <= 2}
                        onClick={() => setTable(removeColumn(table, c))}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </th>
              ))}
              <th className="chart-editor__gutter"><span className="chart-block__sr">{t("chart.removeRow")}</span></th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, i) => (
              <tr key={i}>
                {table.columns.map((_, c) => {
                  const column = table.columns[c] || t("chart.columnDefault", { n: c + 1 });
                  const category = show(r[0] ?? null);
                  const label =
                    c === 0 || !category
                      ? t("chart.cellLabel", { column, row: String(i + 1) })
                      : t("chart.cellLabelNamed", { column, row: String(i + 1), category });
                  return c === 0 ? (
                    <th key={c} scope="row">
                      {cell(i + 1, c, show(r[c] ?? null), label)}
                    </th>
                  ) : (
                    <td key={c}>{cell(i + 1, c, show(r[c] ?? null), label)}</td>
                  );
                })}
                <td className="chart-editor__gutter">
                  <button
                    type="button"
                    className="chart-editor__icon"
                    aria-label={
                      show(r[0] ?? null)
                        ? t("chart.removeRowNumberedNamed", { row: String(i + 1), category: show(r[0] ?? null) })
                        : t("chart.removeRowNumbered", { row: String(i + 1) })
                    }
                    title={t("chart.removeRow")}
                    disabled={table.rows.length <= 1}
                    onClick={() => setTable(removeRow(table, i))}
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="chart-editor__row">
        <button type="button" className="chart-editor__button" onClick={() => setTable(addRow(table))}>
          {t("chart.addRow")}
        </button>
        <button type="button" className="chart-editor__button" onClick={() => setTable(addColumn(table, t("chart.seriesDefault", { n: table.columns.length })))}>
          {t("chart.addColumn")}
        </button>
        <span className="chart-editor__hint">{t("chart.pasteHint")}</span>
      </div>
    </div>
  );
}
