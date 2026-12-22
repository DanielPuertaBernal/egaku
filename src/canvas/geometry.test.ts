import { describe, expect, it } from "vitest";

import type { Canvas, CanvasElement } from "../format/types";
import {
  canvasBounds,
  elementsInRect,
  handlePoints,
  hitTest,
  normalizeRect,
  resizeRect,
  resolveEnd,
} from "./geometry";

const style = { fill: "#fff", stroke: "#000", strokeWidth: 2 };

function shape(shapeKey: string, x: number, y: number, w: number, h: number): CanvasElement {
  return { type: "shape", shape: shapeKey, x, y, w, h, rotation: 0, style };
}

function line(from: [number, number], to: [number, number]): CanvasElement {
  return {
    type: "connector",
    from: { point: from },
    to: { point: to },
    routing: "straight",
    waypoints: [],
    style: { stroke: "#000", strokeWidth: 2 },
    startArrow: "none",
    endArrow: "arrow",
  };
}

function canvasOf(entries: [string, CanvasElement][]): Canvas {
  return {
    version: 1,
    id: "dgm_t",
    background: "#ffffff",
    elements: Object.fromEntries(entries),
    order: entries.map(([id]) => id),
  };
}

describe("normalizeRect", () => {
  it("orders the corners whatever the drag direction", () => {
    expect(normalizeRect([50, 40], [10, 10])).toEqual({ x: 10, y: 10, w: 40, h: 30 });
  });
});

describe("resizeRect", () => {
  const r = { x: 10, y: 10, w: 20, h: 20 };

  it("grows from the south-east handle", () => {
    expect(resizeRect(r, "se", 5, 7)).toEqual({ x: 10, y: 10, w: 25, h: 27 });
  });

  it("moves the origin from the north-west handle", () => {
    expect(resizeRect(r, "nw", -5, -5)).toEqual({ x: 5, y: 5, w: 25, h: 25 });
  });

  it("flips when a handle is dragged past the opposite edge", () => {
    expect(resizeRect(r, "se", -30, 0)).toEqual({ x: 0, y: 10, w: 10, h: 20 });
    expect(resizeRect(r, "nw", 40, 50)).toEqual({ x: 30, y: 30, w: 20, h: 30 });
  });

  it("ignores the axis a side handle does not control", () => {
    expect(resizeRect(r, "n", 99, -10)).toEqual({ x: 10, y: 0, w: 20, h: 30 });
    expect(resizeRect(r, "e", 10, 99)).toEqual({ x: 10, y: 10, w: 30, h: 20 });
  });

  it("never collapses below the minimum size", () => {
    const out = resizeRect(r, "se", -20, -20, 4);
    expect(out.w).toBe(4);
    expect(out.h).toBe(4);
  });
});

describe("handlePoints", () => {
  it("returns the eight handles", () => {
    const h = handlePoints({ x: 0, y: 0, w: 10, h: 20 });
    expect(h.nw).toEqual([0, 0]);
    expect(h.e).toEqual([10, 10]);
    expect(h.s).toEqual([5, 20]);
    expect(Object.keys(h)).toHaveLength(8);
  });
});

describe("resolveEnd", () => {
  const c = canvasOf([["a", shape("basic.rect", 100, 100, 200, 100)]]);

  it("returns free points as they are", () => {
    expect(resolveEnd(c, { point: [3, 4] })).toEqual([3, 4]);
  });

  it("resolves an auto anchor to the element center", () => {
    expect(resolveEnd(c, { elementId: "a", anchor: "auto" })).toEqual([200, 150]);
  });

  it("resolves named anchors to side midpoints", () => {
    expect(resolveEnd(c, { elementId: "a", anchor: "top" })).toEqual([200, 100]);
    expect(resolveEnd(c, { elementId: "a", anchor: "right" })).toEqual([300, 150]);
    expect(resolveEnd(c, { elementId: "a", anchor: "bottom" })).toEqual([200, 200]);
    expect(resolveEnd(c, { elementId: "a", anchor: "left" })).toEqual([100, 150]);
  });

  it("does not throw when the element is gone", () => {
    expect(resolveEnd(c, { elementId: "missing", anchor: "auto" })).toEqual([0, 0]);
  });
});

describe("hitTest", () => {
  it("hits inside a rectangle and misses outside", () => {
    const c = canvasOf([["a", shape("basic.rect", 0, 0, 100, 50)]]);
    expect(hitTest(c, [10, 10])).toBe("a");
    expect(hitTest(c, [150, 10])).toBeNull();
  });

  it("follows the ellipse outline", () => {
    const c = canvasOf([["a", shape("basic.ellipse", 0, 0, 100, 100)]]);
    expect(hitTest(c, [50, 50])).toBe("a");
    expect(hitTest(c, [3, 3], 0)).toBeNull();
  });

  it("follows the diamond outline", () => {
    const c = canvasOf([["a", shape("basic.diamond", 0, 0, 100, 100)]]);
    expect(hitTest(c, [50, 50])).toBe("a");
    expect(hitTest(c, [10, 10], 0)).toBeNull();
  });

  it("picks the topmost element", () => {
    const c = canvasOf([
      ["a", shape("basic.rect", 0, 0, 100, 100)],
      ["b", shape("basic.rect", 50, 50, 100, 100)],
    ]);
    expect(hitTest(c, [60, 60])).toBe("b");
    c.order = ["b", "a"];
    expect(hitTest(c, [60, 60])).toBe("a");
  });

  it("hits a line near the stroke only", () => {
    const c = canvasOf([["l", line([0, 0], [100, 0])]]);
    expect(hitTest(c, [50, 3])).toBe("l");
    expect(hitTest(c, [50, 20])).toBeNull();
  });

  it("hits a line attached to elements", () => {
    const c = canvasOf([
      ["a", shape("basic.rect", 0, 0, 20, 20)],
      ["b", shape("basic.rect", 200, 0, 20, 20)],
      [
        "l",
        {
          ...(line([0, 0], [0, 0]) as CanvasElement & { type: "connector" }),
          from: { elementId: "a", anchor: "right" },
          to: { elementId: "b", anchor: "left" },
        },
      ],
    ]);
    expect(hitTest(c, [100, 10])).toBe("l");
  });

  it("treats unknown shapes as boxes", () => {
    const c = canvasOf([["a", shape("uml.class", 0, 0, 100, 50)]]);
    expect(hitTest(c, [90, 40])).toBe("a");
  });
});

describe("elementsInRect and canvasBounds", () => {
  const c = canvasOf([
    ["a", shape("basic.rect", 0, 0, 10, 10)],
    ["b", shape("basic.rect", 100, 100, 10, 10)],
    ["l", line([0, 200], [50, 250])],
  ]);

  it("selects the elements a marquee touches", () => {
    expect(elementsInRect(c, { x: -5, y: -5, w: 30, h: 30 })).toEqual(["a"]);
    expect(elementsInRect(c, { x: -5, y: -5, w: 500, h: 500 }).sort()).toEqual(["a", "b", "l"]);
  });

  it("computes the union of all element bounds", () => {
    expect(canvasBounds(c)).toEqual({ x: 0, y: 0, w: 110, h: 250 });
  });

  it("is null for an empty canvas", () => {
    expect(canvasBounds(canvasOf([]))).toBeNull();
  });
});
