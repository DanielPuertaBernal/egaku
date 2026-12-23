import { getI18n } from "../../i18n";
import type { ChartTable } from "../../format/types";
import { parseCell } from "./clipboard";

export function addRow(table: ChartTable): ChartTable {
  return { ...table, rows: [...table.rows, table.columns.map(() => null)] };
}

/** `name` is the new series' header; it defaults to "Series N" in the current language. */
export function addColumn(table: ChartTable, name = getI18n().t("chart.seriesDefault", { n: table.columns.length })): ChartTable {
  return {
    columns: [...table.columns, name],
    rows: table.rows.map((r) => [...r, null]),
  };
}

/** Keeps at least one data row. */
export function removeRow(table: ChartTable, index: number): ChartTable {
  if (table.rows.length <= 1) return table;
  return { ...table, rows: table.rows.filter((_, i) => i !== index) };
}

/** Keeps the category column (0) and at least one series. */
export function removeColumn(table: ChartTable, index: number): ChartTable {
  if (index < 1 || table.columns.length <= 2) return table;
  return {
    columns: table.columns.filter((_, i) => i !== index),
    rows: table.rows.map((r) => r.filter((_, i) => i !== index)),
  };
}

export function setCell(table: ChartTable, row: number, col: number, text: string): ChartTable {
  return {
    ...table,
    rows: table.rows.map((r, i) => (i === row ? r.map((c, j) => (j === col ? parseCell(text) : c)) : r)),
  };
}

export function setHeader(table: ChartTable, col: number, name: string): ChartTable {
  return { ...table, columns: table.columns.map((c, i) => (i === col ? name : c)) };
}
