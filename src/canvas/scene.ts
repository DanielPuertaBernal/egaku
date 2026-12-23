// The drawing of a canvas as a tree of SVG nodes. The editor turns the tree
// into React elements and the preview turns it into a string, so both look
// the same.

import type {
  ArrowHead,
  Canvas,
  CanvasElement,
  ConnectorElement,
  LineDash,
  ShapeElement,
  TextContent,
  TextElement,
} from "../format/types";
import { boxOf, connectorPoints, rectCenter, type Point, type Rect } from "./geometry";
import { classSections, getShape, type ShapeDef } from "./shapes";

export interface SvgNode {
  tag: string;
  attrs: Record<string, string | number>;
  children?: (SvgNode | string)[];
}

export type ImageResolver = (assetId: string) => string | undefined;

export const TEXT_COLOR = "#1c2430";
export const MUTED_COLOR = "#5b6677";
export const FONT_FAMILY = "IBM Plex Sans, Arial, Helvetica, sans-serif";
const LINE_HEIGHT = 1.25;

const node = (
  tag: string,
  attrs: SvgNode["attrs"],
  children?: SvgNode["children"],
): SvgNode => ({ tag, attrs, ...(children ? { children } : {}) });

// ── Text ────────────────────────────────────────────────────────────────

/** Greedy word wrap with an estimated glyph width, so it is the same everywhere. */
export function wrapText(text: string, maxWidth: number, fontSize: number): string[] {
  const maxChars = Math.max(1, Math.floor(maxWidth / (fontSize * 0.55)));
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    if (paragraph === "") {
      lines.push("");
      continue;
    }
    let line = "";
    for (let word of paragraph.split(/\s+/).filter(Boolean)) {
      while (word.length > maxChars) {
        if (line) {
          lines.push(line);
          line = "";
        }
        lines.push(word.slice(0, maxChars));
        word = word.slice(maxChars);
      }
      if (!line) line = word;
      else if (line.length + 1 + word.length <= maxChars) line += ` ${word}`;
      else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

function textNode(
  text: TextContent,
  box: Rect,
  opts: { pad: number; innerWidth: number; vertical: "middle" | "top" },
): SvgNode | null {
  if (!text.value) return null;
  const fontSize = text.fontSize || 16;
  const lines = wrapText(text.value, opts.innerWidth, fontSize);
  const lh = fontSize * LINE_HEIGHT;
  const [cx] = rectCenter(box);
  let x: number;
  let anchor: string;
  if (text.align === "left") {
    x = box.x + opts.pad;
    anchor = "start";
  } else if (text.align === "right") {
    x = box.x + box.w - opts.pad;
    anchor = "end";
  } else {
    x = cx;
    anchor = "middle";
  }
  const top = opts.vertical === "middle" ? box.y + box.h / 2 - (lines.length * lh) / 2 : box.y + opts.pad;
  const spans = lines.map((line, i) =>
    node("tspan", { x, y: top + i * lh + fontSize * 0.85 }, [line]),
  );
  return node(
    "text",
    {
      "font-family": FONT_FAMILY,
      "font-size": fontSize,
      "text-anchor": anchor,
      fill: TEXT_COLOR,
    },
    spans,
  );
}

// ── Shapes ──────────────────────────────────────────────────────────────

type DashAttrs = { "stroke-dasharray"?: string; "stroke-linecap"?: string };
type Paint = { fill: string; stroke: string; "stroke-width": number } & DashAttrs;

/** Dash pattern scaled to the stroke width. Dots use square caps so they stay dots. */
export function dashAttrs(dash: LineDash | undefined, strokeWidth: number): DashAttrs {
  const sw = Math.max(strokeWidth, 1);
  if (dash === "dashed") return { "stroke-dasharray": `${sw * 4} ${sw * 3}` };
  if (dash === "dotted") return { "stroke-dasharray": `${sw} ${sw * 2}`, "stroke-linecap": "butt" };
  return {};
}

function primitiveNode(def: ShapeDef, el: ShapeElement, paint: Paint): SvgNode {
  const { x, y, w, h } = el;
  const [cx, cy] = rectCenter(el);
  if (def.primitive === "ellipse") return node("ellipse", { cx, cy, rx: w / 2, ry: h / 2, ...paint });
  if (def.primitive === "diamond") {
    const points = [cx, y, x + w, cy, cx, y + h, x, cy].join(" ").replace(/(\S+ \S+) /g, "$1,");
    return node("polygon", { points, "stroke-linejoin": "round", ...paint });
  }
  return node("rect", { x, y, width: w, height: h, ...paint });
}

const FINE = { "stroke-linecap": "round", "stroke-linejoin": "round" } as const;

/** A class box: text is split into compartments, with a divider between them. */
function classNodes(el: ShapeElement, def: ShapeDef): SvgNode[] {
  const value = el.text?.value ?? "";
  const sections = classSections(value);
  const fontSize = el.text?.fontSize || 16;
  const lh = fontSize * LINE_HEIGHT;
  const pad = 6;
  const inner = Math.max(el.w - 16, 8);
  const dividers: SvgNode[] = [];
  const texts: SvgNode[] = [];
  if (sections.length < 2) {
    if (el.text) {
      const t = textNode(el.text, el, { pad: 8, innerWidth: inner, vertical: "middle" });
      if (t) texts.push(t);
    }
  } else {
    let top = el.y;
    sections.forEach((section, i) => {
      const lines = Math.max(1, wrapText(section, inner, fontSize).length);
      const last = i === sections.length - 1;
      const height = last ? Math.max(el.y + el.h - top, 0) : Math.min(lines * lh + 2 * pad, Math.max(el.y + el.h - top, 0));
      const t = textNode(
        { value: section, fontSize, align: i === 0 ? "center" : "left" },
        { x: el.x, y: top, w: el.w, h: height },
        { pad, innerWidth: inner, vertical: "top" },
      );
      if (t) texts.push(t);
      top += height;
      if (!last) {
        dividers.push(
          node("path", { "data-divider": 1, d: `M 0 ${top - el.y} H ${el.w}`, fill: "none", stroke: el.style?.stroke ?? "none", "stroke-width": el.style?.strokeWidth ?? 1 }),
        );
      }
    });
  }
  void def;
  return [...dividers.length ? [node("g", { transform: `translate(${el.x} ${el.y})` }, dividers)] : [], ...texts];
}

function shapeNodes(el: ShapeElement): SvgNode[] {
  const paint: Paint = {
    fill: el.style?.fill ?? "none",
    stroke: el.style?.stroke ?? "none",
    "stroke-width": el.style?.strokeWidth ?? 1,
    ...dashAttrs(el.style?.dash, el.style?.strokeWidth ?? 1),
  };
  const { x, y, w, h } = el;
  const def = getShape(el.shape);
  if (!def) {
    // Unknown shape: keep the data, draw a labeled placeholder.
    const out: SvgNode[] = [node("rect", { x, y, width: w, height: h, ...paint, "stroke-dasharray": "6 4" })];
    out.push(
      node("text", { x: x + 8, y: y + 16, "font-family": FONT_FAMILY, "font-size": 11, fill: MUTED_COLOR }, [el.shape]),
    );
    if (el.text) {
      const t = textNode(el.text, el, { pad: 8, innerWidth: Math.max(w - 16, 8), vertical: "middle" });
      if (t) out.push(t);
    }
    return out;
  }
  const out: SvgNode[] = [];
  if (def.primitive) {
    out.push(primitiveNode(def, el, paint));
  } else {
    const { fill: _fill, ...line } = paint;
    const parts: SvgNode[] = [node("path", { d: def.outline(w, h), ...FINE, ...paint })];
    for (const d of def.details?.(w, h) ?? []) {
      parts.push(node("path", { d, ...FINE, ...line, fill: "none" }));
    }
    out.push(node("g", { transform: `translate(${x} ${y})` }, parts));
  }
  if (def.compartments) {
    out.push(...classNodes(el, def));
  } else if (el.text) {
    const tb = def.text(w, h);
    const box = { x: x + tb.x, y: y + tb.y, w: tb.w, h: tb.h };
    const t = textNode(el.text, box, {
      pad: 8,
      innerWidth: Math.max(tb.innerWidth ?? tb.w - 16, 8),
      vertical: "middle",
    });
    if (t) out.push(t);
  }
  return out;
}

function textElementNodes(el: TextElement): SvgNode[] {
  const t = textNode(el.text, el, { pad: 2, innerWidth: Math.max(el.w - 4, 8), vertical: "top" });
  return t ? [t] : [];
}

function imageNodes(el: CanvasElementOf<"image">, resolve: ImageResolver): SvgNode[] {
  const href = resolve(el.assetId);
  if (href) {
    return [
      node("image", {
        href,
        x: el.x,
        y: el.y,
        width: el.w,
        height: el.h,
        preserveAspectRatio: "none",
      }),
    ];
  }
  return [
    node("rect", {
      x: el.x,
      y: el.y,
      width: el.w,
      height: el.h,
      fill: "#f1f3f6",
      stroke: "#b4bdc9",
      "stroke-width": 1,
      "stroke-dasharray": "6 4",
    }),
    node(
      "text",
      {
        x: el.x + el.w / 2,
        y: el.y + el.h / 2,
        "text-anchor": "middle",
        "font-family": FONT_FAMILY,
        "font-size": 12,
        fill: MUTED_COLOR,
      },
      ["Image missing"],
    ),
  ];
}

type CanvasElementOf<T extends CanvasElement["type"]> = Extract<CanvasElement, { type: T }>;

// ── Connectors ──────────────────────────────────────────────────────────

export function arrowSize(strokeWidth: number): number {
  return Math.max(10, strokeWidth * 4);
}

const END_FILL = "#ffffff";

function arrowHeadNode(kind: ArrowHead, tip: Point, from: Point, stroke: string, sw: number): SvgNode | null {
  if (kind === "none") return null;
  let dx = tip[0] - from[0];
  let dy = tip[1] - from[1];
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const s = arrowSize(sw);
  const nx = -dy;
  const ny = dx;
  // A point `back` units behind the tip along the line, `side` units to its left.
  const at = (back: number, side = 0): Point => [
    tip[0] - dx * back + nx * side,
    tip[1] - dy * back + ny * side,
  ];
  const pt = (p: Point) => `${p[0]},${p[1]}`;
  const a = at(s, s * 0.45);
  const b = at(s, -s * 0.45);
  if (kind === "arrow") {
    return node("path", {
      d: `M ${a[0]} ${a[1]} L ${tip[0]} ${tip[1]} L ${b[0]} ${b[1]}`,
      fill: "none",
      stroke,
      "stroke-width": sw,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
    });
  }
  if (kind === "triangle") {
    return node("polygon", {
      points: `${tip[0]},${tip[1]} ${a[0]},${a[1]} ${b[0]},${b[1]}`,
      fill: stroke,
      stroke,
      "stroke-width": 1,
      "stroke-linejoin": "round",
    });
  }
  if (kind === "circle") {
    return node("circle", {
      cx: tip[0] - dx * s * 0.4,
      cy: tip[1] - dy * s * 0.4,
      r: s * 0.4,
      fill: stroke,
    });
  }

  // Relationship markers: one solid group, never dashed.
  const stroked = { stroke, "stroke-width": sw, "stroke-linejoin": "miter", "stroke-linecap": "butt" };
  const w = s * 0.45;
  const bar = (back: number) => {
    const p = at(back, w);
    const q = at(back, -w);
    return node("line", { x1: p[0], y1: p[1], x2: q[0], y2: q[1], ...stroked });
  };
  const ring = (back: number) => {
    const c = at(back);
    return node("circle", { cx: c[0], cy: c[1], r: s * 0.3, fill: END_FILL, ...stroked });
  };
  const foot = () => {
    const apex = at(s);
    const l = at(0, w);
    const r = at(0, -w);
    return node("path", {
      d: `M ${pt(apex)} L ${pt(l)} M ${pt(apex)} L ${pt(tip)} M ${pt(apex)} L ${pt(r)}`,
      fill: "none",
      ...stroked,
    });
  };
  const diamond = (fill: string) => {
    const mid = s * 0.8;
    return node("polygon", {
      points: [tip, at(mid, s * 0.35), at(mid * 2), at(mid, -s * 0.35)].map(pt).join(" "),
      fill,
      ...stroked,
    });
  };

  let parts: SvgNode[];
  switch (kind) {
    case "triangleOpen":
      parts = [node("polygon", { points: [tip, a, b].map(pt).join(" "), fill: END_FILL, ...stroked })];
      break;
    case "diamond":
      parts = [diamond(stroke)];
      break;
    case "diamondOpen":
      parts = [diamond(END_FILL)];
      break;
    case "one":
      parts = [bar(s * 0.5)];
      break;
    case "onlyOne":
      parts = [bar(s * 0.4), bar(s * 0.85)];
      break;
    case "zeroOrOne":
      parts = [bar(s * 0.4), ring(s * 1.0)];
      break;
    case "many":
      parts = [foot()];
      break;
    case "oneOrMany":
      parts = [foot(), bar(s * 1.2)];
      break;
    case "zeroOrMany":
      parts = [foot(), ring(s * 1.4)];
      break;
    default:
      // A value written by a newer version: draw no end rather than guess.
      return null;
  }
  return node("g", { "data-end": kind }, parts);
}

function connectorNodes(canvas: Canvas, el: ConnectorElement): SvgNode[] {
  const pts = connectorPoints(canvas, el);
  const stroke = el.style?.stroke ?? "#000000";
  const sw = el.style?.strokeWidth ?? 2;
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ");
  const out: SvgNode[] = [
    node("path", {
      d,
      fill: "none",
      stroke,
      "stroke-width": sw,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      ...dashAttrs(el.style?.dash, sw),
    }),
  ];
  const n = pts.length;
  const end = arrowHeadNode(el.endArrow ?? "none", pts[n - 1], pts[n - 2], stroke, sw);
  const start = arrowHeadNode(el.startArrow ?? "none", pts[0], pts[1], stroke, sw);
  if (end) out.push(end);
  if (start) out.push(start);
  return out;
}

// ── Whole canvas ────────────────────────────────────────────────────────

export function elementNode(canvas: Canvas, id: string, resolveImage: ImageResolver): SvgNode | null {
  const el = canvas.elements[id];
  if (!el) return null;
  let children: SvgNode[];
  switch (el.type) {
    case "shape":
      children = shapeNodes(el);
      break;
    case "text":
      children = textElementNodes(el);
      break;
    case "image":
      children = imageNodes(el, resolveImage);
      break;
    case "connector":
      children = connectorNodes(canvas, el);
      break;
    default:
      return null;
  }
  const attrs: SvgNode["attrs"] = { "data-element-id": id };
  const box = boxOf(el);
  if (box && box.rotation) {
    const [cx, cy] = rectCenter(box);
    attrs.transform = `rotate(${box.rotation} ${cx} ${cy})`;
  }
  return node("g", attrs, children);
}

export function canvasNodes(canvas: Canvas, resolveImage: ImageResolver): SvgNode[] {
  const out: SvgNode[] = [];
  for (const id of canvas.order) {
    const n = elementNode(canvas, id, resolveImage);
    if (n) out.push(n);
  }
  return out;
}

// ── Serialization ───────────────────────────────────────────────────────

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatAttr(value: string | number): string {
  if (typeof value === "number") return String(Math.round(value * 100) / 100);
  return escapeXml(value);
}

export function serialize(n: SvgNode | string): string {
  if (typeof n === "string") return escapeXml(n);
  const attrs = Object.entries(n.attrs)
    .map(([k, v]) => ` ${k}="${formatAttr(v)}"`)
    .join("");
  if (!n.children || n.children.length === 0) return `<${n.tag}${attrs}/>`;
  return `<${n.tag}${attrs}>${n.children.map(serialize).join("")}</${n.tag}>`;
}
