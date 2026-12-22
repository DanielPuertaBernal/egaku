// Pure geometry for the canvas: bounds, hit-testing, connector ends, resizing.
// The editor and the preview renderer both build on these functions.

import type { Canvas, CanvasElement, ConnectorEnd, ConnectorElement } from "../format/types";

export type Point = [number, number];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

/** Shapes of the built-in `basic` library. Any other key is drawn as a placeholder. */
export const KNOWN_SHAPES = ["basic.rect", "basic.ellipse", "basic.diamond"] as const;

export function isKnownShape(key: string): boolean {
  return (KNOWN_SHAPES as readonly string[]).includes(key);
}

export function normalizeRect(a: Point, b: Point): Rect {
  return {
    x: Math.min(a[0], b[0]),
    y: Math.min(a[1], b[1]),
    w: Math.abs(a[0] - b[0]),
    h: Math.abs(a[1] - b[1]),
  };
}

export function rectCenter(r: Rect): Point {
  return [r.x + r.w / 2, r.y + r.h / 2];
}

export function rotatePoint(p: Point, center: Point, degrees: number): Point {
  if (!degrees) return p;
  const a = (degrees * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const dx = p[0] - center[0];
  const dy = p[1] - center[1];
  return [center[0] + dx * cos - dy * sin, center[1] + dx * sin + dy * cos];
}

/** The box of every element type except connectors. */
export function boxOf(el: CanvasElement): (Rect & { rotation: number }) | null {
  if (el.type === "connector") return null;
  return { x: el.x, y: el.y, w: el.w, h: el.h, rotation: el.rotation ?? 0 };
}

export function resizeRect(r: Rect, handle: Handle, dx: number, dy: number, min = 1): Rect {
  let x1 = r.x;
  let y1 = r.y;
  let x2 = r.x + r.w;
  let y2 = r.y + r.h;
  if (handle.includes("w")) x1 += dx;
  if (handle.includes("e")) x2 += dx;
  if (handle.includes("n")) y1 += dy;
  if (handle.includes("s")) y2 += dy;
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.max(Math.abs(x2 - x1), min),
    h: Math.max(Math.abs(y2 - y1), min),
  };
}

export function handlePoints(r: Rect): Record<Handle, Point> {
  const { x, y, w, h } = r;
  return {
    nw: [x, y],
    n: [x + w / 2, y],
    ne: [x + w, y],
    e: [x + w, y + h / 2],
    se: [x + w, y + h],
    s: [x + w / 2, y + h],
    sw: [x, y + h],
    w: [x, y + h / 2],
  };
}

export function resolveEnd(canvas: Canvas, end: ConnectorEnd): Point {
  if ("point" in end) return end.point;
  const target = canvas.elements[end.elementId];
  const box = target ? boxOf(target) : null;
  if (!box) return [0, 0];
  const c = rectCenter(box);
  let p: Point;
  switch (end.anchor) {
    case "top":
      p = [c[0], box.y];
      break;
    case "right":
      p = [box.x + box.w, c[1]];
      break;
    case "bottom":
      p = [c[0], box.y + box.h];
      break;
    case "left":
      p = [box.x, c[1]];
      break;
    default:
      p = c;
  }
  return rotatePoint(p, c, box.rotation);
}

/** From end, waypoints, to end. */
export function connectorPoints(canvas: Canvas, el: ConnectorElement): Point[] {
  return [resolveEnd(canvas, el.from), ...(el.waypoints ?? []), resolveEnd(canvas, el.to)];
}

function pointsRect(points: Point[]): Rect {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function elementBounds(canvas: Canvas, el: CanvasElement): Rect {
  if (el.type === "connector") return pointsRect(connectorPoints(canvas, el));
  const box = boxOf(el)!;
  if (!box.rotation) return { x: box.x, y: box.y, w: box.w, h: box.h };
  const c = rectCenter(box);
  const corners = (
    [
      [box.x, box.y],
      [box.x + box.w, box.y],
      [box.x + box.w, box.y + box.h],
      [box.x, box.y + box.h],
    ] as Point[]
  ).map((p) => rotatePoint(p, c, box.rotation));
  return pointsRect(corners);
}

export function unionRects(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null;
  const x1 = Math.min(...rects.map((r) => r.x));
  const y1 = Math.min(...rects.map((r) => r.y));
  const x2 = Math.max(...rects.map((r) => r.x + r.w));
  const y2 = Math.max(...rects.map((r) => r.y + r.h));
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export function canvasBounds(canvas: Canvas): Rect | null {
  const rects: Rect[] = [];
  for (const id of canvas.order) {
    const el = canvas.elements[id];
    if (el) rects.push(elementBounds(canvas, el));
  }
  return unionRects(rects);
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function hitsElement(canvas: Canvas, el: CanvasElement, p: Point, tol: number): boolean {
  if (el.type === "connector") {
    const pts = connectorPoints(canvas, el);
    const reach = tol + (el.style?.strokeWidth ?? 1) / 2;
    for (let i = 0; i < pts.length - 1; i++) {
      if (distanceToSegment(p, pts[i], pts[i + 1]) <= reach) return true;
    }
    return false;
  }
  const box = boxOf(el)!;
  const local = rotatePoint(p, rectCenter(box), -box.rotation);
  const [cx, cy] = rectCenter(box);
  const hw = box.w / 2 + tol;
  const hh = box.h / 2 + tol;
  const dx = Math.abs(local[0] - cx);
  const dy = Math.abs(local[1] - cy);
  if (el.type === "shape" && el.shape === "basic.ellipse") {
    return hw > 0 && hh > 0 && (dx / hw) ** 2 + (dy / hh) ** 2 <= 1;
  }
  if (el.type === "shape" && el.shape === "basic.diamond") {
    return hw > 0 && hh > 0 && dx / hw + dy / hh <= 1;
  }
  return dx <= hw && dy <= hh;
}

/** The topmost element under the point, or null. */
export function hitTest(canvas: Canvas, p: Point, tolerance = 4): string | null {
  for (let i = canvas.order.length - 1; i >= 0; i--) {
    const id = canvas.order[i];
    const el = canvas.elements[id];
    if (el && hitsElement(canvas, el, p, tolerance)) return id;
  }
  return null;
}

function intersects(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}

/** Elements whose bounds touch the marquee rectangle. */
export function elementsInRect(canvas: Canvas, r: Rect): string[] {
  return canvas.order.filter((id) => {
    const el = canvas.elements[id];
    return el ? intersects(elementBounds(canvas, el), r) : false;
  });
}
