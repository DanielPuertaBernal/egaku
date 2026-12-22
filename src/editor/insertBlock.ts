import type { Editor, JSONContent } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";

/**
 * Inserts a block at the cursor. When a block is selected, the new one goes
 * after it instead of replacing it. `position` (from a drop) wins over both.
 */
export function insertBlock(editor: Editor, content: JSONContent, position?: number): boolean {
  const { selection } = editor.state;
  const at = position ?? (selection instanceof NodeSelection ? selection.to : undefined);
  const chain = editor.chain().focus();
  return (at === undefined ? chain.insertContent(content) : chain.insertContentAt(at, content)).run();
}
