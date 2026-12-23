// The shape registry: every shape the editor can draw, declared as data.
// An outline is an SVG path in the shape's own box (0,0 to w,h). The editor,
// the preview renderer and hit-testing all read the same outline, so a shape
// looks and behaves the same everywhere.

import type { Point } from "./geometry";

export type LibraryId = "basic" | "flow" | "uml" | "infra";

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
  /** Text splits into compartments by lines that contain only `---`. */
  compartments?: boolean;
}

export const LIBRARIES: { id: LibraryId; label: string }[] = [
  { id: "basic", label: "Basic" },
  { id: "flow", label: "Flowchart" },
  { id: "uml", label: "UML" },
  { id: "infra", label: "Infrastructure" },
];

// ── Path helpers ────────────────────────────────────────────────────────

const K = 0.5523; // cubic Bézier circle constant
const f = (n: number) => String(Math.round(n * 100) / 100);
const pt = (x: number, y: number) => `${f(x)} ${f(y)}`;
const M = (x: number, y: number) => `M ${pt(x, y)}`;
const L = (x: number, y: number) => `L ${pt(x, y)}`;
const C = (a: number, b: number, c: number, d: number, e: number, g: number) =>
  `C ${pt(a, b)} ${pt(c, d)} ${pt(e, g)}`;

const poly = (pts: Point[]) => pts.map((p, i) => (i === 0 ? M(p[0], p[1]) : L(p[0], p[1]))).join(" ") + " Z";
const rectP = (x: number, y: number, w: number, h: number) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);

function ellipseP(cx: number, cy: number, rx: number, ry: number): string {
  return [
    M(cx + rx, cy),
    C(cx + rx, cy + K * ry, cx + K * rx, cy + ry, cx, cy + ry),
    C(cx - K * rx, cy + ry, cx - rx, cy + K * ry, cx - rx, cy),
    C(cx - rx, cy - K * ry, cx - K * rx, cy - ry, cx, cy - ry),
    C(cx + K * rx, cy - ry, cx + rx, cy - K * ry, cx + rx, cy),
    "Z",
  ].join(" ");
}

function roundRectP(x: number, y: number, w: number, h: number, r: number): string {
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
function cylinderP(x: number, y: number, w: number, h: number, ry: number): string {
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
function rimP(x: number, y: number, w: number, ry: number): string {
  const rx = w / 2;
  const cx = x + rx;
  return [
    M(x, y),
    C(x, y + K * ry, cx - K * rx, y + ry, cx, y + ry),
    C(cx + K * rx, y + ry, x + w, y + K * ry, x + w, y),
  ].join(" ");
}

const cylinderCap = (h: number) => Math.max(4, Math.min(h * 0.14, 16));

/** A path written in a 0..1 box, scaled to w by h. */
function unit(w: number, h: number, parts: (string | number)[]): string {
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

const full = (w: number, h: number): TextBox => ({ x: 0, y: 0, w, h });
const inset = (w: number, h: number, l: number, t: number, r: number, b: number): TextBox => ({
  x: l,
  y: t,
  w: Math.max(w - l - r, 8),
  h: Math.max(h - t - b, 8),
});

// ── Definitions ─────────────────────────────────────────────────────────

const diamondP = (w: number, h: number) => poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]);
const parallelogramP = (w: number, h: number) => {
  const s = Math.min(w * 0.2, h * 0.6);
  return poly([[s, 0], [w, 0], [w - s, h], [0, h]]);
};
const skew = (w: number, h: number) => Math.min(w * 0.2, h * 0.6);

function terminatorP(w: number, h: number): string {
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

const cloudP = (w: number, h: number) =>
  unit(w, h, [
    "M", 0.22, 0.88,
    "C", 0.06, 0.88, 0.0, 0.62, 0.15, 0.52,
    "C", 0.05, 0.32, 0.25, 0.14, 0.4, 0.26,
    "C", 0.46, 0.06, 0.74, 0.06, 0.79, 0.27,
    "C", 0.96, 0.2, 1.0, 0.46, 0.88, 0.56,
    "C", 1.0, 0.72, 0.92, 0.88, 0.78, 0.88,
    "Z",
  ]);

function documentP(w: number, h: number): string {
  return [
    M(0, 0),
    `H ${f(w)}`,
    `V ${f(h * 0.86)}`,
    C(w * 0.8, h * 1.0, w * 0.65, h * 1.0, w * 0.5, h * 0.86),
    C(w * 0.35, h * 0.74, w * 0.2, h * 0.74, 0, h * 0.86),
    "Z",
  ].join(" ");
}

const pentagonDownP = (w: number, h: number) => poly([[0, 0], [w, 0], [w, h * 0.7], [w / 2, h], [0, h * 0.7]]);
const noteFold = (w: number, h: number) => Math.min(18, w * 0.25, h * 0.35);

/** Icons and figures keep a label under the drawing. */
const labelHeight = (h: number) => Math.min(26, h * 0.3);
const labelBox = (w: number, h: number): TextBox => {
  const lh = labelHeight(h);
  return { x: 0, y: h - lh, w, h: lh, innerWidth: w + 32 };
};
const wholeBox = (w: number, h: number) => rectP(0, 0, w, h);

type Draft = Omit<ShapeDef, "library">;

const BASIC: Draft[] = [
  {
    key: "basic.rect",
    label: "Rectangle",
    description: "A plain box.",
    size: { w: 140, h: 80 },
    primitive: "rect",
    outline: (w, h) => rectP(0, 0, w, h),
    text: full,
  },
  {
    key: "basic.roundRect",
    label: "Rounded rectangle",
    description: "A box with rounded corners.",
    size: { w: 140, h: 80 },
    outline: (w, h) => roundRectP(0, 0, w, h, 12),
    text: (w, h) => inset(w, h, 0, 0, 0, 0),
  },
  {
    key: "basic.ellipse",
    label: "Ellipse",
    description: "An ellipse, or a circle when width and height match.",
    size: { w: 140, h: 80 },
    primitive: "ellipse",
    outline: (w, h) => ellipseP(w / 2, h / 2, w / 2, h / 2),
    text: (w, h) => ({ ...full(w, h), innerWidth: w * 0.7 }),
  },
  {
    key: "basic.diamond",
    label: "Diamond",
    description: "A rhombus with its corners on the sides.",
    size: { w: 140, h: 100 },
    primitive: "diamond",
    outline: diamondP,
    text: (w, h) => ({ ...full(w, h), innerWidth: w * 0.5 }),
  },
  {
    key: "basic.triangle",
    label: "Triangle",
    description: "A triangle pointing up.",
    size: { w: 120, h: 100 },
    outline: (w, h) => poly([[w / 2, 0], [w, h], [0, h]]),
    text: (w, h) => inset(w, h, w * 0.25, h * 0.42, w * 0.25, h * 0.04),
  },
  {
    key: "basic.hexagon",
    label: "Hexagon",
    description: "A six-sided shape with pointed left and right ends.",
    size: { w: 140, h: 90 },
    outline: (w, h) => {
      const i = Math.min(w * 0.25, h * 0.6);
      return poly([[i, 0], [w - i, 0], [w, h / 2], [w - i, h], [i, h], [0, h / 2]]);
    },
    text: (w, h) => inset(w, h, Math.min(w * 0.25, h * 0.6) * 0.6, 0, Math.min(w * 0.25, h * 0.6) * 0.6, 0),
  },
  {
    key: "basic.parallelogram",
    label: "Parallelogram",
    description: "A box slanted to the right.",
    size: { w: 150, h: 80 },
    outline: parallelogramP,
    text: (w, h) => inset(w, h, skew(w, h), 0, skew(w, h), 0),
  },
  {
    key: "basic.cylinder",
    label: "Cylinder",
    description: "A can with an elliptical top.",
    size: { w: 100, h: 110 },
    outline: (w, h) => cylinderP(0, 0, w, h, cylinderCap(h)),
    details: (w, h) => [rimP(0, cylinderCap(h), w, cylinderCap(h))],
    text: (w, h) => inset(w, h, 4, cylinderCap(h) * 2, 4, cylinderCap(h)),
  },
  {
    key: "basic.cloud",
    label: "Cloud",
    description: "A cloud outline.",
    size: { w: 150, h: 100 },
    outline: cloudP,
    text: (w, h) => inset(w, h, w * 0.15, h * 0.28, w * 0.15, h * 0.2),
  },
];

const FLOW: Draft[] = [
  {
    key: "flow.process",
    label: "Process",
    description: "A step or action.",
    size: { w: 140, h: 70 },
    outline: (w, h) => rectP(0, 0, w, h),
    text: full,
  },
  {
    key: "flow.decision",
    label: "Decision",
    description: "A question with two or more ways out.",
    size: { w: 140, h: 100 },
    outline: diamondP,
    text: (w, h) => ({ ...full(w, h), innerWidth: w * 0.5 }),
  },
  {
    key: "flow.terminator",
    label: "Terminator",
    description: "The start or end of a flow.",
    size: { w: 140, h: 60 },
    outline: terminatorP,
    text: (w, h) => inset(w, h, Math.min(h / 2, w / 2) * 0.4, 0, Math.min(h / 2, w / 2) * 0.4, 0),
  },
  {
    key: "flow.data",
    label: "Data",
    description: "Input or output, drawn as a slanted box.",
    size: { w: 150, h: 70 },
    outline: parallelogramP,
    text: (w, h) => inset(w, h, skew(w, h), 0, skew(w, h), 0),
  },
  {
    key: "flow.document",
    label: "Document",
    description: "A document with a wavy bottom edge.",
    size: { w: 140, h: 80 },
    outline: documentP,
    text: (w, h) => inset(w, h, 0, 0, 0, h * 0.18),
  },
  {
    key: "flow.predefined",
    label: "Predefined process",
    description: "A step defined elsewhere, with double side bars.",
    size: { w: 140, h: 70 },
    outline: (w, h) => rectP(0, 0, w, h),
    details: (w, h) => {
      const x = Math.min(12, w * 0.1);
      return [`${M(x, 0)} V ${f(h)}`, `${M(w - x, 0)} V ${f(h)}`];
    },
    text: (w, h) => inset(w, h, Math.min(12, w * 0.1), 0, Math.min(12, w * 0.1), 0),
  },
  {
    key: "flow.manualInput",
    label: "Manual input",
    description: "Data typed in by a person, with a sloped top.",
    size: { w: 140, h: 70 },
    outline: (w, h) => poly([[0, h * 0.2], [w, 0], [w, h], [0, h]]),
    text: (w, h) => inset(w, h, 0, h * 0.2, 0, 0),
  },
  {
    key: "flow.database",
    label: "Database",
    description: "Stored data, drawn as a can.",
    size: { w: 100, h: 110 },
    outline: (w, h) => cylinderP(0, 0, w, h, cylinderCap(h)),
    details: (w, h) => [rimP(0, cylinderCap(h), w, cylinderCap(h))],
    text: (w, h) => inset(w, h, 4, cylinderCap(h) * 2, 4, cylinderCap(h)),
  },
  {
    key: "flow.connector",
    label: "Connector",
    description: "A small circle that joins parts of a flow.",
    size: { w: 50, h: 50 },
    outline: (w, h) => ellipseP(w / 2, h / 2, w / 2, h / 2),
    text: (w, h) => ({ ...full(w, h), innerWidth: w * 0.7 }),
  },
  {
    key: "flow.offPage",
    label: "Off-page connector",
    description: "A link to the flow on another page.",
    size: { w: 70, h: 80 },
    outline: pentagonDownP,
    text: (w, h) => inset(w, h, 0, 0, 0, h * 0.3),
  },
];

const CLASS_DEFAULT = "ClassName\n---\n- attribute: Type\n---\n+ method(): Type";

const UML: Draft[] = [
  {
    key: "uml.class",
    label: "Class",
    description: "A class box with name, attributes and methods compartments.",
    size: { w: 180, h: 130 },
    compartments: true,
    defaultText: CLASS_DEFAULT,
    outline: (w, h) => rectP(0, 0, w, h),
    text: full,
  },
  {
    key: "uml.actor",
    label: "Actor",
    description: "A person or system that uses the system, drawn as a stick figure.",
    size: { w: 64, h: 110 },
    outline: (w, h) => {
      const ih = h - labelHeight(h);
      const cx = w / 2;
      const r = Math.min(ih * 0.13, w * 0.22);
      return [
        ellipseP(cx, r + 1, r, r),
        `${M(cx, r * 2 + 1)} V ${f(ih * 0.62)}`,
        `${M(w * 0.15, ih * 0.4)} H ${f(w * 0.85)}`,
        `${M(cx, ih * 0.62)} ${L(w * 0.2, ih)}`,
        `${M(cx, ih * 0.62)} ${L(w * 0.8, ih)}`,
      ].join(" ");
    },
    hit: wholeBox,
    text: labelBox,
  },
  {
    key: "uml.note",
    label: "Note",
    description: "A comment with a folded corner.",
    size: { w: 140, h: 80 },
    outline: (w, h) => {
      const k = noteFold(w, h);
      return poly([[0, 0], [w - k, 0], [w, k], [w, h], [0, h]]);
    },
    details: (w, h) => {
      const k = noteFold(w, h);
      return [`${M(w - k, 0)} V ${f(k)} H ${f(w)}`];
    },
    text: (w, h) => inset(w, h, 0, noteFold(w, h) * 0.5, 0, 0),
  },
  {
    key: "uml.package",
    label: "Package",
    description: "A folder-shaped group of elements.",
    size: { w: 160, h: 110 },
    outline: (w, h) => {
      const tw = Math.min(w * 0.4, 70);
      const th = Math.min(h * 0.16, 20);
      return poly([[0, 0], [tw, 0], [tw, th], [w, th], [w, h], [0, h]]);
    },
    details: (w, h) => {
      const th = Math.min(h * 0.16, 20);
      return [`${M(0, th)} H ${f(Math.min(w * 0.4, 70))}`];
    },
    text: (w, h) => inset(w, h, 0, Math.min(h * 0.16, 20), 0, 0),
  },
  {
    key: "uml.component",
    label: "Component",
    description: "A software component, marked with a small plug icon.",
    size: { w: 160, h: 90 },
    outline: (w, h) => rectP(0, 0, w, h),
    details: (w) => [rectP(w - 30, 8, 20, 14), rectP(w - 35, 11, 10, 3), rectP(w - 35, 17, 10, 3)],
    text: (w, h) => inset(w, h, 0, 24, 0, 0),
  },
  {
    key: "uml.useCase",
    label: "Use case",
    description: "One goal a user can reach, drawn as an ellipse.",
    size: { w: 160, h: 80 },
    outline: (w, h) => ellipseP(w / 2, h / 2, w / 2, h / 2),
    text: (w, h) => ({ ...full(w, h), innerWidth: w * 0.7 }),
  },
  {
    key: "uml.interface",
    label: "Interface",
    description: "A provided interface, drawn as a ball with a label.",
    size: { w: 56, h: 80 },
    outline: (w, h) => {
      const ih = h - labelHeight(h);
      const r = Math.min(w, ih) / 2;
      return ellipseP(w / 2, ih / 2, r, r);
    },
    hit: wholeBox,
    text: labelBox,
  },
];

/** The part of an icon's box above its label. */
const iconH = (h: number) => h - labelHeight(h);

const INFRA: Draft[] = [
  {
    key: "infra.server",
    label: "Server",
    description: "A rack server with status lights.",
    size: { w: 84, h: 98 },
    outline: (w, h) => roundRectP(0, 0, w, iconH(h), 5),
    details: (w, h) => {
      const ih = iconH(h);
      const out: string[] = [`${M(0, ih / 3)} H ${f(w)}`, `${M(0, (ih * 2) / 3)} H ${f(w)}`];
      for (let i = 0; i < 3; i++) {
        const cy = (ih / 3) * (i + 0.5);
        out.push(ellipseP(w * 0.17, cy, 2.5, 2.5), `${M(w * 0.4, cy)} H ${f(w * 0.82)}`);
      }
      return out;
    },
    hit: wholeBox,
    text: labelBox,
  },
  {
    key: "infra.database",
    label: "Database",
    description: "A database, drawn as a can with a ring.",
    size: { w: 84, h: 98 },
    outline: (w, h) => cylinderP(0, 0, w, iconH(h), cylinderCap(iconH(h))),
    details: (w, h) => {
      const ih = iconH(h);
      const ry = cylinderCap(ih);
      return [rimP(0, ry, w, ry), rimP(0, ih * 0.5, w, ry)];
    },
    hit: wholeBox,
    text: labelBox,
  },
  {
    key: "infra.cloud",
    label: "Cloud",
    description: "A cloud service or the internet.",
    size: { w: 100, h: 98 },
    outline: (w, h) => cloudP(w, iconH(h)),
    hit: wholeBox,
    text: labelBox,
  },
  {
    key: "infra.user",
    label: "User",
    description: "A person, drawn as head and shoulders.",
    size: { w: 84, h: 98 },
    outline: (w, h) => {
      const ih = iconH(h);
      const r = Math.min(w, ih) * 0.21;
      return [
        ellipseP(w / 2, r + 2, r, r),
        unit(w, ih, ["M", 0.14, 1, "C", 0.14, 0.62, 0.3, 0.52, 0.5, 0.52, "C", 0.7, 0.52, 0.86, 0.62, 0.86, 1, "Z"]),
      ].join(" ");
    },
    hit: wholeBox,
    text: labelBox,
  },
  {
    key: "infra.laptop",
    label: "Laptop",
    description: "A laptop computer.",
    size: { w: 96, h: 98 },
    outline: (w, h) => {
      const ih = iconH(h);
      return [
        roundRectP(w * 0.12, 0, w * 0.76, ih * 0.72, 3),
        poly([[0, ih * 0.82], [w, ih * 0.82], [w * 0.94, ih], [w * 0.06, ih]]),
      ].join(" ");
    },
    details: (w, h) => {
      const ih = iconH(h);
      return [roundRectP(w * 0.17, ih * 0.06, w * 0.66, ih * 0.58, 1)];
    },
    hit: wholeBox,
    text: labelBox,
  },
  {
    key: "infra.mobile",
    label: "Mobile",
    description: "A phone or tablet.",
    size: { w: 84, h: 98 },
    outline: (w, h) => {
      const ih = iconH(h);
      const pw = Math.min(w * 0.6, ih * 0.58);
      return roundRectP((w - pw) / 2, 0, pw, ih, 6);
    },
    details: (w, h) => {
      const ih = iconH(h);
      const pw = Math.min(w * 0.6, ih * 0.58);
      const x = (w - pw) / 2;
      return [`${M(w / 2 - pw * 0.15, 6)} H ${f(w / 2 + pw * 0.15)}`, ellipseP(w / 2, ih - 7, 2.5, 2.5), rectP(x + 5, 12, pw - 10, ih - 28)];
    },
    hit: wholeBox,
    text: labelBox,
  },
  {
    key: "infra.globe",
    label: "Globe",
    description: "The web, drawn as a globe with meridians.",
    size: { w: 84, h: 98 },
    outline: (w, h) => {
      const ih = iconH(h);
      const r = Math.min(w, ih) / 2;
      return ellipseP(w / 2, ih / 2, r, r);
    },
    details: (w, h) => {
      const ih = iconH(h);
      const r = Math.min(w, ih) / 2;
      const cx = w / 2;
      const cy = ih / 2;
      return [
        `${M(cx - r, cy)} H ${f(cx + r)}`,
        ellipseP(cx, cy, r * 0.42, r),
        `${M(cx - r * 0.87, cy - r * 0.5)} H ${f(cx + r * 0.87)}`,
        `${M(cx - r * 0.87, cy + r * 0.5)} H ${f(cx + r * 0.87)}`,
      ];
    },
    hit: wholeBox,
    text: labelBox,
  },
  {
    key: "infra.queue",
    label: "Queue",
    description: "A message queue, drawn as cells with an arrow.",
    size: { w: 100, h: 98 },
    outline: (w, h) => {
      const ih = iconH(h);
      return roundRectP(0, ih * 0.18, w, ih * 0.5, 4);
    },
    details: (w, h) => {
      const ih = iconH(h);
      const top = ih * 0.18;
      const bottom = ih * 0.68;
      return [
        `${M(w * 0.25, top)} V ${f(bottom)}`,
        `${M(w * 0.5, top)} V ${f(bottom)}`,
        `${M(w * 0.75, top)} V ${f(bottom)}`,
        `${M(w * 0.1, ih * 0.88)} H ${f(w * 0.9)} ${L(w * 0.8, ih * 0.8)} ${M(w * 0.9, ih * 0.88)} ${L(w * 0.8, ih * 0.96)}`,
      ];
    },
    hit: wholeBox,
    text: labelBox,
  },
  {
    key: "infra.lock",
    label: "Lock",
    description: "A padlock for security and secrets.",
    size: { w: 84, h: 98 },
    outline: (w, h) => {
      const ih = iconH(h);
      return roundRectP(w * 0.12, ih * 0.44, w * 0.76, ih * 0.56, 5);
    },
    details: (w, h) => {
      const ih = iconH(h);
      return [
        unit(w, ih, ["M", 0.28, 0.44, "V", 0.3, "C", 0.28, 0.0, 0.72, 0.0, 0.72, 0.3, "V", 0.44]),
        ellipseP(w / 2, ih * 0.66, 3.5, 3.5),
        `${M(w / 2, ih * 0.66 + 3.5)} V ${f(ih * 0.8)}`,
      ];
    },
    hit: wholeBox,
    text: labelBox,
  },
];

export const SHAPES: ShapeDef[] = [
  ...BASIC.map((d): ShapeDef => ({ ...d, library: "basic" })),
  ...FLOW.map((d): ShapeDef => ({ ...d, library: "flow" })),
  ...UML.map((d): ShapeDef => ({ ...d, library: "uml" })),
  ...INFRA.map((d): ShapeDef => ({ ...d, library: "infra" })),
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
