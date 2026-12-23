import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
} from "react";
import { createPortal } from "react-dom";

import { useSession } from "../app/session";
import { addAsset, assetUrl, getCanvas, putCanvas } from "../format/api";
import { describeError, useI18n, type T } from "../i18n";
import type { Canvas, ConnectorEnd } from "../format/types";
import { parseClipboard, serializeClipboard, type ClipboardPayload } from "./clipboard";
import {
  boxOf,
  canvasBounds,
  connectionPoints,
  connectionTarget,
  connectorPoints,
  dragSegment,
  elementBounds,
  elementsInRect,
  hitTest,
  normalizeRect,
  resizeRect,
  resizeRotated,
  rotatedHandlePoints,
  rotationFromPointer,
  rotationHandle,
  segmentMidpoints,
  unionRects,
  type Anchor,
  type Handle,
  type Point,
  type Rect,
} from "./geometry";
import {
  DiamondIcon,
  EllipseIcon,
  FitIcon,
  GridSnapIcon,
  ImageIcon,
  LibraryIcon,
  LineIcon,
  RectIcon,
  RedoIcon,
  SelectIcon,
  TextIcon,
  UndoIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "./icons";
import { collectImageUris, fitImageSize, IMAGE_TYPES, isImageType, naturalSize } from "./images";
import {
  addElement,
  bringToFront,
  copyElements,
  createConnector,
  createHistory,
  createImage,
  createShape,
  createText,
  deleteElements,
  discardLast,
  duplicateElements,
  expandGroups,
  groupElements,
  moveElements,
  newCanvas,
  newElementId,
  pasteElements,
  pushHistory,
  redo,
  resetWaypoints,
  selectOnClick,
  sendToBack,
  setBox,
  setConnectorEnd,
  setRotation,
  setRouting,
  setWaypoints,
  undo,
  ungroupElements,
  updateArrows,
  updateStyle,
  updateText,
  type History,
} from "./model";
import { useModalFocus } from "./modalFocus";
import { PropertiesPanel, type PanelActions } from "./PropertiesPanel";
import { renderCanvasSvg } from "./render";
import { canvasNodes, FONT_FAMILY } from "./scene";
import { ShapeLibrary } from "./ShapeLibrary";
import { stepSelection } from "./stepSelection";
import { getShape } from "./shapes";
import { GRID_SIZE, snapMove, snapPoint, snapResize, type Guide, type SnapOptions } from "./snap";
import { SvgTree } from "./SvgTree";
import "./canvas.css";

type Tool = "select" | "basic.rect" | "basic.ellipse" | "basic.diamond" | "text" | "line";

interface View {
  x: number;
  y: number;
  zoom: number;
}

type Drag =
  | { kind: "move"; start: Point; base: Canvas; ids: string[]; moved: boolean; rect0: Rect | null; others: Rect[] }
  | { kind: "resize"; start: Point; base: Canvas; id: string; handle: Handle; box0: Rect & { rotation: number }; others: Rect[] }
  | { kind: "rotate"; base: Canvas; id: string; center: Point }
  | { kind: "endpoint"; base: Canvas; id: string; which: "from" | "to" }
  | { kind: "segment"; start: Point; base: Canvas; id: string; index: number; points: Point[]; horizontal: boolean }
  | { kind: "create"; start: Point; base: Canvas; tool: Tool; id: string; startEnd: ConnectorEnd | null; others: Rect[] }
  | { kind: "marquee"; start: Point; additive: boolean; baseSelection: string[] }
  | { kind: "pan"; startClient: Point; view0: View };

interface Editing {
  id: string;
  value: string;
  isNew: boolean;
}

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 8;
const MIN_SIZE = 4;
const DRAG_THRESHOLD = 3;
const TEXT_SIZE = { w: 200, h: 32 };
/** How close, in screen pixels, the cursor must be to a side midpoint to snap to it. */
const SNAP_RADIUS = 12;
const TOOLS: { tool: Tool; label: Parameters<T>[0]; key: string; icon: ReactElement }[] = [
  { tool: "select", label: "canvas.toolSelect", key: "V", icon: <SelectIcon /> },
  { tool: "basic.rect", label: "canvas.toolRectangle", key: "R", icon: <RectIcon /> },
  { tool: "basic.ellipse", label: "canvas.toolEllipse", key: "O", icon: <EllipseIcon /> },
  { tool: "basic.diamond", label: "canvas.toolDiamond", key: "D", icon: <DiamondIcon /> },
  { tool: "text", label: "canvas.toolText", key: "T", icon: <TextIcon /> },
  { tool: "line", label: "canvas.toolLine", key: "L", icon: <LineIcon /> },
];
/** The line tool stays on so several connections can be drawn in a row; Escape ends it. */
export function toolAfterCreate(tool: Tool): Tool {
  return tool === "line" ? "line" : "select";
}

const TOOL_KEYS: Record<string, Tool> = { v: "select", r: "basic.rect", o: "basic.ellipse", d: "basic.diamond", t: "text", l: "line" };

/** Space between a selection box and its rotation handle, in screen pixels. */
const ROTATE_DISTANCE = 26;
/** How far, in canvas units, a pasted copy lands from what it was copied from. */
const PASTE_OFFSET = 16;
/** Alignment guides catch an edge this many screen pixels away. */
const GUIDE_REACH = 6;
const HANDLE_ORDER: Handle[] = ["e", "se", "s", "sw", "w", "nw", "n", "ne"];
const AXIS_CURSORS = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"];
/** Grid snapping is remembered while the app stays open. */
let sessionGridSnap = true;

/** The resize cursor for a handle once the element is turned. */
function handleCursor(handle: Handle, rotation: number): string {
  const steps = Math.round((HANDLE_ORDER.indexOf(handle) * 45 + rotation) / 45);
  return AXIS_CURSORS[((steps % 4) + 4) % 4];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface CanvasEditorProps {
  diagramId: string;
  /** Called after the editor closes; `saved` is true when a new preview was stored. */
  onClose(saved: boolean): void;
}

export function CanvasEditor({ diagramId, onClose }: CanvasEditorProps) {
  const { sessionId, markDirty } = useSession();
  const { t } = useI18n();
  const tRef = useRef(t);
  tRef.current = t;

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [hist, setHist] = useState<History | null>(null);
  const histRef = useRef<History | null>(null);
  const initialRef = useRef<Canvas | null>(null);
  const [draft, setDraft] = useState<Canvas | null>(null);
  const draftRef = useRef<Canvas | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [tool, setTool] = useState<Tool>("select");
  const [view, setViewState] = useState<View>({ x: 0, y: 0, zoom: 1 });
  const viewRef = useRef(view);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const fittedRef = useRef(false);
  const [editing, setEditingState] = useState<Editing | null>(null);
  const editingRef = useRef<Editing | null>(null);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [hover, setHover] = useState<{ elementId: string; anchor: Anchor } | null>(null);
  // Narrow windows start with the library closed so the stage stays usable.
  const [libraryOpen, setLibraryOpen] = useState(() => !window.matchMedia?.("(max-width: 899px)").matches);
  const [spaceDown, setSpaceDown] = useState(false);
  const spaceRef = useRef(false);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [gridSnap, setGridSnapState] = useState(sessionGridSnap);
  const gridSnapRef = useRef(gridSnap);
  const clipRef = useRef<{ payload: ClipboardPayload; text: string; pastes: number; systemFailed: boolean } | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const coalesceRef = useRef<{ key: string; at: number } | null>(null);

  const setView = useCallback((v: View) => {
    viewRef.current = v;
    setViewState(v);
  }, []);
  const toggleGridSnap = useCallback(() => {
    const next = !gridSnapRef.current;
    gridSnapRef.current = next;
    sessionGridSnap = next;
    setGridSnapState(next);
  }, []);
  const setEditing = useCallback((e: Editing | null) => {
    editingRef.current = e;
    setEditingState(e);
  }, []);
  const setHistory = useCallback((h: History) => {
    histRef.current = h;
    setHist(h);
  }, []);
  const showDraft = useCallback((c: Canvas | null) => {
    draftRef.current = c;
    setDraft(c);
  }, []);

  // ── Loading ────────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    getCanvas(sessionId, diagramId)
      .then((loaded) => {
        if (cancelled) return;
        const canvas = loaded ?? newCanvas(diagramId);
        initialRef.current = canvas;
        setHistory(createHistory(canvas));
        setStatus("ready");
      })
      .catch((e) => {
        if (cancelled) return;
        setError(tRef.current("canvas.loadFailed", { detail: describeError(e, tRef.current) }));
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId, diagramId, setHistory]);

  useModalFocus(rootRef);

  // Closing the discard prompt drops focus with its button; put it back on Cancel.
  const promptShown = useRef(false);
  useEffect(() => {
    if (promptShown.current && !confirmDiscard) cancelRef.current?.focus();
    promptShown.current = confirmDiscard;
  }, [confirmDiscard]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStage({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const present = hist?.present ?? null;
  const canvas = draft ?? present;

  const fitTo = useCallback(
    (c: Canvas) => {
      const b = canvasBounds(c);
      if (!b) {
        setView({ x: stage.w / 2, y: stage.h / 2, zoom: 1 });
        return;
      }
      const zoom = clamp(Math.min((stage.w - 120) / Math.max(b.w, 1), (stage.h - 120) / Math.max(b.h, 1), 1.5), MIN_ZOOM, MAX_ZOOM);
      setView({ zoom, x: stage.w / 2 - (b.x + b.w / 2) * zoom, y: stage.h / 2 - (b.y + b.h / 2) * zoom });
    },
    [stage.w, stage.h, setView],
  );

  useEffect(() => {
    if (!fittedRef.current && present && stage.w > 0) {
      fittedRef.current = true;
      fitTo(present);
    }
  }, [present, stage.w, fitTo]);

  // ── History ────────────────────────────────────────────────────────────
  const commit = useCallback(
    (next: Canvas, coalesceKey?: string) => {
      const h = histRef.current;
      if (!h || next === h.present) return;
      const now = Date.now();
      const last = coalesceRef.current;
      if (coalesceKey && last && last.key === coalesceKey && now - last.at < 900 && h.past.length > 0) {
        coalesceRef.current = { key: coalesceKey, at: now };
        setHistory({ ...h, present: next });
        return;
      }
      coalesceRef.current = coalesceKey ? { key: coalesceKey, at: now } : null;
      setHistory(pushHistory(h, next));
    },
    [setHistory],
  );

  const apply = useCallback(
    (fn: (c: Canvas) => Canvas, coalesceKey?: string) => {
      const h = histRef.current;
      if (h) commit(fn(h.present), coalesceKey);
    },
    [commit],
  );

  const doUndo = useCallback(() => {
    const h = histRef.current;
    if (!h) return;
    coalesceRef.current = null;
    const next = undo(h);
    setHistory(next);
    setSelection((s) => s.filter((id) => next.present.elements[id]));
  }, [setHistory]);

  const doRedo = useCallback(() => {
    const h = histRef.current;
    if (!h) return;
    coalesceRef.current = null;
    const next = redo(h);
    setHistory(next);
    setSelection((s) => s.filter((id) => next.present.elements[id]));
  }, [setHistory]);

  // ── View ───────────────────────────────────────────────────────────────
  const zoomAt = useCallback(
    (factor: number, cx: number, cy: number) => {
      const v = viewRef.current;
      const zoom = clamp(v.zoom * factor, MIN_ZOOM, MAX_ZOOM);
      const k = zoom / v.zoom;
      setView({ zoom, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k });
    },
    [setView],
  );

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect();
        zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
      } else {
        const v = viewRef.current;
        setView({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY });
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt, setView]);

  const toWorld = (clientX: number, clientY: number): Point => {
    const r = svgRef.current!.getBoundingClientRect();
    const v = viewRef.current;
    return [(clientX - r.left - v.x) / v.zoom, (clientY - r.top - v.y) / v.zoom];
  };

  const stageCenterWorld = (): Point => {
    const v = viewRef.current;
    return [(stage.w / 2 - v.x) / v.zoom, (stage.h / 2 - v.y) / v.zoom];
  };

  // ── Text editing ───────────────────────────────────────────────────────
  const beginEdit = useCallback(
    (id: string, isNew = false) => {
      const el = histRef.current?.present.elements[id];
      if (!el || (el.type !== "shape" && el.type !== "text")) return;
      setSelection([id]);
      setEditing({ id, value: el.text?.value ?? "", isNew });
    },
    [setEditing],
  );

  useEffect(() => {
    if (editing && editRef.current && document.activeElement !== editRef.current) {
      editRef.current.focus();
      editRef.current.select();
    }
  }, [editing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const finishEdit = useCallback(
    (save: boolean) => {
      const e = editingRef.current;
      if (!e) return;
      setEditing(null);
      const h = histRef.current;
      if (!h) return;
      if (e.isNew && (!save || e.value.trim() === "")) {
        setHistory(discardLast(h));
        setSelection([]);
        return;
      }
      if (save) commit(updateText(h.present, [e.id], { value: e.value }));
      rootRef.current?.focus();
    },
    [commit, setEditing, setHistory],
  );

  // ── Images ─────────────────────────────────────────────────────────────
  const insertImage = useCallback(
    async (blob: Blob) => {
      try {
        setError(null);
        const assetId = await addAsset(sessionId, blob);
        const natural = await naturalSize(blob);
        const size = fitImageSize(natural.w, natural.h);
        const [cx, cy] = stageCenterWorld();
        const { id, element } = createImage(assetId, {
          x: Math.round(cx - size.w / 2),
          y: Math.round(cy - size.h / 2),
          ...size,
        });
        apply((c) => addElement(c, id, element));
        setSelection([id]);
        setTool("select");
      } catch (e) {
        setError(tRef.current("canvas.imageFailed", { detail: describeError(e, tRef.current) }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionId, apply, stage.w, stage.h],
  );

  // ── Clipboard ──────────────────────────────────────────────────────────
  const selectNew = (ids: string[]) => {
    setSelection(ids);
    setTool("select");
  };

  /** Puts the selection on the internal clipboard and, when it is allowed, on the system one as JSON. */
  const copySelection = (cut: boolean) => {
    const h = histRef.current;
    if (!h || selection.length === 0) return;
    const payload = copyElements(h.present, selection);
    if (payload.order.length === 0) return;
    const text = serializeClipboard(payload);
    // After a cut the originals are gone, so the first paste goes back where they were.
    const entry = { payload, text, pastes: cut ? -1 : 0, systemFailed: false };
    clipRef.current = entry;
    navigator.clipboard?.writeText(text).catch(() => {
      entry.systemFailed = true;
    });
    if (cut) {
      apply((c) => deleteElements(c, payload.order));
      setSelection([]);
    }
  };

  const pasteFrom = (text: string) => {
    let clip = clipRef.current;
    const parsed = parseClipboard(text);
    if (parsed && (!clip || (!clip.systemFailed && clip.text !== text))) {
      clip = clipRef.current = { payload: parsed, text, pastes: 0, systemFailed: false };
    }
    const h = histRef.current;
    if (!clip || !h) return false;
    clip.pastes += 1;
    const { canvas: next, ids } = pasteElements(h.present, clip.payload, PASTE_OFFSET * clip.pastes);
    commit(next);
    selectNew(ids);
    return ids.length > 0;
  };

  const duplicateSelection = () => {
    const h = histRef.current;
    if (!h || selection.length === 0) return;
    const { canvas: next, ids } = duplicateElements(h.present, selection, PASTE_OFFSET);
    commit(next);
    selectNew(ids);
  };

  const groupSelection = () => {
    const h = histRef.current;
    if (!h) return;
    const next = groupElements(h.present, selection);
    commit(next);
    setSelection(expandGroups(next, selection));
  };

  const ungroupSelection = () => {
    const h = histRef.current;
    if (h) commit(ungroupElements(h.present, selection));
  };

  const onPaste = (e: ClipboardEvent) => {
    const target = e.target as HTMLElement;
    if (target.tagName === "TEXTAREA" || target.tagName === "INPUT") return;
    const file = [...(e.clipboardData?.files ?? [])].find((f) => isImageType(f.type));
    if (file) {
      e.preventDefault();
      void insertImage(file);
      return;
    }
    if (pasteFrom(e.clipboardData?.getData("text/plain") ?? "")) e.preventDefault();
  };

  // ── Pointer ────────────────────────────────────────────────────────────
  const capture = (e: PointerEvent) => svgRef.current?.setPointerCapture(e.pointerId);

  const snapOptions = (e: { altKey: boolean }): SnapOptions => ({
    grid: gridSnapRef.current ? GRID_SIZE : null,
    threshold: GUIDE_REACH / viewRef.current.zoom,
    disabled: e.altKey,
  });

  /** Bounds of everything a moving or drawn element can line up with: boxes and shapes, not connectors. */
  const snapTargets = (c: Canvas, skip: string[] = []): Rect[] =>
    c.order.flatMap((id) => {
      const el = c.elements[id];
      return el && el.type !== "connector" && !skip.includes(id) ? [elementBounds(c, el)] : [];
    });

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    rootRef.current?.focus({ preventScroll: true });
    if (!canvas || !present) return;
    if (editingRef.current) finishEdit(true);
    if (e.button === 1 || (e.button === 0 && spaceRef.current)) {
      e.preventDefault();
      capture(e);
      dragRef.current = { kind: "pan", startClient: [e.clientX, e.clientY], view0: viewRef.current };
      return;
    }
    if (e.button !== 0) return;
    const p = toWorld(e.clientX, e.clientY);
    capture(e);

    if (tool !== "select") {
      const startEnd = tool === "line" ? targetAt(present, p) : null;
      const others = snapTargets(present);
      const start = startEnd ? p : snapPoint(p, others, snapOptions(e)).point;
      dragRef.current = { kind: "create", start, base: present, tool, id: newElementId(), startEnd, others };
      return;
    }

    const hit = hitTest(present, p, 4 / viewRef.current.zoom);
    if (hit) {
      const ids = selectOnClick(present, selection, hit, { shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey });
      setSelection(ids);
      if (e.shiftKey) {
        dragRef.current = null;
        return;
      }
      const boxes = ids.filter((id) => present.elements[id]?.type !== "connector");
      const rect0 = unionRects(boxes.map((id) => elementBounds(present, present.elements[id])));
      dragRef.current = { kind: "move", start: p, base: present, ids, moved: false, rect0, others: snapTargets(present, ids) };
    } else {
      const additive = e.shiftKey;
      if (!additive) setSelection([]);
      dragRef.current = { kind: "marquee", start: p, additive, baseSelection: additive ? selection : [] };
    }
  };

  const startResize = (e: PointerEvent, handle: Handle, id: string) => {
    e.stopPropagation();
    if (!present) return;
    const el = present.elements[id];
    if (!el || el.type === "connector") return;
    capture(e);
    dragRef.current = {
      kind: "resize",
      start: toWorld(e.clientX, e.clientY),
      base: present,
      id,
      handle,
      box0: { x: el.x, y: el.y, w: el.w, h: el.h, rotation: el.rotation ?? 0 },
      others: snapTargets(present, [id]),
    };
  };

  const startRotate = (e: PointerEvent, id: string) => {
    e.stopPropagation();
    if (!present) return;
    const el = present.elements[id];
    if (!el || el.type === "connector") return;
    capture(e);
    dragRef.current = { kind: "rotate", base: present, id, center: [el.x + el.w / 2, el.y + el.h / 2] };
  };

  const startSegment = (e: PointerEvent, index: number, id: string) => {
    e.stopPropagation();
    if (!present) return;
    const el = present.elements[id];
    if (!el || el.type !== "connector") return;
    const points = connectorPoints(present, el);
    if (index < 0 || index >= points.length - 1) return;
    capture(e);
    dragRef.current = {
      kind: "segment",
      start: toWorld(e.clientX, e.clientY),
      base: present,
      id,
      index,
      points,
      horizontal: Math.abs(points[index][1] - points[index + 1][1]) < 0.5,
    };
  };

  const startEndpoint = (e: PointerEvent, which: "from" | "to", id: string) => {
    e.stopPropagation();
    if (!present) return;
    capture(e);
    dragRef.current = { kind: "endpoint", base: present, id, which };
  };

  /** What a connector end would attach to at `p`; null over empty canvas. */
  const targetAt = (base: Canvas, p: Point, exclude: string[] = []) =>
    connectionTarget(base, p, SNAP_RADIUS / viewRef.current.zoom, exclude);

  const showHover = (t: { elementId: string; anchor: Anchor } | null) =>
    setHover((h) => (h?.elementId === t?.elementId && h?.anchor === t?.anchor ? h : t));

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) {
      if (tool === "line" && present && svgRef.current) showHover(targetAt(present, toWorld(e.clientX, e.clientY)));
      else if (hover) setHover(null);
      return;
    }
    if (d.kind === "pan") {
      setView({
        ...d.view0,
        x: d.view0.x + e.clientX - d.startClient[0],
        y: d.view0.y + e.clientY - d.startClient[1],
      });
      return;
    }
    const p = toWorld(e.clientX, e.clientY);
    const zoom = viewRef.current.zoom;
    switch (d.kind) {
      case "move": {
        const dx = p[0] - d.start[0];
        const dy = p[1] - d.start[1];
        if (!d.moved && Math.hypot(dx, dy) * zoom < DRAG_THRESHOLD) return;
        d.moved = true;
        const snapped = d.rect0 ? snapMove(d.rect0, dx, dy, d.others, snapOptions(e)) : { dx, dy, guides: [] };
        setGuides(snapped.guides);
        showDraft(moveElements(d.base, d.ids, snapped.dx, snapped.dy));
        break;
      }
      case "resize": {
        const dx = p[0] - d.start[0];
        const dy = p[1] - d.start[1];
        if (d.box0.rotation) {
          showDraft(setBox(d.base, d.id, resizeRotated(d.box0, d.handle, dx, dy, MIN_SIZE)));
          break;
        }
        const snapped = snapResize(d.box0, d.handle, dx, dy, d.others, snapOptions(e));
        setGuides(snapped.guides);
        showDraft(setBox(d.base, d.id, resizeRect(d.box0, d.handle, snapped.dx, snapped.dy, MIN_SIZE)));
        break;
      }
      case "rotate":
        showDraft(setRotation(d.base, [d.id], rotationFromPointer(d.center, p, e.shiftKey)));
        break;
      case "endpoint": {
        // Over a shape the end attaches; anywhere else it is free (dragging away detaches it).
        const target = targetAt(d.base, p);
        showHover(target);
        showDraft(setConnectorEnd(d.base, d.id, d.which, target ?? p));
        break;
      }
      case "segment": {
        const delta = d.horizontal ? p[1] - d.start[1] : p[0] - d.start[0];
        if (Math.abs(delta) * zoom < DRAG_THRESHOLD) return;
        showDraft(setWaypoints(d.base, d.id, dragSegment(d.points, d.index, delta).slice(1, -1)));
        break;
      }
      case "create": {
        if (Math.hypot(p[0] - d.start[0], p[1] - d.start[1]) * zoom < DRAG_THRESHOLD) return;
        const snapped = snapPoint(p, d.others, snapOptions(e));
        setGuides(snapped.guides);
        showDraft(buildCreated(d, p, snapped.point));
        break;
      }
      case "marquee": {
        const r = normalizeRect(d.start, p);
        setMarquee(r);
        const inside = expandGroups(canvas!, elementsInRect(canvas!, r));
        setSelection(d.additive ? [...new Set([...d.baseSelection, ...inside])] : inside);
        break;
      }
    }
  };

  /** `p` is where the pointer is; `q` is where an unattached end or a corner lands once snapped. */
  function buildCreated(d: Extract<Drag, { kind: "create" }>, p: Point, q: Point): Canvas {
    if (d.tool === "line") {
      // Both ends may snap to shapes; a line between two shapes is an elbow connector.
      const skip = d.startEnd && "elementId" in d.startEnd ? [d.startEnd.elementId] : [];
      const target = targetAt(d.base, p, skip);
      showHover(target);
      const made = createConnector(d.startEnd ?? d.start, target ?? q, d.startEnd && target ? "orthogonal" : "straight");
      return addElement(d.base, d.id, made.element);
    }
    const rect = normalizeRect(d.start, q);
    const made = d.tool === "text" ? createText(rect) : createShape(d.tool, rect);
    return addElement(d.base, d.id, made.element);
  }

  /** Puts a library shape on the canvas at `at` (window position) or the center of the view. */
  const placeShape = (key: string, at: { x: number; y: number } | null) => {
    const def = getShape(key);
    if (!def || !svgRef.current) return;
    const [cx, cy] = at ? toWorld(at.x, at.y) : stageCenterWorld();
    const { id, element } = createShape(key, {
      x: Math.round(cx - def.size.w / 2),
      y: Math.round(cy - def.size.h / 2),
      ...def.size,
    });
    apply((c) => addElement(c, id, element));
    setSelection([id]);
    setTool("select");
    rootRef.current?.focus({ preventScroll: true });
  };

  const isOverStage = (x: number, y: number) => {
    const r = stageRef.current?.getBoundingClientRect();
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };

  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    setHover(null);
    setGuides([]);
    if (svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId);
    if (!d) return;
    switch (d.kind) {
      case "move":
      case "resize":
      case "rotate":
      case "segment":
      case "endpoint": {
        const next = draftRef.current;
        showDraft(null);
        if (next) commit(next);
        break;
      }
      case "create": {
        const next = draftRef.current;
        showDraft(null);
        if (next) {
          commit(next);
          setSelection([d.id]);
          setTool(toolAfterCreate(d.tool));
        } else if (d.tool !== "line") {
          // A plain click places the element at its default size.
          const size = d.tool === "text" ? TEXT_SIZE : (getShape(d.tool)?.size ?? { w: 140, h: 80 });
          const rect =
            d.tool === "text"
              ? { x: d.start[0], y: d.start[1], ...size }
              : { x: d.start[0] - size.w / 2, y: d.start[1] - size.h / 2, ...size };
          const made = d.tool === "text" ? createText(rect) : createShape(d.tool, rect);
          commit(addElement(d.base, made.id, made.element));
          setSelection([made.id]);
          setTool("select");
          if (d.tool === "text") beginEdit(made.id, true);
        }
        break;
      }
      case "marquee":
        setMarquee(null);
        break;
    }
  };

  const onPointerCancel = () => {
    dragRef.current = null;
    setHover(null);
    setGuides([]);
    showDraft(null);
    setMarquee(null);
  };

  const onDoubleClick = (e: MouseEvent<SVGSVGElement>) => {
    if (!present) return;
    const id = hitTest(present, toWorld(e.clientX, e.clientY), 4 / viewRef.current.zoom);
    // Inside a group the double-click reaches one member: edit its text, or just select it.
    if (id) {
      beginEdit(id);
      setSelection([id]);
    }
  };

  // ── Keyboard ───────────────────────────────────────────────────────────
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const target = e.target as HTMLElement;
    if (target.tagName === "TEXTAREA" || target.tagName === "INPUT" || target.tagName === "SELECT") return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key;

    if (mod && key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) doRedo();
      else doUndo();
      return;
    }
    if (mod && key.toLowerCase() === "y") {
      e.preventDefault();
      doRedo();
      return;
    }
    if (mod && key.toLowerCase() === "a" && present) {
      e.preventDefault();
      setSelection(present.order.slice());
      return;
    }
    if (mod && key.toLowerCase() === "g") {
      e.preventDefault();
      if (e.shiftKey) ungroupSelection();
      else groupSelection();
      return;
    }
    if (mod && !e.shiftKey && !e.altKey && (key.toLowerCase() === "c" || key.toLowerCase() === "x")) {
      e.preventDefault();
      copySelection(key.toLowerCase() === "x");
      return;
    }
    if (mod && !e.shiftKey && !e.altKey && key.toLowerCase() === "d") {
      e.preventDefault();
      duplicateSelection();
      return;
    }
    if (mod || e.altKey) return;

    if (key === "Escape") {
      if (confirmDiscard) setConfirmDiscard(false);
      else if (tool !== "select") setTool("select");
      else setSelection([]);
      return;
    }
    if (key === " " && target.tagName !== "BUTTON") {
      e.preventDefault();
      spaceRef.current = true;
      setSpaceDown(true);
      return;
    }
    if ((key === "Delete" || key === "Backspace") && selection.length > 0) {
      e.preventDefault();
      apply((c) => deleteElements(c, selection));
      setSelection([]);
      return;
    }
    if (key.startsWith("Arrow") && selection.length > 0) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
      const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
      apply((c) => moveElements(c, selection, dx, dy), `nudge:${selection.join()}`);
      return;
    }
    const next = TOOL_KEYS[key.toLowerCase()];
    if (next && !target.closest(".cv-confirm")) {
      e.preventDefault();
      setTool(next);
    }
  };

  /** Runs before the focus trap, so Tab on the canvas steps through elements instead of wrapping. */
  const onKeyDownCapture = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || e.ctrlKey || e.metaKey || e.altKey || !present) return;
    if ((e.target as Element) !== svgRef.current) return;
    // Past either end Tab leaves the canvas.
    const next = stepSelection(present.order, selection, e.shiftKey);
    if (next) {
      e.preventDefault();
      setSelection(next);
    }
  };

  const onKeyUp = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === " ") {
      spaceRef.current = false;
      setSpaceDown(false);
    }
  };

  // ── Panel actions ──────────────────────────────────────────────────────
  const panelActions: PanelActions = {
    style: (patch, key) => apply((c) => updateStyle(c, selection, patch), `style:${selection.join()}:${key}`),
    text: (patch, key) => apply((c) => updateText(c, selection, patch), `text:${selection.join()}:${key}`),
    arrows: (patch) => apply((c) => updateArrows(c, selection, patch)),
    routing: (routing) => apply((c) => setRouting(c, selection, routing)),
    resetRoute: () => apply((c) => resetWaypoints(c, selection)),
    rotate: (degrees, key) => apply((c) => setRotation(c, selection, degrees), `rotate:${selection.join()}:${key}`),
    size: (w, h, key) =>
      apply((c) => {
        const el = c.elements[selection[0]];
        return el && el.type !== "connector" ? setBox(c, selection[0], { x: el.x, y: el.y, w, h }) : c;
      }, `size:${selection.join()}:${key}`),
    // These buttons turn off once they have done their job, which would drop the keyboard focus.
    group: () => {
      rootRef.current?.focus({ preventScroll: true });
      groupSelection();
    },
    ungroup: () => {
      rootRef.current?.focus({ preventScroll: true });
      ungroupSelection();
    },
    front: () => apply((c) => bringToFront(c, selection)),
    back: () => apply((c) => sendToBack(c, selection)),
    remove: () => {
      apply((c) => deleteElements(c, selection));
      setSelection([]);
    },
  };

  // ── Save and close ─────────────────────────────────────────────────────
  const dirty = !!hist && hist.present !== initialRef.current;

  const done = async () => {
    if (!hist) return;
    if (editingRef.current) finishEdit(true);
    const final = histRef.current!.present;
    if (final === initialRef.current) {
      onClose(false);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const uris = await collectImageUris(final, sessionId);
      const svg = renderCanvasSvg(final, { resolveImage: (id) => uris.get(id) });
      await putCanvas(sessionId, final, svg);
      markDirty();
      onClose(true);
    } catch (e) {
      setError(t("canvas.saveFailed", { detail: describeError(e, t) }));
      setSaving(false);
    }
  };

  const cancel = () => {
    if (dirty) setConfirmDiscard(true);
    else onClose(false);
  };

  // ── Rendering ──────────────────────────────────────────────────────────
  const displayCanvas = useMemo(() => {
    if (!canvas) return null;
    return editing ? updateText(canvas, [editing.id], { value: "" }) : canvas;
  }, [canvas, editing]);

  const nodes = useMemo(
    () => (displayCanvas ? canvasNodes(displayCanvas, (id) => assetUrl(sessionId, id)) : []),
    [displayCanvas, sessionId],
  );

  const selectedElements = canvas ? selection.map((id) => canvas.elements[id]).filter(Boolean) : [];
  const z = view.zoom;
  const single = selection.length === 1 && canvas ? canvas.elements[selection[0]] : undefined;
  const selectionRect = canvas
    ? unionRects(selectedElements.map((el) => elementBounds(canvas, el)))
    : null;

  const singleBox = single && single.type !== "connector" ? boxOf(single) : null;
  const rotateAt: Point = singleBox ? rotationHandle(singleBox, ROTATE_DISTANCE / z) : [0, 0];

  const hoverEl = hover && canvas ? canvas.elements[hover.elementId] : undefined;
  const hoverBox = hoverEl ? boxOf(hoverEl) : null;
  const hoverAnchors = hoverBox ? connectionPoints(hoverBox) : null;
  // Bend handles: one per segment of a selected elbow connector, skipping very short ones.
  const segmentHandles =
    canvas && single?.type === "connector" && single.routing === "orthogonal" && !editing
      ? (() => {
          const pts = connectorPoints(canvas, single);
          return segmentMidpoints(pts).filter((m) => {
            const a = pts[m.index];
            const b = pts[m.index + 1];
            return (Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1])) * z >= 14;
          });
        })()
      : [];

  const editingEl = editing && canvas ? canvas.elements[editing.id] : undefined;
  const editBox =
    editing && editingEl && (editingEl.type === "shape" || editingEl.type === "text") ? editingEl : null;

  const activeTool = TOOLS.find((entry) => entry.tool === tool);
  const toolAnnouncement = activeTool
    ? t("canvas.announceTool", { tool: t(activeTool.label) })
    : t("canvas.announceDraw");
  const announcement = editing
    ? ""
    : tool !== "select"
      ? toolAnnouncement
      : selection.length > 1
        ? t("canvas.announceMany", { count: selection.length })
        : single
          ? t(
              single.type === "connector"
                ? "canvas.announceLine"
                : single.type === "shape"
                  ? "canvas.announceShape"
                  : single.type === "text"
                    ? "canvas.announceText"
                    : "canvas.announceImage",
            )
          : "";
  const cursor = spaceDown ? "grab" : tool !== "select" ? "crosshair" : "default";

  return createPortal(
    <div
      ref={rootRef}
      className="cv"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-title"
      tabIndex={-1}
      onKeyDownCapture={onKeyDownCapture}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onPaste={onPaste}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <header className="cv-bar" inert={confirmDiscard}>
        <button ref={cancelRef} type="button" className="cv-btn" onClick={cancel}>
          {t("canvas.cancel")}
        </button>
        <h1 id="cv-title" className="cv-bar__title">
          {t("canvas.title")}
        </h1>
        <div className="cv-bar__group" role="group" aria-label={t("canvas.history")}>
          <button type="button" className="cv-icon" aria-label={t("canvas.undo")} title={t("canvas.undoTitle")} disabled={!hist || hist.past.length === 0} onClick={doUndo}>
            <UndoIcon />
          </button>
          <button type="button" className="cv-icon" aria-label={t("canvas.redo")} title={t("canvas.redoTitle")} disabled={!hist || hist.future.length === 0} onClick={doRedo}>
            <RedoIcon />
          </button>
        </div>
        <div className="cv-bar__group" role="group" aria-label={t("canvas.zoom")}>
          <button type="button" className="cv-icon" aria-label={t("canvas.zoomOut")} title={t("canvas.zoomOut")} onClick={() => zoomAt(1 / 1.25, stage.w / 2, stage.h / 2)}>
            <ZoomOutIcon />
          </button>
          <span className="cv-bar__zoom" title={t("canvas.zoomLevel")}>
            {Math.round(z * 100)}%
          </span>
          <button type="button" className="cv-icon" aria-label={t("canvas.zoomIn")} title={t("canvas.zoomIn")} onClick={() => zoomAt(1.25, stage.w / 2, stage.h / 2)}>
            <ZoomInIcon />
          </button>
          <button type="button" className="cv-icon" aria-label={t("canvas.fit")} title={t("canvas.fit")} onClick={() => present && fitTo(present)}>
            <FitIcon />
          </button>
        </div>
        <div className="cv-bar__group" role="group" aria-label={t("canvas.snapping")}>
          <button
            type="button"
            className="cv-icon"
            aria-label={t("canvas.snapGrid")}
            aria-pressed={gridSnap}
            title={gridSnap ? t("canvas.snapGridOn") : t("canvas.snapGridOff")}
            onClick={toggleGridSnap}
          >
            <GridSnapIcon />
          </button>
        </div>
        <span className="cv-bar__spacer" />
        {error && (
          <span className="cv-bar__error" role="alert">
            {error}
          </span>
        )}
        <button type="button" className="cv-btn cv-btn--primary" onClick={done} disabled={status !== "ready" || saving}>
          {saving ? t("canvas.saving") : t("canvas.done")}
        </button>
      </header>

      <div
        className={`cv-body${libraryOpen ? " cv-body--library" : ""}${selection.length === 0 ? " cv-body--idle" : ""}`}
        inert={confirmDiscard}
      >
        <nav className="cv-rail" aria-label={t("canvas.tools")}>
          {TOOLS.map((entry) => (
            <button
              key={entry.tool}
              type="button"
              className="cv-icon cv-icon--tool"
              aria-label={t(entry.label)}
              aria-pressed={tool === entry.tool}
              title={`${t(entry.label)} (${entry.key})`}
              onClick={() => setTool(entry.tool)}
            >
              {entry.icon}
            </button>
          ))}
          <span className="cv-rail__sep" role="separator" />
          <button
            type="button"
            className="cv-icon cv-icon--tool"
            aria-label={t("canvas.libraries")}
            aria-pressed={libraryOpen}
            title={t("canvas.libraries")}
            onClick={() => setLibraryOpen((o) => !o)}
          >
            <LibraryIcon />
          </button>
          <button
            type="button"
            className="cv-icon cv-icon--tool"
            aria-label={t("canvas.image")}
            title={t("canvas.insertImage")}
            onClick={() => fileRef.current?.click()}
          >
            <ImageIcon />
          </button>
          <input
            ref={fileRef}
            type="file"
            hidden
            tabIndex={-1}
            aria-label={t("canvas.chooseImage")}
            accept={IMAGE_TYPES.join(",")}
            data-testid="cv-file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file && isImageType(file.type)) void insertImage(file);
              else if (file) setError(t("canvas.imageTypeError"));
            }}
          />
        </nav>

        {libraryOpen && <ShapeLibrary onPlace={placeShape} isOverStage={isOverStage} />}

        <div className="cv-stage" ref={stageRef} style={{ cursor }}>
          {tool === "line" && status === "ready" && <p className="cv-stage__tip">{t("canvas.lineToolTip")}</p>}
          {status === "loading" && <p className="cv-stage__msg">{t("canvas.loading")}</p>}
          {status === "error" && <p className="cv-stage__msg">{error}</p>}
          {displayCanvas && (
            <svg
              ref={svgRef}
              className="cv-svg"
              data-theme="light"
              role="group"
              aria-label={t("canvas.canvasLabel")}
              aria-describedby="cv-canvas-hint"
              tabIndex={0}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              onDoubleClick={onDoubleClick}
            >
              <defs>
                <pattern id="cv-grid" width={24 * z} height={24 * z} x={view.x - 12 * z} y={view.y - 12 * z} patternUnits="userSpaceOnUse">
                  <circle cx={12 * z} cy={12 * z} r={1} style={{ fill: "var(--line-strong)" }} />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={displayCanvas.background || "#ffffff"} />
              {z >= 0.4 && <rect width="100%" height="100%" fill="url(#cv-grid)" />}
              <g transform={`translate(${view.x} ${view.y}) scale(${z})`}>
                <SvgTree nodes={nodes} />
                <g className="cv-overlay">
                  {selectedElements.map((el, i) =>
                    el.type === "connector" ? (
                      <polyline
                        key={selection[i]}
                        className="cv-selected-line"
                        points={connectorPoints(canvas!, el).map((p) => p.join(",")).join(" ")}
                        strokeWidth={(el.style?.strokeWidth ?? 2) + 6 / z}
                      />
                    ) : null,
                  )}
                  {selection.length > 1 && !editing &&
                    selectedElements.map((el, i) => {
                      const b = el.type === "connector" ? null : boxOf(el);
                      return b ? (
                        <rect
                          key={`m-${selection[i]}`}
                          className="cv-selection cv-selection--member"
                          x={b.x}
                          y={b.y}
                          width={b.w}
                          height={b.h}
                          strokeWidth={1 / z}
                          transform={b.rotation ? `rotate(${b.rotation} ${b.x + b.w / 2} ${b.y + b.h / 2})` : undefined}
                        />
                      ) : null;
                    })}
                  {selectionRect && selection.length > 0 && single?.type !== "connector" && !editing && (
                    singleBox ? (
                      <rect
                        className="cv-selection"
                        x={singleBox.x}
                        y={singleBox.y}
                        width={singleBox.w}
                        height={singleBox.h}
                        strokeWidth={1.5 / z}
                        transform={singleBox.rotation ? `rotate(${singleBox.rotation} ${singleBox.x + singleBox.w / 2} ${singleBox.y + singleBox.h / 2})` : undefined}
                      />
                    ) : (
                      <rect
                        className="cv-selection"
                        x={selectionRect.x}
                        y={selectionRect.y}
                        width={selectionRect.w}
                        height={selectionRect.h}
                        strokeWidth={1.5 / z}
                      />
                    )
                  )}
                  {singleBox && !editing && tool === "select" && (
                    <>
                      {(Object.entries(rotatedHandlePoints(singleBox)) as [Handle, Point][]).map(([h, pt]) => (
                        <rect
                          key={h}
                          className="cv-handle"
                          data-handle={h}
                          x={pt[0] - 4 / z}
                          y={pt[1] - 4 / z}
                          width={8 / z}
                          height={8 / z}
                          strokeWidth={1.5 / z}
                          style={{ cursor: handleCursor(h, singleBox.rotation) }}
                          onPointerDown={(e) => startResize(e, h, selection[0])}
                        />
                      ))}
                      <line
                        className="cv-rotate__stem"
                        x1={rotatedHandlePoints(singleBox).n[0]}
                        y1={rotatedHandlePoints(singleBox).n[1]}
                        x2={rotateAt[0]}
                        y2={rotateAt[1]}
                        strokeWidth={1.25 / z}
                      />
                      <circle
                        className="cv-handle cv-handle--rotate"
                        data-handle="rotate"
                        cx={rotateAt[0]}
                        cy={rotateAt[1]}
                        r={5.5 / z}
                        strokeWidth={1.5 / z}
                        style={{ cursor: "grab" }}
                        onPointerDown={(e) => startRotate(e, selection[0])}
                      />
                    </>
                  )}
                  {guides.map((g, i) => (
                    <line
                      key={`guide-${i}`}
                      className="cv-guide"
                      data-guide={g.axis}
                      x1={g.axis === "x" ? g.pos : g.from - 8 / z}
                      x2={g.axis === "x" ? g.pos : g.to + 8 / z}
                      y1={g.axis === "x" ? g.from - 8 / z : g.pos}
                      y2={g.axis === "x" ? g.to + 8 / z : g.pos}
                      strokeWidth={1 / z}
                      strokeDasharray={`${4 / z} ${3 / z}`}
                    />
                  ))}
                  {hoverBox && hoverAnchors && (
                    <g className="cv-connect" data-testid="cv-connect">
                      <rect
                        className="cv-connect__shape"
                        x={hoverBox.x}
                        y={hoverBox.y}
                        width={hoverBox.w}
                        height={hoverBox.h}
                        strokeWidth={(hover!.anchor === "auto" ? 2 : 1.25) / z}
                        strokeDasharray={`${5 / z} ${4 / z}`}
                        transform={hoverBox.rotation ? `rotate(${hoverBox.rotation} ${hoverBox.x + hoverBox.w / 2} ${hoverBox.y + hoverBox.h / 2})` : undefined}
                      />
                      {hoverAnchors.map((a) => (
                        <circle
                          key={a.anchor}
                          className={hover!.anchor === a.anchor ? "cv-connect__dot cv-connect__dot--on" : "cv-connect__dot"}
                          data-anchor={a.anchor}
                          cx={a.point[0]}
                          cy={a.point[1]}
                          r={(hover!.anchor === a.anchor ? 6 : 4.5) / z}
                          strokeWidth={1.5 / z}
                        />
                      ))}
                    </g>
                  )}
                  {segmentHandles.map((m) => (
                    <rect
                      key={`seg-${m.index}`}
                      className="cv-handle cv-handle--seg"
                      data-segment={m.index}
                      x={m.point[0] - (m.horizontal ? 7 : 3.5) / z}
                      y={m.point[1] - (m.horizontal ? 3.5 : 7) / z}
                      width={(m.horizontal ? 14 : 7) / z}
                      height={(m.horizontal ? 7 : 14) / z}
                      rx={2 / z}
                      strokeWidth={1.25 / z}
                      style={{ cursor: m.horizontal ? "row-resize" : "col-resize" }}
                      onPointerDown={(e) => startSegment(e, m.index, selection[0])}
                    />
                  ))}
                  {single && single.type === "connector" &&
                    (["from", "to"] as const).map((which) => {
                      const pts = connectorPoints(canvas!, single);
                      const pt = which === "from" ? pts[0] : pts[pts.length - 1];
                      return (
                        <circle
                          key={which}
                          className="cv-handle cv-handle--end"
                          data-endpoint={which}
                          cx={pt[0]}
                          cy={pt[1]}
                          r={5 / z}
                          strokeWidth={1.5 / z}
                          style={{ cursor: "move" }}
                          onPointerDown={(e) => startEndpoint(e, which, selection[0])}
                        />
                      );
                    })}
                  {marquee && (
                    <rect
                      className="cv-marquee"
                      x={marquee.x}
                      y={marquee.y}
                      width={marquee.w}
                      height={marquee.h}
                      strokeWidth={1 / z}
                    />
                  )}
                </g>
              </g>
            </svg>
          )}
          <p id="cv-canvas-hint" className="cv-sr">
            {t("canvas.canvasHint")}
          </p>
          {editing && editBox && (
            <textarea
              ref={editRef}
              className="cv-edit"
              data-theme="light"
              aria-label={t("canvas.elementText")}
              name="element-text"
              autoComplete="off"
              value={editing.value}
              spellCheck={false}
              onChange={(e) => setEditing({ ...editing, value: e.target.value })}
              onBlur={() => finishEdit(true)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") {
                  e.preventDefault();
                  finishEdit(false);
                } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  finishEdit(true);
                }
              }}
              style={editStyle(editBox, editing.value, view)}
            />
          )}
        </div>

        {canvas && <PropertiesPanel canvas={canvas} selection={selection} actions={panelActions} />}
      </div>

      <div className="cv-sr" role="status" aria-live="polite">
        {announcement}
      </div>

      {confirmDiscard && (
        <div className="cv-scrim">
          <div className="cv-confirm" role="alertdialog" aria-modal="true" aria-labelledby="cv-confirm-title" aria-describedby="cv-confirm-desc">
            <h2 id="cv-confirm-title">{t("canvas.discardTitle")}</h2>
            <p id="cv-confirm-desc">{t("canvas.discardBody")}</p>
            <div className="cv-confirm__actions">
              <button type="button" className="cv-btn" autoFocus onClick={() => setConfirmDiscard(false)}>
                {t("canvas.keepEditing")}
              </button>
              <button type="button" className="cv-btn cv-btn--danger" onClick={() => onClose(false)}>
                {t("canvas.discard")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

function editStyle(
  el: { x: number; y: number; w: number; h: number; rotation?: number; text?: { fontSize: number; align: string }; type: string },
  value: string,
  view: View,
): CSSProperties {
  const fontSize = (el.text?.fontSize ?? 16) * view.zoom;
  const lineHeight = fontSize * 1.25;
  const lines = value.split("\n").length;
  const pad = (el.type === "text" ? 2 : 8) * view.zoom;
  const boxH = el.h * view.zoom;
  const padTop = el.type === "text" ? pad : Math.max(pad / 2, (boxH - lines * lineHeight) / 2);
  return {
    left: el.x * view.zoom + view.x,
    top: el.y * view.zoom + view.y,
    width: el.w * view.zoom,
    height: boxH,
    fontSize,
    lineHeight: `${lineHeight}px`,
    textAlign: (el.text?.align ?? "center") as CSSProperties["textAlign"],
    padding: `${padTop}px ${pad}px 0`,
    fontFamily: FONT_FAMILY,
    ...(el.rotation ? { transform: `rotate(${el.rotation}deg)`, transformOrigin: "center" } : {}),
  };
}
