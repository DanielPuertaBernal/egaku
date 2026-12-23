/** A1-style addresses and ranges. All indexes are 0-based. */

export interface CellRef {
  col: number;
  row: number;
  /** `$` before the column letters. */
  absCol: boolean;
  /** `$` before the row number. */
  absRow: boolean;
}

/** A normalized rectangle: `col1 <= col2` and `row1 <= row2`. */
export interface CellRange {
  col1: number;
  row1: number;
  col2: number;
  row2: number;
}

const ADDRESS = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/;

/** Column index to letters: 0 → "A", 26 → "AA". */
export function columnToName(col: number): string {
  let n = col + 1;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/** Column letters to index: "A" → 0, "AA" → 26. Case-insensitive. */
export function columnFromName(name: string): number {
  let n = 0;
  for (const ch of name.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Parses "B3", "$B$3" etc. Returns null when invalid. */
export function parseAddress(text: string): CellRef | null {
  const m = ADDRESS.exec(text.trim());
  if (!m) return null;
  const row = Number(m[4]) - 1;
  if (row < 0) return null;
  return { col: columnFromName(m[2]), row, absCol: m[1] === "$", absRow: m[3] === "$" };
}

/** Formats a 0-based position as an address, optionally with `$` markers. */
export function toAddress(col: number, row: number, abs: { col?: boolean; row?: boolean } = {}): string {
  return `${abs.col ? "$" : ""}${columnToName(col)}${abs.row ? "$" : ""}${row + 1}`;
}

/** Parses "A1:C5" (any corner order) or a single "A1" into a normalized range. Returns null when invalid. */
export function parseRange(text: string): CellRange | null {
  const parts = text.trim().split(":");
  if (parts.length > 2) return null;
  const a = parseAddress(parts[0]);
  const b = parts.length === 2 ? parseAddress(parts[1]) : a;
  if (!a || !b) return null;
  return normalizeRange(a, b);
}

/** Builds a normalized range from two corners. */
export function normalizeRange(a: { col: number; row: number }, b: { col: number; row: number }): CellRange {
  return {
    col1: Math.min(a.col, b.col),
    row1: Math.min(a.row, b.row),
    col2: Math.max(a.col, b.col),
    row2: Math.max(a.row, b.row),
  };
}

/** "A1:C5", or "B2" for a single cell. */
export function formatRange(r: CellRange): string {
  const a = toAddress(r.col1, r.row1);
  return r.col1 === r.col2 && r.row1 === r.row2 ? a : `${a}:${toAddress(r.col2, r.row2)}`;
}
