// UML library.

import { f, M, L, poly, rectP, ellipseP, roundRectP, diamondP, full, inset, noteFold, labelHeight, labelBox, wholeBox, iconH, containerHit, type Draft } from "./kit";

const CLASS_DEFAULT = "ClassName\n---\n- attribute: Type\n---\n+ method(): Type";

/** Concentric rings from `r` inward: with a normal stroke they read as a solid disc. */
function discRings(cx: number, cy: number, r: number, to = 0): string[] {
  const rings: string[] = [];
  for (let k = r; k > to + 0.5; k -= 1.5) rings.push(ellipseP(cx, cy, k, k));
  rings.push(ellipseP(cx, cy, 0.4, 0.4));
  return rings;
}

/** Horizontal strokes every 1.5 px: with a normal stroke they read as a solid bar. */
function barStrokes(w: number, h: number): string[] {
  const out: string[] = [];
  for (let y = 1; y < h; y += 1.5) out.push(`${M(0, y)} H ${f(w)}`);
  return out;
}

const SIGNAL_TIP = (w: number, h: number) => Math.min(w * 0.2, h * 0.4);
const NODE_DEPTH = (w: number, h: number) => Math.min(20, w * 0.15, h * 0.25);

export const UML: Draft[] = [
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

  // ── Class diagrams ──────────────────────────────────────────────────
  {
    key: "uml.interfaceClass",
    label: "Interface class",
    description: "A class box marked «interface», with name and operations compartments.",
    size: { w: 180, h: 110 },
    compartments: true,
    defaultText: "«interface»\nInterfaceName\n---\n+ method(): Type",
    outline: (w, h) => rectP(0, 0, w, h),
    text: full,
  },
  {
    key: "uml.enumeration",
    label: "Enumeration",
    description: "A class box marked «enumeration», with one literal per line.",
    size: { w: 160, h: 110 },
    compartments: true,
    defaultText: "«enumeration»\nEnumName\n---\nVALUE_ONE\nVALUE_TWO",
    outline: (w, h) => rectP(0, 0, w, h),
    text: full,
  },
  {
    key: "uml.abstractClass",
    label: "Abstract class",
    description: "A class box whose name is followed by {abstract}; italics are not available.",
    size: { w: 180, h: 140 },
    compartments: true,
    defaultText: "AbstractClass\n{abstract}\n---\n# attribute: Type\n---\n+ method(): Type",
    outline: (w, h) => rectP(0, 0, w, h),
    text: full,
  },
  {
    key: "uml.object",
    label: "Object",
    description: "An instance box with a name: Class header and attribute values; underlining is not available.",
    size: { w: 160, h: 90 },
    compartments: true,
    defaultText: "object: Class\n---\nattribute = value",
    outline: (w, h) => rectP(0, 0, w, h),
    text: full,
  },

  // ── Activity diagrams ───────────────────────────────────────────────
  {
    key: "uml.initial",
    label: "Initial node",
    description: "The start of an activity: a solid dot, drawn with nested rings.",
    size: { w: 40, h: 66 },
    outline: (w, h) => {
      const ih = iconH(h);
      const r = Math.min(w, ih) / 2;
      return ellipseP(w / 2, ih / 2, r, r);
    },
    details: (w, h) => {
      const ih = iconH(h);
      return discRings(w / 2, ih / 2, Math.min(w, ih) / 2 - 1.5);
    },
    hit: wholeBox,
    text: labelBox,
  },
  {
    key: "uml.final",
    label: "Final node",
    description: "The end of an activity: a ring around a solid dot, drawn with nested rings.",
    size: { w: 44, h: 70 },
    outline: (w, h) => {
      const ih = iconH(h);
      const r = Math.min(w, ih) / 2;
      return ellipseP(w / 2, ih / 2, r, r);
    },
    details: (w, h) => {
      const ih = iconH(h);
      const r = Math.min(w, ih) / 2;
      return discRings(w / 2, ih / 2, r * 0.62);
    },
    hit: wholeBox,
    text: labelBox,
  },
  {
    key: "uml.action",
    label: "Action",
    description: "One step of an activity, drawn as a rounded rectangle.",
    size: { w: 140, h: 60 },
    outline: (w, h) => roundRectP(0, 0, w, h, Math.min(14, h / 2)),
    text: full,
  },
  {
    key: "uml.decision",
    label: "Decision",
    description: "A branch or merge point of an activity, drawn as a small diamond.",
    size: { w: 56, h: 56 },
    outline: diamondP,
    text: (w, h) => ({ ...inset(w, h, w * 0.25, h * 0.25, w * 0.25, h * 0.25), innerWidth: w * 0.5 }),
  },
  {
    key: "uml.forkJoin",
    label: "Fork or join",
    description: "A thick bar that splits or joins parallel flows; rotate it for vertical flows. It looks solid because it is filled with fine strokes.",
    size: { w: 120, h: 12 },
    outline: (w, h) => rectP(0, 0, w, h),
    details: barStrokes,
    text: full,
  },
  {
    key: "uml.swimlane",
    label: "Swimlane",
    description: "A lane that groups activities by who does them, with a header band for the name.",
    size: { w: 180, h: 280 },
    defaultText: "Lane",
    outline: (w, h) => rectP(0, 0, w, h),
    details: (w, h) => [`${M(0, Math.min(32, h * 0.3))} H ${f(w)}`],
    container: true,
    hit: (w, h) => containerHit(w, h, Math.min(32, h * 0.3)),
    text: (w, h) => ({ x: 0, y: 0, w, h: Math.min(32, h * 0.3) }),
  },
  {
    key: "uml.sendSignal",
    label: "Send signal",
    description: "An action that sends a signal, drawn as a box with a pointed right end.",
    size: { w: 140, h: 60 },
    outline: (w, h) => {
      const k = SIGNAL_TIP(w, h);
      return poly([[0, 0], [w - k, 0], [w, h / 2], [w - k, h], [0, h]]);
    },
    text: (w, h) => inset(w, h, 0, 0, SIGNAL_TIP(w, h) * 0.6, 0),
  },
  {
    key: "uml.receiveSignal",
    label: "Receive signal",
    description: "An action that waits for a signal, drawn as a box with a notch on the left.",
    size: { w: 140, h: 60 },
    outline: (w, h) => {
      const k = SIGNAL_TIP(w, h);
      return poly([[0, 0], [w, 0], [w, h], [0, h], [k, h / 2]]);
    },
    text: (w, h) => inset(w, h, SIGNAL_TIP(w, h) * 0.6, 0, 0, 0),
  },

  // ── State diagrams ──────────────────────────────────────────────────
  {
    key: "uml.state",
    label: "State",
    description: "A state of an object, drawn as a rounded box with a name and an activities compartment.",
    size: { w: 160, h: 90 },
    compartments: true,
    defaultText: "State\n---\nentry / action",
    outline: (w, h) => roundRectP(0, 0, w, h, Math.min(14, h / 3)),
    text: full,
  },

  // ── Sequence diagrams ───────────────────────────────────────────────
  {
    key: "uml.lifeline",
    label: "Lifeline",
    description: "A participant of a sequence diagram: a head box and a dashed vertical line below it.",
    size: { w: 120, h: 240 },
    defaultText: "name: Class",
    outline: (w, h) => rectP(0, 0, w, Math.min(40, h * 0.3)),
    details: (w, h) => {
      const head = Math.min(40, h * 0.3);
      const out: string[] = [];
      for (let y = head; y < h; y += 12) out.push(`${M(w / 2, y + 1)} V ${f(Math.min(y + 7, h))}`);
      return out;
    },
    hit: wholeBox,
    text: (w, h) => ({ x: 0, y: 0, w, h: Math.min(40, h * 0.3) }),
  },
  {
    key: "uml.activation",
    label: "Activation",
    description: "A thin bar on a lifeline that shows when a participant is busy.",
    size: { w: 14, h: 90 },
    outline: (w, h) => rectP(0, 0, w, h),
    text: full,
  },
  {
    key: "uml.fragment",
    label: "Combined fragment",
    description: "A frame around part of a sequence, with a pentagon tag for its operator such as alt, loop or opt.",
    size: { w: 240, h: 140 },
    defaultText: "alt",
    outline: (w, h) => rectP(0, 0, w, h),
    details: (w, h) => {
      const tw = Math.min(56, w * 0.4);
      const th = Math.min(22, h * 0.3);
      return [poly([[0, 0], [tw, 0], [tw, th * 0.55], [tw - th * 0.45, th], [0, th]])];
    },
    container: true,
    hit: (w, h) => containerHit(w, h, Math.min(22, h * 0.3)),
    text: (w, h) => ({ x: 0, y: 0, w: Math.min(56, w * 0.4) - 6, h: Math.min(22, h * 0.3) }),
  },

  // ── Use case diagrams ───────────────────────────────────────────────
  {
    key: "uml.systemBoundary",
    label: "System boundary",
    description: "A large box that holds the use cases of one system, with its title at the top.",
    size: { w: 280, h: 220 },
    defaultText: "System",
    outline: (w, h) => rectP(0, 0, w, h),
    container: true,
    hit: (w, h) => containerHit(w, h, Math.min(32, h * 0.3)),
    text: (w, h) => ({ x: 0, y: 0, w, h: Math.min(32, h * 0.3) }),
  },

  // ── Deployment diagrams ─────────────────────────────────────────────
  {
    key: "uml.node",
    label: "Node",
    description: "A machine or runtime environment, drawn as a 3D box.",
    size: { w: 150, h: 110 },
    outline: (w, h) => {
      const d = NODE_DEPTH(w, h);
      return poly([[0, d], [d, 0], [w, 0], [w, h - d], [w - d, h], [0, h]]);
    },
    details: (w, h) => {
      const d = NODE_DEPTH(w, h);
      return [`${M(0, d)} H ${f(w - d)} V ${f(h)}`, `${M(w - d, d)} ${L(w, 0)}`];
    },
    text: (w, h) => inset(w, h, 0, NODE_DEPTH(w, h), NODE_DEPTH(w, h), 0),
  },
  {
    key: "uml.artifact",
    label: "Artifact",
    description: "A file or build output that is deployed, drawn as a page with a folded corner and a stereotype line.",
    size: { w: 120, h: 100 },
    defaultText: "«artifact»\nfile.jar",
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
];
