/** Value coercion and comparison with Excel semantics. */

import { isError, type ErrorCode, type Value } from "./types";

export const makeError = (code: ErrorCode): Value => ({ error: code });

const NUMERIC_TEXT = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?%?$/;

/** Strict number parse of text: accepts "12", "12.5", "12,5", "1e3" and "50%". Returns null if not numeric. */
export function parseNumberText(text: string): number | null {
  const t = text.trim();
  if (!NUMERIC_TEXT.test(t)) return null;
  const pct = t.endsWith("%");
  const n = Number((pct ? t.slice(0, -1) : t).replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return pct ? n / 100 : n;
}

/** Coerces a value for arithmetic: empty → 0, booleans → 1/0, numeric text → number, else #VALUE!. */
export function toNumber(v: Value): number | Value {
  if (typeof v === "number") return v;
  if (v === null) return 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "string") {
    const n = parseNumberText(v);
    return n === null ? makeError("#VALUE!") : n;
  }
  return v;
}

/** Narrowing helper: true when `toNumber` produced a number. */
export const isNum = (n: number | Value): n is number => typeof n === "number";

/** Coerces a value for logic functions: numbers by ≠ 0, "TRUE"/"FALSE" text, empty → false. */
export function toBool(v: Value): boolean | Value {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (v === null) return false;
  if (typeof v === "string") {
    const u = v.trim().toUpperCase();
    if (u === "TRUE" || u === "VERDADERO") return true;
    if (u === "FALSE" || u === "FALSO") return false;
    return makeError("#VALUE!");
  }
  return v;
}

/** Number to text with up to 15 significant digits, like Excel's General format. */
export function numberToText(n: number): string {
  return String(Number(n.toPrecision(15)));
}

/** Text form of a non-error value. */
export function toText(v: Value): string {
  if (v === null) return "";
  if (typeof v === "number") return numberToText(v);
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "string") return v;
  return v.error;
}

const rank = (v: Value) => (typeof v === "number" ? 1 : typeof v === "string" ? 2 : 3);

/** Orders two non-error values: numbers < text < booleans, text case-insensitive, empty acts as 0 / "" / FALSE. */
export function compareValues(a: Value, b: Value): number {
  if (isError(a) || isError(b)) return 0;
  if (a === null && b === null) return 0;
  if (a === null) a = typeof b === "string" ? "" : typeof b === "boolean" ? false : 0;
  if (b === null) b = typeof a === "string" ? "" : typeof a === "boolean" ? false : 0;
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra < rb ? -1 : 1;
  if (typeof a === "string" && typeof b === "string") {
    const x = a.toLowerCase();
    const y = b.toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  }
  const x = Number(a);
  const y = Number(b);
  return x < y ? -1 : x > y ? 1 : 0;
}

/** Shifts the decimal exponent of `x` by `e` without binary rounding noise. */
function shiftExp(x: number, e: number): number {
  const [m, ex = "0"] = String(x).split("e");
  return Number(`${m}e${Number(ex) + e}`);
}

/** Rounds to `digits` decimals using `mode`, half away from zero for "round". */
export function roundTo(x: number, digits: number, mode: "round" | "up" | "down"): number {
  const d = Math.trunc(digits);
  const scaled = shiftExp(Math.abs(x), d);
  const r = mode === "round" ? Math.floor(scaled + 0.5) : mode === "up" ? Math.ceil(scaled) : Math.floor(scaled);
  return Math.sign(x) * shiftExp(r, -d);
}
