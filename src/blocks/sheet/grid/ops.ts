/** Pure edits of a table. Each takes attrs and returns new attrs; nothing here touches the DOM. */
import {
  applyStructureChange,
  evaluateSheet,
  fillSeries,
  formatValue,
  isError,
  parseAddress,
  shiftFormula,
  toAddress,
  type CellFormat,
  type CellRange,
  type FillDirection,
  type Locale,
  type SheetAttrs,
  type SheetCell,
  type Value,
} from "../engine";
import { MAX_COLUMNS, MAX_ROWS } from "./layout";

export interface Pos {
  col: number;
  row: number;
}

const isBlank = (c: SheetCell) => c.v === "" && !c.format && !c.align && !c.bold;

/** Returns attrs with `patch` applied to one cell; a cell left with nothing is dropped. */
export function patchCell(attrs: SheetAttrs, col: number, row: number, patch: Partial<SheetCell>): SheetAttrs {
  const key = toAddress(col, row);
  const next: SheetCell = { ...(attrs.cells[key] ?? { v: "" }), ...patch };
  for (const k of ["format", "align", "bold"] as const) if (next[k] === undefined || next[k] === false || next[k] === "general") delete next[k];
  const cells = { ...attrs.cells };
  if (isBlank(next)) delete cells[key];
  else cells[key] = next;
  return { ...attrs, cells };
}

export function rawAt(attrs: SheetAttrs, col: number, row: number): string {
  return attrs.cells[toAddress(col, row)]?.v ?? "";
}

/** Raw inputs of a range, row by row. */
export function rawMatrix(attrs: SheetAttrs, r: CellRange): string[][] {
  const out: string[][] = [];
  for (let row = r.row1; row <= r.row2; row++) {
    const line: string[] = [];
    for (let col = r.col1; col <= r.col2; col++) line.push(rawAt(attrs, col, row));
    out.push(line);
  }
  return out;
}

/** Clears the contents of a range and keeps its formatting. */
export function clearRange(attrs: SheetAttrs, r: CellRange): SheetAttrs {
  let next = attrs;
  for (let row = r.row1; row <= r.row2; row++)
    for (let col = r.col1; col <= r.col2; col++) if (rawAt(next, col, row) !== "") next = patchCell(next, col, row, { v: "" });
  return next;
}

/** Applies `patch` to every cell of a range, including empty ones. */
export function patchRange(attrs: SheetAttrs, r: CellRange, patch: Partial<SheetCell>): SheetAttrs {
  let next = attrs;
  for (let row = r.row1; row <= r.row2; row++) for (let col = r.col1; col <= r.col2; col++) next = patchCell(next, col, row, patch);
  return next;
}

export function setFormat(attrs: SheetAttrs, r: CellRange, format: CellFormat): SheetAttrs {
  return patchRange(attrs, r, { format });
}

/** Bold on unless every cell is already bold. */
export function toggleBold(attrs: SheetAttrs, r: CellRange): SheetAttrs {
  let all = true;
  for (let row = r.row1; row <= r.row2; row++) for (let col = r.col1; col <= r.col2; col++) if (!attrs.cells[toAddress(col, row)]?.bold) all = false;
  return patchRange(attrs, r, { bold: !all });
}

/** Grows the grid so that `(col, row)` exists, within the limits. Returns attrs unchanged when it already does. */
export function ensureSize(attrs: SheetAttrs, col: number, row: number): SheetAttrs {
  const rows = Math.min(MAX_ROWS, Math.max(attrs.rows, row + 1));
  const columns = Math.min(MAX_COLUMNS, Math.max(attrs.columns, col + 1));
  return rows === attrs.rows && columns === attrs.columns ? attrs : { ...attrs, rows, columns };
}

/**
 * Writes a block of raw inputs starting at `at`, growing the grid when needed.
 * Cells beyond the maximum size are dropped. Formatting of the target cells is kept.
 */
export function pasteMatrix(attrs: SheetAttrs, at: Pos, matrix: string[][]): SheetAttrs {
  const width = Math.max(0, ...matrix.map((l) => l.length));
  let next = ensureSize(attrs, at.col + width - 1, at.row + matrix.length - 1);
  matrix.forEach((line, dr) =>
    line.forEach((raw, dc) => {
      if (at.col + dc < next.columns && at.row + dr < next.rows) next = patchCell(next, at.col + dc, at.row + dr, { v: raw });
    }),
  );
  return next;
}

/** Shifts the formulas of a copied block by the distance it moved. */
export function shiftMatrix(matrix: string[][], dRow: number, dCol: number): string[][] {
  return matrix.map((line) => line.map((raw) => shiftFormula(raw, dRow, dCol)));
}

/**
 * Autofill: continues the series of `source` into `target`, which touches one side of it and shares
 * its width (down, up) or height (right, left). Formatting repeats from the nearest source cells.
 */
export function fillRange(attrs: SheetAttrs, source: CellRange, target: CellRange): SheetAttrs {
  const vertical = target.col1 === source.col1 && target.col2 === source.col2;
  let direction: FillDirection;
  let count: number;
  if (vertical) {
    direction = target.row1 > source.row2 ? "down" : "up";
    count = target.row2 - target.row1 + 1;
  } else {
    direction = target.col1 > source.col2 ? "right" : "left";
    count = target.col2 - target.col1 + 1;
  }
  let next = attrs;
  const lines = vertical ? source.col2 - source.col1 + 1 : source.row2 - source.row1 + 1;
  const length = vertical ? source.row2 - source.row1 + 1 : source.col2 - source.col1 + 1;
  for (let line = 0; line < lines; line++) {
    const at = (i: number): Pos =>
      vertical ? { col: source.col1 + line, row: source.row1 + i } : { col: source.col1 + i, row: source.row1 + line };
    const sources = Array.from({ length: length }, (_, i) => rawAt(attrs, at(i).col, at(i).row));
    const filled = fillSeries(sources, count, direction);
    filled.forEach((raw, k) => {
      const back = direction === "up" || direction === "left";
      const p = vertical
        ? { col: source.col1 + line, row: back ? source.row1 - 1 - k : source.row2 + 1 + k }
        : { col: back ? source.col1 - 1 - k : source.col2 + 1 + k, row: source.row1 + line };
      if (p.col < 0 || p.row < 0 || p.col >= next.columns || p.row >= next.rows) return;
      const idx = back ? (length - 1 - (k % length)) : k % length;
      const model = attrs.cells[toAddress(at(idx).col, at(idx).row)];
      next = patchCell(next, p.col, p.row, { v: raw, format: model?.format, align: model?.align, bold: model?.bold });
    });
  }
  return next;
}

const rank = (v: Value): number => (typeof v === "number" ? 0 : typeof v === "string" ? 1 : typeof v === "boolean" ? 2 : isError(v) ? 3 : 4);

function compare(a: Value, b: Value): number {
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "string" && typeof b === "string") return a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return 0;
}

/**
 * Sorts the rows of the table by a column. With a header row, row 1 stays first. Blank keys go last
 * in both directions. Whole rows move (values and formatting), and a formula is shifted by the
 * distance its row moved, as when copying it: references to its own row stay right, relative
 * references to other rows move with it (use `$` to pin them). Formulas elsewhere keep their
 * references, so they read whatever now sits in those cells.
 */
export function sortByColumn(attrs: SheetAttrs, col: number, direction: "asc" | "desc"): SheetAttrs {
  const first = attrs.headerRow ? 1 : 0;
  if (attrs.rows - first < 2) return attrs;
  const values = evaluateSheet(attrs);
  const order = Array.from({ length: attrs.rows - first }, (_, i) => first + i);
  const key = (row: number) => values.get(toAddress(col, row)) ?? null;
  order.sort((x, y) => {
    const a = key(x);
    const b = key(y);
    if (a === null || b === null) return a === b ? x - y : a === null ? 1 : -1;
    const c = compare(a, b);
    return (direction === "asc" ? c : -c) || x - y;
  });
  if (order.every((from, i) => from === first + i)) return attrs;
  const cells: SheetAttrs["cells"] = {};
  for (const [addr, cell] of Object.entries(attrs.cells)) {
    const p = parseAddress(addr);
    if (!p || p.row >= first) continue;
    cells[addr] = cell;
  }
  for (const [addr, cell] of Object.entries(attrs.cells)) {
    const p = parseAddress(addr);
    if (!p || p.row < first) continue;
    const to = first + order.indexOf(p.row);
    cells[toAddress(p.col, to)] = { ...cell, v: shiftFormula(cell.v, to - p.row, 0) };
  }
  return { ...attrs, cells };
}

export function structure(attrs: SheetAttrs, axis: "row" | "column", index: number, delta: number): SheetAttrs {
  if (delta > 0 && (axis === "row" ? attrs.rows + delta > MAX_ROWS : attrs.columns + delta > MAX_COLUMNS)) return attrs;
  if (delta < 0 && (axis === "row" ? attrs.rows + delta < 1 : attrs.columns + delta < 1)) return attrs;
  return applyStructureChange(attrs, { axis, index, delta });
}

/** Display text of a range as tab-separated values (what Excel and Google Sheets accept). */
export function toTsv(matrix: string[][]): string {
  const quote = (s: string) => (/[\t\r\n"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return matrix.map((line) => line.map(quote).join("\t")).join("\n");
}

/** Parses tab-separated text, honoring quoted fields. A trailing newline does not add a row. */
export function parseTsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let i = 0;
  const src = text.replace(/\r\n?/g, "\n");
  while (i < src.length) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i += 2;
        continue;
      }
      if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === "\t") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
    i++;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Displayed text of the cells of a range: the computed, formatted values. */
export function displayMatrix(attrs: SheetAttrs, values: Map<string, Value>, r: CellRange, locale: Locale): string[][] {
  const out: string[][] = [];
  for (let row = r.row1; row <= r.row2; row++) {
    const line: string[] = [];
    for (let col = r.col1; col <= r.col2; col++) {
      const key = toAddress(col, row);
      line.push(formatValue(values.get(key) ?? null, attrs.cells[key]?.format, locale));
    }
    out.push(line);
  }
  return out;
}

export function toHtmlTable(matrix: string[][]): string {
  return `<table>${matrix.map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
}

/** The AutoSum formula for the cell: sums the numbers above it, else the ones to its left. Null when there are none. */
export function autoSumRange(values: Map<string, Value>, at: Pos): string | null {
  const isNum = (c: number, r: number) => typeof values.get(toAddress(c, r)) === "number";
  let top = at.row;
  while (top > 0 && isNum(at.col, top - 1)) top--;
  if (top < at.row) return `${toAddress(at.col, top)}:${toAddress(at.col, at.row - 1)}`;
  let left = at.col;
  while (left > 0 && isNum(left - 1, at.row)) left--;
  if (left < at.col) return `${toAddress(left, at.row)}:${toAddress(at.col - 1, at.row)}`;
  return null;
}
