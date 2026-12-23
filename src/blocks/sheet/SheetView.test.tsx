// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SessionContext } from "../../app/session";
import type { SheetAttrs } from "../../format/types";
import { setLanguagePreference } from "../../i18n";
import { createLinkedChart } from "./link";
import { colLeft, rowTop } from "./grid/layout";
import { SheetBlock, createSheetAttrs } from "./index";

import { EXPORT_END_EVENT, EXPORT_START_EVENT } from "../../export/events";

vi.mock("./link", () => ({ createLinkedChart: vi.fn(() => false), SHEET_STRUCTURE_META: "egakuSheetStructure" }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let editor: Editor;

function sheetAttrs(cells: Record<string, string>, extra: Partial<SheetAttrs> = {}): SheetAttrs {
  return {
    id: "sht_test",
    name: "Table 1",
    rows: 5,
    columns: 4,
    cells: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, { v }])),
    headerRow: false,
    ...extra,
  };
}

function mount(attrs: SheetAttrs, readOnly = false) {
  editor = new Editor({
    element: document.createElement("div"),
    extensions: [StarterKit, SheetBlock],
    content: { type: "doc", content: [{ type: "sheet", attrs }, { type: "paragraph" }] },
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <SessionContext.Provider value={{ sessionId: 1, readOnly, markDirty() {} }}>
        <EditorContent editor={editor} />
      </SessionContext.Provider>,
    );
  });
}

/** The node view re-renders in a microtask after the document changes. */
const settle = () => act(async () => {});
const stored = () => editor.state.doc.firstChild!.attrs as SheetAttrs;
const raw = (addr: string) => stored().cells[addr]?.v;
const grid = () => host.querySelector<HTMLElement>("[data-sheet-grid]")!;
const cell = (addr: string) => host.querySelector<HTMLElement>(`td[data-addr="${addr}"]`)!;
const shown = (addr: string) => cell(addr).textContent;
const selected = () => [...host.querySelectorAll('td[aria-selected="true"]')].map((c) => c.getAttribute("data-addr"));
const byLabel = (label: string) => host.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
const cellInput = () => host.querySelector<HTMLInputElement>("input.sheet__editor");

function press(key: string, mods: { shift?: boolean; ctrl?: boolean } = {}, target?: Element) {
  act(() => {
    (target ?? grid()).dispatchEvent(
      new KeyboardEvent("keydown", { key, shiftKey: mods.shift, ctrlKey: mods.ctrl, bubbles: true, cancelable: true }),
    );
  });
}

function setValue(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** Types into the active cell like a person: the first key starts the edit, the rest fills the input. */
function type(text: string, commitKey = "Enter") {
  press(text[0]);
  setValue(cellInput()!, text);
  press(commitKey, {}, cellInput()!);
}

function mouse(target: Element | Document, kind: string, init: MouseEventInit = {}) {
  act(() => {
    target.dispatchEvent(new MouseEvent(kind, { bubbles: true, cancelable: true, button: 0, ...init }));
  });
}
const click = (addr: string, init: MouseEventInit = {}) => {
  mouse(cell(addr), "mousedown", init);
  mouse(document, "mouseup");
};

function clipboard(text = "") {
  const store = new Map<string, string>();
  return {
    store,
    getData: (type: string) => (type === "text/plain" ? text : ""),
    setData: (type: string, value: string) => void store.set(type, value),
  };
}
function fire(kind: "copy" | "cut" | "paste", data: ReturnType<typeof clipboard>) {
  const event = new Event(kind, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: data });
  act(() => {
    grid().dispatchEvent(event);
  });
}

beforeEach(() => {
  setLanguagePreference("en");
  vi.mocked(createLinkedChart).mockReset().mockReturnValue(false);
});
afterEach(() => {
  if (root) act(() => root.unmount());
  editor?.destroy();
  host?.remove();
});

describe("createSheetAttrs", () => {
  it("makes an empty 5 x 4 table with a header row, a sht_ id and the next free name", () => {
    const attrs = createSheetAttrs();
    expect(attrs).toMatchObject({ rows: 5, columns: 4, headerRow: true, cells: {}, name: "Table 1" });
    expect(attrs.id).toMatch(/^sht_[0-9A-HJKMNP-TV-Z]{26}$/);
  });

  it("numbers after the tables already in the document, in the current language", () => {
    mount(sheetAttrs({}, { name: "Table 1" }));
    expect(createSheetAttrs(editor).name).toBe("Table 2");
    setLanguagePreference("es");
    expect(createSheetAttrs(editor).name).toBe("Tabla 2");
  });
});

describe("editing", () => {
  it("types a value, stores it and moves down", async () => {
    mount(sheetAttrs({}));
    click("B2");
    type("57");
    await settle();
    expect(raw("B2")).toBe("57");
    expect(shown("B2")).toBe("57");
    expect(selected()).toEqual(["B3"]);
  });

  it("types a formula and shows its result", async () => {
    mount(sheetAttrs({ A1: "4", A2: "6" }));
    click("A3");
    type("=SUM(A1:A2)");
    await settle();
    expect(raw("A3")).toBe("=SUM(A1:A2)");
    expect(shown("A3")).toBe("10");
  });

  it("shows numbers right-aligned and errors as their code", () => {
    mount(sheetAttrs({ A1: "5", B1: "=1/0", C1: "text" }));
    expect(cell("A1").style.textAlign).toBe("right");
    expect(cell("C1").style.textAlign).toBe("left");
    expect(shown("B1")).toBe("#DIV/0!");
    expect(cell("B1").classList.contains("sheet__cell--error")).toBe(true);
  });

  it("formats computed values in the UI language", () => {
    setLanguagePreference("es");
    mount(sheetAttrs({ A1: "=1/4", B1: "=VERDADERO" }));
    expect(shown("A1")).toBe("0,25");
    expect(shown("B1")).toBe("VERDADERO");
    expect(byLabel("Nombre de la tabla")).toBeTruthy();
  });

  it("uses Spanish for the table controls", () => {
    setLanguagePreference("es");
    mount(sheetAttrs({}));
    expect(host.textContent).toContain("Crear gráfico");
    expect(byLabel("Fila arriba")).toBeTruthy();
  });

  it("edits in place with Enter, F2 or double-click and cancels with Escape", () => {
    mount(sheetAttrs({ A1: "hello" }));
    click("A1");
    press("Enter");
    expect(cellInput()!.value).toBe("hello");
    setValue(cellInput()!, "changed");
    press("Escape", {}, cellInput()!);
    expect(cellInput()).toBeNull();
    expect(raw("A1")).toBe("hello");
    press("F2");
    expect(cellInput()!.value).toBe("hello");
    press("Escape", {}, cellInput()!);
    mouse(cell("A1"), "dblclick");
    expect(cellInput()!.value).toBe("hello");
  });

  it("commits with Tab and moves right", () => {
    mount(sheetAttrs({}));
    click("A1");
    type("x", "Tab");
    expect(raw("A1")).toBe("x");
    expect(selected()).toEqual(["B1"]);
  });

  it("enters data row by row: Tab moves right and wraps, Enter returns to where the run of Tabs began", async () => {
    mount(sheetAttrs({}, { rows: 2, columns: 3 }));
    click("A1");
    type("a", "Tab");
    type("b", "Tab");
    type("c", "Enter");
    expect(selected()).toEqual(["A2"]);
    type("d", "Tab");
    type("e", "Tab");
    type("f", "Tab");
    await settle();
    expect(stored().rows).toBe(3);
    expect(selected()).toEqual(["A3"]);
    expect(stored().cells).toEqual({
      A1: { v: "a" }, B1: { v: "b" }, C1: { v: "c" },
      A2: { v: "d" }, B2: { v: "e" }, C2: { v: "f" },
    });
  });

  it("adds a row when Enter leaves the last row, and keeps the typed value", async () => {
    mount(sheetAttrs({}, { rows: 1, columns: 2 }));
    click("B1");
    type("7", "Enter");
    await settle();
    expect(stored().rows).toBe(2);
    expect(raw("B1")).toBe("7");
    expect(selected()).toEqual(["B2"]);
  });

  it("clears the selection with Delete and Backspace", () => {
    mount(sheetAttrs({ A1: "1", B1: "2", A2: "3" }));
    click("A1");
    click("B1", { shiftKey: true });
    press("Delete");
    expect(stored().cells).toEqual({ A2: { v: "3" } });
    click("A2");
    press("Backspace");
    expect(stored().cells).toEqual({});
  });

  it("edits through the formula bar", async () => {
    mount(sheetAttrs({ A1: "1" }));
    click("A1");
    const bar = byLabel("Cell contents") as HTMLInputElement;
    expect(bar.value).toBe("1");
    expect(byLabel("Cell address").textContent).toBe("A1");
    act(() => bar.focus());
    setValue(bar, "=2+2");
    press("Enter", {}, bar);
    await settle();
    expect(raw("A1")).toBe("=2+2");
    expect(shown("A1")).toBe("4");
  });

  it("AutoSum sums the numbers above, with SUMA in Spanish", async () => {
    mount(sheetAttrs({ A1: "1", A2: "2", A3: "3" }));
    click("A4");
    act(() => byLabel("AutoSum").click());
    await settle();
    expect(raw("A4")).toBe("=SUM(A1:A3)");
    expect(shown("A4")).toBe("6");
    act(() => root.unmount());
    editor.destroy();
    host.remove();
    setLanguagePreference("es");
    mount(sheetAttrs({ A1: "1", B1: "2" }));
    click("C1");
    act(() => byLabel("Autosuma").click());
    expect(raw("C1")).toBe("=SUMA(A1:B1)");
  });
});

describe("selection and keyboard", () => {
  it("selects ranges by shift+click and drag", () => {
    mount(sheetAttrs({}));
    click("A1");
    click("B2", { shiftKey: true });
    expect(selected()).toEqual(["A1", "B1", "A2", "B2"]);
    mouse(cell("C3"), "mousedown");
    mouse(cell("D4"), "mouseover");
    mouse(document, "mouseup");
    expect(selected()).toEqual(["C3", "D3", "C4", "D4"]);
  });

  it("selects a whole column or row from its header", () => {
    mount(sheetAttrs({}));
    mouse(host.querySelector('th[data-col-header="B"]')!, "mousedown");
    expect(selected()).toHaveLength(5);
    expect(selected()[0]).toBe("B1");
    mouse(host.querySelector('th[data-row-header="2"]')!, "mousedown");
    expect(selected()).toEqual(["A2", "B2", "C2", "D2"]);
  });

  it("moves with arrows, extends with Shift+arrows, and uses Tab, Shift+Tab and Shift+Enter", () => {
    mount(sheetAttrs({}));
    click("B2");
    press("ArrowDown");
    expect(selected()).toEqual(["B3"]);
    press("ArrowRight");
    press("ArrowRight");
    press("ArrowRight");
    expect(selected()).toEqual(["D3"]);
    press("ArrowLeft", { shift: true });
    expect(selected()).toEqual(["C3", "D3"]);
    press("ArrowUp");
    expect(selected()).toEqual(["D2"]);
    press("Tab");
    expect(selected()).toEqual(["A3"]);
    press("Tab", { shift: true });
    expect(selected()).toEqual(["D2"]);
    press("Enter", { shift: true });
    expect(selected()).toEqual(["D1"]);
  });

  it("starts editing from typing and replaces the content", () => {
    mount(sheetAttrs({ A1: "old" }));
    click("A1");
    press("n");
    expect(cellInput()!.value).toBe("n");
    press("Escape", {}, cellInput()!);
    expect(raw("A1")).toBe("old");
  });

  it("keeps the Ctrl shortcuts for the editor history", () => {
    mount(sheetAttrs({}));
    click("A1");
    type("9");
    expect(raw("A1")).toBe("9");
    press("z", { ctrl: true });
    expect(raw("A1")).toBeUndefined();
    press("y", { ctrl: true });
    expect(raw("A1")).toBe("9");
  });
});

describe("undo", () => {
  it("undoes each change as one step", () => {
    mount(sheetAttrs({}));
    click("A1");
    type("1");
    click("B1");
    type("2");
    act(() => void editor.commands.undo());
    expect(raw("B1")).toBeUndefined();
    expect(raw("A1")).toBe("1");
    act(() => void editor.commands.undo());
    expect(raw("A1")).toBeUndefined();
  });

  it("undoes a paste of many cells in one step", () => {
    mount(sheetAttrs({}));
    click("A1");
    fire("paste", clipboard("1\t2\n3\t4"));
    expect(Object.keys(stored().cells)).toHaveLength(4);
    act(() => void editor.commands.undo());
    expect(stored().cells).toEqual({});
  });
});

describe("autofill", () => {
  const drag = (to: { col: number; row: number }) => {
    const attrs = stored();
    mouse(host.querySelector("[data-fill-handle]")!, "mousedown");
    mouse(document, "mousemove", { clientX: colLeft(attrs, to.col) + 10, clientY: rowTop(to.row) + 5 });
    mouse(document, "mouseup");
  };

  it("continues a number series when the handle is dragged down", () => {
    mount(sheetAttrs({ A1: "1", A2: "2" }));
    click("A1");
    click("A2", { shiftKey: true });
    drag({ col: 0, row: 4 });
    expect(["A3", "A4", "A5"].map(raw)).toEqual(["3", "4", "5"]);
    expect(selected()).toEqual(["A1", "A2", "A3", "A4", "A5"]);
  });

  it("shifts relative references of a formula", () => {
    mount(sheetAttrs({ A1: "1", A2: "2", A3: "3", B1: "=A1*2" }));
    click("B1");
    drag({ col: 1, row: 2 });
    expect([raw("B2"), raw("B3")]).toEqual(["=A2*2", "=A3*2"]);
  });

  it("fills to the right and to the left", () => {
    mount(sheetAttrs({ B1: "Item 1" }));
    click("B1");
    drag({ col: 3, row: 0 });
    expect([raw("C1"), raw("D1")]).toEqual(["Item 2", "Item 3"]);
  });

  it("shows the target range while dragging", () => {
    mount(sheetAttrs({ A1: "1" }));
    click("A1");
    mouse(host.querySelector("[data-fill-handle]")!, "mousedown");
    mouse(document, "mousemove", { clientX: colLeft(stored(), 0) + 10, clientY: rowTop(3) + 5 });
    expect(host.querySelector("[data-fill-preview]")).not.toBeNull();
    mouse(document, "mouseup");
    expect(host.querySelector("[data-fill-preview]")).toBeNull();
  });
});

describe("clipboard", () => {
  it("copies TSV and an HTML table of the displayed values", () => {
    mount(sheetAttrs({ A1: "a", B1: "=1+1", A2: "x y" }));
    click("A1");
    click("B2", { shiftKey: true });
    const data = clipboard();
    fire("copy", data);
    expect(data.store.get("text/plain")).toBe("a\t2\nx y\t");
    expect(data.store.get("text/html")).toBe("<table><tr><td>a</td><td>2</td></tr><tr><td>x y</td><td></td></tr></table>");
  });

  it("cuts: copies and clears", () => {
    mount(sheetAttrs({ A1: "a" }));
    click("A1");
    const data = clipboard();
    fire("cut", data);
    expect(data.store.get("text/plain")).toBe("a");
    expect(raw("A1")).toBeUndefined();
  });

  it("pastes TSV from a spreadsheet and grows the grid", () => {
    mount(sheetAttrs({}));
    click("C4");
    fire("paste", clipboard("a\tb\tc\n1\t2\t3\n"));
    expect(stored()).toMatchObject({ columns: 5, rows: 5 });
    expect(raw("C4")).toBe("a");
    expect(raw("E5")).toBe("3");
    click("A5");
    fire("paste", clipboard("1\n2\n3"));
    expect(stored().rows).toBe(7);
    expect(raw("A7")).toBe("3");
  });

  it("pastes quoted fields", () => {
    mount(sheetAttrs({}));
    click("A1");
    fire("paste", clipboard('"say ""hi""\nthere"\tok'));
    expect(raw("A1")).toBe('say "hi"\nthere');
    expect(raw("B1")).toBe("ok");
  });

  it("shifts a copied formula when pasting it elsewhere", () => {
    mount(sheetAttrs({ A1: "1", B1: "=A1+1" }));
    click("B1");
    const data = clipboard();
    fire("copy", data);
    click("C3");
    fire("paste", clipboard(data.store.get("text/plain")));
    expect(raw("C3")).toBe("=B3+1");
  });

  it("does not paste into a read-only document", () => {
    mount(sheetAttrs({}), true);
    click("A1");
    fire("paste", clipboard("1"));
    expect(stored().cells).toEqual({});
  });
});

describe("structure", () => {
  it("inserts a row above and adjusts the references", () => {
    mount(sheetAttrs({ A1: "1", A2: "=A1*2" }));
    click("A1");
    act(() => byLabel("Row above").click());
    expect(stored().rows).toBe(6);
    expect(raw("A2")).toBe("1");
    expect(raw("A3")).toBe("=A2*2");
  });

  it("inserts a column to the right", () => {
    mount(sheetAttrs({ A1: "1", B1: "=A1" }));
    click("A1");
    act(() => byLabel("Column right").click());
    expect(stored().columns).toBe(5);
    expect(raw("C1")).toBe("=A1");
  });

  it("deletes the selected rows; references to them become #REF!", async () => {
    mount(sheetAttrs({ A1: "1", A2: "2", A3: "=A2" }));
    click("A2");
    act(() => byLabel("Delete row").click());
    await settle();
    expect(stored().rows).toBe(4);
    expect(raw("A2")).toBe("=#REF!");
    expect(shown("A2")).toBe("#REF!");
  });

  it("marks row and column inserts and deletes so linked charts can follow", () => {
    mount(sheetAttrs({ A1: "1", A2: "2" }));
    const metas: unknown[] = [];
    editor.on("transaction", ({ transaction }) => {
      const meta = transaction.getMeta("egakuSheetStructure");
      if (meta) metas.push(meta);
    });
    click("A2");
    act(() => byLabel("Row above").click());
    act(() => byLabel("Delete column").click());
    expect(metas).toEqual([
      { sheetId: stored().id, change: { axis: "row", index: 1, delta: 1 } },
      { sheetId: stored().id, change: { axis: "column", index: 0, delta: -1 } },
    ]);
  });

  it("renders every row while an image export copies the page", () => {
    mount(sheetAttrs({ A100: "last" }, { rows: 100, columns: 2 }));
    expect(host.querySelector('[data-addr="A100"]')).toBeNull();
    act(() => void window.dispatchEvent(new Event(EXPORT_START_EVENT)));
    expect(host.querySelector('[data-addr="A100"]')?.textContent).toBe("last");
    act(() => void window.dispatchEvent(new Event(EXPORT_END_EVENT)));
    expect(host.querySelector('[data-addr="A100"]')).toBeNull();
  });

  it("deletes a column", () => {
    mount(sheetAttrs({ A1: "1", B1: "2", C1: "=A1" }));
    click("B1");
    act(() => byLabel("Delete column").click());
    expect(stored().columns).toBe(3);
    expect(raw("B1")).toBe("=A1");
  });

  it("offers the same actions in a context menu", () => {
    mount(sheetAttrs({ A1: "1" }));
    mouse(cell("A1"), "contextmenu");
    const menu = host.querySelector('[role="menu"]')!;
    expect(menu).not.toBeNull();
    const item = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((i) => i.textContent === "Row below")!;
    act(() => item.click());
    expect(stored().rows).toBe(6);
    expect(host.querySelector('[role="menu"]')).toBeNull();
  });

  it("closes the context menu with Escape", () => {
    mount(sheetAttrs({}));
    mouse(cell("A1"), "contextmenu");
    press("Escape", {}, host.querySelector('[role="menu"]')!);
    expect(host.querySelector('[role="menu"]')).toBeNull();
  });
});

describe("sort", () => {
  it("sorts by the active column and keeps the header first", () => {
    mount(sheetAttrs({ A1: "Name", B1: "Qty", A2: "pear", B2: "3", A3: "apple", B3: "1", A4: "fig", B4: "2" }, { headerRow: true }));
    click("B2");
    act(() => byLabel("Sort Z to A").click());
    expect([1, 2, 3, 4].map((r) => raw(`A${r}`))).toEqual(["Name", "pear", "fig", "apple"]);
    act(() => byLabel("Sort A to Z").click());
    expect([1, 2, 3, 4].map((r) => raw(`B${r}`))).toEqual(["Qty", "1", "2", "3"]);
  });

  it("keeps a formula pointing at its own row", async () => {
    mount(sheetAttrs({ A1: "3", B1: "=A1*10", A2: "1", B2: "=A2*10" }));
    click("A1");
    act(() => byLabel("Sort A to Z").click());
    await settle();
    expect([raw("A1"), raw("B1"), raw("A2"), raw("B2")]).toEqual(["1", "=A1*10", "3", "=A2*10"]);
    expect(shown("B2")).toBe("30");
  });
});

describe("formatting", () => {
  it("applies a number format to the selection", async () => {
    mount(sheetAttrs({ A1: "0.5", A2: "1234.5" }));
    click("A1");
    click("A2", { shiftKey: true });
    const select = byLabel("Number format") as HTMLSelectElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, "percent");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle();
    expect(shown("A1")).toBe("50.00%");
    expect(stored().cells.A1.format).toBe("percent");
  });

  it("toggles bold and sets the alignment", async () => {
    mount(sheetAttrs({ A1: "x" }));
    click("A1");
    act(() => byLabel("Bold").click());
    await settle();
    expect(stored().cells.A1.bold).toBe(true);
    expect(cell("A1").classList.contains("sheet__cell--bold")).toBe(true);
    act(() => byLabel("Align center").click());
    await settle();
    expect(cell("A1").style.textAlign).toBe("center");
    act(() => byLabel("Bold").click());
    expect(stored().cells.A1.bold).toBeUndefined();
  });

  it("toggles the header row, which is bold", async () => {
    mount(sheetAttrs({ A1: "h" }, { headerRow: true }));
    expect(cell("A1").classList.contains("sheet__cell--header")).toBe(true);
    act(() => (byLabel("Header row") as HTMLInputElement).click());
    expect(stored().headerRow).toBe(false);
    await settle();
    expect(cell("A1").classList.contains("sheet__cell--header")).toBe(false);
  });

  it("resizes a column by dragging the edge of its header", () => {
    mount(sheetAttrs({}));
    mouse(host.querySelector('[data-resize="B"]')!, "mousedown", { clientX: 200 });
    mouse(document, "mousemove", { clientX: 260 });
    mouse(document, "mouseup", { clientX: 260 });
    expect(stored().colWidths?.[1]).toBe(156);
    expect(stored().colWidths).toHaveLength(4);
  });

  it("renames the table", () => {
    mount(sheetAttrs({}));
    const input = byLabel("Table name") as HTMLInputElement;
    act(() => input.focus());
    setValue(input, "Sales");
    act(() => input.blur());
    expect(stored().name).toBe("Sales");
  });
});

describe("create chart", () => {
  it("passes the selected range", () => {
    mount(sheetAttrs({ A1: "a", B1: "b" }));
    click("A1");
    click("B3", { shiftKey: true });
    act(() => byLabel("Create chart").click());
    expect(createLinkedChart).toHaveBeenCalledWith(editor, "sht_test", "A1:B3");
  });

  it("uses the whole used range when one cell is selected", () => {
    mount(sheetAttrs({ A1: "a", B1: "b", B3: "3" }));
    click("A1");
    act(() => byLabel("Create chart").click());
    expect(createLinkedChart).toHaveBeenCalledWith(editor, "sht_test", "A1:B3");
  });

  it("shows a quiet notice when it returns false", () => {
    mount(sheetAttrs({ A1: "a" }));
    click("A1");
    act(() => byLabel("Create chart").click());
    expect(host.querySelector('[role="status"]')!.textContent).toBe("Could not create a chart from this range.");
  });
});

describe("read-only", () => {
  it("allows selecting and moving but not editing", () => {
    mount(sheetAttrs({ A1: "1" }), true);
    click("A1");
    press("ArrowDown");
    expect(selected()).toEqual(["A2"]);
    press("x");
    press("F2");
    mouse(cell("A2"), "dblclick");
    press("Delete");
    click("A1");
    press("Delete");
    expect(cellInput()).toBeNull();
    expect(raw("A1")).toBe("1");
    expect(host.querySelector("[data-fill-handle]")).toBeNull();
    expect(host.querySelector('[aria-label="Row above"]')).toBeNull();
    expect((byLabel("Table name") as HTMLInputElement).readOnly).toBe(true);
    expect((byLabel("Cell contents") as HTMLInputElement).readOnly).toBe(true);
  });
});

describe("export", () => {
  it("marks the editing aids for the PNG export", () => {
    mount(sheetAttrs({ A1: "1" }));
    click("A1");
    mouse(cell("A1"), "contextmenu");
    const ignored = [...host.querySelectorAll("[data-export-ignore]")];
    for (const sel of [".sheet__tools", ".sheet__bar"]) {
      expect(ignored).toContain(host.querySelector(sel));
    }
    expect(ignored.some((el) => el.contains(byLabel("Create chart")))).toBe(true);
    for (const sel of [".sheet__range", ".sheet__fill-handle", ".sheet__menu"]) {
      const el = host.querySelector(sel)!;
      expect(el.closest("[data-export-hide]"), sel).not.toBeNull();
    }
  });
});

describe("large tables", () => {
  it("renders only the rows near the viewport", () => {
    mount(sheetAttrs({}, { rows: 1000, columns: 10 }));
    expect(host.querySelectorAll("td[data-addr]").length).toBeLessThan(600);
    expect(host.querySelector('td[data-addr="A1"]')).not.toBeNull();
    expect(host.querySelector('td[data-addr="A1000"]')).toBeNull();
  });
});
