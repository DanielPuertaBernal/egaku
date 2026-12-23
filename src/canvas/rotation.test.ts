import { describe, expect, it } from "vitest";

import type { Canvas, ShapeElement } from "../format/types";
import {
  anchorPoint,
  elementBounds,
  elementsInRect,
  handlePoints,
  hitTest,
  normalizeAngle,
  rotatedHandlePoints,
  rotatePoint,
  resizeRotated,
  rotationFromPointer,
  rotationHandle,
  type Handle,
  type Point,
} from "./geometry";
import { addElement, createShape, newCanvas, setRotation } from "./model";

const close = (a: Point, b: Point, digits = 6) => {
  expect(a[0]).toBeCloseTo(b[0], digits);
  expect(a[1]).toBeCloseTo(b[1], digits);
};

function withShape(rect: { x: number; y: number; w: number; h: number }, rotation = 0): { c: Canvas; id: string } {
  const { id, element } = createShape("basic.rect", rect);
  return { c: addElement(newCanvas("d"), id, { ...element, rotation }), id };
}

describe("angles", () => {
  it("normalizes to [0, 360)", () => {
    expect(normalizeAngle(-90)).toBe(270);
    expect(normalizeAngle(450)).toBe(90);
    expect(normalizeAngle(360)).toBe(0);
    expect(normalizeAngle(Number.NaN)).toBe(0);
  });

  it("derives the rotation from the pointer, 0 when it is straight above the center", () => {
    expect(rotationFromPointer([0, 0], [0, -50], false)).toBeCloseTo(0);
    expect(rotationFromPointer([0, 0], [50, 0], false)).toBeCloseTo(90);
    expect(rotationFromPointer([0, 0], [0, 50], false)).toBeCloseTo(180);
    expect(rotationFromPointer([0, 0], [-50, 0], false)).toBeCloseTo(270);
  });

  it("snaps to 15 degrees with Shift", () => {
    const a = Math.atan2(-1, 3.5) + Math.PI / 2; // about 74 degrees
    const p: Point = [Math.sin(a) * 100, -Math.cos(a) * 100];
    expect(rotationFromPointer([0, 0], p, false)).not.toBeCloseTo(75, 0);
    expect(rotationFromPointer([0, 0], p, true)).toBe(75);
    expect(rotationFromPointer([0, 0], [1, -100], true)).toBe(0);
    expect(rotationFromPointer([0, 0], [-1, -100], true)).toBe(0);
  });
});

describe("setRotation", () => {
  it("rotates the listed boxes, normalized, and leaves connectors and no-ops alone", () => {
    const { c, id } = withShape({ x: 0, y: 0, w: 100, h: 50 });
    const r = setRotation(c, [id], -30);
    expect((r.elements[id] as ShapeElement).rotation).toBe(330);
    expect(setRotation(r, [id], 330)).toBe(r);
  });
});

describe("rotated geometry", () => {
  it("hit-tests in the element's own axes", () => {
    const { c, id } = withShape({ x: 0, y: 0, w: 200, h: 20 }, 90); // now tall: x 90..110, y -90..110
    expect(hitTest(c, [100, 90], 0)).toBe(id);
    expect(hitTest(c, [100, -80], 0)).toBe(id);
    expect(hitTest(c, [10, 10], 0)).toBeNull();
    expect(hitTest(c, [190, 10], 0)).toBeNull();
  });

  it("bounds of a rotated element enclose its corners", () => {
    const { c, id } = withShape({ x: 0, y: 0, w: 200, h: 20 }, 90);
    const b = elementBounds(c, c.elements[id]);
    expect(b.x).toBeCloseTo(90);
    expect(b.y).toBeCloseTo(-90);
    expect(b.w).toBeCloseTo(20);
    expect(b.h).toBeCloseTo(200);
  });

  it("marquee selects by the rotated outline, not its bounding box", () => {
    const { c, id } = withShape({ x: 0, y: 0, w: 200, h: 20 }, 45);
    // The bar rises to the left, so the top right corner of its bounding box is empty space.
    const b = elementBounds(c, c.elements[id]);
    const corner = { x: b.x + b.w - 10, y: b.y, w: 10, h: 10 };
    expect(elementsInRect(c, corner)).toEqual([]);
    const middle = { x: 95, y: 5, w: 10, h: 10 };
    expect(elementsInRect(c, middle)).toEqual([id]);
    expect(elementsInRect(c, { x: b.x - 5, y: b.y - 5, w: b.w + 10, h: b.h + 10 })).toEqual([id]);
  });

  it("anchor points turn with the element", () => {
    const { c, id } = withShape({ x: 0, y: 0, w: 100, h: 50 }, 90);
    const box = { ...(c.elements[id] as ShapeElement) };
    close(anchorPoint(box, "right"), [50, 75]);
    close(anchorPoint(box, "top"), [75, 25]);
  });
});

describe("rotation handle", () => {
  it("sits above the top middle of the box, turned with it", () => {
    const box = { x: 0, y: 0, w: 100, h: 50, rotation: 0 };
    close(rotationHandle(box, 30), [50, -30]);
    close(rotationHandle({ ...box, rotation: 90 }, 30), [50 + 25 + 30, 25]);
  });

  it("turns the eight resize handles", () => {
    const box = { x: 0, y: 0, w: 100, h: 50, rotation: 90 };
    const pts = rotatedHandlePoints(box);
    close(pts.e, [50, 75]);
    close(pts.n, [75, 25]);
    const flat = handlePoints(box);
    close(rotatedHandlePoints({ ...box, rotation: 0 }).se, flat.se);
  });
});

describe("resizing a rotated element", () => {
  const handles: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  const opposite: Record<Handle, Handle> = { nw: "se", n: "s", ne: "sw", e: "w", se: "nw", s: "n", sw: "ne", w: "e" };

  it.each(handles)("keeps the opposite point of the %s handle in place", (handle) => {
    const box = { x: 100, y: 60, w: 120, h: 80, rotation: 30 };
    const before = rotatedHandlePoints(box)[opposite[handle]];
    // Drag the handle 20 screen pixels along each axis.
    const next = resizeRotated(box, handle, 20, -15);
    const after = rotatedHandlePoints({ ...next, rotation: 30 })[opposite[handle]];
    close(after, before);
    expect(next.w).toBeGreaterThan(0);
    expect(next.h).toBeGreaterThan(0);
  });

  it("resizes along the element's own axes", () => {
    const box = { x: 0, y: 0, w: 100, h: 50, rotation: 90 };
    // Rotated 90 degrees clockwise, the east handle sits at the bottom. Dragging it down by 40 widens the box.
    const next = resizeRotated(box, "e", 0, 40);
    expect(next.w).toBeCloseTo(140);
    expect(next.h).toBeCloseTo(50);
  });

  it("matches the plain resize when not rotated", () => {
    const next = resizeRotated({ x: 0, y: 0, w: 100, h: 50, rotation: 0 }, "se", 10, 20);
    expect(next).toEqual({ x: 0, y: 0, w: 110, h: 70 });
  });

  it("never goes below the minimum size", () => {
    const next = resizeRotated({ x: 0, y: 0, w: 100, h: 50, rotation: 20 }, "e", -500, 0, 4);
    expect(next.w).toBeGreaterThanOrEqual(4);
  });

  it("round trips rotatePoint", () => {
    close(rotatePoint(rotatePoint([3, 4], [1, 1], 33), [1, 1], -33), [3, 4]);
  });
});
