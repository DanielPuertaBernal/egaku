// @vitest-environment jsdom
import { Editor, Node } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";

import { insertBlock } from "./insertBlock";

const Box = Node.create({
  name: "box",
  group: "block",
  atom: true,
  addAttributes: () => ({ id: { default: null } }),
  renderHTML: () => ["div"],
});

let editor: Editor;

function setup(content: object) {
  editor = new Editor({ element: document.createElement("div"), extensions: [StarterKit, Box], content });
}

const types = () => (editor.getJSON().content ?? []).map((n) => (n.type === "box" ? `box:${n.attrs?.id}` : n.type));

afterEach(() => editor?.destroy());

describe("insertBlock", () => {
  it("inserts after a selected block instead of replacing it", () => {
    setup({ type: "doc", content: [{ type: "box", attrs: { id: "a" } }, { type: "paragraph" }] });
    editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, 0)));

    insertBlock(editor, { type: "box", attrs: { id: "b" } });

    expect(types()).toEqual(["box:a", "box:b", "paragraph"]);
  });

  it("inserts at the cursor when text is selected", () => {
    setup({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "hi" }] }] });
    editor.commands.setTextSelection(3);

    insertBlock(editor, { type: "box", attrs: { id: "b" } });

    expect(types()).toContain("box:b");
    expect(editor.getText()).toContain("hi");
  });

  it("inserts at an explicit position when given one", () => {
    setup({ type: "doc", content: [{ type: "paragraph" }, { type: "box", attrs: { id: "a" } }] });

    editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, 2)));

    insertBlock(editor, { type: "box", attrs: { id: "b" } }, 0);

    expect(types().slice(0, 3)).toEqual(["box:b", "paragraph", "box:a"]);
  });
});
