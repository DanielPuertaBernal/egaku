// Flowchart library.

import { f, M, poly, rectP, ellipseP, cylinderP, rimP, cylinderCap, full, inset, diamondP, parallelogramP, skew, terminatorP, documentP, pentagonDownP, type Draft } from "./kit";

export const FLOW: Draft[] = [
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
