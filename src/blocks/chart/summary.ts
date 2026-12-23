import { getI18n, type T } from "../../i18n";
import type { ChartAttrs, ChartCell, ChartKind } from "../../format/types";

const KIND_KEYS = {
  bar: "Bar",
  line: "Line",
  area: "Area",
  pie: "Pie",
  scatter: "Scatter",
} as const satisfies Record<ChartKind, string>;

/** Name of a chart kind ("Bar chart"), in the current language. */
export const kindName = (kind: ChartKind, t: T = getI18n().t) => t(`chart.name${KIND_KEYS[kind]}`);

/** Short name of a kind for the type select ("Bar"). */
export const kindOption = (kind: ChartKind, t: T = getI18n().t) => t(`chart.kind${KIND_KEYS[kind]}`);

/** Caption of the summary table when the chart has no title. */
export const summaryCaption = (kind: ChartKind, t: T = getI18n().t) => t(`chart.summary${KIND_KEYS[kind]}`);

/** Accessible name of the chart: kind, title and data size. */
export function chartLabel(attrs: ChartAttrs, t: T = getI18n().t): string {
  const title = attrs.title.trim();
  const rows = attrs.table.rows.length;
  const columns = Math.max(attrs.table.columns.length - 1, 0);
  return t(title ? "chart.labelWithTitle" : "chart.labelNoTitle", {
    name: kindName(attrs.kind, t),
    title,
    categories: t(rows === 1 ? "chart.categoriesOne" : "chart.categoriesOther", { count: rows }),
    series: t(columns === 1 ? "chart.seriesCountOne" : "chart.seriesCountOther", { count: columns }),
  });
}

/** Locale-aware display of a cell; text and empty cells pass through. */
export function formatNumber(cell: ChartCell | undefined, locale?: string | string[]): string {
  if (cell === null || cell === undefined) return "";
  if (typeof cell !== "number" || !Number.isFinite(cell)) return String(cell);
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(cell);
}
