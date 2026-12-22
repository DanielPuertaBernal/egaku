import type { ChartAttrs } from "../../format/types";
import { echarts } from "./echarts-setup";
import { buildChartOption } from "./options";

/** Renders a chart to a standalone SVG string without a DOM, for exports. */
export function renderChartSvg(attrs: ChartAttrs, size = { width: 720, height: 400 }): string {
  const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: size.width, height: size.height });
  try {
    chart.setOption(buildChartOption(attrs));
    const svg = chart.renderToSVGString();
    return svg.includes("xmlns=") ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  } finally {
    chart.dispose();
  }
}
