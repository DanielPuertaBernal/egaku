// Linked charts: a chart made from a table range keeps a synced copy of that range.
// STUB written by the parent for parallel work: writer T3 replaces this file.
import { Extension, type Editor } from "@tiptap/core";

/**
 * Inserts a chart after the table `sheetId`, linked to `range` (for example "A1:C5").
 * Returns false when the table or the range is not usable.
 */
export function createLinkedChart(editor: Editor, sheetId: string, range: string): boolean {
  void editor;
  void sheetId;
  void range;
  return false;
}

/** Keeps every linked chart's `table` in step with its source table. */
export const SheetChartLink = Extension.create({
  name: "sheetChartLink",
});
