// Pure geometry for the canvas: bounds, hit-testing, connector ends, resizing.
// The editor and the preview renderer both build on these functions.

import type { Canvas, CanvasElement, ConnectorEnd, ConnectorElement } from "../format/types";
import { isKnownShape as registryHas, shapeHit } from "./shapes";

export type Point = [number, number];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

/** Shapes in the registry. Any other key is drawn as a placeholder. */
export function isKnownShape(key: string): boolean {
  return registryHas(key);
}

export type Side = "top" | "right" | "bottom" | "left";
export type Anchor = Side | "auto";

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

/** Degrees folded into [0, 360). */
export function normalizeAngle(degrees: number): number {
  if (!Number.isFinite(degrees)) return 0;
  const a = degrees % 360;
  return a < 0 ? a + 360 : a;
}

export const ROTATION_STEP = 15;

/** The rotation that makes the box's top face the pointer; 0 when it is straight above the center. */
export function rotationFromPointer(center: Point, pointer: Point, snap: boolean): number {
  const deg = (Math.atan2(pointer[0] - center[0], -(pointer[1] - center[1])) * 180) / Math.PI;
  const angle = snap ? Math.round(deg / ROTATION_STEP) * ROTATION_STEP : deg;
  return normalizeAngle(angle) % 360 || 0;
}

/** Where the rotation handle sits: `distance` above the top middle, turned with the box. */
export function rotationHandle(box: Rect & { rotation?: number }, distance: number): Point {
  return rotatePoint([box.x + box.w / 2, box.y - distance], rectCenter(box), box.rotation ?? 0);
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

/** The eight resize handles of a box, turned with it. */
export function rotatedHandlePoints(box: Rect & { rotation?: number }): Record<Handle, Point> {
  const pts = handlePoints(box);
  const c = rectCenter(box);
  for (const h of Object.keys(pts) as Handle[]) pts[h] = rotatePoint(pts[h], c, box.rotation ?? 0);
  return pts;
}

const OPPOSITE: Record<Handle, Handle> = { nw: "se", n: "s", ne: "sw", e: "w", se: "nw", s: "n", sw: "ne", w: "e" };

/**
 * Resizes a rotated box by dragging `handle` by a world-space delta. The change is
 * measured along the box's own axes and the opposite corner (or edge) stays where it is.
 */
export function resizeRotated(box: Rect & { rotation?: number }, handle: Handle, dx: number, dy: number, min = 1): Rect {
  const rotation = box.rotation ?? 0;
  if (!rotation) return resizeRect(box, handle, dx, dy, min);
  const rect: Rect = { x: box.x, y: box.y, w: box.w, h: box.h };
  const [ldx, ldy] = rotatePoint([dx, dy], [0, 0], -rotation);
  const next = resizeRect(rect, handle, ldx, ldy, min);
  const fixedLocal = handlePoints(rect)[OPPOSITE[handle]];
  const fixedWorld = rotatePoint(fixedLocal, rectCenter(rect), rotation);
  // The same local point of the new rect, turned around the new center, must land on fixedWorld.
  const moved = rotatePoint(fixedLocal, rectCenter(next), rotation);
  return { ...next, x: next.x + fixedWorld[0] - moved[0], y: next.y + fixedWorld[1] - moved[1] };
}

const SIDES: Side[] = ["top", "right", "bottom", "left"];
const SIDE_NORMALS: Record<Side, Point> = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };

type RotBox = Rect & { rotation?: number };

/** The point of one side's midpoint, turned with the element. */
export function anchorPoint(box: RotBox, side: Side): Point {
  const c = rectCenter(box);
  let p: Point;
  switch (side) {
    case "top":
      p = [c[0], box.y];
      break;
    case "right":
      p = [box.x + box.w, c[1]];
      break;
    case "bottom":
      p = [c[0], box.y + box.h];
      break;
    default:
      p = [box.x, c[1]];
  }
  return rotatePoint(p, c, box.rotation ?? 0);
}

/** The four connection points of an element. */
export function connectionPoints(box: RotBox): { anchor: Side; point: Point }[] {
  return SIDES.map((anchor) => ({ anchor, point: anchorPoint(box, anchor) }));
}

/** The direction a side faces on screen, snapped to an axis. */
function sideNormal(box: RotBox, side: Side): Point {
  const n = rotatePoint(SIDE_NORMALS[side], [0, 0], box.rotation ?? 0);
  return Math.abs(n[0]) >= Math.abs(n[1]) ? [Math.sign(n[0]), 0] : [0, Math.sign(n[1])];
}

/** The side that faces a point: what `auto` resolves to. */
export function facingAnchor(box: RotBox, toward: Point): Side {
  const c = rectCenter(box);
  const d: Point = [toward[0] - c[0], toward[1] - c[1]];
  let best: Side = "right";
  let bestScore = -Infinity;
  for (const side of SIDES) {
    const n = rotatePoint(SIDE_NORMALS[side], [0, 0], box.rotation ?? 0);
    const score = n[0] * d[0] + n[1] * d[1];
    if (score > bestScore + 1e-9) {
      best = side;
      bestScore = score;
    }
  }
  return best;
}

/** Where a connector end sits, which way it leaves, and the shape it is attached to. */
export interface EndInfo {
  point: Point;
  /** Unit axis vector pointing out of the attached side; null for free ends. */
  normal: Point | null;
  /** Bounds of the attached element; null for free ends. */
  box: Rect | null;
}

function endInfo(canvas: Canvas, end: ConnectorEnd, toward: Point): EndInfo {
  if ("point" in end) return { point: end.point, normal: null, box: null };
  const target = canvas.elements[end.elementId];
  const box = target ? boxOf(target) : null;
  if (!target || !box) return { point: [0, 0], normal: null, box: null };
  const side = end.anchor === "auto" || !SIDES.includes(end.anchor) ? facingAnchor(box, toward) : end.anchor;
  return { point: anchorPoint(box, side), normal: sideNormal(box, side), box: elementBounds(canvas, target) };
}

/** What an end points at when the other end needs to face it. */
function referencePoint(canvas: Canvas, end: ConnectorEnd): Point {
  if ("point" in end) return end.point;
  const box = canvas.elements[end.elementId] ? boxOf(canvas.elements[end.elementId]) : null;
  return box ? rectCenter(box) : [0, 0];
}

/** Both ends of a connector, resolved. `auto` faces the first waypoint or the other end. */
export function connectorEnds(canvas: Canvas, el: ConnectorElement): { from: EndInfo; to: EndInfo } {
  const wps = el.waypoints ?? [];
  const fromToward = wps.length ? wps[0] : referencePoint(canvas, el.to);
  const toToward = wps.length ? wps[wps.length - 1] : referencePoint(canvas, el.from);
  return { from: endInfo(canvas, el.from, fromToward), to: endInfo(canvas, el.to, toToward) };
}

/** A single end as a point. Without `toward`, `auto` is the element's center. */
export function resolveEnd(canvas: Canvas, end: ConnectorEnd, toward?: Point): Point {
  if ("point" in end) return end.point;
  const target = canvas.elements[end.elementId];
  const box = target ? boxOf(target) : null;
  if (!box) return [0, 0];
  if (end.anchor === "auto" || !SIDES.includes(end.anchor)) {
    return toward ? anchorPoint(box, facingAnchor(box, toward)) : rectCenter(box);
  }
  return anchorPoint(box, end.anchor);
}

// ── Routing ─────────────────────────────────────────────────────────────

const GAP = 24;
const EPS = 0.5;
const axisAligned = (a: Point, b: Point) => Math.abs(a[0] - b[0]) < EPS || Math.abs(a[1] - b[1]) < EPS;
const dirOf = (a: Point, b: Point): Point => [
  Math.abs(b[0] - a[0]) < EPS ? 0 : Math.sign(b[0] - a[0]),
  Math.abs(b[1] - a[1]) < EPS ? 0 : Math.sign(b[1] - a[1]),
];

/** Drops repeated points and points in the middle of a straight run. */
function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && Math.abs(last[0] - p[0]) < EPS && Math.abs(last[1] - p[1]) < EPS) continue;
    out.push(p);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 1; i < out.length - 1; i++) {
      const d1 = dirOf(out[i - 1], out[i]);
      const d2 = dirOf(out[i], out[i + 1]);
      if (d1[0] === d2[0] && d1[1] === d2[1]) {
        out.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return out;
}

function segmentCrossesRect(a: Point, b: Point, r: Rect): boolean {
  const x1 = Math.min(a[0], b[0]);
  const x2 = Math.max(a[0], b[0]);
  const y1 = Math.min(a[1], b[1]);
  const y2 = Math.max(a[1], b[1]);
  return x2 > r.x + 1 && x1 < r.x + r.w - 1 && y2 > r.y + 1 && y1 < r.y + r.h - 1;
}

function routeCost(pts: Point[], from: EndInfo, to: EndInfo): number {
  let cost = 0;
  let length = 0;
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    length += Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
    if (!axisAligned(a, b)) cost += 5000;
    if (i > 0) {
      const d0 = dirOf(pts[i - 1], a);
      const d1 = dirOf(a, b);
      if (d0[0] * d1[0] + d0[1] * d1[1] < 0) cost += 2000; // doubling back
    }
    if (from.box && i > 0 && segmentCrossesRect(a, b, from.box)) cost += 500;
    if (to.box && i < n - 1 && segmentCrossesRect(a, b, to.box)) cost += 500;
  }
  if (from.normal) {
    const d = dirOf(pts[0], pts[1]);
    if (d[0] !== from.normal[0] || d[1] !== from.normal[1]) cost += 1000;
  }
  if (to.normal) {
    const d = dirOf(pts[n - 1], pts[n]);
    if (d[0] !== -to.normal[0] || d[1] !== -to.normal[1]) cost += 1000;
  }
  return cost + length + (n - 1) * 30;
}

/** An elbow route that leaves and enters attached sides head-on and steers around the shapes. */
export function routeOrthogonal(from: EndInfo, to: EndInfo): Point[] {
  const p = from.point;
  const q = to.point;
  const a: Point = from.normal ? [p[0] + from.normal[0] * GAP, p[1] + from.normal[1] * GAP] : p;
  const b: Point = to.normal ? [q[0] + to.normal[0] * GAP, q[1] + to.normal[1] * GAP] : q;
  const rects = [from.box, to.box].filter((r): r is Rect => !!r);
  const xsAll = [p[0], q[0], a[0], b[0], ...rects.flatMap((r) => [r.x, r.x + r.w])];
  const ysAll = [p[1], q[1], a[1], b[1], ...rects.flatMap((r) => [r.y, r.y + r.h])];
  const xs = [a[0], b[0], (a[0] + b[0]) / 2, (p[0] + q[0]) / 2, Math.min(...xsAll) - GAP, Math.max(...xsAll) + GAP];
  const ys = [a[1], b[1], (a[1] + b[1]) / 2, (p[1] + q[1]) / 2, Math.min(...ysAll) - GAP, Math.max(...ysAll) + GAP];

  const candidates: Point[][] = [
    [p, q],
    [p, [q[0], p[1]], q],
    [p, [p[0], q[1]], q],
    [p, a, b, q],
    [p, a, [a[0], b[1]], b, q],
    [p, a, [b[0], a[1]], b, q],
  ];
  for (const x of xs) {
    candidates.push([p, [x, p[1]], [x, q[1]], q], [p, a, [x, a[1]], [x, b[1]], b, q]);
  }
  for (const y of ys) {
    candidates.push([p, [p[0], y], [q[0], y], q], [p, a, [a[0], y], [b[0], y], b, q]);
  }

  let best: Point[] | null = null;
  let bestCost = Infinity;
  for (const raw of candidates) {
    const pts = simplify(raw);
    if (pts.length < 2) continue;
    const cost = routeCost(pts, from, to);
    if (cost < bestCost) {
      best = pts;
      bestCost = cost;
    }
  }
  return best ?? [p, q];
}

/** Removes the tip of a route that runs out and straight back, such as a bend left behind by a moved shape. */
function dropSpurs(points: Point[]): Point[] {
  const out = [...points];
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 1; i < out.length - 1; i++) {
      const d1 = dirOf(out[i - 1], out[i]);
      const d2 = dirOf(out[i], out[i + 1]);
      if (d1[0] * d2[0] + d1[1] * d2[1] < 0 && (d1[0] === 0 ? d2[0] === 0 : d2[1] === 0)) {
        out.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return out;
}

/** Makes a hand-placed route axis-aligned by adding the corners it is missing. */
function squareRoute(from: EndInfo, to: EndInfo, waypoints: Point[]): Point[] {
  const pts: Point[] = [from.point, ...waypoints, to.point];
  const out: Point[] = [pts[0]];
  let horizontal = from.normal ? from.normal[0] !== 0 : Math.abs(pts[1][0] - pts[0][0]) >= Math.abs(pts[1][1] - pts[0][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = out[out.length - 1];
    const b = pts[i + 1];
    if (!axisAligned(a, b)) {
      const last = i === pts.length - 2;
      const arriveHorizontal = last && to.normal ? to.normal[0] !== 0 : null;
      // Arriving horizontally means the final leg is horizontal, so the corner shares b's row.
      const corner: Point =
        arriveHorizontal !== null
          ? arriveHorizontal
            ? [a[0], b[1]]
            : [b[0], a[1]]
          : horizontal
            ? [b[0], a[1]]
            : [a[0], b[1]];
      out.push(corner);
    }
    out.push(b);
    const prev = out[out.length - 2];
    if (prev && !(Math.abs(prev[0] - b[0]) < EPS && Math.abs(prev[1] - b[1]) < EPS)) {
      horizontal = Math.abs(b[1] - prev[1]) < EPS;
    }
  }
  return simplify(dropSpurs(simplify(out)));
}

/** From end, any bends, to end: the single geometry for drawing, bounds and hit-testing. */
export function connectorPoints(canvas: Canvas, el: ConnectorElement): Point[] {
  const { from, to } = connectorEnds(canvas, el);
  const wps = el.waypoints ?? [];
  if (el.routing === "orthogonal") {
    return wps.length > 0 ? squareRoute(from, to, wps) : routeOrthogonal(from, to);
  }
  return [from.point, ...wps, to.point];
}

const perpOf = (a: Point, b: Point): Point => (Math.abs(a[1] - b[1]) < EPS ? [0, 1] : [1, 0]);

/**
 * Moves one segment of an orthogonal route sideways by `delta`. When the segment
 * touches an end, a short jog keeps that end leaving head-on. Returns the full route.
 */
export function dragSegment(points: Point[], index: number, delta: number): Point[] {
  const n = points.length - 1;
  if (index < 0 || index >= n || delta === 0) return points.map((p) => [...p] as Point);
  const a = points[index];
  const b = points[index + 1];
  const perp = perpOf(a, b);
  const shift = (p: Point): Point => [p[0] + perp[0] * delta, p[1] + perp[1] * delta];
  const dir = dirOf(a, b);
  const stub = Math.min(20, (Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1])) / 2);
  const along = (p: Point, k: number): Point => [p[0] + dir[0] * k, p[1] + dir[1] * k];

  const head = points.slice(0, index);
  const tail = points.slice(index + 2);
  const first = index === 0;
  const last = index === n - 1;
  if (!first && !last) return [...head, shift(a), shift(b), ...tail];
  if (first && last) {
    const a1 = along(a, stub);
    const b1 = along(b, -stub);
    return [a, a1, shift(a1), shift(b1), b1, b];
  }
  if (first) {
    const a1 = along(a, stub);
    return [a, a1, shift(a1), shift(b), ...tail];
  }
  const b1 = along(b, -stub);
  return [...head, shift(a), shift(b1), b1, b];
}

/** Midpoints of each segment, where bend handles go. */
export function segmentMidpoints(points: Point[]): { index: number; point: Point; horizontal: boolean }[] {
  const out: { index: number; point: Point; horizontal: boolean }[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    out.push({ index: i, point: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], horizontal: Math.abs(a[1] - b[1]) < EPS });
  }
  return out;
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
  if (el.type === "shape" && el.shape !== "basic.rect") {
    const onOutline = shapeHit(el.shape, box.w, box.h, [local[0] - box.x, local[1] - box.y], tol);
    if (onOutline !== null) return onOutline;
  }
  return dx <= hw && dy <= hh;
}

/** What a connector end can attach to under the cursor: the element and the nearest side, or `auto`. */
export function connectionTarget(
  canvas: Canvas,
  p: Point,
  tolerance: number,
  exclude: string[] = [],
): { elementId: string; anchor: Anchor } | null {
  for (let i = canvas.order.length - 1; i >= 0; i--) {
    const id = canvas.order[i];
    const el = canvas.elements[id];
    if (!el || el.type === "connector" || exclude.includes(id)) continue;
    if (!hitsElement(canvas, el, p, tolerance)) continue;
    let best: Anchor = "auto";
    let bestDist = tolerance;
    for (const c of connectionPoints(boxOf(el)!)) {
      const d = Math.hypot(c.point[0] - p[0], c.point[1] - p[1]);
      if (d <= bestDist) {
        best = c.anchor;
        bestDist = d;
      }
    }
    return { elementId: id, anchor: best };
  }
  return null;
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

/** Separating-axis test between a turned box and an upright rectangle. */
function rotatedBoxTouches(box: Rect & { rotation: number }, r: Rect): boolean {
  const c = rectCenter(box);
  const corners = (
    [
      [box.x, box.y],
      [box.x + box.w, box.y],
      [box.x + box.w, box.y + box.h],
      [box.x, box.y + box.h],
    ] as Point[]
  ).map((p) => rotatePoint(p, c, box.rotation));
  const other: Point[] = [
    [r.x, r.y],
    [r.x + r.w, r.y],
    [r.x + r.w, r.y + r.h],
    [r.x, r.y + r.h],
  ];
  const a = (box.rotation * Math.PI) / 180;
  const axes: Point[] = [
    [1, 0],
    [0, 1],
    [Math.cos(a), Math.sin(a)],
    [-Math.sin(a), Math.cos(a)],
  ];
  for (const [ax, ay] of axes) {
    const pa = corners.map((p) => p[0] * ax + p[1] * ay);
    const pb = other.map((p) => p[0] * ax + p[1] * ay);
    if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
  }
  return true;
}

/** Elements whose outline touches the marquee rectangle; a turned box counts by its turned shape. */
export function elementsInRect(canvas: Canvas, r: Rect): string[] {
  return canvas.order.filter((id) => {
    const el = canvas.elements[id];
    if (!el) return false;
    const box = boxOf(el);
    if (box && box.rotation) return rotatedBoxTouches(box, r);
    return intersects(elementBounds(canvas, el), r);
  });
}
