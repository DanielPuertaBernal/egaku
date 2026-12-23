// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createExtensions } from "../editor/extensions";
import { setLanguagePreference } from "../i18n";
import { Toolbar } from "./Toolbar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let editor: Editor;

function mount(readOnly = false) {
  editor = new Editor({ element: document.createElement("div"), extensions: createExtensions() });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      <Toolbar
        editor={editor}
        name="doc"
        dirty={false}
        readOnly={readOnly}
        onNew={() => {}}
        onOpen={() => {}}
        onSave={() => {}}
        onInsertImage={() => {}}
        onExport={() => {}}
      />,
    ),
  );
}

const button = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"], button[title="${label}"]`)!;
const sheets = () => (editor.getJSON().content ?? []).filter((n) => n.type === "sheet");

beforeEach(() => setLanguagePreference("en"));
afterEach(() => {
  act(() => root.unmount());
  editor.destroy();
  host.remove();
});

describe("Toolbar table button", () => {
  it("inserts an empty table named after the tables already there", () => {
    mount();
    act(() => button("Insert a table").click());
    act(() => button("Insert a table").click());
    expect(sheets().map((n) => n.attrs?.name)).toEqual(["Table 1", "Table 2"]);
    expect(sheets()[0].attrs).toMatchObject({ rows: 5, columns: 4, headerRow: true, cells: {} });
  });

  it("is labeled in Spanish", () => {
    setLanguagePreference("es");
    mount();
    expect(button("Insertar una tabla").textContent).toBe("Tabla");
    act(() => button("Insertar una tabla").click());
    expect(sheets()[0].attrs?.name).toBe("Tabla 1");
  });

  it("is disabled in a read-only document", () => {
    mount(true);
    expect(button("Insert a table").disabled).toBe(true);
  });
});
