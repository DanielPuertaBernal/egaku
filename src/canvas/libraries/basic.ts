// Basic library: general-purpose shapes.

import { poly, rectP, ellipseP, roundRectP, cylinderP, rimP, cylinderCap, full, inset, diamondP, parallelogramP, skew, cloudP, type Draft } from "./kit";

export const BASIC: Draft[] = [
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
