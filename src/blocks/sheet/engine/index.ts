/** Public API of the spreadsheet engine. Pure TypeScript: no DOM, no React. */

export type {
  CellFormat,
  ErrorCode,
  EvaluateOptions,
  FillDirection,
  Locale,
  SheetAttrs,
  SheetCell,
  StructureChange,
  Value,
} from "./types";
export { isError } from "./types";
export type { CellRange, CellRef } from "./address";
export { columnFromName, columnToName, formatRange, normalizeRange, parseAddress, parseRange, toAddress } from "./address";
export { evaluateSheet, parseInput, valuesInRange } from "./evaluate";
export { adjustReferences, applyStructureChange, shiftFormula } from "./refs";
export { fillSeries } from "./fill";
export { formatValue } from "./format";
export { dateToSerial, formatDate, serialToDate } from "./dates";
export { rangeToChartTable } from "./chart";
