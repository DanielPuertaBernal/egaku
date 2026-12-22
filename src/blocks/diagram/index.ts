// Contract for the diagram block (task T2). The app imports only these names.
import { Node } from "@tiptap/core";
import { ulid } from "ulid";

import type { DiagramAttrs } from "../../format/types";

/** Attributes for a newly inserted diagram block. */
export function createDiagramAttrs(): DiagramAttrs {
  return { id: `dgm_${ulid()}`, width: null };
}

/** `diagram` node of docs/file-format.md. Placeholder until T2 lands. */
export const DiagramBlock = Node.create({
  name: "diagram",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return { id: { default: null }, width: { default: null } };
  },
  parseHTML() {
    return [{ tag: "div[data-diagram-id]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", { "data-diagram-id": HTMLAttributes.id }, "Diagram"];
  },
});
