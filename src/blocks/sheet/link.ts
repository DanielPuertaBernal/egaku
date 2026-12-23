// Linked charts: a chart made from a table range keeps a synced copy of that range.
import { Extension, type Editor } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { NodeSelection, Plugin, PluginKey } from "@tiptap/pm/state";
import { ulid } from "ulid";

import type { ChartAttrs, ChartTable, SheetAttrs } from "../../format/types";
import { adjustReferences, evaluateSheet, parseRange, rangeToChartTable, type StructureChange } from "./engine";

/** Table of a chart's source range, or null when that range has no data to chart. */
export function computeLinkedTable(sheet: SheetAttrs, range: string): ChartTable | null {
  if (!parseRange(range)) return null;
  const table = rangeToChartTable(sheet, evaluateSheet(sheet), range);
  return table.columns.length > 0 && table.rows.length > 0 ? table : null;
}

/** Finds a table block by its id: the node and its document position. */
export function findSheet(doc: ProseNode, sheetId: string): { node: ProseNode; pos: number } | null {
  let found: { node: ProseNode; pos: number } | null = null;
  doc.descendants((node, pos) => {
    if (found) return false;
    if (node.type.name === "sheet" && node.attrs.id === sheetId) found = { node, pos };
    return node.isBlock && !node.isTextblock && !node.isAtom;
  });
  return found;
}

/**
 * Inserts a chart after the table `sheetId`, linked to `range` (for example "A1:C5").
 * Returns false when the table or the range is not usable.
 */
export function createLinkedChart(editor: Editor, sheetId: string, range: string): boolean {
  const { state, view } = editor;
  const sheet = findSheet(state.doc, sheetId);
  const type = state.schema.nodes.chart;
  if (!sheet || !type) return false;
  const attrs = sheet.node.attrs as SheetAttrs;
  const table = computeLinkedTable(attrs, range);
  if (!table) return false;
  const chart: ChartAttrs = {
    id: `cht_${ulid()}`,
    kind: "bar",
    title: attrs.name,
    table,
    options: { stacked: false, legend: true },
    source: { sheetId, range },
  };
  const at = sheet.pos + sheet.node.nodeSize;
  const tr = state.tr.insert(at, type.create(chart));
  tr.setSelection(NodeSelection.create(tr.doc, at)).scrollIntoView();
  view.dispatch(tr);
  return true;
}

const sameTable = (a: ChartTable, b: ChartTable) => JSON.stringify(a) === JSON.stringify(b);

/** The sheets of `doc` by id. */
function sheetsOf(doc: ProseNode): Map<string, SheetAttrs> {
  const sheets = new Map<string, SheetAttrs>();
  doc.descendants((node) => {
    if (node.type.name === "sheet") sheets.set(String(node.attrs.id), node.attrs as SheetAttrs);
    return node.isBlock && !node.isTextblock && !node.isAtom;
  });
  return sheets;
}

/** Attributes that decide the computed values; a rename or a column resize does not change them. */
const sameData = (a: SheetAttrs, b: SheetAttrs) =>
  a === b || (a.cells === b.cells && a.rows === b.rows && a.columns === b.columns && a.headerRow === b.headerRow);

export const sheetChartLinkKey = new PluginKey("sheetChartLink");
const sheetIdsKey = new PluginKey("sheetIds");

/**
 * Transaction meta for an insert or delete of rows or columns in table `sheetId`.
 * Linked charts move or shrink their range with it, as formulas do.
 */
export const SHEET_STRUCTURE_META = "egakuSheetStructure";
export interface SheetStructureMeta {
  sheetId: string;
  change: StructureChange;
}

/** `range` after the structure changes of its table, or null when they deleted all of it. */
function adjustRange(range: string, sheetId: string, metas: SheetStructureMeta[]): string | null {
  let current = range;
  for (const meta of metas) {
    if (meta.sheetId !== sheetId) continue;
    const next = adjustReferences(`=${current}`, meta.change);
    if (next.includes("#REF!")) return null;
    current = next.slice(1);
  }
  return current;
}

/**
 * Keeps every linked chart's `table` in step with its source table. The update is appended to the
 * transaction that changed the table, so undo reverts both in one step. A chart whose table was
 * deleted keeps its last data.
 */
export const SheetChartLink = Extension.create({
  name: "sheetChartLink",

  addProseMirrorPlugins() {
    return [
      // A copied or duplicated table gets a fresh id; the table that was already there keeps its
      // own, so charts linked to it stay linked to it.
      new Plugin({
        key: sheetIdsKey,
        appendTransaction(transactions, oldState, newState) {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          const seen = new Map<string, number[]>();
          newState.doc.descendants((node, pos) => {
            if (node.type.name === "sheet" && node.attrs.id) seen.set(String(node.attrs.id), [...(seen.get(String(node.attrs.id)) ?? []), pos]);
            return node.isBlock && !node.isTextblock && !node.isAtom;
          });
          const tr = newState.tr;
          for (const [id, positions] of seen) {
            if (positions.length < 2) continue;
            const old = findSheet(oldState.doc, id);
            let keep = positions[0];
            if (old) {
              let mapped = old.pos;
              for (const t of transactions) mapped = t.mapping.map(mapped, -1);
              if (positions.includes(mapped)) keep = mapped;
            }
            for (const pos of positions) {
              if (pos === keep) continue;
              tr.setNodeMarkup(pos, undefined, { ...newState.doc.nodeAt(pos)!.attrs, id: `sht_${ulid()}` });
            }
          }
          return tr.docChanged ? tr : null;
        },
      }),
      new Plugin({
        key: sheetChartLinkKey,
        appendTransaction(transactions, oldState, newState) {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          const metas = transactions.flatMap((tr) => (tr.getMeta(SHEET_STRUCTURE_META) as SheetStructureMeta | undefined) ?? []);
          const before = sheetsOf(oldState.doc);
          const after = sheetsOf(newState.doc);
          const changed = new Map<string, SheetAttrs>();
          for (const [id, attrs] of after) {
            const old = before.get(id);
            if (!old || !sameData(old, attrs)) changed.set(id, attrs);
          }
          if (changed.size === 0) return null;

          const tables = new Map<string, ChartTable | null>();
          const tr = newState.tr;
          newState.doc.descendants((node, pos) => {
            if (node.type.name !== "chart") return node.isBlock && !node.isTextblock && !node.isAtom;
            const attrs = node.attrs as ChartAttrs;
            const sheet = attrs.source ? changed.get(attrs.source.sheetId) : undefined;
            if (!attrs.source || !sheet) return false;
            const range = adjustRange(attrs.source.range, attrs.source.sheetId, metas);
            if (range === null) {
              // Its rows or columns are gone: keep the last data as the chart's own.
              tr.setNodeMarkup(pos, undefined, { ...attrs, source: null });
              return false;
            }
            const source = range === attrs.source.range ? attrs.source : { ...attrs.source, range };
            const key = `${source.sheetId}|${range}`;
            if (!tables.has(key)) tables.set(key, computeLinkedTable(sheet, range));
            const table = tables.get(key);
            const nextTable = table && !sameTable(table, attrs.table) ? table : attrs.table;
            if (nextTable !== attrs.table || source !== attrs.source) {
              tr.setNodeMarkup(pos, undefined, { ...attrs, source, table: nextTable });
            }
            return false;
          });
          return tr.docChanged ? tr : null;
        },
      }),
    ];
  },
});
