/** Rewriting of cell references inside formulas: copy/autofill shifts and structural edits. */

import { parseAddress, toAddress, type CellRef } from "./address";
import { findReferences, type RefSpan } from "./parser";
import type { SheetAttrs, StructureChange } from "./types";

/** Replaces each reference span with `map(span)`; spans mapping to null are kept as written. */
function rewrite(raw: string, map: (span: RefSpan) => string | null): string {
  if (!raw.startsWith("=")) return raw;
  let out = "";
  let last = 0;
  for (const span of findReferences(raw)) {
    const text = map(span);
    if (text === null) continue;
    out += raw.slice(last, span.start) + text;
    last = span.end;
  }
  return out + raw.slice(last);
}

const fmt = (r: { col: number; row: number }, src: CellRef) => toAddress(r.col, r.row, { col: src.absCol, row: src.absRow });

/**
 * Shifts the relative parts of every reference by (`dRow`, `dCol`), as copying a formula would.
 * `$` parts stay fixed. A reference that moves off the sheet (negative) becomes `#REF!`.
 */
export function shiftFormula(raw: string, dRow: number, dCol: number): string {
  const move = (r: CellRef) => ({ col: r.absCol ? r.col : r.col + dCol, row: r.absRow ? r.row : r.row + dRow });
  return rewrite(raw, ({ a, b }) => {
    const na = move(a);
    const nb = b ? move(b) : null;
    if (na.col < 0 || na.row < 0 || (nb && (nb.col < 0 || nb.row < 0))) return "#REF!";
    return nb ? `${fmt(na, a)}:${fmt(nb, b!)}` : fmt(na, a);
  });
}

/** Maps one coordinate through an insert or delete. Null means the cell was deleted. */
function mapPoint(p: number, c: StructureChange): number | null {
  if (c.delta >= 0) return p >= c.index ? p + c.delta : p;
  const n = -c.delta;
  if (p < c.index) return p;
  if (p < c.index + n) return null;
  return p - n;
}

/** Maps a range's coordinates `[p1, p2]` (any order): inserts grow it, deletes shrink it. Null when fully deleted. */
function mapSpan(p1: number, p2: number, c: StructureChange): [number, number] | null {
  const swap = p1 > p2;
  const [s, e] = swap ? [p2, p1] : [p1, p2];
  let ns: number;
  let ne: number;
  if (c.delta >= 0) {
    ns = s >= c.index ? s + c.delta : s;
    ne = e >= c.index ? e + c.delta : e;
  } else {
    const n = -c.delta;
    const end = c.index + n;
    if (s >= c.index && e < end) return null;
    ns = s < c.index ? s : s < end ? c.index : s - n;
    ne = e < c.index ? e : e < end ? c.index - 1 : e - n;
  }
  return swap ? [ne, ns] : [ns, ne];
}

/**
 * Adjusts references after rows or columns are inserted (`delta > 0`) or deleted (`delta < 0`) at `index`.
 * References to deleted cells become `#REF!`; ranges grow or shrink; `$` markers do not stop the move.
 */
export function adjustReferences(raw: string, change: StructureChange): string {
  const key = change.axis === "row" ? "row" : "col";
  if (change.delta === 0) return raw;
  return rewrite(raw, ({ a, b }) => {
    if (!b) {
      const p = mapPoint(a[key], change);
      return p === null ? "#REF!" : fmt({ ...a, [key]: p }, a);
    }
    const m = mapSpan(a[key], b[key], change);
    if (!m) return "#REF!";
    return `${fmt({ ...a, [key]: m[0] }, a)}:${fmt({ ...b, [key]: m[1] }, b)}`;
  });
}

/**
 * Applies a row/column insert or delete to a whole sheet: moves cells, drops deleted ones,
 * adjusts every formula, and updates the grid size and column widths.
 */
export function applyStructureChange(attrs: SheetAttrs, change: StructureChange): SheetAttrs {
  const cells: SheetAttrs["cells"] = {};
  for (const [key, cell] of Object.entries(attrs.cells)) {
    const a = parseAddress(key);
    const v = adjustReferences(cell.v, change);
    if (!a) {
      cells[key] = { ...cell, v };
      continue;
    }
    const p = mapPoint(change.axis === "row" ? a.row : a.col, change);
    if (p === null) continue;
    const at = change.axis === "row" ? toAddress(a.col, p) : toAddress(p, a.row);
    cells[at] = { ...cell, v };
  }
  const next: SheetAttrs = { ...attrs, cells };
  if (change.axis === "row") next.rows = Math.max(1, attrs.rows + change.delta);
  else {
    next.columns = Math.max(1, attrs.columns + change.delta);
    if (attrs.colWidths && change.index < attrs.colWidths.length) {
      const widths = [...attrs.colWidths];
      if (change.delta < 0) widths.splice(change.index, -change.delta);
      else widths.splice(change.index, 0, ...Array<number>(change.delta).fill(widths[Math.max(0, change.index - 1)]));
      next.colWidths = widths;
    }
  }
  return next;
}
