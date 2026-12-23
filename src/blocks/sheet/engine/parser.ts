/** Formula tokenizer and parser. Shared by the evaluator and the reference rewriters. */

import { columnFromName, type CellRef } from "./address";
import type { ErrorCode } from "./types";

export type TokenType = "num" | "str" | "ref" | "ident" | "op" | "err" | "bad";

export interface Token {
  type: TokenType;
  text: string;
  /** Offsets into the source string: `[start, end)`. */
  start: number;
  end: number;
  /** Parsed payload: number, unescaped string, CellRef or ErrorCode. */
  value?: number | string | CellRef | ErrorCode;
}

export type Node =
  | { k: "num"; v: number }
  | { k: "str"; v: string }
  | { k: "bool"; v: boolean }
  | { k: "err"; code: ErrorCode }
  | { k: "empty" }
  | { k: "ref"; ref: CellRef }
  | { k: "range"; a: CellRef; b: CellRef }
  | { k: "un"; op: "-" | "+"; x: Node }
  | { k: "pct"; x: Node }
  | { k: "bin"; op: string; l: Node; r: Node }
  | { k: "call"; name: string; args: Node[] };

export class ParseError extends Error {}

const NUMBER = /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
const REF = /(\$?)([A-Za-z]{1,3})(\$?)(\d+)/y;
const IDENT = /[A-Za-z_][A-Za-z0-9_.]*/y;
const ERROR = /#(?:REF!|DIV\/0!|NAME\?|VALUE!|N\/A|NUM!|CIRC!)/iy;
const OPS = ["<>", "<=", ">=", "+", "-", "*", "/", "^", "&", "=", "<", ">", "%", "(", ")", ",", ";", ":"];

function matchAt(re: RegExp, src: string, pos: number): RegExpExecArray | null {
  re.lastIndex = pos;
  return re.exec(src);
}

/** Splits `src` into tokens from offset `from`. Never throws: unknown characters become "bad" tokens. */
export function tokenize(src: string, from = 0): Token[] {
  const out: Token[] = [];
  let i = from;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      let text = "";
      for (;;) {
        if (j >= src.length) {
          out.push({ type: "bad", text: src.slice(i), start: i, end: src.length });
          return out;
        }
        if (src[j] === '"') {
          if (src[j + 1] === '"') {
            text += '"';
            j += 2;
            continue;
          }
          break;
        }
        text += src[j++];
      }
      out.push({ type: "str", text: src.slice(i, j + 1), start: i, end: j + 1, value: text });
      i = j + 1;
      continue;
    }
    const num = matchAt(NUMBER, src, i);
    if (num) {
      out.push({ type: "num", text: num[0], start: i, end: i + num[0].length, value: Number(num[0]) });
      i += num[0].length;
      continue;
    }
    const ref = matchAt(REF, src, i);
    if (ref) {
      const next = src[i + ref[0].length];
      if (!(next !== undefined && /[A-Za-z0-9_.(]/.test(next))) {
        const value: CellRef = {
          col: columnFromName(ref[2]),
          row: Number(ref[4]) - 1,
          absCol: ref[1] === "$",
          absRow: ref[3] === "$",
        };
        if (value.row >= 0) {
          out.push({ type: "ref", text: ref[0], start: i, end: i + ref[0].length, value });
          i += ref[0].length;
          continue;
        }
      }
    }
    const err = matchAt(ERROR, src, i);
    if (err) {
      out.push({ type: "err", text: err[0], start: i, end: i + err[0].length, value: err[0].toUpperCase() as ErrorCode });
      i += err[0].length;
      continue;
    }
    const id = matchAt(IDENT, src, i);
    if (id) {
      out.push({ type: "ident", text: id[0], start: i, end: i + id[0].length });
      i += id[0].length;
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (op) {
      out.push({ type: "op", text: op, start: i, end: i + op.length });
      i += op.length;
      continue;
    }
    out.push({ type: "bad", text: ch, start: i, end: i + 1 });
    i++;
  }
  return out;
}

/** A reference or range occurrence in a formula, with the source span it occupies. */
export interface RefSpan {
  start: number;
  end: number;
  a: CellRef;
  /** Present for ranges. */
  b?: CellRef;
}

/** Finds every cell reference and range in a formula, skipping strings and function names. */
export function findReferences(raw: string): RefSpan[] {
  const tokens = tokenize(raw, 1);
  const spans: RefSpan[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== "ref") continue;
    const colon = tokens[i + 1];
    const t2 = tokens[i + 2];
    if (colon?.type === "op" && colon.text === ":" && t2?.type === "ref") {
      spans.push({ start: t.start, end: t2.end, a: t.value as CellRef, b: t2.value as CellRef });
      i += 2;
    } else {
      spans.push({ start: t.start, end: t.end, a: t.value as CellRef });
    }
  }
  return spans;
}

const TRUE_NAMES = new Set(["TRUE", "VERDADERO"]);
const FALSE_NAMES = new Set(["FALSE", "FALSO"]);

/** Parses a formula (including its leading "="). Throws ParseError on a syntax error. */
export function parseFormula(raw: string): Node {
  const tokens = tokenize(raw, 1);
  let p = 0;
  const peek = () => tokens[p];
  const isOp = (t: Token | undefined, ...ops: string[]) => t?.type === "op" && ops.includes(t.text);
  const eat = (...ops: string[]) => {
    if (isOp(peek(), ...ops)) return tokens[p++];
    return undefined;
  };

  function comparison(): Node {
    let l = concat();
    while (isOp(peek(), "=", "<>", "<", ">", "<=", ">=")) l = { k: "bin", op: tokens[p++].text, l, r: concat() };
    return l;
  }
  function concat(): Node {
    let l = additive();
    while (eat("&")) l = { k: "bin", op: "&", l, r: additive() };
    return l;
  }
  function additive(): Node {
    let l = multiplicative();
    while (isOp(peek(), "+", "-")) l = { k: "bin", op: tokens[p++].text, l, r: multiplicative() };
    return l;
  }
  function multiplicative(): Node {
    let l = power();
    while (isOp(peek(), "*", "/")) l = { k: "bin", op: tokens[p++].text, l, r: power() };
    return l;
  }
  function power(): Node {
    let l = unary();
    while (eat("^")) l = { k: "bin", op: "^", l, r: unary() };
    return l;
  }
  function unary(): Node {
    const op = eat("-", "+");
    if (op) return { k: "un", op: op.text as "-" | "+", x: unary() };
    return percent();
  }
  function percent(): Node {
    let x = primary();
    while (eat("%")) x = { k: "pct", x };
    return x;
  }
  function primary(): Node {
    const t = tokens[p++];
    if (!t) throw new ParseError("Unexpected end");
    switch (t.type) {
      case "num":
        return { k: "num", v: t.value as number };
      case "str":
        return { k: "str", v: t.value as string };
      case "err":
        return { k: "err", code: t.value as ErrorCode };
      case "ref": {
        if (isOp(peek(), ":") && tokens[p + 1]?.type === "ref") {
          p++;
          return { k: "range", a: t.value as CellRef, b: tokens[p++].value as CellRef };
        }
        return { k: "ref", ref: t.value as CellRef };
      }
      case "ident": {
        const upper = t.text.toUpperCase();
        if (isOp(peek(), "(")) {
          p++;
          return { k: "call", name: upper, args: args() };
        }
        if (TRUE_NAMES.has(upper)) return { k: "bool", v: true };
        if (FALSE_NAMES.has(upper)) return { k: "bool", v: false };
        return { k: "err", code: "#NAME?" };
      }
      case "op":
        if (t.text === "(") {
          const inner = comparison();
          if (!eat(")")) throw new ParseError("Missing )");
          return inner;
        }
        throw new ParseError(`Unexpected ${t.text}`);
      default:
        throw new ParseError(`Unexpected ${t.text}`);
    }
  }
  function args(): Node[] {
    const out: Node[] = [];
    if (eat(")")) return out;
    for (;;) {
      out.push(isOp(peek(), ",", ";", ")") ? { k: "empty" } : comparison());
      if (eat(")")) return out;
      if (!eat(",", ";")) throw new ParseError("Expected separator");
    }
  }

  const node = comparison();
  if (p < tokens.length) throw new ParseError(`Unexpected ${tokens[p].text}`);
  return node;
}
