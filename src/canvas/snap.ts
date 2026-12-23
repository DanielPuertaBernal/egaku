// Snapping while moving, resizing and drawing: a grid and alignment guides to the
// edges and centers of other elements. Pure, so the editor only feeds it positions.

import type { Handle, Point, Rect } from "./geometry";

/** Grid step in canvas units; the dotted background shows every third line. */
export const GRID_SIZE = 8;

export interface Guide {
  axis: "x" | "y";
  /** Where the line sits: an x for vertical lines, a y for horizontal ones. */
  pos: number;
  /** The extent of the line along the other axis. */
  from: number;
  to: number;
}

export interface SnapOptions {
  /** Grid step, or null to leave the grid out. Alignment guides stay on. */
  grid: number | null;
  /** How close, in canvas units, an edge has to be to align. */
  threshold: number;
  /** Alt held: no snapping at all. */
  disabled?: boolean;
}

export function snapToGrid(v: number, grid: number): number {
  return Math.round(v / grid) * grid;
}

const EPS = 1e-6;

const xsOf = (r: Rect): number[] => [r.x, r.x + r.w / 2, r.x + r.w];
const ysOf = (r: Rect): number[] => [r.y, r.y + r.h / 2, r.y + r.h];

/** The smallest shift that lines one of `values` up with one of `targets`, or null when none is close enough. */
function nearest(values: number[], targets: number[], threshold: number): number | null {
  let best: number | null = null;
  for (const v of values) {
    for (const t of targets) {
      const d = t - v;
      if (Math.abs(d) <= threshold && (best === null || Math.abs(d) < Math.abs(best) - EPS)) best = d;
    }
  }
  return best;
}

interface AxisResult {
  shift: number;
  aligned: boolean;
}

function snapAxis(values: number[], targets: number[], opts: SnapOptions): AxisResult {
  const shift = nearest(values, targets, opts.threshold);
  if (shift !== null) return { shift, aligned: true };
  if (opts.grid) return { shift: snapToGrid(values[0], opts.grid) - values[0], aligned: false };
  return { shift: 0, aligned: false };
}

/** Lines through every edge or center of `moving` that coincides with one of `others`. */
function guidesFor(moving: Rect, others: Rect[], x: boolean, y: boolean): Guide[] {
  const out: Guide[] = [];
  const add = (axis: "x" | "y", values: (r: Rect) => number[], span: (r: Rect) => [number, number]) => {
    for (const pos of [...new Set(values(moving))]) {
      const hits = others.filter((o) => values(o).some((v) => Math.abs(v - pos) < 0.01));
      if (hits.length === 0) continue;
      const spans = [span(moving), ...hits.map(span)];
      out.push({ axis, pos, from: Math.min(...spans.map((s) => s[0])), to: Math.max(...spans.map((s) => s[1])) });
    }
  };
  if (x) add("x", xsOf, (r) => [r.y, r.y + r.h]);
  if (y) add("y", ysOf, (r) => [r.x, r.x + r.w]);
  return out;
}

const NONE = { guides: [] as Guide[] };

/** A drag of `rect` by (dx, dy), adjusted so it lands on the grid or lines up with `others`. */
export function snapMove(
  rect: Rect,
  dx: number,
  dy: number,
  others: Rect[],
  opts: SnapOptions,
): { dx: number; dy: number; guides: Guide[] } {
  if (opts.disabled) return { dx, dy, ...NONE };
  const at: Rect = { ...rect, x: rect.x + dx, y: rect.y + dy };
  const sx = snapAxis(xsOf(at), others.flatMap(xsOf), opts);
  const sy = snapAxis(ysOf(at), others.flatMap(ysOf), opts);
  const final: Rect = { ...at, x: at.x + sx.shift, y: at.y + sy.shift };
  return { dx: dx + sx.shift, dy: dy + sy.shift, guides: guidesFor(final, others, sx.aligned, sy.aligned) };
}

/** A resize by (dx, dy) with `handle`: only the edges that move are snapped. */
export function snapResize(
  rect: Rect,
  handle: Handle,
  dx: number,
  dy: number,
  others: Rect[],
  opts: SnapOptions,
): { dx: number; dy: number; guides: Guide[] } {
  if (opts.disabled) return { dx, dy, ...NONE };
  let sx: AxisResult = { shift: 0, aligned: false };
  let sy: AxisResult = { shift: 0, aligned: false };
  if (handle.includes("w")) sx = snapAxis([rect.x + dx], others.flatMap(xsOf), opts);
  else if (handle.includes("e")) sx = snapAxis([rect.x + rect.w + dx], others.flatMap(xsOf), opts);
  if (handle.includes("n")) sy = snapAxis([rect.y + dy], others.flatMap(ysOf), opts);
  else if (handle.includes("s")) sy = snapAxis([rect.y + rect.h + dy], others.flatMap(ysOf), opts);
  const fdx = dx + sx.shift;
  const fdy = dy + sy.shift;
  const x1 = rect.x + (handle.includes("w") ? fdx : 0);
  const x2 = rect.x + rect.w + (handle.includes("e") ? fdx : 0);
  const y1 = rect.y + (handle.includes("n") ? fdy : 0);
  const y2 = rect.y + rect.h + (handle.includes("s") ? fdy : 0);
  const result: Rect = { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
  const edgesX = handle.includes("w") ? [result.x] : handle.includes("e") ? [result.x + result.w] : [];
  const edgesY = handle.includes("n") ? [result.y] : handle.includes("s") ? [result.y + result.h] : [];
  const guides = guidesFor(result, others, sx.aligned, sy.aligned).filter((g) =>
    g.axis === "x" ? edgesX.some((e) => Math.abs(e - g.pos) < 0.01) : edgesY.some((e) => Math.abs(e - g.pos) < 0.01),
  );
  return { dx: fdx, dy: fdy, guides };
}

/** A point being placed, such as the corner of a shape being drawn. */
export function snapPoint(p: Point, others: Rect[], opts: SnapOptions): { point: Point; guides: Guide[] } {
  if (opts.disabled) return { point: p, ...NONE };
  const sx = snapAxis([p[0]], others.flatMap(xsOf), opts);
  const sy = snapAxis([p[1]], others.flatMap(ysOf), opts);
  const point: Point = [p[0] + sx.shift, p[1] + sy.shift];
  return { point, guides: guidesFor({ x: point[0], y: point[1], w: 0, h: 0 }, others, sx.aligned, sy.aligned) };
}
