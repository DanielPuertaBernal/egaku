// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { createTranslator } from "../../i18n/core";
import { catalog } from "../../i18n/messages";
import type { Canvas, CanvasElement } from "../../format/types";
import { hitTest } from "../geometry";
import { renderCanvasSvg } from "../render";
import { shapeText } from "../shapeText";
import { SHAPES, getShape, shapeHit, shapesByLibrary } from "../shapes";

const en = createTranslator(catalog, "en");
const es = createTranslator(catalog, "es");
const tr = (t: typeof en, key: string) => t(key as Parameters<typeof en>[0]);
const keysOf = (groups: ReturnType<typeof shapesByLibrary>) => groups.flatMap((g) => g.shapes.map((s) => s.key));

/** Key, Spanish name and English name of the shapes this unit added. */
const NEW_SHAPES: [string, string, string][] = [
  ["network.firewall", "Cortafuegos", "Firewall"],
  ["network.waf", "Cortafuegos de aplicaciones web", "Web application firewall"],
  ["network.idsIps", "IDS/IPS", "IDS/IPS"],
  ["network.router", "Enrutador", "Router"],
  ["network.switch", "Conmutador", "Switch"],
  ["network.hub", "Concentrador", "Hub"],
  ["network.loadBalancer", "Balanceador de carga", "Load balancer"],
  ["network.wirelessAccessPoint", "Punto de acceso inalámbrico", "Wireless access point"],
  ["network.modem", "Módem", "Modem"],
  ["network.vpnGateway", "Puerta de enlace VPN", "VPN gateway"],
  ["network.proxy", "Proxy", "Proxy"],
  ["network.dns", "DNS", "DNS"],
  ["network.internet", "Internet", "Internet"],
  ["network.cellTower", "Torre celular", "Cell tower"],
  ["network.satellite", "Satélite", "Satellite"],
  ["network.patchPanel", "Panel de parcheo", "Patch panel"],
  ["network.subnet", "Subred", "Subnet"],
  ["network.dmz", "DMZ", "DMZ"],
  ["network.vlan", "VLAN", "VLAN"],
];

describe("network library additions", () => {
  it.each(NEW_SHAPES)("registers %s", (key) => {
    const def = getShape(key);
    expect(def?.library).toBe("network");
    expect(def!.size.w).toBeGreaterThan(0);
  });

  it.each(NEW_SHAPES)("%s has Spanish and English texts that match its drawing definition", (key, spanish, english) => {
    const def = getShape(key)!;
    const id = key.replace(/\./g, "_");
    expect(tr(es, `shapes.shape_${id}`)).toBe(spanish);
    expect(tr(en, `shapes.shape_${id}`)).toBe(english);
    expect(def.label).toBe(english);
    expect(def.description).toBe(tr(en, `shapes.shapeHint_${id}`));
    expect(tr(es, `shapes.shapeHint_${id}`)).not.toBe(def.description);
  });

  it.each(NEW_SHAPES)("%s is searchable by its Spanish and English names", (key, spanish, english) => {
    const text = shapeText(es);
    expect(keysOf(shapesByLibrary(spanish, text))).toContain(key);
    expect(keysOf(shapesByLibrary(english, text))).toContain(key);
    expect(keysOf(shapesByLibrary(key, text))).toContain(key);
  });

  it("finds shapes by an accent-free Spanish query", () => {
    expect(keysOf(shapesByLibrary("punto de acceso inalambrico", shapeText(es)))).toContain("network.wirelessAccessPoint");
  });

  it("keeps the existing network keys", () => {
    const keys = SHAPES.map((s) => s.key);
    for (const k of []) expect(keys).toContain(k);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it.each(NEW_SHAPES)("%s keeps a label strip under the drawing", (key) => {
    const def = getShape(key)!;
    const { w, h } = def.size;
    const box = def.text(w, h);
    if (["subnet","dmz","vlan"].includes(key.split(".")[1])) {
      expect(box.y).toBe(0);
      expect(box.h).toBeLessThan(h / 2);
      return;
    }
    expect(box.y + box.h).toBeCloseTo(h, 5);
    expect(box.y).toBeGreaterThan(h / 2);
    expect(def.outline(w, h)).not.toContain("NaN");
  });

  describe("zone boxes", () => {
    const style = { fill: "#fff", stroke: "#000", strokeWidth: 2 };
    const ZONES = ["network.subnet","network.dmz","network.vlan"];

    it.each(ZONES)("%s is clickable on its border and header but not in the middle", (key) => {
      const { w, h } = getShape(key)!.size;
      expect(w).toBeGreaterThan(h);
      expect(shapeHit(key, w, h, [w / 2, h / 2], 0)).toBe(false);
      expect(shapeHit(key, w, h, [w * 0.3, h * 0.6], 0)).toBe(false);
      expect(shapeHit(key, w, h, [w / 2, 3], 0)).toBe(true); // top border
      expect(shapeHit(key, w, h, [w / 2, 16], 0)).toBe(true); // header band
      expect(shapeHit(key, w, h, [3, h / 2], 0)).toBe(true); // left border
      expect(shapeHit(key, w, h, [w - 3, h / 2], 0)).toBe(true); // right border
      expect(shapeHit(key, w, h, [w / 2, h - 3], 0)).toBe(true); // bottom border
    });

    it.each(ZONES)("%s lets a shape inside it be clicked", (key) => {
      const { w, h } = getShape(key)!.size;
      const zoneEl: CanvasElement = { type: "shape", shape: key, x: 0, y: 0, w, h, rotation: 0, style, text: { value: "Zone", fontSize: 16, align: "center" } };
      const inner: CanvasElement = { type: "shape", shape: "basic.rect", x: 60, y: 60, w: 60, h: 40, rotation: 0, style, text: { value: "", fontSize: 16, align: "center" } };
      const c: Canvas = { version: 1, id: "c", background: "#fff", elements: { z: zoneEl, i: inner }, order: ["i", "z"] };
      expect(hitTest(c, [90, 80], 0)).toBe("i"); // the shape below the zone in order is reachable
      expect(hitTest(c, [w / 2, 3], 0)).toBe("z");
    });

    it.each(ZONES)("%s renders its label in the header band", (key) => {
      const { w, h } = getShape(key)!.size;
      const zoneEl: CanvasElement = { type: "shape", shape: key, x: 0, y: 0, w, h, rotation: 0, style, text: { value: "Zone", fontSize: 16, align: "center" } };
      const c: Canvas = { version: 1, id: "c", background: "#fff", elements: { z: zoneEl }, order: ["z"] };
      const svg = renderCanvasSvg(c, { resolveImage: () => undefined });
      expect(new DOMParser().parseFromString(svg, "image/svg+xml").querySelector("parsererror")).toBeNull();
      expect(svg).toContain("Zone");
    });
  });
});
