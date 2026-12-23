// Network library: firewalls, routing, switching and network zones.

import { M, poly, rectP, ellipseP, roundRectP, cloudP, unit, type Draft } from "./kit";
import { arrow, icon, line, rotatedPoly, waves, zone } from "./iconKit";

/** A shield silhouette in the drawing box. */
const shield = (w: number, h: number) =>
  unit(w, h, ["M", 0.5, 0, "L", 0.94, 0.14, "V", 0.5, "Q", 0.94, 0.86, 0.5, 1, "Q", 0.06, 0.86, 0.06, 0.5, "V", 0.14, "Z"]);

export const NETWORK: Draft[] = [
  // ── Security ──────────────────────────────────────────────────────────
  icon({
    key: "network.firewall", label: "Firewall", description: "A firewall, drawn as a brick wall.",
    size: { w: 96, h: 98 },
    outline: (w, h) => rectP(0, h * 0.08, w, h * 0.84),
    details: (w, h) => {
      const out: string[] = [];
      const row = (h * 0.84) / 4;
      for (let r = 0; r < 4; r++) {
        const y = h * 0.08 + row * r;
        if (r > 0) out.push(line([0, y], [w, y]));
        const xs = r % 2 === 0 ? [0.5] : [0.25, 0.75];
        for (const x of xs) out.push(line([w * x, y], [w * x, y + row]));
      }
      return out;
    },
  }),
  icon({
    key: "network.waf", label: "Web application firewall", description: "A shield with bricks that filters web traffic.",
    outline: (w, h) => shield(w, h),
    details: (w, h) => [
      line([w * 0.07, h * 0.34], [w * 0.93, h * 0.34]),
      line([w * 0.07, h * 0.56], [w * 0.93, h * 0.56]),
      line([w * 0.2, h * 0.78], [w * 0.8, h * 0.78]),
      line([w * 0.5, h * 0.12], [w * 0.5, h * 0.34]),
      line([w * 0.3, h * 0.34], [w * 0.3, h * 0.56]),
      line([w * 0.7, h * 0.34], [w * 0.7, h * 0.56]),
      line([w * 0.5, h * 0.56], [w * 0.5, h * 0.78]),
    ],
  }),
  icon({
    key: "network.idsIps", label: "IDS/IPS", description: "Intrusion detection or prevention, drawn as a shield with an eye.",
    outline: (w, h) => shield(w, h),
    details: (w, h) => [
      unit(w, h, ["M", 0.22, 0.48, "Q", 0.5, 0.22, 0.78, 0.48, "Q", 0.5, 0.74, 0.22, 0.48]),
      ellipseP(w / 2, h * 0.48, Math.min(w, h) * 0.1, Math.min(w, h) * 0.1),
    ],
  }),
  // ── Routing and switching ─────────────────────────────────────────────
  icon({
    key: "network.router", label: "Router", description: "A router, drawn as a circle with crossing arrows.",
    outline: (w, h) => ellipseP(w / 2, h / 2, Math.min(w, h) / 2, Math.min(w, h) / 2),
    details: (w, h) => {
      const r = Math.min(w, h) / 2;
      return [arrow(w / 2 - r * 0.62, h / 2, w / 2 + r * 0.62, h / 2, 6, true), arrow(w / 2, h / 2 - r * 0.62, w / 2, h / 2 + r * 0.62, 6, true)];
    },
  }),
  icon({
    key: "network.switch", label: "Switch", description: "A network switch, drawn as a box with opposed arrows.",
    size: { w: 96, h: 98 },
    outline: (w, h) => roundRectP(0, h * 0.14, w, h * 0.72, 5),
    details: (w, h) => [arrow(w * 0.16, h * 0.38, w * 0.84, h * 0.38, 6), arrow(w * 0.84, h * 0.62, w * 0.16, h * 0.62, 6)],
  }),
  icon({
    key: "network.hub", label: "Hub", description: "A hub, drawn as a center with spokes to its devices.",
    outline: (w, h) => {
      const r = Math.min(w, h) * 0.08;
      return [
        roundRectP(w * 0.38, h * 0.36, w * 0.24, h * 0.28, 3),
        ...[[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].map(([x, y]) => ellipseP(w * x, h * y, r, r)),
      ].join(" ");
    },
    details: (w, h) => {
      const r = Math.min(w, h) * 0.08;
      return [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].map(([x, y]) => {
        const sx = x < 0.5 ? 1 : -1;
        const sy = y < 0.5 ? 1 : -1;
        return line([w * x + sx * r * 0.7, h * y + sy * r * 0.7], [w * (x < 0.5 ? 0.38 : 0.62), h * (y < 0.5 ? 0.36 : 0.64)]);
      });
    },
  }),
  icon({
    key: "network.loadBalancer", label: "Load balancer", description: "One entry spreading traffic across several targets.",
    size: { w: 100, h: 98 },
    outline: (w, h) =>
      [roundRectP(0, h * 0.3, w * 0.3, h * 0.4, 4), ...[0, 0.38, 0.76].map((y) => roundRectP(w * 0.7, h * y, w * 0.3, h * 0.24, 3))].join(" "),
    details: (w, h) => [
      line([w * 0.3, h * 0.5], [w * 0.46, h * 0.5]),
      line([w * 0.46, h * 0.12], [w * 0.46, h * 0.88]),
      arrow(w * 0.46, h * 0.12, w * 0.7, h * 0.12, 5),
      arrow(w * 0.46, h * 0.5, w * 0.7, h * 0.5, 5),
      arrow(w * 0.46, h * 0.88, w * 0.7, h * 0.88, 5),
    ],
  }),
  icon({
    key: "network.wirelessAccessPoint", label: "Wireless access point", description: "An access point radiating Wi-Fi waves.",
    outline: (w, h) => [roundRectP(w * 0.16, h * 0.64, w * 0.68, h * 0.3, 4), ellipseP(w / 2, h * 0.4, 3, 3)].join(" "),
    details: (w, h) => [
      line([w / 2, h * 0.43], [w / 2, h * 0.64]),
      ...waves(w / 2, h * 0.4, [h * 0.2, h * 0.36], 50),
      ellipseP(w * 0.74, h * 0.79, 2, 2),
    ],
  }),
  icon({
    key: "network.modem", label: "Modem", description: "A modem with antennas and status lights.",
    size: { w: 96, h: 98 },
    outline: (w, h) => roundRectP(0, h * 0.4, w, h * 0.5, 5),
    details: (w, h) => [
      line([w * 0.22, h * 0.4], [w * 0.22, h * 0.08]),
      line([w * 0.78, h * 0.4], [w * 0.78, h * 0.08]),
      ellipseP(w * 0.22, h * 0.08, 2.5, 2.5),
      ellipseP(w * 0.78, h * 0.08, 2.5, 2.5),
      ellipseP(w * 0.2, h * 0.65, 2.5, 2.5),
      ellipseP(w * 0.32, h * 0.65, 2.5, 2.5),
      ellipseP(w * 0.44, h * 0.65, 2.5, 2.5),
      line([w * 0.6, h * 0.65], [w * 0.88, h * 0.65]),
    ],
  }),
  // ── Edge services ─────────────────────────────────────────────────────
  icon({
    key: "network.vpnGateway", label: "VPN gateway", description: "A tunnel with a padlock, for encrypted links.",
    outline: (w, h) => unit(w, h, ["M", 0.04, 1, "V", 0.46, "C", 0.04, -0.14, 0.96, -0.14, 0.96, 0.46, "V", 1, "Z"]),
    details: (w, h) => [
      rectP(w * 0.33, h * 0.52, w * 0.34, h * 0.36),
      unit(w, h, ["M", 0.4, 0.52, "V", 0.44, "C", 0.4, 0.28, 0.6, 0.28, 0.6, 0.44, "V", 0.52]),
      ellipseP(w / 2, h * 0.66, 2.5, 2.5),
    ],
  }),
  icon({
    key: "network.proxy", label: "Proxy", description: "A proxy standing between a client and a server.",
    size: { w: 100, h: 98 },
    outline: (w, h) => [roundRectP(0, h * 0.3, w * 0.22, h * 0.4, 3), ellipseP(w / 2, h / 2, Math.min(w * 0.14, h * 0.26), Math.min(w * 0.14, h * 0.26)), roundRectP(w * 0.78, h * 0.3, w * 0.22, h * 0.4, 3)].join(" "),
    details: (w, h) => {
      const r = Math.min(w * 0.14, h * 0.26);
      return [arrow(w * 0.22, h * 0.5, w / 2 - r, h * 0.5, 5), arrow(w / 2 + r, h * 0.5, w * 0.78, h * 0.5, 5), ellipseP(w / 2, h / 2, r * 0.5, r * 0.5)];
    },
  }),
  icon({
    key: "network.dns", label: "DNS", description: "Name resolution, drawn as a directory that maps names to addresses.",
    outline: (w, h) => roundRectP(w * 0.06, 0, w * 0.88, h, 5),
    details: (w, h) =>
      [0.24, 0.5, 0.76].flatMap((y) => [ellipseP(w * 0.22, h * y, 2.5, 2.5), arrow(w * 0.32, h * y, w * 0.54, h * y, 4), rectP(w * 0.6, h * (y - 0.06), w * 0.2, h * 0.12)]),
  }),
  icon({
    key: "network.internet", label: "Internet", description: "The internet, drawn as a cloud with a globe.",
    size: { w: 100, h: 98 },
    outline: (w, h) => cloudP(w, h),
    details: (w, h) => {
      const r = Math.min(w, h) * 0.2;
      const cx = w / 2;
      const cy = h * 0.52;
      return [ellipseP(cx, cy, r, r), ellipseP(cx, cy, r * 0.45, r), line([cx - r, cy], [cx + r, cy])];
    },
  }),
  // ── Links ─────────────────────────────────────────────────────────────
  icon({
    key: "network.cellTower", label: "Cell tower", description: "A cellular tower radiating signal.",
    outline: (w, h) => poly([[w * 0.5, h * 0.3], [w * 0.8, h], [w * 0.2, h]]),
    details: (w, h) => [
      ellipseP(w / 2, h * 0.2, 3, 3),
      ...waves(w / 2, h * 0.2, [h * 0.16, h * 0.3], 60, -90),
      line([w * 0.38, h * 0.62], [w * 0.64, h * 0.62]),
      line([w * 0.31, h * 0.8], [w * 0.69, h * 0.8]),
      line([w * 0.38, h * 0.62], [w * 0.69, h * 0.8]),
      line([w * 0.62, h * 0.62], [w * 0.31, h * 0.8]),
    ],
  }),
  icon({
    key: "network.satellite", label: "Satellite", description: "A satellite with solar panels and signal.",
    size: { w: 100, h: 98 },
    outline: (w, h) => {
      const cx = w / 2;
      const cy = h * 0.42;
      const s = Math.min(w, h) * 0.12;
      const pw = Math.min(w, h) * 0.34;
      const ph = Math.min(w, h) * 0.12;
      return [
        rotatedPoly(cx, cy, -40, [[cx - s, cy - s], [cx + s, cy - s], [cx + s, cy + s], [cx - s, cy + s]]),
        rotatedPoly(cx, cy, -40, [[cx - s - pw - 3, cy - ph], [cx - s - 3, cy - ph], [cx - s - 3, cy + ph], [cx - s - pw - 3, cy + ph]]),
        rotatedPoly(cx, cy, -40, [[cx + s + 3, cy - ph], [cx + s + pw + 3, cy - ph], [cx + s + pw + 3, cy + ph], [cx + s + 3, cy + ph]]),
      ].join(" ");
    },
    details: (w, h) => {
      const cx = w / 2;
      const cy = h * 0.42;
      return [...waves(cx - 6, cy + 14, [h * 0.14, h * 0.26], 40, 90).slice(0, 4)];
    },
  }),
  icon({
    key: "network.patchPanel", label: "Patch panel", description: "A patch panel with two rows of ports and cables.",
    size: { w: 100, h: 98 },
    outline: (w, h) => rectP(0, h * 0.12, w, h * 0.44),
    details: (w, h) => {
      const out: string[] = [];
      for (let i = 0; i < 6; i++) {
        const x = w * (0.1 + i * 0.14);
        out.push(rectP(x, h * 0.2, w * 0.08, h * 0.12), rectP(x, h * 0.36, w * 0.08, h * 0.12));
      }
      out.push(ellipseP(w * 0.03, h * 0.34, 1.5, 1.5), ellipseP(w * 0.97, h * 0.34, 1.5, 1.5));
      for (const i of [0, 2, 4]) {
        const x = w * (0.14 + i * 0.14);
        out.push(`${M(x, h * 0.56)} C ${x} ${h * 0.9} ${x + w * 0.2} ${h * 0.7} ${x + w * 0.2} ${h}`);
      }
      return out;
    },
  }),
  // ── Zones ─────────────────────────────────────────────────────────────
  zone({
    key: "network.subnet", label: "Subnet", description: "A zone box for a subnet; the label sits in the top band.",
    radius: 10,
    badge: (x, y, s) => [
      ellipseP(x, y - s * 0.32, s * 0.16, s * 0.16),
      ellipseP(x - s * 0.36, y + s * 0.32, s * 0.16, s * 0.16),
      ellipseP(x + s * 0.36, y + s * 0.32, s * 0.16, s * 0.16),
      line([x, y - s * 0.16], [x - s * 0.36, y + s * 0.16]),
      line([x, y - s * 0.16], [x + s * 0.36, y + s * 0.16]),
    ],
  }),
  zone({
    key: "network.dmz", label: "DMZ", description: "A zone box for a demilitarized zone between networks.",
    details: (w, h) => [rectP(4, 4, w - 8, h - 8)],
    badge: (x, y, s) => [poly([[x - s * 0.3, y - s * 0.35], [x + s * 0.3, y - s * 0.35], [x + s * 0.3, y + s * 0.05], [x, y + s * 0.4], [x - s * 0.3, y + s * 0.05]])],
  }),
  zone({
    key: "network.vlan", label: "VLAN", description: "A zone box for a virtual LAN.",
    badge: (x, y, s) => [poly([[x - s * 0.5, y - s * 0.35], [x + s * 0.2, y - s * 0.35], [x + s * 0.5, y], [x + s * 0.2, y + s * 0.35], [x - s * 0.5, y + s * 0.35]]), ellipseP(x - s * 0.25, y, s * 0.08, s * 0.08)],
  }),
];
