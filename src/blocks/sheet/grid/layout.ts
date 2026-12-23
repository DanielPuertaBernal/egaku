/** Fixed geometry of the grid. Rows have one height, which keeps hit-testing and windowing arithmetic. */
import type { SheetAttrs } from "../engine";

export const ROW_H = 26;
export const HEAD_H = 26;
export const ROWNUM_W = 46;
export const DEFAULT_COL_W = 96;
export const MIN_COL_W = 40;
export const MAX_COL_W = 600;
/** Height of the scrolling viewport. Only the rows inside it (plus a margin) are rendered. */
export const VIEWPORT_H = 440;
export const OVERSCAN = 6;
export const MAX_ROWS = 1000;
export const MAX_COLUMNS = 52;

export function colWidth(attrs: Pick<SheetAttrs, "colWidths">, col: number): number {
  const w = attrs.colWidths?.[col];
  return typeof w === "number" && Number.isFinite(w) ? Math.min(MAX_COL_W, Math.max(MIN_COL_W, w)) : DEFAULT_COL_W;
}

/** Left edge of column `col` inside the scrolling content (after the row-number column). */
export function colLeft(attrs: Pick<SheetAttrs, "colWidths">, col: number): number {
  let x = ROWNUM_W;
  for (let c = 0; c < col; c++) x += colWidth(attrs, c);
  return x;
}

export function rowTop(row: number): number {
  return HEAD_H + row * ROW_H;
}

/** Column under the x coordinate (content space); clamped to the grid. */
export function colAt(attrs: Pick<SheetAttrs, "colWidths" | "columns">, x: number): number {
  let left = ROWNUM_W;
  for (let c = 0; c < attrs.columns; c++) {
    left += colWidth(attrs, c);
    if (x < left) return c;
  }
  return attrs.columns - 1;
}

export function rowAt(attrs: Pick<SheetAttrs, "rows">, y: number): number {
  return Math.min(attrs.rows - 1, Math.max(0, Math.floor((y - HEAD_H) / ROW_H)));
}
