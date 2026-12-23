// Infrastructure library: servers, devices and people.

import { f, M, L, poly, rectP, ellipseP, roundRectP, cylinderP, rimP, cylinderCap, unit, cloudP, labelBox, wholeBox, iconH, type Draft } from "./kit";

export const INFRA: Draft[] = [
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
