// UML library.

import { f, M, L, poly, rectP, ellipseP, full, inset, noteFold, labelHeight, labelBox, wholeBox, type Draft } from "./kit";

const CLASS_DEFAULT = "ClassName\n---\n- attribute: Type\n---\n+ method(): Type";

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
];
