// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import type { Canvas, CanvasElement, ConnectorElement } from "../format/types";
import {
  anchorPoint,
  connectionPoints,
  connectionTarget,
  connectorEnds,
  connectorPoints,
  dragSegment,
  facingAnchor,
  hitTest,
  routeOrthogonal,
  type Point,
} from "./geometry";
import { renderCanvasSvg } from "./render";

const style = { fill: "#fff", stroke: "#000", strokeWidth: 2 };
const box = (x: number, y: number, w: number, h: number, rotation = 0) => ({ x, y, w, h, rotation });

function shape(x: number, y: number, w: number, h: number, rotation = 0): CanvasElement {
  return { type: "shape", shape: "basic.rect", x, y, w, h, rotation, style };
}

type Side = "top" | "right" | "bottom" | "left";

function conn(
  from: ConnectorElement["from"],
  to: ConnectorElement["to"],
  routing: ConnectorElement["routing"] = "orthogonal",
  waypoints: Point[] = [],
): ConnectorElement {
  return {
    type: "connector",
    from,
    to,
    routing,
    waypoints,
    style: { stroke: "#000", strokeWidth: 2 },
    startArrow: "none",
    endArrow: "arrow",
  };
}

function canvasOf(entries: [string, CanvasElement][]): Canvas {
  return { version: 1, id: "c", background: "#fff", elements: Object.fromEntries(entries), order: entries.map(([id]) => id) };
}

const close = (a: Point, b: Point) => {
  expect(a[0]).toBeCloseTo(b[0], 5);
  expect(a[1]).toBeCloseTo(b[1], 5);
};

describe("anchorPoint", () => {
  const b = box(100, 100, 200, 100);
  it("returns the side midpoints", () => {
    close(anchorPoint(b, "top"), [200, 100]);
    close(anchorPoint(b, "right"), [300, 150]);
    close(anchorPoint(b, "bottom"), [200, 200]);
    close(anchorPoint(b, "left"), [100, 150]);
  });

  it("rotates the points with the element", () => {
    const r = box(100, 100, 200, 100, 90); // clockwise: top goes to the right
    close(anchorPoint(r, "top"), [250, 150]);
    close(anchorPoint(r, "right"), [200, 250]);
    close(anchorPoint(r, "left"), [200, 50]);
  });

  it("auto picks the side that faces the other end", () => {
    expect(facingAnchor(b, [900, 150])).toBe("right");
    expect(facingAnchor(b, [-500, 160])).toBe("left");
    expect(facingAnchor(b, [210, -300])).toBe("top");
    expect(facingAnchor(b, [190, 900])).toBe("bottom");
  });

  it("auto respects rotation", () => {
    const r = box(100, 100, 200, 100, 90);
    // a point far to the right faces the element's rotated 'top' side
    expect(facingAnchor(r, [900, 150])).toBe("top");
  });

  it("lists four connection points", () => {
    expect(connectionPoints(b).map((c) => c.anchor)).toEqual(["top", "right", "bottom", "left"]);
  });
});

describe("connector ends", () => {
  it("auto faces the other attached element", () => {
    const c = canvasOf([
      ["a", shape(0, 0, 100, 60)],
      ["b", shape(300, 200, 100, 60)],
      ["l", conn({ elementId: "a", anchor: "auto" }, { elementId: "b", anchor: "auto" }, "straight")],
    ]);
    const ends = connectorEnds(c, c.elements.l as ConnectorElement);
    // b is mostly to the right and below: dx=300, dy=200 -> sides facing along the longer axis
    close(ends.from.point, [100, 30]);
    close(ends.to.point, [300, 230]);
  });

  it("auto faces a free end or the first waypoint", () => {
    const c = canvasOf([
      ["a", shape(0, 0, 100, 60)],
      ["l", conn({ elementId: "a", anchor: "auto" }, { point: [50, 400] }, "straight")],
    ]);
    close(connectorEnds(c, c.elements.l as ConnectorElement).from.point, [50, 60]);
  });

  it("straight connectors draw from to, through waypoints", () => {
    const c = canvasOf([
      ["a", shape(0, 0, 100, 60)],
      ["l", conn({ elementId: "a", anchor: "right" }, { point: [300, 300] }, "straight", [[200, 30]])],
    ]);
    expect(connectorPoints(c, c.elements.l as ConnectorElement)).toEqual([
      [100, 30],
      [200, 30],
      [300, 300],
    ]);
  });
});

const NORMALS: Record<Side, Point> = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };
const SIDES: Side[] = ["top", "right", "bottom", "left"];

function segs(points: Point[]) {
  const out: { a: Point; b: Point; dir: Point }[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    out.push({ a, b, dir: [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])] });
  }
  return out;
}

function expectOrthogonal(points: Point[]) {
  for (const s of segs(points)) {
    expect(s.a[0] === s.b[0] || s.a[1] === s.b[1]).toBe(true);
    expect(s.a).not.toEqual(s.b);
  }
}

describe("orthogonal routing", () => {
  const layouts: Record<string, [Point, Point]> = {
    "b right of a": [[0, 0], [400, 20]],
    "b below a": [[0, 0], [20, 300]],
    "b left of a": [[400, 0], [0, 20]],
    "b above a": [[0, 300], [20, 0]],
    "b diagonal": [[0, 0], [400, 300]],
  };

  for (const [name, [pa, pb]] of Object.entries(layouts)) {
    for (const sf of SIDES) {
      for (const st of SIDES) {
        it(`${name}: ${sf} -> ${st} leaves and enters perpendicular`, () => {
          const c = canvasOf([
            ["a", shape(pa[0], pa[1], 120, 70)],
            ["b", shape(pb[0], pb[1], 120, 70)],
            ["l", conn({ elementId: "a", anchor: sf }, { elementId: "b", anchor: st })],
          ]);
          const pts = connectorPoints(c, c.elements.l as ConnectorElement);
          expectOrthogonal(pts);
          const s = segs(pts);
          expect(s[0].dir).toEqual(NORMALS[sf]);
          const last = s[s.length - 1].dir;
          expect(last).toEqual([0 - NORMALS[st][0] || 0, 0 - NORMALS[st][1] || 0]);
          // The route starts and ends exactly on the anchors.
          const ends = connectorEnds(c, c.elements.l as ConnectorElement);
          close(pts[0], ends.from.point);
          close(pts[pts.length - 1], ends.to.point);
        });
      }
    }
  }

  it("does not run back through the attached shapes in the common cases", () => {
    // Side by side, facing sides: a simple Z, no pass through either shape.
    const c = canvasOf([
      ["a", shape(0, 0, 120, 70)],
      ["b", shape(400, 100, 120, 70)],
      ["l", conn({ elementId: "a", anchor: "right" }, { elementId: "b", anchor: "left" })],
    ]);
    const pts = connectorPoints(c, c.elements.l as ConnectorElement);
    expect(pts).toHaveLength(4);
    // From the right side of a to the right side of b which lies left of a: goes around.
    const back = canvasOf([
      ["a", shape(400, 0, 120, 70)],
      ["b", shape(0, 0, 120, 70)],
      ["l", conn({ elementId: "a", anchor: "right" }, { elementId: "b", anchor: "right" })],
    ]);
    const p2 = connectorPoints(back, back.elements.l as ConnectorElement);
    const crosses = segs(p2).some(
      (s, i) =>
        i > 0 &&
        i < segs(p2).length - 1 &&
        Math.min(s.a[0], s.b[0]) < 520 &&
        Math.max(s.a[0], s.b[0]) > 400 &&
        Math.min(s.a[1], s.b[1]) < 70 &&
        Math.max(s.a[1], s.b[1]) > 0,
    );
    expect(crosses).toBe(false);
  });

  it("hit-tests the routed path", () => {
    const c = canvasOf([
      ["a", shape(0, 0, 120, 70)],
      ["b", shape(400, 200, 120, 70)],
      ["l", conn({ elementId: "a", anchor: "right" }, { elementId: "b", anchor: "left" })],
    ]);
    const pts = connectorPoints(c, c.elements.l as ConnectorElement);
    const mid = pts[1]; // first bend
    expect(hitTest(c, mid, 2)).toBe("l");
  });

  it("waypoints override the automatic route and stay orthogonal", () => {
    const base = conn({ elementId: "a", anchor: "right" }, { elementId: "b", anchor: "left" });
    const c = canvasOf([
      ["a", shape(0, 0, 120, 70)],
      ["b", shape(400, 200, 120, 70)],
      ["l", { ...base, waypoints: [[300, 35], [300, 235]] }],
    ]);
    const pts = connectorPoints(c, c.elements.l as ConnectorElement);
    expect(pts).toEqual([[120, 35], [300, 35], [300, 235], [400, 235]]);
  });

  it("re-squares waypoints when an attached shape moves", () => {
    const base = conn({ elementId: "a", anchor: "right" }, { elementId: "b", anchor: "left" });
    const c = canvasOf([
      ["a", shape(0, 100, 120, 70)], // moved down: from-point is now (120, 135)
      ["b", shape(400, 200, 120, 70)],
      ["l", { ...base, waypoints: [[300, 35], [300, 235]] }],
    ]);
    const pts = connectorPoints(c, c.elements.l as ConnectorElement);
    expectOrthogonal(pts);
    expect(segs(pts)[0].dir).toEqual([1, 0]);
    expect(segs(pts)[segs(pts).length - 1].dir).toEqual([1, 0]);
  });

  it("drops a leftover bend that would run out and straight back", () => {
    const base = conn({ elementId: "a", anchor: "right" }, { elementId: "b", anchor: "left" });
    const c = canvasOf([
      ["a", shape(0, 0, 120, 70)],
      ["b", shape(400, 100, 120, 70)], // to-point is now (400, 135); the bend at y=235 is stale
      ["l", { ...base, waypoints: [[300, 35], [300, 235]] }],
    ]);
    const pts = connectorPoints(c, c.elements.l as ConnectorElement);
    expectOrthogonal(pts);
    expect(pts.some((p) => p[1] === 235)).toBe(false);
    expect(pts[pts.length - 1]).toEqual([400, 135]);
  });

  it("routes between free points without constraints", () => {
    const from = { point: [0, 0] as Point, normal: null, box: null };
    const to = { point: [200, 100] as Point, normal: null, box: null };
    const pts = routeOrthogonal(from, to);
    expectOrthogonal(pts);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[pts.length - 1]).toEqual([200, 100]);
  });

  it("renders the elbow in renderCanvasSvg", () => {
    const c = canvasOf([
      ["a", shape(0, 0, 120, 70)],
      ["b", shape(400, 200, 120, 70)],
      ["l", conn({ elementId: "a", anchor: "right" }, { elementId: "b", anchor: "top" })],
    ]);
    const doc = new DOMParser().parseFromString(renderCanvasSvg(c, { resolveImage: () => undefined }), "image/svg+xml");
    const d = doc.querySelector('[data-element-id="l"] path')!.getAttribute("d")!;
    expect(d.match(/L/g)!.length).toBe(2); // two bends: M, L, L
    expect(d.startsWith("M 120 35")).toBe(true);
  });
});

describe("dragSegment", () => {
  it("moves an inner segment sideways and keeps the route orthogonal", () => {
    const pts: Point[] = [[0, 0], [100, 0], [100, 100], [200, 100]];
    const out = dragSegment(pts, 1, 40);
    expect(out).toEqual([[0, 0], [140, 0], [140, 100], [200, 100]]);
  });

  it("adds a jog when the first segment is dragged so the end stays attached", () => {
    const pts: Point[] = [[0, 0], [100, 0], [100, 100], [200, 100]];
    const out = dragSegment(pts, 0, 30);
    expectOrthogonal(out);
    expect(out[0]).toEqual([0, 0]);
    expect(out[out.length - 1]).toEqual([200, 100]);
    expect(segs(out)[0].dir).toEqual([1, 0]);
    expect(out.some((p) => p[1] === 30)).toBe(true);
  });

  it("works on a single straight segment", () => {
    const out = dragSegment([[0, 0], [200, 0]], 0, 50);
    expectOrthogonal(out);
    expect(out[0]).toEqual([0, 0]);
    expect(out[out.length - 1]).toEqual([200, 0]);
    expect(segs(out)[0].dir).toEqual([1, 0]);
    expect(segs(out)[segs(out).length - 1].dir).toEqual([1, 0]);
    expect(out.some((p) => p[1] === 50)).toBe(true);
  });
});

describe("connectionTarget", () => {
  const c = canvasOf([
    ["a", shape(100, 100, 200, 100)],
    ["l", conn({ point: [0, 0] }, { point: [50, 50] }, "straight")],
  ]);

  it("snaps to a side when the cursor is near its midpoint", () => {
    expect(connectionTarget(c, [298, 152], 12)).toEqual({ elementId: "a", anchor: "right" });
    expect(connectionTarget(c, [201, 101], 12)).toEqual({ elementId: "a", anchor: "top" });
  });

  it("uses auto on the shape body", () => {
    expect(connectionTarget(c, [220, 130], 12)).toEqual({ elementId: "a", anchor: "auto" });
  });

  it("returns null over empty canvas and never targets connectors", () => {
    expect(connectionTarget(c, [600, 600], 12)).toBeNull();
    expect(connectionTarget(c, [25, 25], 12)).toBeNull();
  });

  it("honors the exclusion list", () => {
    expect(connectionTarget(c, [220, 130], 12, ["a"])).toBeNull();
  });
});
