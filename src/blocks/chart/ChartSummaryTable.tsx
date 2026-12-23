import type { ChartAttrs } from "../../format/types";
import { formatNumber, kindName } from "./summary";

/** Visually hidden data table: the text alternative of the chart for screen readers. */
export function ChartSummaryTable({ attrs, locale }: { attrs: ChartAttrs; locale?: string | string[] }) {
  const { table } = attrs;
  return (
    <table className="chart-block__sr">
      <caption>{attrs.title.trim() ? `${attrs.title.trim()}, data` : `${kindName(attrs.kind)} chart data`}</caption>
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
