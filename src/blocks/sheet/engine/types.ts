/** Spreadsheet engine types. Pure data, no DOM. */

/** Excel-style error codes a cell can evaluate to. */
export type ErrorCode = "#DIV/0!" | "#REF!" | "#NAME?" | "#VALUE!" | "#N/A" | "#NUM!" | "#CIRC!";

/** An evaluated cell: `null` is an empty cell. */
export type Value = number | string | boolean | null | { error: ErrorCode };

/** Display formats a cell can use. `date` renders a date serial number. */
export type CellFormat = "general" | "number" | "integer" | "percent" | "currency" | "date";

export interface SheetCell {
  /** Raw input: a literal, or a formula when it starts with "=". */
  v: string;
  format?: CellFormat;
  align?: "left" | "center" | "right";
  bold?: boolean;
}

export interface SheetAttrs {
  /** "sht_<ulid>" */
  id: string;
  name: string;
  rows: number;
  columns: number;
  /** Sparse, keyed by address ("A1"). */
  cells: Record<string, SheetCell>;
  colWidths?: number[];
  headerRow: boolean;
}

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
