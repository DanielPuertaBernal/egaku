// Helpers for the icon-style libraries (infrastructure, network, cloud): icons that keep a label
// strip under the drawing, zone boxes that act as containers, and small stroke builders.

import { f, M, L, C, rectP, poly, ellipseP, roundRectP, labelBox, wholeBox, iconH, type Draft } from "./kit";
import type { TextBox } from "../shapes";

export interface IconSpec {
  key: string;
  label: string;
  description: string;
  size?: { w: number; h: number };
  /** Receives the width and the height of the drawing area (the box without its label strip). */
  outline(w: number, ih: number): string;
  details?(w: number, ih: number): string[];
}

/** An icon: a drawing with a label strip underneath, clickable anywhere in its box. */
export function icon(spec: IconSpec): Draft {
  const { outline, details, size, ...rest } = spec;
  return {
    ...rest,
    size: size ?? { w: 84, h: 98 },
    outline: (w, h) => outline(w, iconH(h)),
    details: details ? (w, h) => details(w, iconH(h)) : undefined,
    hit: wholeBox,
    text: labelBox,
  };
}

// ── Stroke builders (absolute coordinates) ──────────────────────────────

export const line = (...pts: [number, number][]) => pts.map((p, i) => (i === 0 ? M(p[0], p[1]) : L(p[0], p[1]))).join(" ");

/** A line from (x1,y1) to (x2,y2) with an arrow head at the end; `both` adds one at the start too. */
export function arrow(x1: number, y1: number, x2: number, y2: number, size = 5, both = false): string {
  const head = (fx: number, fy: number, tx: number, ty: number) => {
    const a = Math.atan2(ty - fy, tx - fx);
    const p1: [number, number] = [tx - size * Math.cos(a - 0.5), ty - size * Math.sin(a - 0.5)];
    const p2: [number, number] = [tx - size * Math.cos(a + 0.5), ty - size * Math.sin(a + 0.5)];
    return `${M(p1[0], p1[1])} ${L(tx, ty)} ${L(p2[0], p2[1])}`;
  };
  return [line([x1, y1], [x2, y2]), head(x1, y1, x2, y2), both ? head(x2, y2, x1, y1) : ""].filter(Boolean).join(" ");
}

/** An open circular arc from angle a0 to a1 (degrees, y pointing down). */
export function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const steps = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 90));
  const rad = (d: number) => (d * Math.PI) / 180;
  const parts: string[] = [M(cx + r * Math.cos(rad(a0)), cy + r * Math.sin(rad(a0)))];
  for (let i = 0; i < steps; i++) {
    const t0 = rad(a0 + ((a1 - a0) * i) / steps);
    const t1 = rad(a0 + ((a1 - a0) * (i + 1)) / steps);
    const k = (4 / 3) * Math.tan((t1 - t0) / 4);
    parts.push(
      C(
        cx + r * (Math.cos(t0) - k * Math.sin(t0)),
        cy + r * (Math.sin(t0) + k * Math.cos(t0)),
        cx + r * (Math.cos(t1) + k * Math.sin(t1)),
        cy + r * (Math.sin(t1) - k * Math.cos(t1)),
        cx + r * Math.cos(t1),
        cy + r * Math.sin(t1),
      ),
    );
  }
  return parts.join(" ");
}

/** Two or three radio waves on each side of a point, facing up. */
export function waves(cx: number, cy: number, radii: number[], spread = 50, facing = -90): string[] {
  return radii.flatMap((r) => [arc(cx, cy, r, facing - spread, facing - 8), arc(cx, cy, r, facing + 8, facing + spread)]);
}

/** A regular hexagon with a vertex pointing up. */
export const hexagonP = (cx: number, cy: number, r: number) =>
  poly(Array.from({ length: 6 }, (_, i): [number, number] => {
    const a = ((i * 60 - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  }));

/** A polygon rotated by `deg` degrees around (cx, cy). */
export function rotatedPoly(cx: number, cy: number, deg: number, pts: [number, number][]): string {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return poly(pts.map(([x, y]): [number, number] => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]));
}

/** A gear: a ring, short teeth around it and a hub. Returned as strokes. */
export function gear(cx: number, cy: number, r: number, teeth = 8): string[] {
  const out = [ellipseP(cx, cy, r, r), ellipseP(cx, cy, r * 0.4, r * 0.4)];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    out.push(line([cx + r * Math.cos(a), cy + r * Math.sin(a)], [cx + r * 1.35 * Math.cos(a), cy + r * 1.35 * Math.sin(a)]));
  }
  return out;
}

/** A head with shoulders, as one closed outline. */
export function personP(cx: number, top: number, w: number, h: number): string {
  const r = Math.min(w, h) * 0.3;
  const shoulderTop = top + r * 2 + 2;
  return [
    ellipseP(cx, top + r, r, r),
    M(cx - w / 2, top + h),
    `C ${f(cx - w / 2)} ${f(shoulderTop + (h - r * 2 - 2) * 0.1)} ${f(cx - w * 0.3)} ${f(shoulderTop)} ${f(cx)} ${f(shoulderTop)}`,
    `C ${f(cx + w * 0.3)} ${f(shoulderTop)} ${f(cx + w / 2)} ${f(shoulderTop + (h - r * 2 - 2) * 0.1)} ${f(cx + w / 2)} ${f(top + h)}`,
    "Z",
  ].join(" ");
}

// ── Zone boxes ──────────────────────────────────────────────────────────

/** Height of the header band that holds a zone's label. */
export const ZONE_HEADER = 28;
const ZONE_BORDER = 8;

export interface ZoneSpec {
  key: string;
  label: string;
  description: string;
  /** Rounded corner radius of the frame. */
  radius?: number;
  /** Extra strokes inside the frame, besides the header divider. */
  details?(w: number, h: number): string[];
  /** A small mark in the right end of the header band. */
  badge?(x: number, y: number, size: number): string[];
}

/**
 * A zone box: a large frame with its label in a top header band. Zones are containers, so only the
 * header band and a thin border ring count as "on the shape"; clicks inside reach the shapes
 * placed within.
 */
export function zone(spec: ZoneSpec): Draft {
  const radius = spec.radius ?? 0;
  const header = (h: number) => Math.min(ZONE_HEADER, h * 0.4);
  return {
    key: spec.key,
    label: spec.label,
    description: spec.description,
    size: { w: 240, h: 160 },
    container: true,
    outline: (w, h) => (radius > 0 ? roundRectP(0, 0, w, h, radius) : rectP(0, 0, w, h)),
    details: (w, h) => {
      const hh = header(h);
      const badge = spec.badge ? spec.badge(w - hh * 0.5 - 6, hh / 2, hh * 0.6) : [];
      return [line([0, hh], [w, hh]), ...badge, ...(spec.details?.(w, h) ?? [])];
    },
    hit: (w, h) => {
      const hh = header(h);
      const b = Math.min(ZONE_BORDER, w / 4);
      const inner = rectP(b, hh, Math.max(w - b * 2, 1), Math.max(h - hh - b, 1));
      return `${rectP(0, 0, w, h)} ${inner}`;
    },
    text: (w, h): TextBox => ({ x: 0, y: 0, w, h: header(h), innerWidth: Math.max(w - 44, 20) }),
  };
}
