// @vitest-environment jsdom
import { Editor, Node } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";

import type { ChartAttrs, SheetAttrs } from "../../format/types";
import { ChartBlock } from "../chart";
import { createLinkedChart, SheetChartLink } from "./link";

// Same attributes as the real nodes, without their React views.
const Sheet = Node.create({
  name: "sheet",
  group: "block",
  atom: true,
  addAttributes: () => ({
    id: { default: null },
    name: { default: "" },
    rows: { default: 0 },
    columns: { default: 0 },
    cells: { default: {} },
    colWidths: { default: null },
    headerRow: { default: true },
  }),
  renderHTML: () => ["div"],
});
const Chart = Node.create({
  name: "chart",
  group: "block",
  atom: true,
  addAttributes: () => ({
    id: { default: null },
    kind: { default: "bar" },
    title: { default: "" },
    table: { default: { columns: [], rows: [] } },
    options: { default: { stacked: false, legend: true } },
    source: { default: null },
  }),
  renderHTML: () => ["div"],
});

const sheet = (over: Partial<SheetAttrs> = {}): SheetAttrs => ({
  id: "sht_1",
  name: "Table 1",
  rows: 4,
  columns: 3,
  headerRow: true,
  cells: {
    A1: { v: "Month" },
    B1: { v: "Sales" },
    C1: { v: "Costs" },
    A2: { v: "Jan" },
    B2: { v: "10" },
    C2: { v: "4" },
    A3: { v: "Feb" },
    B3: { v: "=B2*2" },
    C3: { v: "5" },
  },
  ...over,
});

let editor: Editor;
const setup = (content: object[]) => {
  editor = new Editor({
    element: document.createElement("div"),
    extensions: [StarterKit, Sheet, Chart, SheetChartLink],
    content: { type: "doc", content },
  });
};
afterEach(() => editor?.destroy());

const nodes = (type: string) => (editor.getJSON().content ?? []).filter((n) => n.type === type);
const chartAttrs = () => nodes("chart").map((n) => n.attrs as ChartAttrs);
const sheetAttrs = () => nodes("sheet")[0].attrs as SheetAttrs;
const setCell = (addr: string, v: string) => {
  const s = sheetAttrs();
  editor.view.dispatch(editor.state.tr.setNodeMarkup(0, undefined, { ...s, cells: { ...s.cells, [addr]: { v } } }));
};

describe("ChartBlock", () => {
  it("has a source attribute that defaults to null", () => {
    const attrs = (ChartBlock.config.addAttributes as () => Record<string, { default: unknown }>).call({} as never);
    expect(attrs.source.default).toBeNull();
    expect(Object.keys(attrs)).toEqual(expect.arrayContaining(["id", "kind", "title", "table", "options"]));
  });
});

describe("createLinkedChart", () => {
  it("inserts a bar chart after the table, linked and selected", () => {
    setup([{ type: "sheet", attrs: sheet() }, { type: "paragraph" }]);
    expect(createLinkedChart(editor, "sht_1", "A1:C3")).toBe(true);

    expect((editor.getJSON().content ?? []).map((n) => n.type)).toEqual(["sheet", "chart", "paragraph"]);
    const [chart] = chartAttrs();
    expect(chart).toMatchObject({
      kind: "bar",
      title: "Table 1",
      source: { sheetId: "sht_1", range: "A1:C3" },
      options: { stacked: false, legend: true },
    });
    expect(chart.id).toMatch(/^cht_/);
    expect(chart.table).toEqual({
      columns: ["Month", "Sales", "Costs"],
      rows: [
        ["Jan", 10, 4],
        ["Feb", 20, 5],
      ],
    });
    const sel = editor.state.selection as { node?: { type: { name: string } } };
    expect(sel.node?.type.name).toBe("chart");
  });

  it("returns false for a missing table or a range without data", () => {
    setup([{ type: "sheet", attrs: sheet() }]);
    expect(createLinkedChart(editor, "sht_none", "A1:C3")).toBe(false);
    expect(createLinkedChart(editor, "sht_1", "A1:C1")).toBe(false);
    expect(createLinkedChart(editor, "sht_1", "nope")).toBe(false);
    expect(createLinkedChart(editor, "sht_1", "H9:J12")).toBe(false);
    expect(nodes("chart")).toHaveLength(0);
  });
});

describe("SheetChartLink", () => {
  it("updates a linked chart when a cell changes, including formula results", () => {
    setup([{ type: "sheet", attrs: sheet() }]);
    createLinkedChart(editor, "sht_1", "A1:C3");
    setCell("B2", "50");
    expect(chartAttrs()[0].table.rows).toEqual([
      ["Jan", 50, 4],
      ["Feb", 100, 5],
    ]);
  });

  it("feeds several charts from one table, each with its own range", () => {
    setup([{ type: "sheet", attrs: sheet() }]);
    createLinkedChart(editor, "sht_1", "A1:C3");
    createLinkedChart(editor, "sht_1", "A1:B3");
    setCell("C2", "9");
    const byRange = Object.fromEntries(chartAttrs().map((c) => [c.source?.range, c.table]));
    expect(byRange["A1:C3"].rows[0]).toEqual(["Jan", 10, 9]);
    expect(byRange["A1:B3"].rows[0]).toEqual(["Jan", 10]);
  });

  it("does not touch charts on unrelated changes", () => {
    setup([{ type: "sheet", attrs: sheet() }, { type: "paragraph" }]);
    createLinkedChart(editor, "sht_1", "A1:C3");
    const chart = editor.state.doc.child(1);
    editor.commands.insertContentAt(editor.state.doc.content.size, { type: "paragraph", content: [{ type: "text", text: "hello" }] });
    expect(editor.state.doc.child(1)).toBe(chart);
    // A rename or a resize of the table changes no values either.
    editor.view.dispatch(editor.state.tr.setNodeMarkup(0, undefined, { ...sheetAttrs(), name: "Renamed", colWidths: [100, 100, 100] }));
    expect(editor.state.doc.child(1)).toBe(chart);
  });

  it("leaves a chart that is not linked alone, and a chart of another table", () => {
    const own: ChartAttrs = { id: "cht_own", kind: "line", title: "", table: { columns: ["x", "y"], rows: [["a", 1]] }, options: { stacked: false, legend: true } };
    const other: ChartAttrs = { ...own, id: "cht_other", source: { sheetId: "sht_other", range: "A1:B2" } };
    setup([{ type: "sheet", attrs: sheet() }, { type: "chart", attrs: own }, { type: "chart", attrs: other }]);
    setCell("B2", "99");
    expect(chartAttrs().map((c) => c.table)).toEqual([own.table, other.table]);
  });

  it("undoes the cell and the chart together, and redoes them together", () => {
    setup([{ type: "sheet", attrs: sheet() }]);
    createLinkedChart(editor, "sht_1", "A1:C3");
    // Edits within 500 ms share one undo group; keep the insertion apart.
    editor.view.dispatch(closeHistory(editor.state.tr));
    setCell("B2", "77");
    expect(chartAttrs()[0].table.rows[0][1]).toBe(77);

    editor.commands.undo();
    expect(sheetAttrs().cells.B2.v).toBe("10");
    expect(chartAttrs()[0].table.rows[0][1]).toBe(10);

    editor.commands.redo();
    expect(sheetAttrs().cells.B2.v).toBe("77");
    expect(chartAttrs()[0].table.rows[0][1]).toBe(77);
  });

  it("keeps the last data of a chart whose table is deleted", () => {
    setup([{ type: "sheet", attrs: sheet() }]);
    createLinkedChart(editor, "sht_1", "A1:C3");
    const table = chartAttrs()[0].table;
    editor.view.dispatch(editor.state.tr.delete(0, editor.state.doc.child(0).nodeSize));
    expect(nodes("sheet")).toHaveLength(0);
    expect(chartAttrs()[0].table).toEqual(table);
    expect(chartAttrs()[0].source).toEqual({ sheetId: "sht_1", range: "A1:C3" });
  });

  it("keeps the last data when the edited range no longer has any", () => {
    setup([{ type: "sheet", attrs: sheet() }]);
    createLinkedChart(editor, "sht_1", "A1:C3");
    const table = chartAttrs()[0].table;
    editor.view.dispatch(editor.state.tr.setNodeMarkup(0, undefined, { ...sheetAttrs(), rows: 1, cells: { A1: { v: "x" } } }));
    expect(chartAttrs()[0].table).toEqual(table);
  });
});
