// Entity-relationship library: entities, relationships and attributes.

import { f, M, poly, rectP, ellipseP, roundRectP, diamondP, full, inset, type Draft } from "./kit";

/** A diamond shrunk by `t` px on every side, measured perpendicular to its edges. */
function innerDiamondP(w: number, h: number, t: number): string {
  const a = w / 2;
  const b = h / 2;
  const diag = Math.hypot(a, b);
  const ia = Math.max(a - (t * diag) / b, 1);
  const ib = Math.max(b - (t * diag) / a, 1);
  return poly([[a, b - ib], [a + ia, b], [a, b + ib], [a - ia, b]]);
}

const DIAMOND_TEXT = (w: number, h: number) => ({
  ...inset(w, h, w * 0.1, h * 0.2, w * 0.1, h * 0.2),
  innerWidth: w * 0.8,
});
const ELLIPSE_TEXT = (w: number, h: number) => ({ ...full(w, h), innerWidth: w * 0.7 });

export const ER: Draft[] = [
  {
    key: "er.entity",
    label: "Entity",
    description: "A thing the model stores, drawn as a table with a header band and attribute rows.",
    size: { w: 160, h: 110 },
    compartments: true,
    defaultText: "Entity\n---\nid PK\nname",
    outline: (w, h) => rectP(0, 0, w, h),
    text: full,
  },
  {
    key: "er.weakEntity",
    label: "Weak entity",
    description: "An entity that depends on another one to be identified, drawn with a double border.",
    size: { w: 140, h: 70 },
    defaultText: "Weak entity",
    outline: (w, h) => rectP(0, 0, w, h),
    details: (w, h) => [rectP(5, 5, w - 10, h - 10)],
    text: (w, h) => inset(w, h, 6, 6, 6, 6),
  },
  {
    key: "er.relationship",
    label: "Relationship",
    description: "How entities relate, drawn as a diamond.",
    size: { w: 160, h: 96 },
    defaultText: "Relationship",
    outline: diamondP,
    text: DIAMOND_TEXT,
  },
  {
    key: "er.identifyingRelationship",
    label: "Identifying relationship",
    description: "The relationship that identifies a weak entity, drawn as a double diamond.",
    size: { w: 170, h: 104 },
    defaultText: "Identifies",
    outline: diamondP,
    details: (w, h) => [innerDiamondP(w, h, 5)],
    text: DIAMOND_TEXT,
  },
  {
    key: "er.attribute",
    label: "Attribute",
    description: "A property of an entity, drawn as an ellipse.",
    size: { w: 130, h: 60 },
    defaultText: "attribute",
    outline: (w, h) => ellipseP(w / 2, h / 2, w / 2, h / 2),
    text: ELLIPSE_TEXT,
  },
  {
    key: "er.keyAttribute",
    label: "Key attribute",
    description: "An attribute that identifies the entity, drawn as an ellipse with a rule under the label (matched to the default 16 px text; text underline is not available).",
    size: { w: 130, h: 60 },
    defaultText: "id",
    outline: (w, h) => ellipseP(w / 2, h / 2, w / 2, h / 2),
    details: (w, h) => [`${M(w * 0.32, h / 2 + 11)} H ${f(w * 0.68)}`],
    text: ELLIPSE_TEXT,
  },
  {
    key: "er.multivaluedAttribute",
    label: "Multivalued attribute",
    description: "An attribute that can hold several values, drawn as a double ellipse.",
    size: { w: 140, h: 66 },
    defaultText: "attribute",
    outline: (w, h) => ellipseP(w / 2, h / 2, w / 2, h / 2),
    details: (w, h) => [ellipseP(w / 2, h / 2, w / 2 - 5, h / 2 - 5)],
    text: (w, h) => ({ ...full(w, h), innerWidth: w * 0.6 }),
  },
  {
    key: "er.derivedAttribute",
    label: "Derived attribute",
    description: "An attribute computed from others, drawn as an ellipse with a dashed inner ring (a dashed outline is not available per shape).",
    size: { w: 140, h: 66 },
    defaultText: "attribute",
    outline: (w, h) => ellipseP(w / 2, h / 2, w / 2, h / 2),
    details: (w, h) => {
      const rx = w / 2 - 5;
      const ry = h / 2 - 5;
      const steps = 28;
      const out: string[] = [];
      for (let i = 0; i < steps; i += 2) {
        const a0 = (i / steps) * Math.PI * 2;
        const a1 = ((i + 1) / steps) * Math.PI * 2;
        out.push(
          `${M(w / 2 + rx * Math.cos(a0), h / 2 + ry * Math.sin(a0))} L ${f(w / 2 + rx * Math.cos(a1))} ${f(h / 2 + ry * Math.sin(a1))}`,
        );
      }
      return out;
    },
    text: (w, h) => ({ ...full(w, h), innerWidth: w * 0.6 }),
  },
  {
    key: "er.table",
    label: "Table",
    description: "A database table: a header band with the table name, then one row per column; mark keys with PK and FK.",
    size: { w: 170, h: 120 },
    compartments: true,
    defaultText: "table_name\n---\nid  INT  PK\nname  TEXT\nowner_id  INT  FK",
    outline: (w, h) => rectP(0, 0, w, h),
    text: full,
  },
  {
    key: "er.view",
    label: "View",
    description: "A database view, drawn as a table with rounded corners and a view stereotype.",
    size: { w: 170, h: 110 },
    compartments: true,
    defaultText: "«view»\nview_name\n---\nid\nname",
    outline: (w, h) => roundRectP(0, 0, w, h, 12),
    text: full,
  },
];
