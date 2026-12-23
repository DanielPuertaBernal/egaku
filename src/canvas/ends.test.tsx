// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ArrowHead, Canvas, CanvasElement } from "../format/types";
import { setLanguagePreference } from "../i18n";
import { PropertiesPanel, type PanelActions } from "./PropertiesPanel";
import { renderCanvasSvg } from "./render";

vi.mock("../app/session", () => ({
  useSession: () => ({ sessionId: "s", readOnly: false, markDirty: () => {} }),
}));
vi.mock("../format/api", () => ({
  getCanvas: () => Promise.resolve(null),
  putCanvas: () => Promise.resolve(),
  addAsset: () => Promise.resolve("a"),
  assetUrl: () => "asset://x",
  previewUrl: () => "preview://x",
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noImages = { resolveImage: () => undefined };

function line(endArrow: string, extra: Partial<Extract<CanvasElement, { type: "connector" }>> = {}): CanvasElement {
  return {
    type: "connector",
    from: { point: [0, 0] },
    to: { point: [200, 0] },
    routing: "straight",
    waypoints: [],
    style: { stroke: "#112233", strokeWidth: 2 },
    startArrow: "none",
    endArrow: endArrow as ArrowHead,
    ...extra,
  };
}

function canvasOf(el: CanvasElement): Canvas {
  return { version: 1, id: "c", background: "#ffffff", elements: { l: el }, order: ["l"] };
}

function marker(el: CanvasElement, which = 0): Element | null {
  const doc = new DOMParser().parseFromString(renderCanvasSvg(canvasOf(el), noImages), "image/svg+xml");
  expect(doc.querySelector("parsererror")).toBeNull();
  return doc.querySelectorAll("[data-end]")[which] ?? null;
}

const count = (m: Element, sel: string) => m.querySelectorAll(sel).length;

describe("connector end markers", () => {
  it("draws a hollow triangle filled with white", () => {
    const m = marker(line("triangleOpen"))!;
    expect(count(m, "polygon")).toBe(1);
    expect(m.querySelector("polygon")!.getAttribute("fill")).toBe("#ffffff");
    expect(m.querySelector("polygon")!.getAttribute("stroke")).toBe("#112233");
  });

  it("draws a filled diamond and a hollow diamond", () => {
    const filled = marker(line("diamond"))!;
    expect(filled.querySelector("polygon")!.getAttribute("points")!.trim().split(/\s+/)).toHaveLength(4);
    expect(filled.querySelector("polygon")!.getAttribute("fill")).toBe("#112233");
    const hollow = marker(line("diamondOpen"))!;
    expect(hollow.querySelector("polygon")!.getAttribute("fill")).toBe("#ffffff");
  });

  it("draws the crow's foot family from bars, circles and feet", () => {
    const bars = (m: Element) => count(m, "line");
    const feet = (m: Element) => count(m, "path");
    const circles = (m: Element) => count(m, "circle");
    const one = marker(line("one"))!;
    expect([bars(one), feet(one), circles(one)]).toEqual([1, 0, 0]);
    const onlyOne = marker(line("onlyOne"))!;
    expect([bars(onlyOne), feet(onlyOne), circles(onlyOne)]).toEqual([2, 0, 0]);
    const zeroOrOne = marker(line("zeroOrOne"))!;
    expect([bars(zeroOrOne), feet(zeroOrOne), circles(zeroOrOne)]).toEqual([1, 0, 1]);
    const many = marker(line("many"))!;
    expect([bars(many), feet(many), circles(many)]).toEqual([0, 1, 0]);
    const oneOrMany = marker(line("oneOrMany"))!;
    expect([bars(oneOrMany), feet(oneOrMany), circles(oneOrMany)]).toEqual([1, 1, 0]);
    const zeroOrMany = marker(line("zeroOrMany"))!;
    expect([bars(zeroOrMany), feet(zeroOrMany), circles(zeroOrMany)]).toEqual([0, 1, 1]);
    expect(zeroOrOne.querySelector("circle")!.getAttribute("fill")).toBe("#ffffff");
    expect(zeroOrMany.querySelector("circle")!.getAttribute("fill")).toBe("#ffffff");
  });

  it("puts the marker tip on the line end and points along the last segment", () => {
    const m = marker(line("triangleOpen"))!;
    const pts = m.querySelector("polygon")!.getAttribute("points")!.split(/\s+/).map((p) => p.split(",").map(Number));
    expect(pts[0]).toEqual([200, 0]);
    expect(pts[1][0]).toBeLessThan(200);
    expect(pts[2][0]).toBeLessThan(200);
    expect(pts[1][1]).toBeCloseTo(-pts[2][1]);
  });

  it("follows the last segment of an orthogonal route", () => {
    const el = line("triangleOpen", { to: { point: [200, 100] }, routing: "orthogonal" });
    const m = marker(el)!;
    const pts = m.querySelector("polygon")!.getAttribute("points")!.split(/\s+/).map((p) => p.split(",").map(Number));
    expect(pts[0][0]).toBeCloseTo(200);
    expect(pts[0][1]).toBeCloseTo(100);
    // the last segment is vertical, so the base sits above the tip with equal x offsets around 200
    expect(pts[1][1]).toBeLessThan(100);
    expect(pts[1][0] + pts[2][0]).toBeCloseTo(400);
  });

  it("scales with the stroke width", () => {
    const width = (sw: number) => {
      const m = marker(line("many", { style: { stroke: "#112233", strokeWidth: sw } }))!;
      return m.querySelector("path")!.getAttribute("d")!;
    };
    expect(width(1)).not.toBe(width(8));
  });

  it("keeps markers solid on dashed and dotted lines", () => {
    for (const dash of ["dashed", "dotted"] as const) {
      for (const kind of ["triangleOpen", "diamond", "one", "many", "zeroOrMany"]) {
        const m = marker(line(kind, { style: { stroke: "#112233", strokeWidth: 2, dash } }))!;
        expect(m.hasAttribute("stroke-dasharray")).toBe(false);
        expect(m.querySelector("[stroke-dasharray]")).toBeNull();
      }
    }
  });

  it("draws the start end too", () => {
    const m = marker(line("none", { startArrow: "diamondOpen" }))!;
    expect(m.querySelector("polygon")!.getAttribute("points")!.startsWith("0,0")).toBe(true);
  });

  it("renders an unknown value as none without crashing", () => {
    expect(marker(line("fancy"))).toBeNull();
    expect(marker(line("none"))).toBeNull();
  });

});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  setLanguagePreference("es");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
});

describe("end selects", () => {
  function renderPanel() {
    const arrows = vi.fn();
    const actions = new Proxy({ arrows } as Partial<PanelActions>, {
      get: (target, key) => (target as Record<string, unknown>)[key as string] ?? (() => {}),
    }) as PanelActions;
    act(() => root.render(<PropertiesPanel canvas={canvasOf(line("arrow"))} selection={["l"]} actions={actions} />));
    return { arrows, start: host.querySelector<HTMLSelectElement>("#cv-start")!, end: host.querySelector<HTMLSelectElement>("#cv-end")! };
  }

  it("groups the options and labels them in Spanish", () => {
    const { end } = renderPanel();
    const groups = [...end.querySelectorAll("optgroup")];
    expect(groups.map((g) => g.label)).toEqual(["General", "UML", "Entidad-relación"]);
    const labels = groups.map((g) => [...g.querySelectorAll("option")].map((o) => o.textContent));
    expect(labels[0]).toEqual(["Ninguna", "Flecha", "Triángulo", "Círculo"]);
    expect(labels[1]).toEqual(["Triángulo hueco (herencia)", "Rombo relleno (composición)", "Rombo hueco (agregación)"]);
    expect(labels[2]).toEqual(["Uno", "Solo uno", "Cero o uno", "Muchos", "Uno o muchos", "Cero o muchos"]);
    expect([...end.options].map((o) => o.value)).toEqual([
      "none", "arrow", "triangle", "circle",
      "triangleOpen", "diamond", "diamondOpen",
      "one", "onlyOne", "zeroOrOne", "many", "oneOrMany", "zeroOrMany",
    ]);
    expect(end.value).toBe("arrow");
  });

  it("reports the chosen value for each end", () => {
    const { arrows, start, end } = renderPanel();
    act(() => {
      end.value = "zeroOrMany";
      end.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(arrows).toHaveBeenCalledWith({ endArrow: "zeroOrMany" });
    act(() => {
      start.value = "diamondOpen";
      start.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(arrows).toHaveBeenCalledWith({ startArrow: "diamondOpen" });
  });
});
