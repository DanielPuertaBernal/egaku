import type { EChartsCoreOption } from "echarts/core";

import type { ChartAttrs, ChartCell } from "../../format/types";
import { formatNumber } from "./summary";

/** Series palette: indigo first, distinguishable under common color blindness. */
export const SERIES_COLORS = ["#2b4c7e", "#4f9d8f", "#d9a441", "#7a5c99", "#5b8bc9", "#9a6b4f"];

const INK = "#1c2430";
const MUTED = "#5b6677";
const LINE = "#d5dbe3";
const FONT = '"IBM Plex Sans", system-ui, sans-serif';

const num = (cell: ChartCell): number | null =>
  typeof cell === "number" && Number.isFinite(cell) ? cell : null;

/**
 * Builds the ECharts option shared by the block and the SVG export. `locale`
 * only affects tooltip numbers, which exist on screen but never in an export.
 */
export function buildChartOption(attrs: ChartAttrs, locale?: string): EChartsCoreOption {
  const { kind, title, table, options } = attrs;
  const categories = table.rows.map((r) => (r[0] === null || r[0] === undefined ? "" : String(r[0])));
  const seriesNames = table.columns.slice(1);
  const column = (c: number) => table.rows.map((r) => num(r[c] ?? null));

  const base: Record<string, unknown> = {
    animation: false,
    backgroundColor: "#ffffff",
    color: SERIES_COLORS,
    textStyle: { fontFamily: FONT, color: INK },
    title: {
      show: title.trim() !== "",
      text: title,
      left: "center",
      top: 8,
      textStyle: { fontFamily: FONT, fontSize: 16, fontWeight: 600, color: INK },
    },
    legend: {
      show: options.legend,
      bottom: 6,
      icon: "roundRect",
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { fontFamily: FONT, fontSize: 12, color: MUTED },
    },
    tooltip: {
      trigger: kind === "pie" || kind === "scatter" ? "item" : "axis",
      valueFormatter: (v: unknown) => (typeof v === "number" ? formatNumber(v, locale) : String(v ?? "")),
    },
  };
  const grid = {
    left: 16,
    right: 24,
    top: title.trim() ? 56 : 24,
    bottom: options.legend ? 44 : 16,
    containLabel: true,
  };
  const axisStyle = {
    axisLine: { lineStyle: { color: LINE } },
    axisTick: { lineStyle: { color: LINE } },
    axisLabel: { color: MUTED, fontFamily: FONT, fontSize: 12 },
    splitLine: { lineStyle: { color: "#e8ecf1" } },
  };

  if (kind === "pie") {
    const data = table.rows.flatMap((r, i) => {
      const value = num(r[1] ?? null);
      return value === null ? [] : [{ name: categories[i], value }];
    });
    return {
      ...base,
      legend: { ...(base.legend as object), data: data.map((d) => d.name) },
      series: [
        {
          type: "pie",
          name: seriesNames[0] ?? "",
          radius: ["0%", "62%"],
          center: ["50%", title.trim() ? "52%" : "46%"],
          itemStyle: { borderColor: "#ffffff", borderWidth: 2 },
          label: { color: INK, fontFamily: FONT, fontSize: 12 },
          data,
        },
      ],
    };
  }

  if (kind === "scatter") {
    const numericX = table.rows.every((r) => r[0] === null || num(r[0]) !== null) && table.rows.some((r) => num(r[0]) !== null);
    const series = seriesNames.map((name, s) => ({
      type: "scatter",
      name,
      symbolSize: 10,
      data: table.rows.flatMap((r, i) => {
        const y = num(r[s + 1] ?? null);
        const x = numericX ? num(r[0]) : i;
        return y === null || x === null ? [] : [[x, y]];
      }),
    }));
    return {
      ...base,
      grid,
      xAxis: {
        type: "value",
        name: table.columns[0],
        nameLocation: "middle",
        nameGap: 28,
        nameTextStyle: { color: MUTED, fontFamily: FONT },
        ...axisStyle,
        ...(numericX
          ? {}
          : {
              interval: 1,
              axisLabel: {
                ...axisStyle.axisLabel,
                formatter: (v: number) => categories[v] ?? "",
              },
            }),
      },
      yAxis: { type: "value", ...axisStyle },
      series,
    };
  }

  const series = seriesNames.map((name, s) => ({
    type: kind === "bar" ? "bar" : "line",
    name,
    data: column(s + 1),
    ...(options.stacked ? { stack: "total" } : {}),
    ...(kind === "area" ? { areaStyle: { opacity: 0.28 } } : {}),
    ...(kind === "bar" ? { barMaxWidth: 48 } : { symbolSize: 6, lineStyle: { width: 2.5 } }),
  }));
  return {
    ...base,
    grid,
    xAxis: { type: "category", data: categories, boundaryGap: kind === "bar", ...axisStyle, splitLine: { show: false } },
    yAxis: { type: "value", ...axisStyle },
    series,
  };
}
