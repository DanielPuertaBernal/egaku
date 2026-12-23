// Building blocks for shape outlines: path helpers and text boxes shared by
// every library. Outlines are SVG paths in the shape's own box (0,0 to w,h).

import type { Point } from "../geometry";
import type { ShapeDef, TextBox } from "../shapes";

// ── Path helpers ────────────────────────────────────────────────────────

export const K = 0.5523; // cubic Bézier circle constant
export const f = (n: number) => String(Math.round(n * 100) / 100);
export const pt = (x: number, y: number) => `${f(x)} ${f(y)}`;
export const M = (x: number, y: number) => `M ${pt(x, y)}`;
export const L = (x: number, y: number) => `L ${pt(x, y)}`;
export const C = (a: number, b: number, c: number, d: number, e: number, g: number) =>
  `C ${pt(a, b)} ${pt(c, d)} ${pt(e, g)}`;

export const poly = (pts: Point[]) => pts.map((p, i) => (i === 0 ? M(p[0], p[1]) : L(p[0], p[1]))).join(" ") + " Z";
export const rectP = (x: number, y: number, w: number, h: number) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);

export function ellipseP(cx: number, cy: number, rx: number, ry: number): string {
  return [
    M(cx + rx, cy),
    C(cx + rx, cy + K * ry, cx + K * rx, cy + ry, cx, cy + ry),
    C(cx - K * rx, cy + ry, cx - rx, cy + K * ry, cx - rx, cy),
    C(cx - rx, cy - K * ry, cx - K * rx, cy - ry, cx, cy - ry),
    C(cx + K * rx, cy - ry, cx + rx, cy - K * ry, cx + rx, cy),
    "Z",
  ].join(" ");
}

export function roundRectP(x: number, y: number, w: number, h: number, r: number): string {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  const k = K * r;
  return [
    M(x + r, y),
    `H ${f(x + w - r)}`,
    C(x + w - r + k, y, x + w, y + r - k, x + w, y + r),
    `V ${f(y + h - r)}`,
    C(x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h),
    `H ${f(x + r)}`,
    C(x + r - k, y + h, x, y + h - r + k, x, y + h - r),
    `V ${f(y + r)}`,
    C(x, y + r - k, x + r - k, y, x + r, y),
    "Z",
  ].join(" ");
}

/** A can: flat sides, a full ellipse on top, a half ellipse below. */
export function cylinderP(x: number, y: number, w: number, h: number, ry: number): string {
  const rx = w / 2;
  const cx = x + rx;
  return [
    M(x, y + ry),
    `V ${f(y + h - ry)}`,
    C(x, y + h - ry + K * ry, cx - K * rx, y + h, cx, y + h),
    C(cx + K * rx, y + h, x + w, y + h - ry + K * ry, x + w, y + h - ry),
    `V ${f(y + ry)}`,
    C(x + w, y + ry - K * ry, cx + K * rx, y, cx, y),
    C(cx - K * rx, y, x, y + ry - K * ry, x, y + ry),
    "Z",
  ].join(" ");
}

/** The visible front edge of a can's top (and of any ring below it). */
export function rimP(x: number, y: number, w: number, ry: number): string {
  const rx = w / 2;
  const cx = x + rx;
  return [
    M(x, y),
    C(x, y + K * ry, cx - K * rx, y + ry, cx, y + ry),
    C(cx + K * rx, y + ry, x + w, y + K * ry, x + w, y),
  ].join(" ");
}

export const cylinderCap = (h: number) => Math.max(4, Math.min(h * 0.14, 16));

/** A path written in a 0..1 box, scaled to w by h. */
export function unit(w: number, h: number, parts: (string | number)[]): string {
  let isX = true;
  return parts
    .map((p) => {
      if (typeof p === "string") {
        isX = p !== "V";
        return p;
      }
      const v = isX ? p * w : p * h;
      isX = !isX;
      return f(v);
    })
    .join(" ");
}

export const full = (w: number, h: number): TextBox => ({ x: 0, y: 0, w, h });
export const inset = (w: number, h: number, l: number, t: number, r: number, b: number): TextBox => ({
  x: l,
  y: t,
  w: Math.max(w - l - r, 8),
  h: Math.max(h - t - b, 8),
});

// ── Definitions ─────────────────────────────────────────────────────────

export const diamondP = (w: number, h: number) => poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]);
export const parallelogramP = (w: number, h: number) => {
  const s = Math.min(w * 0.2, h * 0.6);
  return poly([[s, 0], [w, 0], [w - s, h], [0, h]]);
};
export const skew = (w: number, h: number) => Math.min(w * 0.2, h * 0.6);

export function terminatorP(w: number, h: number): string {
  const r = Math.min(h / 2, w / 2);
  const k = K * r;
  return [
    M(r, 0),
    `H ${f(w - r)}`,
    C(w - r + k, 0, w, h / 2 - k, w, h / 2),
    C(w, h / 2 + k, w - r + k, h, w - r, h),
    `H ${f(r)}`,
    C(r - k, h, 0, h / 2 + k, 0, h / 2),
    C(0, h / 2 - k, r - k, 0, r, 0),
    "Z",
  ].join(" ");
}

export const cloudP = (w: number, h: number) =>
  unit(w, h, [
    "M", 0.22, 0.88,
    "C", 0.06, 0.88, 0.0, 0.62, 0.15, 0.52,
    "C", 0.05, 0.32, 0.25, 0.14, 0.4, 0.26,
    "C", 0.46, 0.06, 0.74, 0.06, 0.79, 0.27,
    "C", 0.96, 0.2, 1.0, 0.46, 0.88, 0.56,
    "C", 1.0, 0.72, 0.92, 0.88, 0.78, 0.88,
    "Z",
  ]);

export function documentP(w: number, h: number): string {
  return [
    M(0, 0),
    `H ${f(w)}`,
    `V ${f(h * 0.86)}`,
    C(w * 0.8, h * 1.0, w * 0.65, h * 1.0, w * 0.5, h * 0.86),
    C(w * 0.35, h * 0.74, w * 0.2, h * 0.74, 0, h * 0.86),
    "Z",
  ].join(" ");
}

export const pentagonDownP = (w: number, h: number) => poly([[0, 0], [w, 0], [w, h * 0.7], [w / 2, h], [0, h * 0.7]]);
export const noteFold = (w: number, h: number) => Math.min(18, w * 0.25, h * 0.35);

/** Icons and figures keep a label under the drawing. */
export const labelHeight = (h: number) => Math.min(26, h * 0.3);
export const labelBox = (w: number, h: number): TextBox => {
  const lh = labelHeight(h);
  return { x: 0, y: h - lh, w, h: lh, innerWidth: w + 32 };
};
export const wholeBox = (w: number, h: number) => rectP(0, 0, w, h);

export type Draft = Omit<ShapeDef, "library">;

export const iconH = (h: number) => h - labelHeight(h);

/** Hit region of a container: the header band and a thin border ring, so clicks inside reach the shapes within. */
export function containerHit(w: number, h: number, header: number, border = 8): string {
  const b = Math.min(border, w / 4);
  return `${rectP(0, 0, w, h)} ${rectP(b, header, Math.max(w - b * 2, 1), Math.max(h - header - b, 1))}`;
}
