import { describe, expect, it } from "vitest";

import { GRID_SIZE, snapPoint, snapResize, snapToGrid, snapMove } from "./snap";

const rect = (x: number, y: number, w = 100, h = 50) => ({ x, y, w, h });
const on = { grid: GRID_SIZE, threshold: 6 };

describe("snapToGrid", () => {
  it("rounds to the nearest grid line", () => {
    expect(snapToGrid(11, 8)).toBe(8);
    expect(snapToGrid(13, 8)).toBe(16);
    expect(snapToGrid(-3, 8)).toBeCloseTo(0);
    expect(snapToGrid(-5, 8)).toBe(-8);
  });
});

describe("snapMove", () => {
  it("snaps the top left corner to the grid when nothing is near", () => {
    const r = snapMove(rect(0, 0), 10, 13, [], on);
    expect(r.dx).toBe(8);
    expect(r.dy).toBe(16);
    expect(r.guides).toEqual([]);
  });

  it("does not snap to the grid when grid snapping is off", () => {
    const r = snapMove(rect(0, 0), 10, 13, [], { grid: null, threshold: 6 });
    expect([r.dx, r.dy]).toEqual([10, 13]);
  });

  it("aligns left edges to another element within the threshold, with a guide", () => {
    const other = rect(300, 200);
    const r = snapMove(rect(0, 0), 303, 10, [other], on);
    expect(r.dx).toBe(300);
    const g = r.guides.find((x) => x.axis === "x");
    expect(g).toMatchObject({ axis: "x", pos: 300 });
    // The guide spans both elements.
    expect(g!.from).toBeLessThanOrEqual(10);
    expect(g!.to).toBeGreaterThanOrEqual(250);
  });

  it("aligns centers", () => {
    const other = rect(300, 200, 60, 50); // center x 330, center y 225
    const r = snapMove(rect(0, 0), 282, 175, [other], on); // our center would be 332 and 200
    expect(r.dx).toBe(280);
    expect(r.guides.some((g) => g.axis === "x" && g.pos === 330)).toBe(true);
    // Our center y (200) already lines up with the other's top edge.
    expect(r.dy).toBe(175);
    expect(r.guides.some((g) => g.axis === "y" && g.pos === 200)).toBe(true);
  });

  it("aligns the right edge to another element's left edge", () => {
    const other = rect(300, 0);
    const r = snapMove(rect(0, 0), 198, 0, [other], { grid: null, threshold: 6 }); // right edge 298 -> 300
    expect(r.dx).toBe(200);
  });

  it("aligns on both axes, and prefers alignment over the grid", () => {
    const other = rect(301, 203);
    const r = snapMove(rect(0, 0), 300, 200, [other], on);
    expect([r.dx, r.dy]).toEqual([301, 203]);
    expect(new Set(r.guides.map((g) => g.axis))).toEqual(new Set(["x", "y"]));
  });

  it("leaves things alone beyond the threshold", () => {
    const other = rect(300, 200);
    const r = snapMove(rect(0, 0), 110, 90, [other], { grid: null, threshold: 6 });
    expect([r.dx, r.dy]).toEqual([110, 90]);
    expect(r.guides).toEqual([]);
  });

  it("does nothing at all when disabled (Alt held)", () => {
    const other = rect(300, 200);
    const r = snapMove(rect(0, 0), 303, 13, [other], { ...on, disabled: true });
    expect([r.dx, r.dy]).toEqual([303, 13]);
    expect(r.guides).toEqual([]);
  });
});

describe("snapResize", () => {
  it("snaps the dragged edge to the grid", () => {
    const r = snapResize(rect(0, 0), "se", 13, 19, [], on);
    expect([r.dx, r.dy]).toEqual([12, 22]); // right edge 113 -> 112, bottom 69 -> 72
  });

  it("only snaps the edges the handle moves", () => {
    const r = snapResize(rect(3, 3), "e", 10, 99, [], on);
    expect(r.dy).toBe(99);
    expect(3 + 100 + r.dx).toBe(112);
  });

  it("aligns the dragged edge to another element's edge", () => {
    const other = rect(0, 100, 250, 50);
    const r = snapResize(rect(0, 0), "e", 148, 0, [other], { grid: null, threshold: 6 }); // right edge 248 -> 250
    expect(r.dx).toBe(150);
    expect(r.guides.some((g) => g.axis === "x" && g.pos === 250)).toBe(true);
  });

  it("does nothing when disabled", () => {
    const r = snapResize(rect(0, 0), "se", 13, 19, [], { ...on, disabled: true });
    expect([r.dx, r.dy]).toEqual([13, 19]);
  });
});

describe("snapPoint", () => {
  it("snaps to the grid and to edges and centers of other elements", () => {
    expect(snapPoint([13, 29], [], on).point).toEqual([16, 32]);
    const other = rect(300, 200);
    const r = snapPoint([298, 120], [other], { grid: null, threshold: 6 });
    expect(r.point).toEqual([300, 120]);
    expect(r.guides).toHaveLength(1);
    const c = snapPoint([348, 224], [other], { grid: null, threshold: 6 }); // center x 350, center y 225
    expect(c.point).toEqual([350, 225]);
  });

  it("does nothing when disabled", () => {
    expect(snapPoint([13, 29], [], { ...on, disabled: true }).point).toEqual([13, 29]);
  });
});
