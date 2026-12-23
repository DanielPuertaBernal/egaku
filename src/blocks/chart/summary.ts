import type { ChartAttrs, ChartCell, ChartKind } from "../../format/types";

const KIND_NAMES: Record<ChartKind, string> = {
  bar: "Bar",
  line: "Line",
  area: "Area",
  pie: "Pie",
  scatter: "Scatter",
};

export const kindName = (kind: ChartKind) => KIND_NAMES[kind];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Accessible name of the chart: kind, title and data size. */
export function chartLabel(attrs: ChartAttrs): string {
  const title = attrs.title.trim();
  const head = `${kindName(attrs.kind)} chart${title ? `: ${title}` : ""}`;
  const categories = plural(attrs.table.rows.length, "category", "categories");
  const series = plural(Math.max(attrs.table.columns.length - 1, 0), "series", "series");
  return `${head}. ${categories}, ${series}.`;
}

/** Locale-aware display of a cell; text and empty cells pass through. */
export function formatNumber(cell: ChartCell | undefined, locale?: string | string[]): string {
  if (cell === null || cell === undefined) return "";
  if (typeof cell !== "number" || !Number.isFinite(cell)) return String(cell);
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(cell);
}
