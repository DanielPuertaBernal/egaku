/** Sheet evaluation: literal parsing, formula evaluation, dependency order and cycles. */

import { parseAddress, parseRange, toAddress, type CellRef } from "./address";
import { FUNCTIONS, isMatrix, power, scalar, type Arg, type FnContext, type Matrix } from "./functions";
import { parseFormula, type Node } from "./parser";
import { isError, type EvaluateOptions, type ErrorCode, type SheetAttrs, type Value } from "./types";
import { compareValues, isNum, makeError, parseNumberText, toNumber, toText } from "./values";

/** Parses a raw non-formula input: "" → null, TRUE/FALSE → boolean, "12", "12,5", "50%" → number, else text. */
export function parseInput(raw: string): Value {
  if (raw === "") return null;
  const u = raw.trim().toUpperCase();
  if (u === "TRUE" || u === "VERDADERO") return true;
  if (u === "FALSE" || u === "FALSO") return false;
  const n = parseNumberText(raw);
  return n === null ? raw : n;
}

interface Grid {
  rows: number;
  columns: number;
  get: (col: number, row: number) => Value;
}

const refError = makeError("#REF!");

function finiteOr(n: number): Value {
  return Number.isFinite(n) ? n : makeError("#NUM!");
}

function evalNode(node: Node, grid: Grid, ctx: FnContext): Arg {
  const ev = (n: Node) => evalNode(n, grid, ctx);
  switch (node.k) {
    case "num":
      return node.v;
    case "str":
      return node.v;
    case "bool":
      return node.v;
    case "err":
      return makeError(node.code);
    case "empty":
      return null;
    case "ref":
      return inGrid(node.ref, grid) ? grid.get(node.ref.col, node.ref.row) : refError;
    case "range":
      return rangeMatrix(node.a, node.b, grid);
    case "un": {
      const v = scalar(ev(node.x));
      if (node.op === "+") return v;
      const n = toNumber(v);
      return isNum(n) ? -n : n;
    }
    case "pct": {
      const n = toNumber(scalar(ev(node.x)));
      return isNum(n) ? n / 100 : n;
    }
    case "bin":
      return binary(node.op, scalar(ev(node.l)), scalar(ev(node.r)));
    case "call": {
      const def = FUNCTIONS.get(node.name);
      if (!def) return makeError("#NAME?");
      if (node.args.length < def.min || node.args.length > def.max) return makeError("#VALUE!");
      if (def.lazy) return def.lazy(node.args, ev);
      // A single reference counts like a one-cell range, so SUM(A1) ignores text.
      const args = node.args.map((a): Arg => {
        const v = ev(a);
        return a.k === "ref" && !isError(v as Value) ? { rows: [[v as Value]] } : v;
      });
      return def.eager!(args, ctx);
    }
  }
}

function inGrid(r: CellRef, grid: Grid): boolean {
  return r.col >= 0 && r.row >= 0 && r.col < grid.columns && r.row < grid.rows;
}

function rangeMatrix(a: CellRef, b: CellRef, grid: Grid): Arg {
  if (!inGrid(a, grid) || !inGrid(b, grid)) return refError;
  const rows: Value[][] = [];
  for (let r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++) {
    const line: Value[] = [];
    for (let c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c++) line.push(grid.get(c, r));
    rows.push(line);
  }
  return { rows } satisfies Matrix;
}

function binary(op: string, l: Value, r: Value): Value {
  if (isError(l)) return l;
  if (isError(r)) return r;
  switch (op) {
    case "&":
      return toText(l) + toText(r);
    case "=": case "<>": case "<": case ">": case "<=": case ">=": {
      const c = compareValues(l, r);
      return op === "=" ? c === 0 : op === "<>" ? c !== 0 : op === "<" ? c < 0 : op === ">" ? c > 0 : op === "<=" ? c <= 0 : c >= 0;
    }
  }
  const a = toNumber(l);
  if (!isNum(a)) return a;
  const b = toNumber(r);
  if (!isNum(b)) return b;
  switch (op) {
    case "+": return finiteOr(a + b);
    case "-": return finiteOr(a - b);
    case "*": return finiteOr(a * b);
    case "/": return b === 0 ? makeError("#DIV/0!") : finiteOr(a / b);
    default: return power(a, b);
  }
}

/**
 * Evaluates every cell of `attrs.cells` that lies inside the grid, in dependency order.
 * The map is sparse: empty cells are absent. A formula that resolves to an empty cell yields 0.
 * Syntax errors give #VALUE!, unknown names #NAME?, cycles #CIRC!, out-of-grid references #REF!.
 */
export function evaluateSheet(attrs: SheetAttrs, options: EvaluateOptions = {}): Map<string, Value> {
  const ctx: FnContext = { today: options.today ?? (() => new Date()) };
  const results = new Map<string, Value>();
  const visiting = new Set<string>();
  const parsed = new Map<string, Node | ErrorCode>();

  function cellValue(col: number, row: number): Value {
    const key = toAddress(col, row);
    if (results.has(key)) return results.get(key)!;
    const cell = attrs.cells[key];
    if (!cell) return null;
    if (!cell.v.startsWith("=")) {
      const v = parseInput(cell.v);
      results.set(key, v);
      return v;
    }
    if (visiting.has(key)) return makeError("#CIRC!");
    visiting.add(key);
    let node = parsed.get(key);
    if (node === undefined) {
      try {
        node = parseFormula(cell.v);
      } catch {
        node = "#VALUE!";
      }
      parsed.set(key, node);
    }
    let value: Value;
    if (typeof node === "string") value = makeError(node);
    else {
      const out = evalNode(node, grid, ctx);
      value = isMatrix(out) ? makeError("#VALUE!") : (out ?? 0);
    }
    visiting.delete(key);
    results.set(key, value);
    return value;
  }

  const grid: Grid = { rows: attrs.rows, columns: attrs.columns, get: cellValue };
  for (const key of Object.keys(attrs.cells)) {
    const a = parseAddress(key);
    if (!a || a.col >= attrs.columns || a.row >= attrs.rows) continue;
    cellValue(a.col, a.row);
  }
  return results;
}

/** Computed values of a rectangular range, row by row. Cells missing from `values` are null. */
export function valuesInRange(values: Map<string, Value>, range: string): Value[][] {
  const r = parseRange(range);
  if (!r) return [];
  const rows: Value[][] = [];
  for (let row = r.row1; row <= r.row2; row++) {
    const line: Value[] = [];
    for (let col = r.col1; col <= r.col2; col++) line.push(values.get(toAddress(col, row)) ?? null);
    rows.push(line);
  }
  return rows;
}
