// Cloud library: generic cloud services and zones, without vendor logos.

import { M, poly, rectP, ellipseP, roundRectP, cylinderP, rimP, unit, type Draft } from "./kit";
import { arc, arrow, gear, hexagonP, icon, line, zone } from "./iconKit";

/** Three strokes that turn a hexagon into a cube. */
const cubeLines = (cx: number, cy: number, r: number) =>
  [210, 330, 90].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return line([cx, cy], [cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  });

export const CLOUD: Draft[] = [
  // ── Zones ─────────────────────────────────────────────────────────────
  zone({
    key: "cloud.region", label: "Region", description: "A zone box for a cloud region.",
    radius: 12,
    badge: (x, y, s) => [ellipseP(x, y - s * 0.15, s * 0.3, s * 0.3), line([x - s * 0.22, y + s * 0.07], [x, y + s * 0.5], [x + s * 0.22, y + s * 0.07])],
  }),
  zone({
    key: "cloud.availabilityZone", label: "Availability zone", description: "A zone box for an isolated availability zone inside a region.",
    radius: 4,
    badge: (x, y, s) => [rectP(x - s * 0.5, y - s * 0.3, s * 0.4, s * 0.6), rectP(x + s * 0.1, y - s * 0.3, s * 0.4, s * 0.6)],
  }),
  zone({
    key: "cloud.vpc", label: "Virtual private cloud", description: "A zone box for a virtual private network in the cloud.",
    radius: 8,
    badge: (x, y, s) => [
      rectP(x - s * 0.3, y - s * 0.05, s * 0.6, s * 0.45),
      `${M(x - s * 0.18, y - s * 0.05)} V ${y - s * 0.22} C ${x - s * 0.18} ${y - s * 0.55} ${x + s * 0.18} ${y - s * 0.55} ${x + s * 0.18} ${y - s * 0.22} V ${y - s * 0.05}`,
    ],
  }),
  // ── Compute ───────────────────────────────────────────────────────────
  icon({
    key: "cloud.virtualMachine", label: "Virtual machine", description: "A virtual machine, drawn as a cube in a box.",
    outline: (w, h) => roundRectP(0, 0, w, h, 6),
    details: (w, h) => {
      const r = Math.min(w, h) * 0.34;
      return [hexagonP(w / 2, h / 2, r), ...cubeLines(w / 2, h / 2, r)];
    },
  }),
  icon({
    key: "cloud.container", label: "Container", description: "A container, drawn as a corrugated shipping box.",
    size: { w: 96, h: 98 },
    outline: (w, h) => rectP(0, h * 0.14, w, h * 0.72),
    details: (w, h) => Array.from({ length: 5 }, (_, i) => line([w * (0.14 + i * 0.18), h * 0.14], [w * (0.14 + i * 0.18), h * 0.86])),
  }),
  icon({
    key: "cloud.containerCluster", label: "Container cluster", description: "An orchestrated cluster, drawn as a hexagon wheel.",
    outline: (w, h) => hexagonP(w / 2, h / 2, Math.min(w * 0.58, h * 0.5)),
    details: (w, h) => {
      const r = Math.min(w * 0.58, h * 0.5);
      const hub = r * 0.22;
      const out = [ellipseP(w / 2, h / 2, hub, hub), ellipseP(w / 2, h / 2, r * 0.62, r * 0.62)];
      for (let i = 0; i < 6; i++) {
        const a = ((i * 60 - 90) * Math.PI) / 180;
        out.push(line([w / 2 + hub * Math.cos(a), h / 2 + hub * Math.sin(a)], [w / 2 + r * 0.62 * Math.cos(a), h / 2 + r * 0.62 * Math.sin(a)]));
      }
      return out;
    },
  }),
  icon({
    key: "cloud.function", label: "Function", description: "Serverless code, drawn with a lambda symbol.",
    outline: (w, h) => roundRectP(w * 0.04, 0, w * 0.92, h, 8),
    details: (w, h) => [unit(w, h, ["M", 0.3, 0.2, "H", 0.42, "L", 0.7, 0.8]), unit(w, h, ["M", 0.56, 0.5, "L", 0.3, 0.8])],
  }),
  icon({
    key: "cloud.autoScaling", label: "Auto scaling", description: "A group that grows and shrinks on demand, with arrows pointing out.",
    outline: (w, h) => roundRectP(w * 0.32, h * 0.3, w * 0.36, h * 0.4, 4),
    details: (w, h) => [
      arrow(w * 0.32, h * 0.3, w * 0.1, h * 0.06, 6),
      arrow(w * 0.68, h * 0.3, w * 0.9, h * 0.06, 6),
      arrow(w * 0.32, h * 0.7, w * 0.1, h * 0.94, 6),
      arrow(w * 0.68, h * 0.7, w * 0.9, h * 0.94, 6),
    ],
  }),
  // ── Storage ───────────────────────────────────────────────────────────
  icon({
    key: "cloud.objectStorage", label: "Object storage", description: "Object storage, drawn as a bucket.",
    outline: (w, h) => unit(w, h, ["M", 0.05, 0.2, "L", 0.16, 0.9, "C", 0.18, 1.0, 0.82, 1.0, 0.84, 0.9, "L", 0.95, 0.2, "Z"]),
    details: (w, h) => [ellipseP(w / 2, h * 0.2, w * 0.45, h * 0.13), line([w * 0.3, h * 0.5], [w * 0.7, h * 0.5]), line([w * 0.32, h * 0.7], [w * 0.68, h * 0.7])],
  }),
  icon({
    key: "cloud.blockStorage", label: "Block storage", description: "Block storage, drawn as a disk drive.",
    size: { w: 96, h: 98 },
    outline: (w, h) => roundRectP(0, h * 0.04, w, h * 0.92, 6),
    details: (w, h) => {
      const r = Math.min(w * 0.3, h * 0.38);
      return [ellipseP(w * 0.4, h * 0.5, r, r), ellipseP(w * 0.4, h * 0.5, r * 0.25, r * 0.25), line([w * 0.86, h * 0.18], [w * 0.5, h * 0.46]), ellipseP(w * 0.86, h * 0.84, 2.5, 2.5)];
    },
  }),
  icon({
    key: "cloud.fileStorage", label: "File storage", description: "A shared file system, drawn as a folder.",
    size: { w: 96, h: 98 },
    outline: (w, h) => unit(w, h, ["M", 0, 0.1, "H", 0.38, "L", 0.48, 0.24, "H", 1, "V", 0.92, "H", 0, "Z"]),
    details: (w, h) => [line([0, h * 0.4], [w, h * 0.4])],
  }),
  // ── Data ──────────────────────────────────────────────────────────────
  icon({
    key: "cloud.managedDatabase", label: "Managed database", description: "A database run by the provider, drawn as a can with a gear.",
    size: { w: 96, h: 98 },
    outline: (w, h) => cylinderP(0, 0, w * 0.7, h, Math.max(5, h * 0.13)),
    details: (w, h) => {
      const ry = Math.max(5, h * 0.13);
      return [rimP(0, ry, w * 0.7, ry), rimP(0, h * 0.5, w * 0.7, ry), ...gear(w * 0.84, h * 0.76, Math.min(w, h) * 0.12, 8)];
    },
  }),
  icon({
    key: "cloud.cache", label: "Cache", description: "An in-memory cache, drawn with a lightning bolt.",
    outline: (w, h) => roundRectP(w * 0.04, 0, w * 0.92, h, 8),
    details: (w, h) => [unit(w, h, ["M", 0.56, 0.1, "L", 0.28, 0.56, "H", 0.48, "L", 0.42, 0.9, "L", 0.72, 0.44, "H", 0.52, "Z"])],
  }),
  icon({
    key: "cloud.dataWarehouse", label: "Data warehouse", description: "Analytical storage, drawn as stacked discs.",
    outline: (w, h) => {
      const ry = Math.max(4, h * 0.09);
      return [0, 0.33, 0.66].map((y) => cylinderP(0, h * y, w, h * 0.34, ry)).join(" ");
    },
    details: (w, h) => {
      const ry = Math.max(4, h * 0.09);
      return [0, 0.33, 0.66].map((y) => rimP(0, h * y + ry, w, ry));
    },
  }),
  // ── Integration ───────────────────────────────────────────────────────
  icon({
    key: "cloud.messageQueue", label: "Message queue", description: "A queue of messages in transit, drawn as a pipe with an arrow.",
    size: { w: 100, h: 98 },
    outline: (w, h) => roundRectP(0, h * 0.2, w, h * 0.5, 4),
    details: (w, h) => [
      rectP(w * 0.08, h * 0.35, w * 0.14, h * 0.2),
      rectP(w * 0.28, h * 0.35, w * 0.14, h * 0.2),
      rectP(w * 0.48, h * 0.35, w * 0.14, h * 0.2),
      arrow(w * 0.68, h * 0.45, w * 0.92, h * 0.45, 5),
      arrow(w * 0.1, h * 0.88, w * 0.9, h * 0.88, 5),
    ],
  }),
  icon({
    key: "cloud.eventBus", label: "Event bus", description: "A bus that connects event publishers and subscribers.",
    size: { w: 100, h: 98 },
    outline: (w, h) =>
      [roundRectP(0, h * 0.42, w, h * 0.16, 4), roundRectP(w * 0.08, 0, w * 0.22, h * 0.2, 3), roundRectP(w * 0.7, 0, w * 0.22, h * 0.2, 3), roundRectP(w * 0.08, h * 0.8, w * 0.22, h * 0.2, 3), roundRectP(w * 0.7, h * 0.8, w * 0.22, h * 0.2, 3)].join(" "),
    details: (w, h) => [
      arrow(w * 0.19, h * 0.2, w * 0.19, h * 0.42, 5),
      arrow(w * 0.81, h * 0.2, w * 0.81, h * 0.42, 5),
      arrow(w * 0.19, h * 0.58, w * 0.19, h * 0.8, 5),
      arrow(w * 0.81, h * 0.58, w * 0.81, h * 0.8, 5),
    ],
  }),
  icon({
    key: "cloud.stream", label: "Data stream", description: "A continuous stream of records, drawn as flowing waves.",
    size: { w: 100, h: 98 },
    outline: (w, h) => roundRectP(0, h * 0.1, w, h * 0.8, 8),
    details: (w, h) =>
      [0.3, 0.5, 0.7].map((y) => unit(w, h, ["M", 0.08, y, "C", 0.22, y - 0.14, 0.34, y - 0.14, 0.46, y, "C", 0.58, y + 0.14, 0.7, y + 0.14, 0.82, y]) + ` ${arrowTip(w * 0.82, h * y)}`),
  }),
  icon({
    key: "cloud.apiGateway", label: "API gateway", description: "A gateway where several calls enter and leave through one door.",
    size: { w: 100, h: 98 },
    outline: (w, h) => roundRectP(w * 0.4, 0, w * 0.2, h, 4),
    details: (w, h) => [0.22, 0.5, 0.78].flatMap((y) => [arrow(0, h * y, w * 0.4, h * y, 5), arrow(w * 0.6, h * y, w, h * y, 5)]),
  }),
  icon({
    key: "cloud.cdn", label: "CDN", description: "A content delivery network, drawn as a globe with edge nodes.",
    outline: (w, h) => ellipseP(w / 2, h / 2, Math.min(w, h) * 0.3, Math.min(w, h) * 0.3),
    details: (w, h) => {
      const r = Math.min(w, h) * 0.3;
      const out = [ellipseP(w / 2, h / 2, r * 0.45, r), line([w / 2 - r, h / 2], [w / 2 + r, h / 2])];
      for (const [x, y] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) {
        const dx = w * x - w / 2;
        const dy = h * y - h / 2;
        const len = Math.hypot(dx, dy);
        out.push(ellipseP(w * x, h * y, 3, 3), line([w * x - (dx / len) * 3, h * y - (dy / len) * 3], [w / 2 + (dx / len) * r, h / 2 + (dy / len) * r]));
      }
      return out;
    },
  }),
  // ── Security ──────────────────────────────────────────────────────────
  icon({
    key: "cloud.identity", label: "Identity and access", description: "Identity and access management, drawn as a badge.",
    size: { w: 96, h: 98 },
    outline: (w, h) => roundRectP(0, h * 0.12, w, h * 0.84, 6),
    details: (w, h) => [
      roundRectP(w * 0.4, h * 0.04, w * 0.2, h * 0.14, 3),
      ellipseP(w * 0.27, h * 0.44, w * 0.1, w * 0.1),
      unit(w, h, ["M", 0.1, 0.84, "C", 0.1, 0.66, 0.44, 0.66, 0.44, 0.84]),
      line([w * 0.56, h * 0.42], [w * 0.86, h * 0.42]),
      line([w * 0.56, h * 0.58], [w * 0.86, h * 0.58]),
      line([w * 0.56, h * 0.74], [w * 0.76, h * 0.74]),
    ],
  }),
  icon({
    key: "cloud.secrets", label: "Secrets vault", description: "A vault for keys and secrets, drawn as a safe with a dial.",
    outline: (w, h) => roundRectP(w * 0.06, 0, w * 0.88, h * 0.92, 5),
    details: (w, h) => {
      const r = Math.min(w, h) * 0.3;
      const cx = w * 0.46;
      const cy = h * 0.46;
      return [
        ellipseP(cx, cy, r, r),
        ellipseP(cx, cy, r * 0.3, r * 0.3),
        line([cx, cy - r], [cx, cy - r * 0.3]),
        line([cx, cy + r], [cx, cy + r * 0.3]),
        line([cx - r, cy], [cx - r * 0.3, cy]),
        line([cx + r, cy], [cx + r * 0.3, cy]),
        line([w * 0.2, h * 0.92], [w * 0.2, h]),
        line([w * 0.8, h * 0.92], [w * 0.8, h]),
        line([w * 0.9, h * 0.34], [w * 0.9, h * 0.58]),
      ];
    },
  }),
  // ── Operations ────────────────────────────────────────────────────────
  icon({
    key: "cloud.monitoring", label: "Monitoring", description: "Metrics and dashboards, drawn as a chart.",
    size: { w: 100, h: 98 },
    outline: (w, h) => roundRectP(0, 0, w, h, 6),
    details: (w, h) => [
      line([w * 0.12, h * 0.16], [w * 0.12, h * 0.84], [w * 0.9, h * 0.84]),
      line([w * 0.2, h * 0.68], [w * 0.4, h * 0.44], [w * 0.55, h * 0.58], [w * 0.74, h * 0.24], [w * 0.9, h * 0.38]),
    ],
  }),
  icon({
    key: "cloud.logs", label: "Logs", description: "Log files, drawn as a page of lines.",
    outline: (w, h) => poly([[w * 0.12, 0], [w * 0.66, 0], [w * 0.88, h * 0.22], [w * 0.88, h], [w * 0.12, h]]),
    details: (w, h) => [
      line([w * 0.66, 0], [w * 0.66, h * 0.22], [w * 0.88, h * 0.22]),
      ...[0.4, 0.56, 0.72, 0.88].flatMap((y) => [ellipseP(w * 0.24, h * y, 1.5, 1.5), line([w * 0.32, h * y], [w * (y === 0.72 ? 0.62 : 0.76), h * y])]),
    ],
  }),
  icon({
    key: "cloud.cicd", label: "CI/CD pipeline", description: "A build and deploy pipeline, drawn as linked stages.",
    size: { w: 100, h: 98 },
    outline: (w, h) => {
      const r = Math.min(w * 0.11, h * 0.2);
      return [0.12, 0.5, 0.88].map((x) => ellipseP(w * x, h / 2, r, r)).join(" ");
    },
    details: (w, h) => {
      const r = Math.min(w * 0.11, h * 0.2);
      return [arrow(w * 0.12 + r, h / 2, w * 0.5 - r, h / 2, 5), arrow(w * 0.5 + r, h / 2, w * 0.88 - r, h / 2, 5), line([w * 0.88 - r * 0.5, h / 2], [w * 0.88 - r * 0.1, h / 2 + r * 0.4], [w * 0.88 + r * 0.5, h / 2 - r * 0.4])];
    },
  }),
  icon({
    key: "cloud.containerRegistry", label: "Container registry", description: "A store of container images, drawn as stacked boxes.",
    size: { w: 96, h: 98 },
    outline: (w, h) => [rectP(0, h * 0.54, w * 0.48, h * 0.42), rectP(w * 0.52, h * 0.54, w * 0.48, h * 0.42), rectP(w * 0.26, h * 0.06, w * 0.48, h * 0.42)].join(" "),
    details: (w, h) => [
      ...[0.12, 0.24, 0.36].map((x) => line([w * x, h * 0.54], [w * x, h * 0.96])),
      ...[0.64, 0.76, 0.88].map((x) => line([w * x, h * 0.54], [w * x, h * 0.96])),
      ...[0.38, 0.5, 0.62].map((x) => line([w * x, h * 0.06], [w * x, h * 0.48])),
    ],
  }),
  icon({
    key: "cloud.notification", label: "Notifications", description: "Alerts and messages sent to people, drawn as a bell.",
    outline: (w, h) => unit(w, h, ["M", 0.5, 0.08, "C", 0.3, 0.08, 0.26, 0.3, 0.26, 0.5, "C", 0.26, 0.68, 0.17, 0.74, 0.12, 0.8, "H", 0.88, "C", 0.83, 0.74, 0.74, 0.68, 0.74, 0.5, "C", 0.74, 0.3, 0.7, 0.08, 0.5, 0.08, "Z"]),
    details: (w, h) => [arc(w / 2, h * 0.84, w * 0.1, 10, 170), line([w / 2, h * 0.08], [w / 2, h * 0.02])],
  }),
];

/** A small arrow head pointing right at (x, y), drawn as an open chevron. */
function arrowTip(x: number, y: number): string {
  return `${M(x - 5, y - 5)} L ${x} ${y} L ${x - 5} ${y + 5}`;
}
