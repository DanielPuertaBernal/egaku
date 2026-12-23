/** Built-in functions, registered under their English and Spanish names. */

import { makeCriteria } from "./criteria";
import { dateToSerial } from "./dates";
import type { Node } from "./parser";
import { isError, type Value } from "./types";
import {
  compareValues,
  isNum,
  makeError,
  roundTo,
  toBool,
  toNumber,
  toText,
} from "./values";

/** A rectangular block of values, produced by a range (or a single reference) argument. */
export interface Matrix {
  rows: Value[][];
}
export type Arg = Value | Matrix;

export const isMatrix = (a: Arg): a is Matrix => typeof a === "object" && a !== null && "rows" in a;

export interface FnContext {
  today: () => Date;
}

interface FnDef {
  min: number;
  max: number;
  /** Receives evaluated arguments. */
  eager?: (args: Arg[], ctx: FnContext) => Value;
  /** Receives raw nodes and an evaluator, for functions that must not evaluate every argument. */
  lazy?: (args: Node[], ev: (n: Node) => Arg) => Value;
}

const VALUE_ERR = makeError("#VALUE!");
const NUM_ERR = makeError("#NUM!");
const DIV_ERR = makeError("#DIV/0!");

/** Unwraps a 1x1 matrix; larger blocks are a #VALUE! (no implicit intersection). */
export function scalar(a: Arg): Value {
  if (!isMatrix(a)) return a;
  return a.rows.length === 1 && a.rows[0].length === 1 ? a.rows[0][0] : VALUE_ERR;
}

/** Flat list of every value in an argument. */
const cellsOf = (a: Arg): Value[] => (isMatrix(a) ? a.rows.flat() : [a]);

/** Numbers for SUM-like functions: matrix cells count only if numeric; direct scalars are coerced. */
function collectNumbers(args: Arg[]): number[] | Value {
  const out: number[] = [];
  for (const a of args) {
    if (isMatrix(a)) {
      for (const v of a.rows.flat()) {
        if (isError(v)) return v;
        if (typeof v === "number") out.push(v);
      }
    } else {
      if (isError(a)) return a;
      if (a === null) continue;
      const n = toNumber(a);
      if (!isNum(n)) return n;
      out.push(n);
    }
  }
  return out;
}

const finite = (n: number): Value => (Number.isFinite(n) ? n : NUM_ERR);

function numeric(fn: (nums: number[]) => Value): FnDef["eager"] {
  return (args) => {
    const nums = collectNumbers(args);
    return Array.isArray(nums) ? fn(nums) : (nums as Value);
  };
}

/** Evaluates scalar args as numbers; returns the first error. */
function numArgs(args: Arg[]): number[] | Value {
  const out: number[] = [];
  for (const a of args) {
    const v = scalar(a);
    const n = toNumber(v);
    if (!isNum(n)) return n;
    out.push(n);
  }
  return out;
}

function numeric2(fn: (a: number, b: number) => Value): FnDef["eager"] {
  return (args) => {
    const n = numArgs(args);
    return Array.isArray(n) ? fn(n[0], n[1]) : (n as Value);
  };
}

function textFn(fn: (s: string, args: Value[]) => Value): FnDef["eager"] {
  return (args) => {
    const vals = args.map(scalar);
    const bad = vals.find(isError);
    if (bad) return bad;
    return fn(toText(vals[0]), vals);
  };
}

function boolList(args: Arg[]): boolean[] | Value {
  const out: boolean[] = [];
  for (const a of args) {
    for (const v of cellsOf(a)) {
      if (isError(v)) return v;
      if (isMatrix(a) && (v === null || typeof v === "string")) continue;
      const b = toBool(v);
      if (typeof b !== "boolean") return b;
      out.push(b);
    }
  }
  return out.length ? out : VALUE_ERR;
}

function ifFamily(
  name: "SUMIF" | "COUNTIF" | "AVERAGEIF",
): (args: Arg[]) => Value {
  return (args) => {
    const range = args[0];
    if (!isMatrix(range)) return VALUE_ERR;
    const crit = scalar(args[1]);
    if (isError(crit) && crit.error !== "#N/A") return crit;
    const test = makeCriteria(crit);
    const sumArg = args[2];
    if (sumArg !== undefined && !isMatrix(sumArg)) return VALUE_ERR;
    let count = 0;
    let total = 0;
    for (let i = 0; i < range.rows.length; i++) {
      for (let j = 0; j < range.rows[i].length; j++) {
        if (!test(range.rows[i][j])) continue;
        if (name === "COUNTIF") {
          count++;
          continue;
        }
        const v = (sumArg ?? range).rows[i]?.[j] ?? null;
        if (isError(v)) return v;
        if (typeof v === "number") {
          total += v;
          count++;
        }
      }
    }
    if (name === "COUNTIF") return count;
    if (name === "SUMIF") return finite(total);
    return count === 0 ? DIV_ERR : finite(total / count);
  };
}

function looseEquals(a: Value, b: Value): boolean {
  if (a === null || b === null) return false;
  if (typeof a !== typeof b) return false;
  return compareValues(a, b) === 0;
}

const defs: Array<[string[], FnDef]> = [
  [["SUM", "SUMA"], { min: 1, max: 255, eager: numeric((n) => finite(n.reduce((s, x) => s + x, 0))) }],
  [["AVERAGE", "PROMEDIO"], { min: 1, max: 255, eager: numeric((n) => (n.length ? finite(n.reduce((s, x) => s + x, 0) / n.length) : DIV_ERR)) }],
  [["MIN"], { min: 1, max: 255, eager: numeric((n) => (n.length ? Math.min(...n) : 0)) }],
  [["MAX"], { min: 1, max: 255, eager: numeric((n) => (n.length ? Math.max(...n) : 0)) }],
  [["PRODUCT", "PRODUCTO"], { min: 1, max: 255, eager: numeric((n) => (n.length ? finite(n.reduce((s, x) => s * x, 1)) : 0)) }],
  [
    ["MEDIAN", "MEDIANA"],
    {
      min: 1,
      max: 255,
      eager: numeric((n) => {
        if (!n.length) return NUM_ERR;
        const s = [...n].sort((a, b) => a - b);
        const mid = Math.floor(s.length / 2);
        return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
      }),
    },
  ],
  [
    ["COUNT", "CONTAR"],
    {
      min: 1,
      max: 255,
      eager: (args) => {
        let c = 0;
        for (const a of args) {
          if (isMatrix(a)) c += a.rows.flat().filter((v) => typeof v === "number").length;
          else if (a !== null && isNum(toNumber(a))) c++;
        }
        return c;
      },
    },
  ],
  [["COUNTA", "CONTARA"], { min: 1, max: 255, eager: (args) => args.flatMap(cellsOf).filter((v) => v !== null).length }],
  [["ROUND", "REDONDEAR"], { min: 1, max: 2, eager: (a) => roundArgs(a, "round") }],
  [["ROUNDUP", "REDONDEAR.MAS"], { min: 1, max: 2, eager: (a) => roundArgs(a, "up") }],
  [["ROUNDDOWN", "REDONDEAR.MENOS"], { min: 1, max: 2, eager: (a) => roundArgs(a, "down") }],
  [["ABS"], { min: 1, max: 1, eager: numeric((n) => Math.abs(n[0])) }],
  [["SQRT", "RAIZ"], { min: 1, max: 1, eager: numArgsFn((x) => (x < 0 ? NUM_ERR : Math.sqrt(x))) }],
  [["INT", "ENTERO"], { min: 1, max: 1, eager: numArgsFn((x) => Math.floor(x)) }],
  [
    ["POWER", "POTENCIA"],
    { min: 2, max: 2, eager: numeric2((a, b) => power(a, b)) },
  ],
  [
    ["MOD", "RESIDUO"],
    { min: 2, max: 2, eager: numeric2((a, b) => (b === 0 ? DIV_ERR : finite(a - b * Math.floor(a / b)))) },
  ],
  [
    ["IF", "SI"],
    {
      min: 2,
      max: 3,
      lazy: (args, ev) => {
        const cond = toBool(scalar(ev(args[0])));
        if (typeof cond !== "boolean") return cond as Value;
        if (cond) return scalar(ev(args[1])) ?? 0;
        return args.length > 2 ? (scalar(ev(args[2])) ?? 0) : false;
      },
    },
  ],
  [["AND", "Y"], { min: 1, max: 255, eager: (args) => reduceBools(args, (b) => b.every(Boolean)) }],
  [["OR", "O"], { min: 1, max: 255, eager: (args) => reduceBools(args, (b) => b.some(Boolean)) }],
  [
    ["NOT", "NO"],
    {
      min: 1,
      max: 1,
      eager: ([a]) => {
        const b = toBool(scalar(a));
        return typeof b === "boolean" ? !b : (b as Value);
      },
    },
  ],
  [
    ["IFERROR", "SI.ERROR"],
    {
      min: 2,
      max: 2,
      lazy: (args, ev) => {
        const v = scalar(ev(args[0]));
        return isError(v) ? scalar(ev(args[1])) : v;
      },
    },
  ],
  [["SUMIF", "SUMAR.SI"], { min: 2, max: 3, eager: ifFamily("SUMIF") }],
  [["COUNTIF", "CONTAR.SI"], { min: 2, max: 2, eager: ifFamily("COUNTIF") }],
  [["AVERAGEIF", "PROMEDIO.SI"], { min: 2, max: 3, eager: ifFamily("AVERAGEIF") }],
  [
    ["VLOOKUP", "BUSCARV"],
    {
      // Always an exact match, whatever the optional fourth argument says.
      min: 3,
      max: 4,
      eager: (args) => {
        const key = scalar(args[0]);
        if (isError(key)) return key;
        const table = args[1];
        if (!isMatrix(table)) return VALUE_ERR;
        const idx = toNumber(scalar(args[2]));
        if (!isNum(idx)) return idx;
        const col = Math.trunc(idx);
        if (col < 1) return VALUE_ERR;
        if (col > (table.rows[0]?.length ?? 0)) return makeError("#REF!");
        const row = table.rows.find((r) => looseEquals(r[0], key));
        if (!row) return makeError("#N/A");
        return row[col - 1] ?? 0;
      },
    },
  ],
  [
    ["CONCAT", "CONCATENATE", "CONCATENAR"],
    {
      min: 1,
      max: 255,
      eager: (args) => {
        let out = "";
        for (const v of args.flatMap(cellsOf)) {
          if (isError(v)) return v;
          out += toText(v);
        }
        return out;
      },
    },
  ],
  [["LEN", "LARGO"], { min: 1, max: 1, eager: textFn((s) => s.length) }],
  [["UPPER", "MAYUSC"], { min: 1, max: 1, eager: textFn((s) => s.toUpperCase()) }],
  [["LOWER", "MINUSC"], { min: 1, max: 1, eager: textFn((s) => s.toLowerCase()) }],
  [["TRIM", "ESPACIOS"], { min: 1, max: 1, eager: textFn((s) => s.replace(/ +/g, " ").trim()) }],
  [["LEFT", "IZQUIERDA"], { min: 1, max: 2, eager: textFn((s, v) => sliceText(s, v[1], true)) }],
  [["RIGHT", "DERECHA"], { min: 1, max: 2, eager: textFn((s, v) => sliceText(s, v[1], false)) }],
  [["TODAY", "HOY"], { min: 0, max: 0, eager: (_args, ctx) => dateToSerial(ctx.today()) }],
];

function numArgsFn(fn: (x: number) => Value): FnDef["eager"] {
  return ([a]) => {
    const n = toNumber(scalar(a));
    return isNum(n) ? finite0(fn(n)) : n;
  };
}

const finite0 = (v: Value): Value => (typeof v === "number" ? finite(v) : v);

/** Exponentiation shared with the `^` operator. */
export function power(a: number, b: number): Value {
  if (a === 0 && b < 0) return DIV_ERR;
  return finite(Math.pow(a, b));
}

function roundArgs(args: Arg[], mode: "round" | "up" | "down"): Value {
  const n = numArgs(args);
  if (!Array.isArray(n)) return n as Value;
  return finite(roundTo(n[0], n[1] ?? 0, mode));
}

function reduceBools(args: Arg[], fn: (b: boolean[]) => boolean): Value {
  const list = boolList(args);
  return Array.isArray(list) ? fn(list) : (list as Value);
}

function sliceText(s: string, countArg: Value | undefined, left: boolean): Value {
  let count = 1;
  if (countArg !== undefined) {
    const n = toNumber(countArg);
    if (!isNum(n) || n < 0) return VALUE_ERR;
    count = Math.trunc(n);
  }
  return left ? s.slice(0, count) : count === 0 ? "" : s.slice(-count);
}

/** Function table keyed by upper-case name (English and Spanish). */
export const FUNCTIONS: Map<string, FnDef> = new Map(defs.flatMap(([names, def]) => names.map((n) => [n, def] as const)));
