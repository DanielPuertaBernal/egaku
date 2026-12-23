// Infrastructure library: servers, devices and people.

import { f, M, L, poly, rectP, ellipseP, roundRectP, cylinderP, rimP, cylinderCap, unit, cloudP, labelBox, wholeBox, iconH, type Draft } from "./kit";
import { arrow, icon, line, personP } from "./iconKit";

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

  // ── Devices ───────────────────────────────────────────────────────────
  icon({
    key: "infra.desktop", label: "Desktop", description: "A desktop computer with a monitor and stand.",
    outline: (w, h) =>
      [roundRectP(w * 0.06, 0, w * 0.88, h * 0.68, 4), poly([[w * 0.42, h * 0.68], [w * 0.58, h * 0.68], [w * 0.64, h * 0.88], [w * 0.36, h * 0.88]]), roundRectP(w * 0.26, h * 0.88, w * 0.48, h * 0.12, 3)].join(" "),
    details: (w, h) => [roundRectP(w * 0.11, h * 0.07, w * 0.78, h * 0.5, 1)],
  }),
  icon({
    key: "infra.tablet", label: "Tablet", description: "A tablet held in landscape.",
    size: { w: 96, h: 98 },
    outline: (w, h) => roundRectP(w * 0.04, h * 0.06, w * 0.92, h * 0.88, 7),
    details: (w, h) => [rectP(w * 0.1, h * 0.16, w * 0.7, h * 0.68), ellipseP(w * 0.89, h * 0.5, 2.5, 2.5)],
  }),
  icon({
    key: "infra.printer", label: "Printer", description: "A printer with paper going in and out.",
    size: { w: 96, h: 98 },
    outline: (w, h) =>
      [rectP(w * 0.24, 0, w * 0.52, h * 0.32), roundRectP(0, h * 0.3, w, h * 0.42, 5), rectP(w * 0.2, h * 0.58, w * 0.6, h * 0.42)].join(" "),
    details: (w, h) => [
      ellipseP(w * 0.86, h * 0.44, 2.5, 2.5),
      line([w * 0.3, h * 0.74], [w * 0.7, h * 0.74]),
      line([w * 0.3, h * 0.86], [w * 0.6, h * 0.86]),
      line([w * 0.3, h * 0.1], [w * 0.7, h * 0.1]),
    ],
  }),
  icon({
    key: "infra.iotDevice", label: "IoT device", description: "A small connected device, drawn as a chip with pins.",
    outline: (w, h) => roundRectP(w * 0.28, h * 0.2, w * 0.44, h * 0.6, 4),
    details: (w, h) => {
      const out = [ellipseP(w / 2, h / 2, Math.min(w, h) * 0.1, Math.min(w, h) * 0.1)];
      for (const y of [0.33, 0.5, 0.67]) {
        out.push(line([w * 0.12, h * y], [w * 0.28, h * y]), line([w * 0.72, h * y], [w * 0.88, h * y]));
      }
      for (const x of [0.4, 0.6]) out.push(line([w * x, h * 0.04], [w * x, h * 0.2]), line([w * x, h * 0.8], [w * x, h * 0.96]));
      return out;
    },
  }),
  // ── Data center ───────────────────────────────────────────────────────
  icon({
    key: "infra.rack", label: "Rack", description: "A server cabinet with stacked units.",
    outline: (w, h) => roundRectP(w * 0.2, 0, w * 0.6, h, 3),
    details: (w, h) => {
      const out: string[] = [];
      for (let i = 0; i < 4; i++) {
        const y = (h / 4) * i;
        if (i > 0) out.push(line([w * 0.2, y], [w * 0.8, y]));
        out.push(ellipseP(w * 0.3, y + h * 0.125, 2, 2), line([w * 0.42, y + h * 0.125], [w * 0.7, y + h * 0.125]));
      }
      return out;
    },
  }),
  icon({
    key: "infra.dataCenter", label: "Data center", description: "A building that houses rows of server racks.",
    size: { w: 100, h: 98 },
    outline: (w, h) => poly([[0, h * 0.3], [w / 2, 0], [w, h * 0.3], [w, h], [0, h]]),
    details: (w, h) => {
      const out: string[] = [];
      for (const x of [0.14, 0.4, 0.66]) {
        out.push(rectP(w * x, h * 0.44, w * 0.2, h * 0.56), line([w * x, h * 0.62], [w * (x + 0.2), h * 0.62]), line([w * x, h * 0.8], [w * (x + 0.2), h * 0.8]));
      }
      return out;
    },
  }),
  icon({
    key: "infra.storageArray", label: "Storage array", description: "A NAS or SAN, drawn as stacked drive enclosures.",
    size: { w: 96, h: 98 },
    outline: (w, h) => [0, 0.37, 0.74].map((y) => roundRectP(0, h * y, w, h * 0.26, 3)).join(" "),
    details: (w, h) => {
      const out: string[] = [];
      for (const y of [0, 0.37, 0.74]) {
        for (let i = 0; i < 4; i++) out.push(rectP(w * (0.08 + i * 0.1), h * (y + 0.05), w * 0.07, h * 0.16));
        out.push(ellipseP(w * 0.85, h * (y + 0.13), 2.5, 2.5));
      }
      return out;
    },
  }),
  icon({
    key: "infra.backup", label: "Backup", description: "An archive box with a down arrow, for backups and archives.",
    outline: (w, h) => [rectP(0, h * 0.04, w, h * 0.26), rectP(w * 0.07, h * 0.3, w * 0.86, h * 0.68)].join(" "),
    details: (w, h) => [arrow(w / 2, h * 0.42, w / 2, h * 0.86, 7)],
  }),
  // ── People and places ─────────────────────────────────────────────────
  icon({
    key: "infra.users", label: "Users", description: "A group of people.",
    size: { w: 100, h: 98 },
    outline: (w, h) => [personP(w * 0.17, h * 0.2, w * 0.32, h * 0.8), personP(w * 0.83, h * 0.2, w * 0.32, h * 0.8), personP(w * 0.5, 0, w * 0.4, h)].join(" "),
  }),
  icon({
    key: "infra.office", label: "Office", description: "An office building with rows of windows.",
    size: { w: 96, h: 98 },
    outline: (w, h) => [rectP(w * 0.18, 0, w * 0.52, h), rectP(w * 0.7, h * 0.36, w * 0.24, h * 0.64)].join(" "),
    details: (w, h) => {
      const out: string[] = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 2; c++) out.push(rectP(w * (0.26 + c * 0.22), h * (0.08 + r * 0.17), w * 0.12, h * 0.1));
      }
      for (let r = 0; r < 2; r++) out.push(rectP(w * 0.77, h * (0.45 + r * 0.2), w * 0.1, h * 0.1));
      out.push(rectP(w * 0.38, h * 0.8, w * 0.12, h * 0.2));
      return out;
    },
  }),
  // ── Services ──────────────────────────────────────────────────────────
  icon({
    key: "infra.mail", label: "Mail", description: "An email message or mail server, drawn as an envelope.",
    size: { w: 96, h: 98 },
    outline: (w, h) => roundRectP(0, h * 0.12, w, h * 0.76, 4),
    details: (w, h) => [line([0, h * 0.12], [w / 2, h * 0.52], [w, h * 0.12]), line([0, h * 0.88], [w * 0.36, h * 0.46]), line([w, h * 0.88], [w * 0.64, h * 0.46])],
  }),
  icon({
    key: "infra.webBrowser", label: "Web browser", description: "A browser window with an address bar.",
    size: { w: 100, h: 98 },
    outline: (w, h) => roundRectP(0, 0, w, h, 5),
    details: (w, h) => [
      line([0, h * 0.22], [w, h * 0.22]),
      ellipseP(w * 0.08, h * 0.11, 2, 2),
      ellipseP(w * 0.15, h * 0.11, 2, 2),
      ellipseP(w * 0.22, h * 0.11, 2, 2),
      roundRectP(w * 0.3, h * 0.05, w * 0.62, h * 0.12, 3),
      rectP(w * 0.1, h * 0.36, w * 0.8, h * 0.46),
    ],
  }),
  icon({
    key: "infra.application", label: "Application", description: "An application window with a sidebar and content.",
    size: { w: 100, h: 98 },
    outline: (w, h) => roundRectP(0, 0, w, h, 5),
    details: (w, h) => [
      line([0, h * 0.2], [w, h * 0.2]),
      ellipseP(w * 0.07, h * 0.1, 2, 2),
      ellipseP(w * 0.14, h * 0.1, 2, 2),
      line([w * 0.3, h * 0.2], [w * 0.3, h]),
      line([w * 0.08, h * 0.38], [w * 0.22, h * 0.38]),
      line([w * 0.08, h * 0.54], [w * 0.22, h * 0.54]),
      line([w * 0.08, h * 0.7], [w * 0.22, h * 0.7]),
      rectP(w * 0.4, h * 0.32, w * 0.46, h * 0.22),
      line([w * 0.4, h * 0.7], [w * 0.86, h * 0.7]),
      line([w * 0.4, h * 0.84], [w * 0.7, h * 0.84]),
    ],
  }),
  icon({
    key: "infra.api", label: "API", description: "An API, drawn as curly braces inside a box.",
    size: { w: 96, h: 98 },
    outline: (w, h) => roundRectP(0, h * 0.06, w, h * 0.88, 10),
    details: (w, h) => [
      unit(w, h, ["M", 0.4, 0.22, "Q", 0.3, 0.22, 0.3, 0.34, "V", 0.42, "Q", 0.3, 0.5, 0.2, 0.5, "Q", 0.3, 0.5, 0.3, 0.58, "V", 0.66, "Q", 0.3, 0.78, 0.4, 0.78]),
      unit(w, h, ["M", 0.6, 0.22, "Q", 0.7, 0.22, 0.7, 0.34, "V", 0.42, "Q", 0.7, 0.5, 0.8, 0.5, "Q", 0.7, 0.5, 0.7, 0.58, "V", 0.66, "Q", 0.7, 0.78, 0.6, 0.78]),
      ellipseP(w * 0.5, h * 0.5, 2, 2),
    ],
  }),
];
