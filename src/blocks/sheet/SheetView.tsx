import { closeHistory } from "@tiptap/pm/history";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { flushSync } from "react-dom";

import { useSession } from "../../app/session";
import { EXPORT_END_EVENT, EXPORT_START_EVENT } from "../../export/events";
import { useI18n } from "../../i18n";
import { ContextMenu, type MenuItem } from "./ContextMenu";
import {
  evaluateSheet,
  formatRange,
  normalizeRange,
  toAddress,
  type CellFormat,
  type CellRange,
  type SheetAttrs,
  type StructureChange,
} from "./engine";
import { GridTable } from "./grid/GridTable";
import {
  HEAD_H,
  MAX_ROWS,
  OVERSCAN,
  ROWNUM_W,
  ROW_H,
  VIEWPORT_H,
  colAt,
  colLeft,
  colWidth,
  rowTop,
} from "./grid/layout";
import {
  autoSumRange,
  clearRange,
  displayMatrix,
  ensureSize,
  fillRange,
  parseTsv,
  pasteMatrix,
  patchCell,
  patchRange,
  rawAt,
  rawMatrix,
  setFormat,
  shiftMatrix,
  sortByColumn,
  structure,
  toHtmlTable,
  toTsv,
  toggleBold,
  type Pos,
} from "./grid/ops";
import { createLinkedChart, SHEET_STRUCTURE_META, type SheetStructureMeta } from "./link";
import { SheetTools } from "./SheetTools";
import "./sheet.css";

interface Selection {
  anchor: Pos;
  focus: Pos;
}

interface Edit {
  pos: Pos;
  draft: string;
  /** "enter": started by typing, arrows commit and move. "edit": arrows move the caret. */
  mode: "enter" | "edit";
  origin: "cell" | "bar";
}

/** What the last copy or cut held, so that pasting it back keeps formulas (shifted) instead of display text. */
let lastCopy: { text: string; raw: string[][]; from: Pos } | null = null;

function usedRange(attrs: SheetAttrs): CellRange | null {
  let r: CellRange | null = null;
  for (const [key, cell] of Object.entries(attrs.cells)) {
    if (cell.v === "") continue;
    const m = /^([A-Z]+)(\d+)$/.exec(key);
    if (!m) continue;
    let col = 0;
    for (const ch of m[1]) col = col * 26 + ch.charCodeAt(0) - 64;
    col -= 1;
    const row = Number(m[2]) - 1;
    r = r
      ? { col1: Math.min(r.col1, col), row1: Math.min(r.row1, row), col2: Math.max(r.col2, col), row2: Math.max(r.row2, row) }
      : { col1: col, row1: row, col2: col, row2: row };
  }
  return r;
}

export function SheetView({ node, editor, selected, updateAttributes, getPos }: ReactNodeViewProps) {
  const { readOnly } = useSession();
  const { t, locale } = useI18n();
  const uid = useId();
  const nodeAttrs = node.attrs as SheetAttrs;

  // Live copies for handlers that fire several times between renders (drags, chained edits).
  // The document is the source of truth: props can lag a render behind a transaction.
  const nodeRef = useRef({ nodeAttrs, getPos });
  nodeRef.current = { nodeAttrs, getPos };
  const attrsRef = {
    get current(): SheetAttrs {
      const { nodeAttrs: fallback, getPos: pos } = nodeRef.current;
      const at = pos();
      const live = at === undefined ? null : editor.state.doc.nodeAt(at);
      return live?.type.name === "sheet" ? (live.attrs as SheetAttrs) : fallback;
    },
  };

  const [sel, setSelState] = useState<Selection>({ anchor: { col: 0, row: 0 }, focus: { col: 0, row: 0 } });
  const selRef = useRef(sel);
  const [edit, setEditState] = useState<Edit | null>(null);
  const editRef = useRef<Edit | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [fillTarget, setFillTarget] = useState<CellRange | null>(null);
  const [resizing, setResizing] = useState<{ col: number; width: number } | null>(null);
  // Only the rows in view are rendered; an image export copies the page, so it gets all of them.
  const [exportingAll, setExportingAll] = useState(false);
  useEffect(() => {
    const start = () => flushSync(() => setExportingAll(true));
    const end = () => setExportingAll(false);
    window.addEventListener(EXPORT_START_EVENT, start);
    window.addEventListener(EXPORT_END_EVENT, end);
    return () => {
      window.removeEventListener(EXPORT_START_EVENT, start);
      window.removeEventListener(EXPORT_END_EVENT, end);
    };
  }, []);
  const [notice, setNotice] = useState("");
  const [nameDraft, setNameDraft] = useState(nodeAttrs.name);

  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const dragging = useRef<"cells" | null>(null);
  const fillDrag = useRef<{ source: CellRange; target: CellRange | null } | null>(null);
  const resizeDrag = useRef<{ col: number; startX: number; startW: number; width: number } | null>(null);
  const skipBlur = useRef(false);

  const setSel = useCallback((next: Selection) => {
    selRef.current = next;
    setSelState(next);
  }, []);
  const setEdit = useCallback((next: Edit | null) => {
    editRef.current = next;
    setEditState(next);
  }, []);

  useEffect(() => setNameDraft(nodeAttrs.name), [nodeAttrs.name]);

  const values = useMemo(() => evaluateSheet(nodeAttrs), [nodeAttrs]);

  // The layout uses the width being dragged, if any.
  const layout = useMemo<SheetAttrs>(() => {
    if (!resizing) return nodeAttrs;
    const widths = Array.from({ length: nodeAttrs.columns }, (_, c) => colWidth(nodeAttrs, c));
    widths[resizing.col] = resizing.width;
    return { ...nodeAttrs, colWidths: widths };
  }, [nodeAttrs, resizing]);

  const clamp = (p: Pos): Pos => ({
    col: Math.min(Math.max(0, p.col), nodeAttrs.columns - 1),
    row: Math.min(Math.max(0, p.row), nodeAttrs.rows - 1),
  });
  const active = clamp(sel.anchor);
  const focus = clamp(sel.focus);
  const selRange = normalizeRange(active, focus);

  const flash = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(""), 4000);
  };

  /**
   * One transaction per change, closed from the previous one so that it undoes on its own.
   * `change` marks an insert or delete of rows or columns, so linked charts move their range too.
   */
  const apply = (next: SheetAttrs, change?: StructureChange) => {
    const current = attrsRef.current;
    if (readOnly || next === current) return;
    const patch: Record<string, unknown> = {};
    for (const key of ["rows", "columns", "cells", "colWidths", "headerRow"] as const) {
      if (next[key] !== current[key]) patch[key] = next[key] ?? null;
    }
    if (Object.keys(patch).length === 0) return;
    editor.view.dispatch(closeHistory(editor.state.tr));
    const pos = getPos();
    if (!change || pos === undefined) {
      updateAttributes(patch);
      return;
    }
    const meta: SheetStructureMeta = { sheetId: current.id, change };
    editor.view.dispatch(
      editor.state.tr.setNodeMarkup(pos, undefined, { ...current, ...patch }).setMeta(SHEET_STRUCTURE_META, meta),
    );
  };

  const focusGrid = () => viewport.current?.focus({ preventScroll: true });

  const collapse = (p: Pos) => setSel({ anchor: p, focus: p });
  const moveBy = (p: Pos, dc: number, dr: number): Pos => {
    const a = attrsRef.current;
    return { col: Math.min(Math.max(0, p.col + dc), a.columns - 1), row: Math.min(Math.max(0, p.row + dr), a.rows - 1) };
  };

  // Keep the focus cell visible.
  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const h = el.clientHeight || VIEWPORT_H;
    const top = rowTop(focus.row);
    if (top - HEAD_H < el.scrollTop) el.scrollTop = top - HEAD_H;
    else if (top + ROW_H > el.scrollTop + h) el.scrollTop = top + ROW_H - h;
    const left = colLeft(layout, focus.col);
    const w = el.clientWidth;
    if (w > 0) {
      if (left - ROWNUM_W < el.scrollLeft) el.scrollLeft = left - ROWNUM_W;
      else if (left + colWidth(layout, focus.col) > el.scrollLeft + w) el.scrollLeft = left + colWidth(layout, focus.col) - w;
    }
  }, [focus.col, focus.row]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus the in-cell editor when an edit starts.
  const editKey = edit && edit.origin === "cell" ? `${edit.pos.col},${edit.pos.row}` : null;
  const editorEl = useRef<HTMLInputElement | null>(null);
  /** Column where the current run of Tabs began; Enter returns to it. */
  const tabStart = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = editorEl.current;
    if (!editKey || !el) return;
    el.focus({ preventScroll: true });
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, [editKey]);

  // ── Editing ──────────────────────────────────────────────────────────

  const beginEdit = (draft: string, mode: Edit["mode"], origin: Edit["origin"] = "cell") => {
    if (readOnly) return;
    setEdit({ pos: selRef.current.anchor, draft, mode, origin });
  };

  /** Writes the draft to its cell. Does nothing when it did not change. */
  const flushEdit = () => {
    const e = editRef.current;
    if (!e) return;
    setEdit(null);
    const a = attrsRef.current;
    if (e.pos.col < a.columns && e.pos.row < a.rows && e.draft !== rawAt(a, e.pos.col, e.pos.row)) {
      apply(patchCell(a, e.pos.col, e.pos.row, { v: e.draft }));
    }
  };

  const commitEdit = (dc: number, dr: number) => {
    const e = editRef.current;
    if (!e) return;
    skipBlur.current = true;
    flushEdit();
    tabStart.current = null;
    if (dc !== 0 || dr !== 0) collapse(moveBy(e.pos, dc, dr));
    focusGrid();
    skipBlur.current = false;
  };

  /**
   * Spreadsheet data entry. Tab moves right and wraps to the next row; Enter goes down to the column
   * where a run of Tabs began. Leaving the last row adds one, so typing a table never stalls.
   * The cell value and the new row go in one change.
   */
  const commitAndAdvance = (key: "Tab" | "Enter", back: boolean) => {
    const e = editRef.current;
    if (!e) return;
    skipBlur.current = true;
    setEdit(null);
    let a = attrsRef.current;
    if (e.pos.col < a.columns && e.pos.row < a.rows && e.draft !== rawAt(a, e.pos.col, e.pos.row)) {
      a = patchCell(a, e.pos.col, e.pos.row, { v: e.draft });
    }
    const next = advance(a, e.pos, key, back);
    if (next.row >= a.rows && a.rows < MAX_ROWS) a = { ...a, rows: a.rows + 1 };
    apply(a);
    collapse({ col: next.col, row: Math.min(next.row, a.rows - 1) });
    focusGrid();
    skipBlur.current = false;
  };

  /** The cell after `p` for Tab or Enter (with Shift: backwards). May be one row past the end. */
  const advance = (a: SheetAttrs, p: Pos, key: "Tab" | "Enter", back: boolean): Pos => {
    if (key === "Tab") {
      if (tabStart.current === null) tabStart.current = p.col;
      if (back) {
        if (p.col > 0) return { col: p.col - 1, row: p.row };
        return p.row > 0 ? { col: a.columns - 1, row: p.row - 1 } : p;
      }
      return p.col < a.columns - 1 ? { col: p.col + 1, row: p.row } : { col: 0, row: p.row + 1 };
    }
    const col = tabStart.current ?? p.col;
    tabStart.current = null;
    return back ? { col: p.col, row: Math.max(0, p.row - 1) } : { col, row: p.row + 1 };
  };

  const cancelEdit = () => {
    skipBlur.current = true;
    setEdit(null);
    focusGrid();
    skipBlur.current = false;
  };

  const onEditorKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const mode = editRef.current?.mode ?? "edit";
    const k = e.key;
    const stop = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (k === "Enter" || k === "Tab") {
      stop();
      commitAndAdvance(k, e.shiftKey);
    } else if (k === "Escape") {
      stop();
      cancelEdit();
    } else if (mode === "enter" && k.startsWith("Arrow") && !e.shiftKey && (k === "ArrowUp" || k === "ArrowDown" || k === "ArrowLeft" || k === "ArrowRight")) {
      stop();
      commitEdit(k === "ArrowLeft" ? -1 : k === "ArrowRight" ? 1 : 0, k === "ArrowUp" ? -1 : k === "ArrowDown" ? 1 : 0);
    } else {
      e.stopPropagation();
    }
  };

  const onEditorBlur = () => {
    if (!skipBlur.current) flushEdit();
  };

  // ── Selection by pointer ─────────────────────────────────────────────

  const onCell = (kind: "down" | "over" | "dblclick" | "context", pos: Pos, e: ReactMouseEvent) => {
    if (kind === "down") {
      if (e.button !== 0) return;
      e.preventDefault();
      flushEdit();
      setMenu(null);
      focusGrid();
      if (e.shiftKey) setSel({ anchor: selRef.current.anchor, focus: pos });
      else collapse(pos);
      dragging.current = "cells";
    } else if (kind === "over") {
      if (dragging.current === "cells") setSel({ anchor: selRef.current.anchor, focus: pos });
    } else if (kind === "dblclick") {
      if (readOnly) return;
      collapse(pos);
      setEdit({ pos, draft: rawAt(attrsRef.current, pos.col, pos.row), mode: "edit", origin: "cell" });
    } else {
      e.preventDefault();
      if (readOnly) return;
      const r = normalizeRange(selRef.current.anchor, selRef.current.focus);
      if (pos.col < r.col1 || pos.col > r.col2 || pos.row < r.row1 || pos.row > r.row2) collapse(pos);
      setMenu({ x: e.clientX, y: e.clientY });
    }
  };

  const selectColumns = (col: number, e: ReactMouseEvent) => {
    e.preventDefault();
    flushEdit();
    focusGrid();
    const rows = attrsRef.current.rows - 1;
    const from = e.shiftKey ? selRef.current.anchor.col : col;
    setSel({ anchor: { col: from, row: 0 }, focus: { col, row: rows } });
  };
  const selectRows = (row: number, e: ReactMouseEvent) => {
    e.preventDefault();
    flushEdit();
    focusGrid();
    const cols = attrsRef.current.columns - 1;
    const from = e.shiftKey ? selRef.current.anchor.row : row;
    setSel({ anchor: { col: 0, row: from }, focus: { col: cols, row } });
  };
  const selectAll = () => setSel({ anchor: { col: 0, row: 0 }, focus: { col: attrsRef.current.columns - 1, row: attrsRef.current.rows - 1 } });

  // Pointer drags end anywhere in the window.
  useEffect(() => {
    const point = (e: MouseEvent) => {
      const box = content.current?.getBoundingClientRect();
      return { x: e.clientX - (box?.left ?? 0), y: e.clientY - (box?.top ?? 0) };
    };
    const move = (e: MouseEvent) => {
      const fd = fillDrag.current;
      if (fd) {
        const a = attrsRef.current;
        const { x, y } = point(e);
        const col = colAt(a, x);
        const row = Math.min(MAX_ROWS - 1, Math.max(0, Math.floor((y - HEAD_H) / ROW_H)));
        const s = fd.source;
        const dr = row > s.row2 ? row - s.row2 : row < s.row1 ? row - s.row1 : 0;
        const dc = col > s.col2 ? col - s.col2 : col < s.col1 ? col - s.col1 : 0;
        let target: CellRange | null = null;
        if (dr === 0 && dc === 0) target = null;
        else if (Math.abs(dr) >= Math.abs(dc)) {
          target = dr > 0 ? { ...s, row1: s.row2 + 1, row2: row } : { ...s, row1: row, row2: s.row1 - 1 };
        } else {
          target = dc > 0 ? { ...s, col1: s.col2 + 1, col2: col } : { ...s, col1: col, col2: s.col1 - 1 };
        }
        fd.target = target;
        setFillTarget(target);
        return;
      }
      const rd = resizeDrag.current;
      if (rd) {
        rd.width = Math.min(600, Math.max(40, Math.round(rd.startW + e.clientX - rd.startX)));
        setResizing({ col: rd.col, width: rd.width });
      }
    };
    const up = () => {
      dragging.current = null;
      const fd = fillDrag.current;
      if (fd) {
        fillDrag.current = null;
        setFillTarget(null);
        if (fd.target) {
          const t = fd.target;
          const grown = ensureSize(attrsRef.current, t.col2, t.row2);
          apply(fillRange(grown, fd.source, t));
          const s = fd.source;
          setSel({
            anchor: { col: Math.min(s.col1, t.col1), row: Math.min(s.row1, t.row1) },
            focus: { col: Math.max(s.col2, t.col2), row: Math.max(s.row2, t.row2) },
          });
        }
      }
      const rd = resizeDrag.current;
      if (rd) {
        resizeDrag.current = null;
        setResizing(null);
        const a = attrsRef.current;
        const widths = Array.from({ length: a.columns }, (_, c) => colWidth(a, c));
        widths[rd.col] = rd.width;
        if (rd.width !== colWidth(a, rd.col)) apply({ ...a, colWidths: widths });
      }
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
    return () => {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly]);

  const startFill = (e: ReactMouseEvent) => {
    if (e.button !== 0 || readOnly) return;
    e.preventDefault();
    e.stopPropagation();
    flushEdit();
    fillDrag.current = { source: normalizeRange(selRef.current.anchor, selRef.current.focus), target: null };
  };
  const startResize = (col: number, e: ReactMouseEvent) => {
    if (e.button !== 0 || readOnly) return;
    e.preventDefault();
    const w = colWidth(attrsRef.current, col);
    resizeDrag.current = { col, startX: e.clientX, startW: w, width: w };
  };

  // ── Actions ──────────────────────────────────────────────────────────

  const currentRange = () => normalizeRange(selRef.current.anchor, selRef.current.focus);

  const actions = {
    insertRow: (where: "above" | "below") => {
      flushEdit();
      const r = currentRange();
      const at = where === "above" ? r.row1 : r.row2 + 1;
      apply(structure(attrsRef.current, "row", at, 1), { axis: "row", index: at, delta: 1 });
      if (where === "above") setSel({ anchor: { col: r.col1, row: r.row1 + 1 }, focus: { col: r.col2, row: r.row2 + 1 } });
    },
    deleteRows: () => {
      flushEdit();
      const r = currentRange();
      apply(structure(attrsRef.current, "row", r.row1, -(r.row2 - r.row1 + 1)), { axis: "row", index: r.row1, delta: -(r.row2 - r.row1 + 1) });
      collapse({ col: r.col1, row: r.row1 });
    },
    insertColumn: (where: "left" | "right") => {
      flushEdit();
      const r = currentRange();
      const at = where === "left" ? r.col1 : r.col2 + 1;
      apply(structure(attrsRef.current, "column", at, 1), { axis: "column", index: at, delta: 1 });
      if (where === "left") setSel({ anchor: { col: r.col1 + 1, row: r.row1 }, focus: { col: r.col2 + 1, row: r.row2 } });
    },
    deleteColumns: () => {
      flushEdit();
      const r = currentRange();
      apply(structure(attrsRef.current, "column", r.col1, -(r.col2 - r.col1 + 1)), { axis: "column", index: r.col1, delta: -(r.col2 - r.col1 + 1) });
      collapse({ col: r.col1, row: r.row1 });
    },
    sort: (direction: "asc" | "desc") => {
      flushEdit();
      apply(sortByColumn(attrsRef.current, selRef.current.anchor.col, direction));
    },
    setFormat: (format: CellFormat) => {
      flushEdit();
      apply(setFormat(attrsRef.current, currentRange(), format));
      focusGrid();
    },
    toggleBold: () => {
      flushEdit();
      apply(toggleBold(attrsRef.current, currentRange()));
    },
    setAlign: (align: "left" | "center" | "right") => {
      flushEdit();
      apply(patchRange(attrsRef.current, currentRange(), { align }));
    },
    toggleHeader: () => {
      flushEdit();
      apply({ ...attrsRef.current, headerRow: !attrsRef.current.headerRow });
      focusGrid();
    },
    createChart: () => {
      flushEdit();
      const a = attrsRef.current;
      const r = currentRange();
      const single = r.col1 === r.col2 && r.row1 === r.row2;
      const target = single ? usedRange(a) : r;
      if (!target) return flash(t("sheet.chartEmpty"));
      if (!createLinkedChart(editor, a.id, formatRange(target))) flash(t("sheet.chartFailed"));
    },
  };

  const autoSum = () => {
    if (readOnly) return;
    flushEdit();
    const fn = locale === "es" ? "SUMA" : "SUM";
    const at = selRef.current.anchor;
    const r = autoSumRange(values, at);
    if (r) {
      apply(patchCell(attrsRef.current, at.col, at.row, { v: `=${fn}(${r})` }));
      focusGrid();
    } else beginEdit(`=${fn}()`, "edit");
  };

  // ── Clipboard ────────────────────────────────────────────────────────

  const onCopy = (e: ClipboardEvent<HTMLDivElement>, cut: boolean) => {
    if (e.target !== e.currentTarget) return;
    const a = attrsRef.current;
    const r = currentRange();
    const shown = displayMatrix(a, values, r, locale);
    const text = toTsv(shown);
    e.clipboardData.setData("text/plain", text);
    e.clipboardData.setData("text/html", toHtmlTable(shown));
    lastCopy = { text, raw: rawMatrix(a, r), from: { col: r.col1, row: r.row1 } };
    e.preventDefault();
    if (cut && !readOnly) apply(clearRange(a, r));
  };

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    if (readOnly) return;
    const text = e.clipboardData.getData("text/plain");
    const r = currentRange();
    const at = { col: r.col1, row: r.row1 };
    let matrix: string[][];
    if (lastCopy && lastCopy.text === text) matrix = shiftMatrix(lastCopy.raw, at.row - lastCopy.from.row, at.col - lastCopy.from.col);
    else matrix = parseTsv(text);
    if (matrix.length === 0) return;
    const next = pasteMatrix(attrsRef.current, at, matrix);
    apply(next);
    const width = Math.max(...matrix.map((l) => l.length));
    setSel({
      anchor: at,
      focus: { col: Math.min(next.columns - 1, at.col + width - 1), row: Math.min(next.rows - 1, at.row + matrix.length - 1) },
    });
  };

  // ── Keyboard ─────────────────────────────────────────────────────────

  const openMenuAtActive = () => {
    if (readOnly) return;
    const box = viewport.current?.querySelector(`[data-addr="${toAddress(active.col, active.row)}"]`)?.getBoundingClientRect();
    setMenu({ x: box?.left ?? 0, y: box?.bottom ?? 0 });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const k = e.key;
    const mod = e.ctrlKey || e.metaKey;
    if (mod) {
      const lower = k.toLowerCase();
      if (lower === "z" && !e.shiftKey) editor.commands.undo();
      else if (lower === "y" || (lower === "z" && e.shiftKey)) editor.commands.redo();
      else if (lower === "a") selectAll();
      else return;
      e.preventDefault();
      return;
    }
    const a = attrsRef.current;
    const from = e.shiftKey ? focus : active;
    const go = (dc: number, dr: number) => {
      e.preventDefault();
      tabStart.current = null;
      const to = moveBy(from, dc, dr);
      if (e.shiftKey) setSel({ anchor: selRef.current.anchor, focus: to });
      else collapse(to);
    };
    switch (k) {
      case "ArrowUp":
        return go(0, -1);
      case "ArrowDown":
        return go(0, 1);
      case "ArrowLeft":
        return go(-1, 0);
      case "ArrowRight":
        return go(1, 0);
      case "Home":
        return go(-a.columns, 0);
      case "Tab": {
        // Shift+Tab on the first cell leaves the grid, so keyboard users can move on.
        if (e.shiftKey && active.col === 0 && active.row === 0) return;
        e.preventDefault();
        const next = advance(a, active, "Tab", e.shiftKey);
        if (next.row >= a.rows) {
          if (readOnly || a.rows >= MAX_ROWS) return;
          apply({ ...a, rows: a.rows + 1 });
        }
        collapse(next);
        return;
      }
      case "Enter":
        e.preventDefault();
        if (e.shiftKey) collapse(moveBy(active, 0, -1));
        else beginEdit(rawAt(a, active.col, active.row), "edit");
        return;
      case "F2":
        e.preventDefault();
        return beginEdit(rawAt(a, active.col, active.row), "edit");
      case "Escape":
        if (menu) setMenu(null);
        else collapse(active);
        return;
      case "Delete":
      case "Backspace":
        e.preventDefault();
        if (!readOnly) apply(clearRange(a, currentRange()));
        return;
      case "ContextMenu":
        e.preventDefault();
        return openMenuAtActive();
      case "F10":
        if (e.shiftKey) {
          e.preventDefault();
          openMenuAtActive();
        }
        return;
      default:
        if (k.length === 1 && !e.altKey && !readOnly) {
          e.preventDefault();
          beginEdit(k, "enter");
        }
    }
  };

  // ── Render ───────────────────────────────────────────────────────────

  const cellDef = nodeAttrs.cells[toAddress(active.col, active.row)];
  const rowCount = selRange.row2 - selRange.row1 + 1;
  const columnCount = selRange.col2 - selRange.col1 + 1;

  const menuItems: MenuItem[] = [
    { label: t("sheet.rowAbove"), run: () => actions.insertRow("above") },
    { label: t("sheet.rowBelow"), run: () => actions.insertRow("below") },
    { label: rowCount > 1 ? t("sheet.deleteRows", { n: rowCount }) : t("sheet.deleteRow"), run: actions.deleteRows },
    { label: t("sheet.columnLeft"), run: () => actions.insertColumn("left"), separatorBefore: true },
    { label: t("sheet.columnRight"), run: () => actions.insertColumn("right") },
    { label: columnCount > 1 ? t("sheet.deleteColumns", { n: columnCount }) : t("sheet.deleteColumn"), run: actions.deleteColumns },
    { label: t("sheet.sortAsc"), run: () => actions.sort("asc"), separatorBefore: true },
    { label: t("sheet.sortDesc"), run: () => actions.sort("desc") },
    {
      label: t("sheet.clearContents"),
      run: () => apply(clearRange(attrsRef.current, currentRange())),
      separatorBefore: true,
    },
  ];

  const h = Math.min(VIEWPORT_H, HEAD_H + layout.rows * ROW_H + 2);
  const firstRow = exportingAll ? 0 : Math.max(0, Math.floor(Math.max(0, scrollTop - HEAD_H) / ROW_H) - OVERSCAN);
  const lastRow = exportingAll ? layout.rows - 1 : Math.min(layout.rows - 1, Math.ceil((scrollTop + VIEWPORT_H) / ROW_H) + OVERSCAN);
  const box = (r: CellRange) => ({
    left: colLeft(layout, r.col1),
    top: rowTop(r.row1),
    width: colLeft(layout, r.col2 + 1) - colLeft(layout, r.col1),
    height: (r.row2 - r.row1 + 1) * ROW_H,
  });
  const contentWidth = colLeft(layout, layout.columns);
  const editingBar = edit?.origin === "bar";
  const barValue = edit ? edit.draft : rawAt(nodeAttrs, active.col, active.row);
  const addr =
    selRange.col1 === selRange.col2 && selRange.row1 === selRange.row2
      ? toAddress(active.col, active.row)
      : formatRange(selRange);

  const commitName = () => {
    const name = nameDraft.trim();
    if (name !== nodeAttrs.name && !readOnly) updateAttributes({ name });
  };

  return (
    <NodeViewWrapper className={`block sheet-block${selected ? " block--selected" : ""}`}>
      <div className="block__frame sheet-table" data-sheet="">
        <div className="sheet__head">
          <span className="sheet__grip" data-drag-handle contentEditable={false} title={t("sheet.dragHandle")} aria-hidden="true">
            ⠿
          </span>
          <input
            className="sheet__name"
            aria-label={t("sheet.nameLabel")}
            value={nameDraft}
            readOnly={readOnly}
            spellCheck={false}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") e.currentTarget.blur();
              else if (e.key === "Escape") {
                setNameDraft(nodeAttrs.name);
                e.currentTarget.blur();
              }
            }}
          />
          <span className="sheet__notice" role="status" aria-live="polite" data-export-ignore>
            {notice}
          </span>
        </div>

        {!readOnly && (
          <SheetTools
            t={t}
            state={{
              format: cellDef?.format ?? "general",
              bold: !!cellDef?.bold,
              align: cellDef?.align,
              headerRow: nodeAttrs.headerRow,
              rowCount,
              columnCount,
            }}
            actions={actions}
          />
        )}

        <div className="sheet__bar" data-export-ignore="">
          <span className="sheet__addr" aria-label={t("sheet.cellAddress")}>
            {addr}
          </span>
          {!readOnly && (
            <button
              type="button"
              className="sheet__btn sheet__sum"
              aria-label={t("sheet.autoSum")}
              title={t("sheet.autoSum")}
              onMouseDown={(e) => e.preventDefault()}
              onClick={autoSum}
            >
              Σ
            </button>
          )}
          <input
            className="sheet__formula"
            aria-label={t("sheet.formulaBar")}
            value={barValue}
            readOnly={readOnly}
            spellCheck={false}
            autoComplete="off"
            onFocus={() => {
              if (!editRef.current) beginEdit(rawAt(attrsRef.current, active.col, active.row), "edit", "bar");
            }}
            onChange={(e) => {
              const cur = editRef.current;
              if (cur) setEdit({ ...cur, draft: e.target.value, origin: "bar" });
              else beginEdit(e.target.value, "edit", "bar");
            }}
            onKeyDown={onEditorKeyDown}
            onBlur={onEditorBlur}
          />
          {!readOnly && (
            <button
              type="button"
              className="sheet__btn sheet__btn--primary"
              aria-label={t("sheet.createChart")}
              onMouseDown={(e) => e.preventDefault()}
              onClick={actions.createChart}
            >
              {t("sheet.createChart")}
            </button>
          )}
        </div>

        <div
          ref={viewport}
          className="sheet__viewport"
          data-sheet-grid=""
          role="grid"
          tabIndex={0}
          aria-label={t("sheet.gridLabel", { name: nodeAttrs.name })}
          aria-rowcount={nodeAttrs.rows}
          aria-colcount={nodeAttrs.columns}
          aria-multiselectable="true"
          aria-readonly={readOnly || undefined}
          aria-activedescendant={`${uid}-${toAddress(active.col, active.row)}`}
          style={{ height: h }}
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          onKeyDown={onKeyDown}
          onCopy={(e) => onCopy(e, false)}
          onCut={(e) => onCopy(e, true)}
          onPaste={onPaste}
        >
          <div ref={content} className="sheet__content" style={{ width: contentWidth, height: HEAD_H + layout.rows * ROW_H }}>
            <GridTable
              attrs={layout}
              values={values}
              locale={locale}
              t={t}
              idPrefix={uid}
              range={selRange}
              active={active}
              firstRow={firstRow}
              lastRow={lastRow}
              readOnly={readOnly}
              editor={
                edit && edit.origin === "cell"
                  ? {
                      pos: edit.pos,
                      value: edit.draft,
                      label: t("sheet.formulaBar"),
                      inputRef: (el) => {
                        editorEl.current = el;
                      },
                      onChange: (draft) => setEdit({ ...edit, draft }),
                      onKeyDown: onEditorKeyDown,
                      onBlur: onEditorBlur,
                    }
                  : null
              }
              onCell={onCell}
              onColHeader={selectColumns}
              onRowHeader={selectRows}
              onCorner={(e) => {
                e.preventDefault();
                focusGrid();
                selectAll();
              }}
              onResize={startResize}
            />
            <div className="sheet__range" data-export-hide="" style={box(selRange)} aria-hidden="true">
              {!readOnly && !edit && !editingBar && (
                <span className="sheet__fill-handle" data-fill-handle="" onMouseDown={startFill} />
              )}
            </div>
            {fillTarget && (
              <div
                className="sheet__fill-preview"
                data-fill-preview="" data-export-hide=""
                aria-hidden="true"
                style={box({
                  col1: Math.min(selRange.col1, fillTarget.col1),
                  row1: Math.min(selRange.row1, fillTarget.row1),
                  col2: Math.max(selRange.col2, fillTarget.col2),
                  row2: Math.max(selRange.row2, fillTarget.row2),
                })}
              />
            )}
          </div>
        </div>

        {menu && (
          <ContextMenu
            x={menu.x}
            y={menu.y}
            label={t("sheet.menuLabel")}
            items={menuItems}
            onClose={() => {
              setMenu(null);
              focusGrid();
            }}
          />
        )}
      </div>
    </NodeViewWrapper>
  );
}
