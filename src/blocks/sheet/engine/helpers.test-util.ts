import { evaluateSheet, type EvaluateOptions, type SheetAttrs, type Value } from "./index";

/** Builds a 20x10 sheet from raw cell inputs keyed by address. */
export function sheet(cells: Record<string, string> = {}, rows = 20, columns = 10): SheetAttrs {
  const out: SheetAttrs["cells"] = {};
  for (const [addr, v] of Object.entries(cells)) out[addr] = { v };
  return { id: "sht_test", name: "T", rows, columns, cells: out, headerRow: false };
}

/** Evaluates `formula` placed in J1 against the given cells. */
export function calc(formula: string, cells: Record<string, string> = {}, options?: EvaluateOptions): Value {
  const map = evaluateSheet(sheet({ ...cells, J1: formula }), options);
  return map.get("J1") ?? null;
}

export const err = (code: string) => ({ error: code });
