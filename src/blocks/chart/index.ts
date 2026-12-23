// Contract for the chart block. The app and the exports import only these names.
import { Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ulid } from "ulid";

import { getI18n } from "../../i18n";
import type { ChartAttrs } from "../../format/types";
import { ChartView } from "./ChartView";

export { renderChartSvg } from "./render";

/** Attributes for a newly inserted chart block, with sample data to edit. */
/** Default column names use the UI language at insertion time; stored charts keep theirs. */
export function createChartAttrs(): ChartAttrs {
  const { t } = getI18n();
  return {
    id: `cht_${ulid()}`,
    kind: "bar",
    title: "",
    table: {
      columns: [t("chart.categoryColumn"), t("chart.seriesDefault", { n: 1 })],
      rows: [
        ["A", 4],
        ["B", 7],
        ["C", 3],
      ],
    },
    options: { stacked: false, legend: true },
  };
}

/** `chart` node of docs/file-format.md. */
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
      // Set when the chart is linked to a table range; `table` is then a synced copy.
      source: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-chart-id]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", { "data-chart-id": HTMLAttributes.id }, "Chart"];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ChartView, {
      // Keystrokes, paste and pointer events inside the data editor belong to its inputs.
      stopEvent: ({ event }) => {
        const target = event.target;
        return target instanceof Element && target.closest("[data-chart-editor]") !== null;
      },
    });
  },
});
