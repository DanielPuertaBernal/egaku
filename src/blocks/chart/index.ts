// Contract for the chart block (task T3). The app and the exports import only these names.
import { Node } from "@tiptap/core";
import { ulid } from "ulid";

import type { ChartAttrs } from "../../format/types";

/** Attributes for a newly inserted chart block, with sample data to edit. */
export function createChartAttrs(): ChartAttrs {
  return {
    id: `cht_${ulid()}`,
    kind: "bar",
    title: "",
    table: {
      columns: ["Category", "Series 1"],
      rows: [
        ["A", 4],
        ["B", 7],
        ["C", 3],
      ],
    },
    options: { stacked: false, legend: true },
  };
}

/** Renders a chart to a standalone SVG string, for exports. Placeholder until T3 lands. */
export function renderChartSvg(attrs: ChartAttrs, size = { width: 720, height: 400 }): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}"><text x="16" y="32">${attrs.title}</text></svg>`;
}

/** `chart` node of docs/file-format.md. Placeholder until T3 lands. */
export const ChartBlock = Node.create({
  name: "chart",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      id: { default: null },
      kind: { default: "bar" },
      title: { default: "" },
      table: { default: { columns: [], rows: [] } },
      options: { default: { stacked: false, legend: true } },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-chart-id]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", { "data-chart-id": HTMLAttributes.id }, "Chart"];
  },
});
