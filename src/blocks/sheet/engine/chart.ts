/** Bridges a sheet range to the chart block's data table. */

import type { ChartTable } from "../../../format/types";
import { parseRange, toAddress, type CellRange } from "./address";
import { isError, type SheetAttrs, type Value } from "./types";
import { toText } from "./values";

/**
 * Turns a range of computed values into a chart table: the first row is the header, the first
 * column holds the categories (as text), and every other column is a series where non-numeric
 * cells become null. The range is clipped to the sheet; an invalid range gives an empty table.
 */
export function rangeToChartTable(attrs: SheetAttrs, values: Map<string, Value>, range: string | CellRange): ChartTable {
  const r = typeof range === "string" ? parseRange(range) : range;
  if (!r) return { columns: [], rows: [] };
  const col2 = Math.min(r.col2, attrs.columns - 1);
  const row2 = Math.min(r.row2, attrs.rows - 1);
  if (r.col1 > col2 || r.row1 > row2) return { columns: [], rows: [] };

  const at = (col: number, row: number): Value => values.get(toAddress(col, row)) ?? null;
  const columns: string[] = [];
  for (let c = r.col1; c <= col2; c++) columns.push(toText(at(c, r.row1)));

  const rows: ChartTable["rows"] = [];
  for (let row = r.row1 + 1; row <= row2; row++) {
    const line: ChartTable["rows"][number] = [toText(at(r.col1, row))];
    for (let c = r.col1 + 1; c <= col2; c++) {
      const v = at(c, row);
      line.push(typeof v === "number" && !isError(v) ? v : null);
    }
    rows.push(line);
  }
  return { columns, rows };
}
