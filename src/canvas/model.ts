// Pure editing operations on a canvas, plus an undo/redo history.
// Every function returns a new canvas and spreads the objects it changes, so
// fields this version does not know about survive editing. When an operation
// changes nothing it returns the same canvas, which the history ignores.

import { ulid } from "ulid";

import type {
  ArrowHead,
  Canvas,
  CanvasElement,
  ConnectorElement,
  ShapeElement,
  Stroke,
  TextContent,
  TextElement,
} from "../format/types";
import { resolveEnd, type Point, type Rect } from "./geometry";

export const DEFAULT_FILL = "#e3eaf4";
export const DEFAULT_STROKE = "#2b4c7e";
export const LINE_STROKE = "#1c2430";

export function newCanvas(id: string): Canvas {
  return { version: 1, id, background: "#ffffff", elements: {}, order: [] };
}

export function newElementId(): string {
  return `el_${ulid()}`;
}

export function createShape(shape: string, rect: Rect): { id: string; element: ShapeElement } {
  return {
    id: newElementId(),
    element: {
      type: "shape",
      shape,
      ...rect,
      rotation: 0,
      style: { fill: DEFAULT_FILL, stroke: DEFAULT_STROKE, strokeWidth: 2 },
      text: { value: "", fontSize: 16, align: "center" },
    },
  };
}

export function createText(rect: Rect): { id: string; element: TextElement } {
  return {
    id: newElementId(),
    element: { type: "text", ...rect, rotation: 0, text: { value: "", fontSize: 18, align: "left" } },
  };
}

export function createConnector(from: Point, to: Point): { id: string; element: ConnectorElement } {
  return {
    id: newElementId(),
    element: {
      type: "connector",
      from: { point: from },
      to: { point: to },
      routing: "straight",
      waypoints: [],
      style: { stroke: LINE_STROKE, strokeWidth: 2 },
      startArrow: "none",
      endArrow: "arrow",
    },
  };
}

export function createImage(assetId: string, rect: Rect): { id: string; element: CanvasElement } {
  return { id: newElementId(), element: { type: "image", assetId, ...rect, rotation: 0 } };
}

function withElements(c: Canvas, changes: Record<string, CanvasElement>): Canvas {
  const ids = Object.keys(changes);
  if (ids.length === 0) return c;
  return { ...c, elements: { ...c.elements, ...changes } };
}

/** Applies `fn` to the listed elements; returns `c` itself when nothing changed. */
function mapElements(
  c: Canvas,
  ids: string[],
  fn: (el: CanvasElement) => CanvasElement,
): Canvas {
  const changes: Record<string, CanvasElement> = {};
  for (const id of ids) {
    const el = c.elements[id];
    if (!el) continue;
    const next = fn(el);
    if (next !== el) changes[id] = next;
  }
  return withElements(c, changes);
}

export function addElement(c: Canvas, id: string, el: CanvasElement): Canvas {
  return {
    ...c,
    elements: { ...c.elements, [id]: el },
    order: [...c.order.filter((x) => x !== id), id],
  };
}

export function moveElements(c: Canvas, ids: string[], dx: number, dy: number): Canvas {
  if (dx === 0 && dy === 0) return c;
  return mapElements(c, ids, (el) => {
    if (el.type !== "connector") return { ...el, x: el.x + dx, y: el.y + dy };
    return {
      ...el,
      from: "point" in el.from ? { ...el.from, point: [el.from.point[0] + dx, el.from.point[1] + dy] } : el.from,
      to: "point" in el.to ? { ...el.to, point: [el.to.point[0] + dx, el.to.point[1] + dy] } : el.to,
      waypoints: (el.waypoints ?? []).map((p): Point => [p[0] + dx, p[1] + dy]),
    };
  });
}

export function setBox(c: Canvas, id: string, rect: Rect): Canvas {
  return mapElements(c, [id], (el) => {
    if (el.type === "connector") return el;
    if (el.x === rect.x && el.y === rect.y && el.w === rect.w && el.h === rect.h) return el;
    return { ...el, ...rect };
  });
}

export function setConnectorEnd(c: Canvas, id: string, which: "from" | "to", point: Point): Canvas {
  return mapElements(c, [id], (el) =>
    el.type === "connector" ? { ...el, [which]: { point } } : el,
  );
}

export function deleteElements(c: Canvas, ids: string[]): Canvas {
  const doomed = new Set(ids.filter((id) => c.elements[id]));
  if (doomed.size === 0) return c;
  const elements: Record<string, CanvasElement> = {};
  for (const [id, el] of Object.entries(c.elements)) {
    if (doomed.has(id)) continue;
    if (el.type === "connector") {
      // Ends attached to a deleted element stay where they were drawn.
      const free = (end: ConnectorElement["from"]) =>
        "elementId" in end && doomed.has(end.elementId) ? { point: resolveEnd(c, end) } : end;
      const from = free(el.from);
      const to = free(el.to);
      elements[id] = from === el.from && to === el.to ? el : { ...el, from, to };
    } else {
      elements[id] = el;
    }
  }
  return { ...c, elements, order: c.order.filter((id) => !doomed.has(id)) };
}

export function bringToFront(c: Canvas, ids: string[]): Canvas {
  const set = new Set(ids);
  const rest = c.order.filter((id) => !set.has(id));
  const moved = c.order.filter((id) => set.has(id));
  const order = [...rest, ...moved];
  return order.every((id, i) => id === c.order[i]) ? c : { ...c, order };
}

export function sendToBack(c: Canvas, ids: string[]): Canvas {
  const set = new Set(ids);
  const rest = c.order.filter((id) => !set.has(id));
  const moved = c.order.filter((id) => set.has(id));
  const order = [...moved, ...rest];
  return order.every((id, i) => id === c.order[i]) ? c : { ...c, order };
}

export function updateStyle(
  c: Canvas,
  ids: string[],
  patch: Partial<Stroke & { fill: string }>,
): Canvas {
  return mapElements(c, ids, (el) => {
    if (el.type === "shape") return { ...el, style: { ...el.style, ...patch } };
    if (el.type === "connector") {
      const { fill: _ignored, ...strokePatch } = patch;
      if (Object.keys(strokePatch).length === 0) return el;
      return { ...el, style: { ...el.style, ...strokePatch } };
    }
    return el;
  });
}

export function updateText(c: Canvas, ids: string[], patch: Partial<TextContent>): Canvas {
  return mapElements(c, ids, (el) => {
    if (el.type !== "shape" && el.type !== "text") return el;
    const current: TextContent = el.text ?? { value: "", fontSize: 16, align: "center" };
    return { ...el, text: { ...current, ...patch } };
  });
}

export function updateArrows(
  c: Canvas,
  ids: string[],
  patch: { startArrow?: ArrowHead; endArrow?: ArrowHead },
): Canvas {
  return mapElements(c, ids, (el) => (el.type === "connector" ? { ...el, ...patch } : el));
}

// ── History ──────────────────────────────────────────────────────────────

export interface History {
  past: Canvas[];
  present: Canvas;
  future: Canvas[];
}

const HISTORY_LIMIT = 200;

export function createHistory(present: Canvas): History {
  return { past: [], present, future: [] };
}

export function pushHistory(h: History, next: Canvas): History {
  if (next === h.present) return h;
  return { past: [...h.past, h.present].slice(-HISTORY_LIMIT), present: next, future: [] };
}

export function undo(h: History): History {
  if (h.past.length === 0) return h;
  return {
    past: h.past.slice(0, -1),
    present: h.past[h.past.length - 1],
    future: [h.present, ...h.future],
  };
}

export function redo(h: History): History {
  if (h.future.length === 0) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}

/** Drops the latest change as if it never happened (no redo entry). */
export function discardLast(h: History): History {
  if (h.past.length === 0) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [] };
}
