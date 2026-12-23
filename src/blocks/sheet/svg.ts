// Standalone SVG of a table, for the PDF export. Pure: no DOM. Always light, like charts.
import type { SheetAttrs, SheetCell } from "../../format/types";
import { columnToName, formatValue, isError, toAddress, type Locale, type Value } from "./engine";

export const SHEET_ROW_HEIGHT = 24;
const DEFAULT_COLUMN_WIDTH = 96;
const MIN_COLUMN_WIDTH = 32;
const MAX_COLUMN_WIDTH = 600;
const FONT_SIZE = 12;
const PADDING_X = 6;
/** Average glyph width in em, to cut text that does not fit its column. */
const GLYPH_EM = 0.55;

const INK = "#1c2430";
const GRID = "#b4bdc9";
const HEADER_BACKGROUND = "#eef1f4";
const FONT = "IBM Plex Sans, sans-serif";

/** Column widths in CSS pixels, with the same bounds the grid applies. */
export function sheetColumnWidths(attrs: Pick<SheetAttrs, "colWidths" | "columns">): number[] {
  return Array.from({ length: attrs.columns }, (_, c) => {
    const w = attrs.colWidths?.[c];
    return typeof w === "number" && Number.isFinite(w)
      ? Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, w))
      : DEFAULT_COLUMN_WIDTH;
  });
}

export const sheetWidth = (attrs: Pick<SheetAttrs, "colWidths" | "columns">): number =>
  sheetColumnWidths(attrs).reduce((total, w) => total + w, 0);

/**
 * The rows an export shows: an optional header (the first row) and the body rows
 * `first` to `end` (exclusive). Empty rows at the end of the table are left out.
 */
export function sheetRows(attrs: SheetAttrs, values: Map<string, Value>): { header: boolean; first: number; end: number } {
  let last = -1;
  for (let row = attrs.rows - 1; row >= 0 && last < 0; row--) {
    for (let col = 0; col < attrs.columns; col++) {
      const cell = attrs.cells[toAddress(col, row)];
      if ((cell && cell.v !== "") || (values.get(toAddress(col, row)) ?? null) !== null) {
        last = row;
        break;
      }
    }
  }
  const header = attrs.headerRow && attrs.rows > 0;
  const first = header ? 1 : 0;
  return { header, first, end: Math.min(attrs.rows, Math.max(last + 1, first + 1)) };
}

/** Which rows of the table to draw. Without a part the whole table is drawn. */
export interface SheetPart {
  /** Draw the header row (only when the table has one). */
  header?: boolean;
  /** Body rows `[from, to)`, as 0-based row numbers of the table; none when omitted. */
  rows?: readonly [number, number];
}

const escapeXml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

function align(cell: SheetCell | undefined, value: Value): "left" | "center" | "right" {
  if (cell?.align) return cell.align;
  if (typeof value === "number") return "right";
  return typeof value === "boolean" || isError(value) ? "center" : "left";
}

function fit(text: string, width: number): string {
  const room = Math.max(0, Math.floor((width - 2 * PADDING_X) / (FONT_SIZE * GLYPH_EM)));
  const chars = Array.from(text);
  if (chars.length <= room) return text;
  return room <= 1 ? "" : `${chars.slice(0, room - 1).join("")}…`;
}

/**
 * A table as a standalone SVG: header styling, alignment, number formats and bold, in the
 * given language. `part` limits it to some rows so a long table can be laid out across pages.
 */
export function renderSheetSvg(attrs: SheetAttrs, values: Map<string, Value>, locale: Locale, part?: SheetPart): string {
  const widths = sheetColumnWidths(attrs);
  const total = widths.reduce((sum, w) => sum + w, 0);
  const shown = sheetRows(attrs, values);
  const rows: { row: number; header: boolean }[] = [];
  if (shown.header && (part ? part.header : true)) rows.push({ row: 0, header: true });
  const [from, to] = part ? (part.rows ?? [0, 0]) : [shown.first, shown.end];
  for (let row = Math.max(from, shown.first); row < Math.min(to, attrs.rows); row++) rows.push({ row, header: false });

  const height = rows.length * SHEET_ROW_HEIGHT;
  const out: string[] = [];
  const lefts: number[] = [];
  widths.reduce((x, w) => (lefts.push(x), x + w), 0);

  rows.forEach(({ row, header }, index) => {
    const top = index * SHEET_ROW_HEIGHT;
    if (header) out.push(`<rect x="0" y="${top}" width="${total}" height="${SHEET_ROW_HEIGHT}" fill="${HEADER_BACKGROUND}"/>`);
    for (let col = 0; col < attrs.columns; col++) {
      const address = toAddress(col, row);
      const cell = attrs.cells[address];
      const value = values.get(address) ?? null;
      const text = fit(formatValue(value, cell?.format, locale), widths[col]);
      if (text === "") continue;
      const side = align(cell, value);
      const x = side === "left" ? lefts[col] + PADDING_X : side === "right" ? lefts[col] + widths[col] - PADDING_X : lefts[col] + widths[col] / 2;
      const anchor = side === "left" ? "start" : side === "right" ? "end" : "middle";
      const weight = header || cell?.bold ? "bold" : "normal";
      out.push(
        `<text x="${x}" y="${top + SHEET_ROW_HEIGHT / 2 + FONT_SIZE * 0.35}" text-anchor="${anchor}" font-weight="${weight}">${escapeXml(text)}</text>`,
      );
    }
  });

  // Grid lines last, so they sit over the header background. The outer ones are inset by half
  // a stroke, or the viewport would cut them in half.
  const lines: string[] = [];
  const inset = (v: number, max: number) => Math.min(Math.max(v, 0.5), max - 0.5);
  for (let i = 0; i <= rows.length; i++) {
    const y = inset(i * SHEET_ROW_HEIGHT, height);
    lines.push(`M0 ${y}H${total}`);
  }
  for (let c = 0; c <= attrs.columns; c++) {
    const x = inset(c === attrs.columns ? total : lefts[c], total);
    lines.push(`M${x} 0V${height}`);
  }
  out.push(`<path d="${lines.join("")}" fill="none" stroke="${GRID}" stroke-width="1"/>`);

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${height}" viewBox="0 0 ${total} ${height}" ` +
    `font-family="${FONT}" font-size="${FONT_SIZE}" fill="${INK}">${out.join("")}</svg>`
  );
}

/** Column letters, for tables without a header row. */
export const sheetColumnLetters = (columns: number): string[] => Array.from({ length: columns }, (_, c) => columnToName(c));
