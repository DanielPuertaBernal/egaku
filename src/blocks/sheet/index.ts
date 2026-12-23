// Contract for the table (sheet) block. The app and the exports import only these names.
// STUB written by the parent for parallel work: writer T2 replaces this file.
import { Node } from "@tiptap/core";

import type { SheetAttrs } from "../../format/types";

/** `sheet` node of docs/file-format.md. */
export const SheetBlock = Node.create({
  name: "sheet",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      id: { default: null },
      name: { default: "" },
      rows: { default: 0 },
      columns: { default: 0 },
      cells: { default: {} },
      colWidths: { default: null },
      headerRow: { default: true },
    } satisfies Record<keyof SheetAttrs, { default: unknown }>;
  },

  parseHTML() {
    return [{ tag: "div[data-sheet-id]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", { "data-sheet-id": HTMLAttributes.id }, "Table"];
  },
});
