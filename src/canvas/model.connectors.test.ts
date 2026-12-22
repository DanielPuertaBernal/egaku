import { describe, expect, it } from "vitest";

import type { Canvas, ConnectorElement } from "../format/types";
import { connectorPoints, resolveEnd } from "./geometry";
import {
  addElement,
  attachConnectorEnd,
  createConnector,
  createShape,
  deleteElements,
  detachConnectorEnd,
  moveElements,
  newCanvas,
  resetWaypoints,
  setBox,
  setConnectorEnd,
  setRouting,
  setWaypoints,
} from "./model";

function scene() {
  let c = newCanvas("c");
  const a = createShape("basic.rect", { x: 0, y: 0, w: 100, h: 60 });
  const b = createShape("basic.rect", { x: 300, y: 0, w: 100, h: 60 });
  c = addElement(c, a.id, a.element);
  c = addElement(c, b.id, b.element);
  const l = createConnector({ elementId: a.id, anchor: "right" }, { elementId: b.id, anchor: "left" }, "orthogonal");
  c = addElement(c, l.id, l.element);
  return { c, a: a.id, b: b.id, l: l.id };
}
const conn = (c: Canvas, id: string) => c.elements[id] as ConnectorElement;

describe("connector creation", () => {
  it("keeps free points working", () => {
    const l = createConnector([0, 0], [10, 20]);
    expect(l.element).toMatchObject({ from: { point: [0, 0] }, to: { point: [10, 20] }, routing: "straight" });
  });

  it("accepts attached ends and a routing", () => {
    const { c, l, a, b } = scene();
    expect(conn(c, l)).toMatchObject({
      from: { elementId: a, anchor: "right" },
      to: { elementId: b, anchor: "left" },
      routing: "orthogonal",
    });
  });
});

describe("attach and detach", () => {
  it("setConnectorEnd accepts a point or an attached end", () => {
    const { c, l, a } = scene();
    const free = setConnectorEnd(c, l, "to", [5, 6]);
    expect(conn(free, l).to).toEqual({ point: [5, 6] });
    const back = setConnectorEnd(free, l, "to", { elementId: a, anchor: "top" });
    expect(conn(back, l).to).toEqual({ elementId: a, anchor: "top" });
  });

  it("attachConnectorEnd and detachConnectorEnd", () => {
    const { c, l, a } = scene();
    const attached = attachConnectorEnd(c, l, "to", a, "bottom");
    expect(conn(attached, l).to).toEqual({ elementId: a, anchor: "bottom" });
    const free = detachConnectorEnd(c, l, "to");
    expect(conn(free, l).to).toEqual({ point: [300, 30] });
    expect(detachConnectorEnd(free, l, "to")).toBe(free);
  });
});

describe("following elements", () => {
  it("moves attached ends with the element", () => {
    const { c, l, a } = scene();
    const moved = moveElements(c, [a], 0, 100);
    expect(resolveEnd(moved, conn(moved, l).from)).toEqual([100, 130]);
    expect(connectorPoints(moved, conn(moved, l))[0]).toEqual([100, 130]);
  });

  it("follows resizing", () => {
    const { c, l, b } = scene();
    const resized = setBox(c, b, { x: 300, y: 0, w: 100, h: 200 });
    expect(connectorPoints(resized, conn(resized, l)).slice(-1)[0]).toEqual([300, 100]);
  });

  it("a connector moved alone keeps its attached ends and its route", () => {
    const { c, l } = scene();
    const withWp = setWaypoints(c, l, [[200, 30]]);
    expect(moveElements(withWp, [l], 10, 10)).toBe(withWp);
  });

  it("moves waypoints when the connector and its elements move together", () => {
    const { c, l, a, b } = scene();
    const withWp = setWaypoints(c, l, [[200, 30]]);
    const moved = moveElements(withWp, [l, a, b], 10, 20);
    expect(conn(moved, l).waypoints).toEqual([[210, 50]]);
  });

  it("moves free ends and waypoints of a free connector as before", () => {
    const l = createConnector([0, 0], [10, 10]);
    let c = addElement(newCanvas("c"), l.id, { ...l.element, waypoints: [[5, 5]] } as ConnectorElement);
    c = moveElements(c, [l.id], 1, 2);
    expect(conn(c, l.id)).toMatchObject({ from: { point: [1, 2] }, to: { point: [11, 12] }, waypoints: [[6, 7]] });
  });
});

describe("deleting an attached element", () => {
  it("frees the ends at their last position, including auto anchors", () => {
    let { c, l, a, b } = scene();
    c = attachConnectorEnd(c, l, "from", a, "auto");
    const before = connectorPoints(c, conn(c, l));
    const out = deleteElements(c, [a]);
    expect(conn(out, l).from).toEqual({ point: before[0] });
    expect(conn(out, l).to).toEqual({ elementId: b, anchor: "left" });
  });
});

describe("routing and waypoints", () => {
  it("setRouting switches mode and clears waypoints", () => {
    const { c, l } = scene();
    const wp = setWaypoints(c, l, [[200, 30]]);
    const straight = setRouting(wp, [l], "straight");
    expect(conn(straight, l).routing).toBe("straight");
    expect(conn(straight, l).waypoints).toEqual([]);
    expect(setRouting(straight, [l], "straight")).toBe(straight);
  });

  it("resetWaypoints returns to the automatic route", () => {
    const { c, l } = scene();
    const wp = setWaypoints(c, l, [[200, 30]]);
    expect(conn(resetWaypoints(wp, [l]), l).waypoints).toEqual([]);
    expect(resetWaypoints(c, [l])).toBe(c);
  });

  it("keeps unknown connector fields", () => {
    const { c, l } = scene();
    const withExtra = { ...c, elements: { ...c.elements, [l]: { ...c.elements[l], future: 1 } as unknown as ConnectorElement } };
    expect(setRouting(withExtra, [l], "straight").elements[l]).toMatchObject({ future: 1 });
    expect(attachConnectorEnd(withExtra, l, "to", Object.keys(c.elements)[0], "top").elements[l]).toMatchObject({ future: 1 });
  });
});

describe("shapes with default text", () => {
  it("new uml.class starts with the three compartments", () => {
    const s = createShape("uml.class", { x: 0, y: 0, w: 160, h: 120 });
    expect(s.element.text?.value).toContain("\n---\n");
    expect(createShape("basic.rect", { x: 0, y: 0, w: 1, h: 1 }).element.text?.value).toBe("");
  });
});
