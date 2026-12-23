/** Criteria matching for SUMIF, COUNTIF and AVERAGEIF. */

import { isError, type Value } from "./types";
import { parseNumberText } from "./values";

const escapeRegex = (s: string) => s.replace(/[.+^${}()|[\]\\]/g, "\\$&");

function wildcard(pattern: string): RegExp {
  return new RegExp(`^${escapeRegex(pattern).replace(/\*/g, ".*").replace(/\?/g, ".")}$`, "i");
}

const isBlank = (v: Value) => v === null || v === "";

/** Builds a predicate from a criteria value such as 5, "text", ">5", "<>0" or "app*". */
export function makeCriteria(crit: Value): (cell: Value) => boolean {
  if (isError(crit)) return (cell) => isError(cell) && cell.error === crit.error;
  if (crit === null) return (cell) => cell === 0;
  if (typeof crit === "number") return (cell) => cell === crit;
  if (typeof crit === "boolean") return (cell) => cell === crit;

  const m = /^(>=|<=|<>|>|<|=)?([\s\S]*)$/.exec(crit)!;
  const op = m[1] ?? "=";
  const operand = m[2];

  if (operand === "") {
    if (op === "=") return isBlank;
    if (op === "<>") return (cell) => !isBlank(cell);
    return () => false;
  }

  const num = parseNumberText(operand);
  if (num !== null) {
    return (cell) => {
      if (typeof cell !== "number") return op === "<>";
      switch (op) {
        case "=": return cell === num;
        case "<>": return cell !== num;
        case ">": return cell > num;
        case "<": return cell < num;
        case ">=": return cell >= num;
        default: return cell <= num;
      }
    };
  }

  const text = operand.toLowerCase();
  const re = op === "=" || op === "<>" ? wildcard(operand) : null;
  return (cell) => {
    if (typeof cell !== "string") return op === "<>";
    const c = cell.toLowerCase();
    switch (op) {
      case "=": return re!.test(cell);
      case "<>": return !re!.test(cell);
      case ">": return c > text;
      case "<": return c < text;
      case ">=": return c >= text;
      default: return c <= text;
    }
  };
}
