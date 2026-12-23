// The shape registry: every shape the editor can draw, declared as data.
// An outline is an SVG path in the shape's own box (0,0 to w,h). The editor,
// the preview renderer and hit-testing all read the same outline, so a shape
// looks and behaves the same everywhere.

import type { Point } from "./geometry";
import { BASIC } from "./libraries/basic";
import { CLOUD } from "./libraries/cloud";
import { ER } from "./libraries/er";
import { FLOW } from "./libraries/flow";
import { INFRA } from "./libraries/infra";
import { NETWORK } from "./libraries/network";
import { UML } from "./libraries/uml";

export type LibraryId = "basic" | "flow" | "uml" | "er" | "infra" | "network" | "cloud";

export interface TextBox {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Wrap width for the text; defaults to the box width minus padding. */
  innerWidth?: number;
}

export interface ShapeDef {
  /** Library-qualified key, stored in the file. */
  key: string;
  label: string;
  library: LibraryId;
  /** One line for docs and search. */
  description: string;
  /** Size used when the shape is placed with a click. */
  size: { w: number; h: number };
  /** Closed or open SVG path (absolute commands) for the given size. */
  outline(w: number, h: number): string;
  /** Extra strokes inside the shape: folds, dividers, icon details. No fill. */
  details?(w: number, h: number): string[];
  /** Region that counts as "on the shape" for clicking; defaults to the outline. */
  hit?(w: number, h: number): string;
  /** Where the label goes. */
  text(w: number, h: number): TextBox;
  /** Text a new shape starts with. */
  defaultText?: string;
  /** Basic shapes keep their original SVG primitive so old canvases render the same. */
  primitive?: "rect" | "ellipse" | "diamond";
  /** Holds other shapes (zones, lanes, frames): placed without fill, and only its border and header take clicks. */
  container?: boolean;
  /** Text splits into compartments by lines that contain only `---`. */
  compartments?: boolean;
}

export const LIBRARIES: { id: LibraryId; label: string }[] = [
  { id: "basic", label: "Basic" },
  { id: "flow", label: "Flowchart" },
  { id: "uml", label: "UML" },
  { id: "er", label: "Entity-relationship" },
  { id: "infra", label: "Infrastructure" },
  { id: "network", label: "Network" },
  { id: "cloud", label: "Cloud" },
];

export const SHAPES: ShapeDef[] = [
  ...BASIC.map((d): ShapeDef => ({ ...d, library: "basic" })),
  ...FLOW.map((d): ShapeDef => ({ ...d, library: "flow" })),
  ...UML.map((d): ShapeDef => ({ ...d, library: "uml" })),
  ...ER.map((d): ShapeDef => ({ ...d, library: "er" })),
  ...INFRA.map((d): ShapeDef => ({ ...d, library: "infra" })),
  ...NETWORK.map((d): ShapeDef => ({ ...d, library: "network" })),
  ...CLOUD.map((d): ShapeDef => ({ ...d, library: "cloud" })),
];

const BY_KEY = new Map(SHAPES.map((s) => [s.key, s]));

export function getShape(key: string): ShapeDef | undefined {
  return BY_KEY.get(key);
}

export function isKnownShape(key: string): boolean {
  return BY_KEY.has(key);
}

/** Lowercase without accents, so "decision" finds "Decisión". */
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Texts shown for shapes and libraries; the registry's English text is the default. */
export interface ShapeTexts {
  label(def: ShapeDef): string;
  description(def: ShapeDef): string;
  library(id: LibraryId): string;
}

/**
 * Shapes grouped by library, in library order, filtered by a search string. A shape matches on
 * its label in the current language, its English label, its key, its description and its library.
 */
export function shapesByLibrary(
  query: string,
  texts?: ShapeTexts,
): { library: { id: LibraryId; label: string }; shapes: ShapeDef[] }[] {
  const q = fold(query.trim());
  const out: { library: { id: LibraryId; label: string }; shapes: ShapeDef[] }[] = [];
  for (const library of LIBRARIES) {
    const libraryLabel = texts ? texts.library(library.id) : library.label;
    const shapes = SHAPES.filter((s) => {
      if (s.library !== library.id) return false;
      if (!q) return true;
      const haystack = [s.label, s.key, s.description, library.label, libraryLabel];
      if (texts) haystack.push(texts.label(s), texts.description(s));
      return haystack.some((t) => fold(t).includes(q));
    });
    if (shapes.length > 0) out.push({ library: { id: library.id, label: libraryLabel }, shapes });
  }
  return out;
}

// ── uml.class ───────────────────────────────────────────────────────────

/** Splits class text into compartments at lines that contain only `---`. */
export function classSections(value: string): string[] {
  const sections: string[][] = [[]];
  for (const line of value.split("\n")) {
    if (line.trim() === "---") sections.push([]);
    else sections[sections.length - 1].push(line);
  }
  return sections.map((s) => s.join("\n"));
}

// ── Outline geometry (hit-testing) ──────────────────────────────────────

/** Flattens an absolute M/L/H/V/C/Q/Z path into polygons. */
export function flattenPath(d: string): Point[][] {
  const tokens = d.match(/[MLHVCQZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? [];
  const polys: Point[][] = [];
  let cur: Point[] = [];
  let pos: Point = [0, 0];
  let start: Point = [0, 0];
  let i = 0;
  const num = () => Number(tokens[i++]);
  const close = () => {
    if (cur.length) polys.push(cur);
    cur = [];
  };
  while (i < tokens.length) {
    const cmd = tokens[i++].toUpperCase();
    if (cmd === "M") {
      close();
      pos = [num(), num()];
      start = pos;
      cur = [pos];
    } else if (cmd === "L") {
      pos = [num(), num()];
      cur.push(pos);
    } else if (cmd === "H") {
      pos = [num(), pos[1]];
      cur.push(pos);
    } else if (cmd === "V") {
      pos = [pos[0], num()];
      cur.push(pos);
    } else if (cmd === "C") {
      const c1: Point = [num(), num()];
      const c2: Point = [num(), num()];
      const end: Point = [num(), num()];
      for (let s = 1; s <= 12; s++) {
        const t = s / 12;
        const u = 1 - t;
        cur.push([
          u * u * u * pos[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * end[0],
          u * u * u * pos[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * end[1],
        ]);
      }
      pos = end;
    } else if (cmd === "Q") {
      const c1: Point = [num(), num()];
      const end: Point = [num(), num()];
      for (let s = 1; s <= 8; s++) {
        const t = s / 8;
        const u = 1 - t;
        cur.push([u * u * pos[0] + 2 * u * t * c1[0] + t * t * end[0], u * u * pos[1] + 2 * u * t * c1[1] + t * t * end[1]]);
      }
      pos = end;
    } else if (cmd === "Z") {
      pos = start;
      close();
    }
  }
  close();
  return polys;
}

function segDistance(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** True when the point (in the shape's own box) is inside the outline or within `tol` of it. */
export function outlineHit(d: string, p: Point, tol: number): boolean {
  const polys = flattenPath(d);
  let inside = false;
  for (const poly of polys) {
    if (poly.length < 3) continue;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  if (inside) return true;
  for (const poly of polys) {
    for (let i = 0; i < poly.length - 1; i++) {
      if (segDistance(p, poly[i], poly[i + 1]) <= tol) return true;
    }
    if (poly.length > 2 && segDistance(p, poly[poly.length - 1], poly[0]) <= tol) return true;
  }
  return false;
}

/** Whether a point (in the shape's own box) is on the shape, using its hit region. */
export function shapeHit(key: string, w: number, h: number, p: Point, tol: number): boolean | null {
  const def = BY_KEY.get(key);
  if (!def) return null;
  return outlineHit((def.hit ?? def.outline)(w, h), p, tol);
}
