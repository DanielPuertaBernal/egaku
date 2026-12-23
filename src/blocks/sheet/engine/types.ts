/** Spreadsheet engine types. Pure data, no DOM. */

/** Excel-style error codes a cell can evaluate to. */
export type ErrorCode = "#DIV/0!" | "#REF!" | "#NAME?" | "#VALUE!" | "#N/A" | "#NUM!" | "#CIRC!";

/** An evaluated cell: `null` is an empty cell. */
export type Value = number | string | boolean | null | { error: ErrorCode };

import type { CellFormat, SheetAttrs, SheetCell } from "../../../format/types";

export type { CellFormat, SheetAttrs, SheetCell };

export type Locale = "en" | "es";

export interface EvaluateOptions {
  /** Supplies "now" for TODAY(). Defaults to `() => new Date()`. */
  today?: () => Date;
}

/** An insert (`delta > 0`) or delete (`delta < 0`) of rows or columns at a 0-based `index`. */
export interface StructureChange {
  axis: "row" | "column";
  index: number;
  delta: number;
}

export type FillDirection = "down" | "right" | "up" | "left";

/** True when `v` is an error value. */
export function isError(v: Value): v is { error: ErrorCode } {
  return typeof v === "object" && v !== null;
}
