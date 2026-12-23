// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import type { Canvas, CanvasElement } from "../format/types";
import { hitTest } from "./geometry";
import { createShape } from "./model";
import { renderCanvasSvg } from "./render";
import { LIBRARIES, SHAPES, classSections, getShape, isKnownShape, shapesByLibrary } from "./shapes";

const style = { fill: "#fff", stroke: "#000", strokeWidth: 2 };
const noImages = { resolveImage: () => undefined };

function canvasWith(shape: string, text = ""): Canvas {
  const el: CanvasElement = {
    type: "shape",
    shape,
    x: 10,
    y: 20,
    w: 120,
    h: 90,
    rotation: 0,
    style,
    text: { value: text, fontSize: 16, align: "center" },
  };
  return { version: 1, id: "c", background: "#fff", elements: { a: el }, order: ["a"] };
}

const REQUIRED = [
  "basic.rect", "basic.roundRect", "basic.ellipse", "basic.diamond", "basic.triangle",
  "basic.hexagon", "basic.parallelogram", "basic.cylinder", "basic.cloud",
  "flow.process", "flow.decision", "flow.terminator", "flow.data", "flow.document",
  "flow.predefined", "flow.manualInput", "flow.database", "flow.connector", "flow.offPage",
  "uml.class", "uml.actor", "uml.note", "uml.package", "uml.component", "uml.useCase", "uml.interface",
  "infra.server", "infra.database", "infra.cloud", "infra.user", "infra.laptop", "infra.mobile",
  "infra.globe", "infra.queue", "infra.lock",
];

describe("shape registry", () => {
  it("has every required shape with a library-qualified key", () => {
    const keys = SHAPES.map((s) => s.key);
    for (const k of REQUIRED) expect(keys).toContain(k);
    expect(new Set(keys).size).toBe(keys.length);
    for (const s of SHAPES) {
      expect(s.key.startsWith(`${s.library}.`)).toBe(true);
      expect(LIBRARIES.map((l) => l.id)).toContain(s.library);
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.description.length).toBeGreaterThan(0);
      expect(s.size.w).toBeGreaterThan(0);
      expect(s.size.h).toBeGreaterThan(0);
    }
  });

  it.each(SHAPES.map((s) => s.key))("%s has a non-empty outline and a text box", (key) => {
    const def = getShape(key)!;
    const d = def.outline(120, 90);
    expect(d).toMatch(/^M/);
    expect(d).not.toContain("NaN");
    for (const extra of def.details?.(120, 90) ?? []) expect(extra).not.toContain("NaN");
    const t = def.text(120, 90);
    expect(t.w).toBeGreaterThan(0);
    expect(t.h).toBeGreaterThan(0);
  });

  it.each(SHAPES.map((s) => s.key))("%s renders in renderCanvasSvg and can be hit", (key) => {
    const c = canvasWith(key, "Label");
    const svg = renderCanvasSvg(c, noImages);
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    expect(doc.querySelector("parsererror")).toBeNull();
    const g = doc.querySelector('[data-element-id="a"]')!;
    expect(g.querySelector("path, rect, ellipse, polygon")).not.toBeNull();
    expect(g.textContent).toContain("Label");
    expect(g.textContent).not.toContain(key);
    if (getShape(key)!.container) {
      // Containers take clicks on their border, not inside, so shapes within stay clickable.
      expect(hitTest(c, [13, 65], 0)).toBe("a");
      expect(hitTest(c, [70, 65], 0)).toBeNull();
    } else {
      expect(hitTest(c, [70, 65], 0)).toBe("a");
    }
    expect(hitTest(c, [500, 500], 0)).toBeNull();
  });

  it("places containers without fill and other shapes with the default fill", () => {
    expect(createShape("network.subnet", { x: 0, y: 0, w: 240, h: 160 }).element.style.fill).toBe("none");
    expect(createShape("uml.swimlane", { x: 0, y: 0, w: 180, h: 280 }).element.style.fill).toBe("none");
    expect(createShape("basic.rect", { x: 0, y: 0, w: 100, h: 60 }).element.style.fill).not.toBe("none");
  });

  it("keeps the basic shapes drawn as before", () => {
    const doc = (k: string) =>
      new DOMParser().parseFromString(renderCanvasSvg(canvasWith(k), noImages), "image/svg+xml");
    expect(doc("basic.rect").querySelector("g rect")).not.toBeNull();
    expect(doc("basic.ellipse").querySelector("g ellipse")).not.toBeNull();
    expect(doc("basic.diamond").querySelector("g polygon")).not.toBeNull();
  });

  it("hit-tests by outline, not by bounding box", () => {
    const c = canvasWith("basic.triangle");
    expect(hitTest(c, [10 + 3, 20 + 3], 0)).toBeNull(); // empty top-left corner
    expect(hitTest(c, [70, 100], 0)).toBe("a");
    const hex = canvasWith("basic.hexagon");
    expect(hitTest(hex, [10 + 1, 20 + 1], 0)).toBeNull();
  });

  it("hits an actor anywhere in its box", () => {
    expect(hitTest(canvasWith("uml.actor"), [30, 40], 0)).toBe("a");
  });

  it("respects rotation when hit-testing outlines", () => {
    const c = canvasWith("basic.triangle");
    (c.elements.a as { rotation: number }).rotation = 180;
    expect(hitTest(c, [10 + 3, 20 + 3], 0)).toBe("a"); // apex is now at the bottom
  });

  it("renders unknown keys as a labeled placeholder and keeps the data", () => {
    expect(isKnownShape("acme.widget")).toBe(false);
    const c = canvasWith("acme.widget", "Hi");
    const doc = new DOMParser().parseFromString(renderCanvasSvg(c, noImages), "image/svg+xml");
    expect(doc.querySelector("rect[stroke-dasharray]")).not.toBeNull();
    expect(doc.documentElement.textContent).toContain("acme.widget");
    expect(c.elements.a).toMatchObject({ shape: "acme.widget" });
  });

  it("searches by label, key and description, grouped by library", () => {
    const all = shapesByLibrary("");
    expect(all.map((g) => g.library.id)).toEqual(["basic", "flow", "uml", "er", "infra", "network", "cloud"]);
    const db = shapesByLibrary("database").flatMap((g) => g.shapes.map((s) => s.key));
    expect(db).toEqual(expect.arrayContaining(["flow.database", "infra.database"]));
    expect(shapesByLibrary("zzzzzz")).toEqual([]);
    expect(shapesByLibrary("UML").flatMap((g) => g.shapes).length).toBeGreaterThan(0);
  });
});

describe("uml.class compartments", () => {
  it("splits the text on lines that contain only ---", () => {
    expect(classSections("Account\n---\n- id\n- name\n---\n+ open()")).toEqual([
      "Account",
      "- id\n- name",
      "+ open()",
    ]);
    expect(classSections("A\n  ---  \nB")).toEqual(["A", "B"]);
    expect(classSections("a --- b")).toEqual(["a --- b"]);
    expect(classSections("")).toEqual([""]);
  });

  it("draws one divider per boundary and each section's text", () => {
    const text = "Account\n---\n- id\n---\n+ open()";
    const doc = new DOMParser().parseFromString(
      renderCanvasSvg(canvasWith("uml.class", text), noImages),
      "image/svg+xml",
    );
    const g = doc.querySelector('[data-element-id="a"]')!;
    expect(g.querySelectorAll("path[data-divider]").length).toBe(2);
    expect(g.textContent).toContain("Account");
    expect(g.textContent).toContain("- id");
    expect(g.textContent).toContain("+ open()");
    expect(g.textContent).not.toContain("---");
  });

  it("starts new classes with the three compartments", () => {
    expect(classSections(getShape("uml.class")!.defaultText!)).toHaveLength(3);
  });
});
