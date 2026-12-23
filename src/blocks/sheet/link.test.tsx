// @vitest-environment jsdom
import { Editor, Node } from "@tiptap/core";
import { EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SessionContext } from "../../app/session";
import type { ChartAttrs, SheetAttrs } from "../../format/types";
import { setLanguagePreference } from "../../i18n";
import { ChartBlock } from "../chart";
import { applyStructureChange } from "./engine";
import { createLinkedChart, SHEET_STRUCTURE_META, SheetChartLink } from "./link";

// jsdom has no layout, which ECharts needs; the view only has to hand it the options.
vi.mock("../chart/echarts-setup", () => ({
  echarts: { init: () => ({ setOption: () => {}, resize: () => {}, dispose: () => {} }) },
}));

(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
  observe() {}
  disconnect() {}
};
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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
  renderHTML: () => ["div", { "data-sheet": "" }],
  parseHTML: () => [{ tag: "div[data-sheet]" }],
});

const sheet: SheetAttrs = {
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
    B3: { v: "20" },
    C3: { v: "5" },
    A4: { v: "Mar" },
    B4: { v: "30" },
    C4: { v: "6" },
  },
};

let editor: Editor;
let root: Root;
let host: HTMLDivElement;

async function mount(readOnly = false) {
  editor = new Editor({
    extensions: [StarterKit, Sheet, ChartBlock, SheetChartLink],
    content: { type: "doc", content: [{ type: "sheet", attrs: sheet }] },
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root.render(
      <SessionContext.Provider value={{ sessionId: 1, readOnly, markDirty: () => {} }}>
        <EditorContent editor={editor} />
      </SessionContext.Provider>,
    ),
  );
  await act(async () => void createLinkedChart(editor, "sht_1", "A1:C3"));
}

const chart = () => (editor.getJSON().content ?? []).find((n) => n.type === "chart")!.attrs as ChartAttrs;
const button = (text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === text);
const type = (input: HTMLInputElement, value: string) =>
  act(async () => {
    input.focus();
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    set.call(input, value);
    input.blur();
  });
const deleteSheet = () => act(async () => void editor.view.dispatch(editor.state.tr.delete(0, editor.state.doc.child(0).nodeSize)));

beforeEach(() => setLanguagePreference("en"));
afterEach(() => {
  act(() => root.unmount());
  editor.destroy();
  host.remove();
  setLanguagePreference("en");
});

describe("linked chart view", () => {
  it("names its source table and range, in both languages", async () => {
    await mount();
    expect(host.querySelector(".chart-block__source")?.textContent).toBe("Data from «Table 1», A1:C3");
    await act(async () => setLanguagePreference("es"));
    expect(host.querySelector(".chart-block__source")?.textContent).toBe("Datos de «Table 1», A1:C3");
  });

  it("opens a linked editor instead of the data table", async () => {
    await mount();
    await act(async () => button("Edit data")!.click());
    expect(host.querySelector("[data-chart-editor]")).not.toBeNull();
    expect(host.querySelector(".chart-editor__table")).toBeNull();
    expect(host.querySelector<HTMLInputElement>('input[name="chart-range"]')?.value).toBe("A1:C3");
    expect(button("Go to table")).toBeDefined();
    // Kind, title, stacked and legend stay editable.
    expect(host.querySelector('select[name="chart-kind"]')).not.toBeNull();
    expect(host.querySelector('input[name="chart-title"]')).not.toBeNull();
    expect(host.querySelector('input[name="chart-stacked"]')).not.toBeNull();
    expect(host.querySelector('input[name="chart-legend"]')).not.toBeNull();
  });

  it("changes the range and recomputes the data", async () => {
    await mount();
    await act(async () => button("Edit data")!.click());
    await type(host.querySelector<HTMLInputElement>('input[name="chart-range"]')!, "a1:b4");
    expect(chart().source).toEqual({ sheetId: "sht_1", range: "A1:B4" });
    expect(chart().table).toEqual({
      columns: ["Month", "Sales"],
      rows: [["Jan", 10], ["Feb", 20], ["Mar", 30]],
    });
    expect(host.querySelector(".chart-block__source")?.textContent).toBe("Data from «Table 1», A1:B4");
  });

  it("rejects a range that is invalid or has no data, and keeps the chart as it was", async () => {
    await mount();
    const before = chart();
    await act(async () => button("Edit data")!.click());
    const input = () => host.querySelector<HTMLInputElement>('input[name="chart-range"]')!;
    await type(input(), "nonsense");
    expect(host.querySelector('[role="alert"]')?.textContent).toBe("Enter a range such as A1:C5.");
    await type(input(), "A1:C1");
    expect(host.querySelector('[role="alert"]')?.textContent).toBe("That range has no data to chart.");
    expect(chart()).toEqual(before);
  });

  it("selects the table with Go to table", async () => {
    await mount();
    await act(async () => button("Edit data")!.click());
    await act(async () => button("Go to table")!.click());
    const sel = editor.state.selection as { node?: { type: { name: string } } };
    expect(sel.node?.type.name).toBe("sheet");
  });

  it("shows a lost-source state when the table is deleted, and keeps the data", async () => {
    await mount();
    const table = chart().table;
    await deleteSheet();
    const text = host.textContent ?? "";
    expect(text).toContain("The source table was deleted. The chart keeps its last data.");
    expect(host.querySelector(".chart-block__source")).toBeNull();
    expect(button("Edit data")).toBeUndefined();
    expect(chart().table).toEqual(table);
  });

  it("Use as own data removes the source, so the regular editor works again", async () => {
    await mount();
    await deleteSheet();
    await act(async () => button("Use as own data")!.click());
    expect(chart().source).toBeNull();
    expect(host.querySelector(".chart-block__lost")).toBeNull();
    await act(async () => button("Edit data")!.click());
    expect(host.querySelector(".chart-editor__table")).not.toBeNull();
  });

  it("speaks Spanish in the lost state", async () => {
    await mount();
    await act(async () => setLanguagePreference("es"));
    await deleteSheet();
    expect(host.textContent).toContain("Se eliminó la tabla de origen. El gráfico conserva sus últimos datos.");
    expect(button("Usar como datos propios")).toBeDefined();
  });
});

describe("structure changes and duplicate tables", () => {
  const setSheet = (attrs: SheetAttrs, meta?: unknown) =>
    act(async () => {
      const tr = editor.state.tr.setNodeMarkup(0, undefined, attrs);
      if (meta) tr.setMeta(SHEET_STRUCTURE_META, meta);
      editor.view.dispatch(tr);
    });

  it("moves a linked chart's range when rows are inserted above it", async () => {
    await mount();
    const change = { axis: "row" as const, index: 0, delta: 1 };
    await setSheet(applyStructureChange(sheet, change), { sheetId: "sht_1", change });
    expect(chart().source).toEqual({ sheetId: "sht_1", range: "A2:C4" });
    expect(chart().table.columns).toEqual(["Month", "Sales", "Costs"]);
    expect(chart().table.rows).toEqual([["Jan", 10, 4], ["Feb", 20, 5]]);
  });

  it("shrinks the range when a column inside it is deleted", async () => {
    await mount();
    const change = { axis: "column" as const, index: 2, delta: -1 };
    await setSheet(applyStructureChange(sheet, change), { sheetId: "sht_1", change });
    expect(chart().source?.range).toBe("A1:B3");
    expect(chart().table.columns).toEqual(["Month", "Sales"]);
  });

  it("keeps the data and drops the link when the whole range is deleted", async () => {
    await mount();
    const before = chart().table;
    const change = { axis: "row" as const, index: 0, delta: -3 };
    await setSheet(applyStructureChange(sheet, change), { sheetId: "sht_1", change });
    expect(chart().source ?? null).toBeNull();
    expect(chart().table).toEqual(before);
  });

  it("gives a pasted copy of a table its own id and keeps the original linked", async () => {
    await mount();
    const original = editor.state.doc.child(0);
    await act(async () => void editor.view.dispatch(editor.state.tr.insert(editor.state.doc.content.size, original.copy())));
    const ids: string[] = [];
    editor.state.doc.forEach((n) => void (n.type.name === "sheet" && ids.push(n.attrs.id)));
    expect(ids[0]).toBe("sht_1");
    expect(ids[1]).toMatch(/^sht_/);
    expect(ids[1]).not.toBe("sht_1");
    expect(chart().source?.sheetId).toBe("sht_1");
  });
});
