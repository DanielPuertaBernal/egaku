// Contract for the table (sheet) block. The app and the exports import only these names.
import { Node } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ulid } from "ulid";

import type { SheetAttrs } from "../../format/types";
import { getI18n } from "../../i18n";
import { SheetView } from "./SheetView";

const NAME = /^(?:Table|Tabla) (\d+)$/;

/** Smallest number N such that no table in the document is named "Table N" or "Tabla N". */
function nextNumber(doc: PMNode | undefined): number {
  const taken = new Set<number>();
  doc?.descendants((node) => {
    if (node.type.name === "sheet") {
      const m = NAME.exec(String(node.attrs.name ?? ""));
      if (m) taken.add(Number(m[1]));
    }
  });
  let n = 1;
  while (taken.has(n)) n++;
  return n;
}

/**
 * Attributes for a newly inserted table: an empty 5 x 4 grid with a header row. The name is
 * "Table N" ("Tabla N" in Spanish) with the next free N of the document; pass the editor (or its doc).
 */
export function createSheetAttrs(from?: Editor | PMNode): SheetAttrs {
  const { t } = getI18n();
  const doc = from && "state" in from ? from.state.doc : from;
  return {
    id: `sht_${ulid()}`,
    name: t("sheet.defaultName", { n: nextNumber(doc) }),
    rows: 5,
    columns: 4,
    cells: {},
    headerRow: true,
  };
}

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

  addNodeView() {
    return ReactNodeViewRenderer(SheetView, {
      // Keys, pointer and clipboard events inside the table belong to the table, except on the drag grip.
      stopEvent: ({ event }) => {
        const target = event.target;
        if (!(target instanceof Element)) return false;
        return target.closest("[data-drag-handle]") === null && target.closest("[data-sheet]") !== null;
      },
    });
  },
});
