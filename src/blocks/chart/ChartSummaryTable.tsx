import type { ChartAttrs } from "../../format/types";
import { useI18n } from "../../i18n";
import { formatNumber, summaryCaption } from "./summary";

/** Visually hidden data table: the text alternative of the chart for screen readers. */
export function ChartSummaryTable({ attrs, locale }: { attrs: ChartAttrs; locale?: string | string[] }) {
  const { table } = attrs;
  const { t } = useI18n();
  return (
    <table className="chart-block__sr">
      <caption>{attrs.title.trim() ? t("chart.summaryTitled", { title: attrs.title.trim() }) : summaryCaption(attrs.kind, t)}</caption>
      <thead>
        <tr>
          {table.columns.map((name, c) => (
            <th key={c} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row, i) => (
          <tr key={i}>
            {table.columns.map((_, c) =>
              c === 0 ? (
                <th key={c} scope="row">
                  {formatNumber(row[c], locale)}
                </th>
              ) : (
                <td key={c}>{formatNumber(row[c], locale)}</td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
