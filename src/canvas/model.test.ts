import { describe, expect, it } from "vitest";

import type { Canvas, ConnectorElement, ShapeElement } from "../format/types";
import {
  addElement,
  bringToFront,
  createConnector,
  createHistory,
  createShape,
  deleteElements,
  moveElements,
  newCanvas,
  pushHistory,
  redo,
  sendToBack,
  setBox,
  setConnectorEnd,
  undo,
  updateArrows,
  updateStyle,
  updateText,
} from "./model";

function base(): Canvas {
  return newCanvas("dgm_1");
}

describe("newCanvas", () => {
  it("matches the format for a new canvas", () => {
    expect(base()).toEqual({
      version: 1,
      id: "dgm_1",
      background: "#ffffff",
      elements: {},
      order: [],
    });
  });
});

describe("element factories", () => {
  it("creates shapes with library-qualified keys and el_ ids", () => {
    const { id, element } = createShape("basic.diamond", { x: 1, y: 2, w: 30, h: 40 });
    expect(id).toMatch(/^el_[0-9A-Z]{26}$/);
    expect(element).toMatchObject({ type: "shape", shape: "basic.diamond", x: 1, y: 2, w: 30, h: 40, rotation: 0 });
  });

  it("creates lines as connectors with two free ends", () => {
    const { element } = createConnector([0, 0], [10, 20]);
    expect(element).toMatchObject({
      type: "connector",
      from: { point: [0, 0] },
      to: { point: [10, 20] },
      routing: "straight",
      waypoints: [],
    });
  });
});

describe("addElement", () => {
  it("puts the new element on top and keeps unknown canvas fields", () => {
    const c = { ...base(), grid: 8 } as Canvas;
    const a = createShape("basic.rect", { x: 0, y: 0, w: 10, h: 10 });
    const b = createShape("basic.ellipse", { x: 0, y: 0, w: 10, h: 10 });
    const out = addElement(addElement(c, a.id, a.element), b.id, b.element);
    expect(out.order).toEqual([a.id, b.id]);
    expect((out as unknown as { grid: number }).grid).toBe(8);
    expect(c.order).toEqual([]);
  });
});

describe("moveElements", () => {
  it("moves boxes and free connector ends, keeps unknown fields", () => {
    const s = createShape("basic.rect", { x: 10, y: 10, w: 20, h: 20 });
    (s.element as unknown as Record<string, unknown>).future = { keep: true };
    const l = createConnector([0, 0], [5, 5]);
    let c = addElement(base(), s.id, s.element);
    c = addElement(c, l.id, l.element);
    const out = moveElements(c, [s.id, l.id], 3, -2);
    expect(out.elements[s.id]).toMatchObject({ x: 13, y: 8, future: { keep: true } });
    const moved = out.elements[l.id] as ConnectorElement;
    expect(moved.from).toEqual({ point: [3, -2] });
    expect(moved.to).toEqual({ point: [8, 3] });
  });

  it("leaves attached connector ends alone", () => {
    const l = createConnector([0, 0], [5, 5]);
    const conn: ConnectorElement = { ...(l.element as ConnectorElement), from: { elementId: "x", anchor: "auto" } };
    const c = addElement(base(), l.id, conn);
    const out = moveElements(c, [l.id], 10, 10);
    expect((out.elements[l.id] as ConnectorElement).from).toEqual({ elementId: "x", anchor: "auto" });
    expect((out.elements[l.id] as ConnectorElement).to).toEqual({ point: [15, 15] });
  });

  it("returns the same canvas for a zero move", () => {
    const s = createShape("basic.rect", { x: 0, y: 0, w: 1, h: 1 });
    const c = addElement(base(), s.id, s.element);
    expect(moveElements(c, [s.id], 0, 0)).toBe(c);
  });
});

describe("setBox", () => {
  it("replaces only the box fields", () => {
    const s = createShape("basic.rect", { x: 0, y: 0, w: 10, h: 10 });
    const c = addElement(base(), s.id, s.element);
    const out = setBox(c, s.id, { x: 5, y: 6, w: 7, h: 8 });
    expect(out.elements[s.id]).toMatchObject({ x: 5, y: 6, w: 7, h: 8, shape: "basic.rect" });
  });
});

describe("deleteElements", () => {
  it("removes elements and their order entries", () => {
    const a = createShape("basic.rect", { x: 0, y: 0, w: 10, h: 10 });
    const b = createShape("basic.rect", { x: 0, y: 0, w: 10, h: 10 });
    let c = addElement(base(), a.id, a.element);
    c = addElement(c, b.id, b.element);
    const out = deleteElements(c, [a.id]);
    expect(out.order).toEqual([b.id]);
    expect(out.elements[a.id]).toBeUndefined();
  });

  it("frees connector ends that were attached to a deleted element", () => {
    const a = createShape("basic.rect", { x: 0, y: 0, w: 100, h: 100 });
    const l = createConnector([0, 0], [300, 300]);
    const conn: ConnectorElement = { ...(l.element as ConnectorElement), from: { elementId: a.id, anchor: "right" } };
    let c = addElement(base(), a.id, a.element);
    c = addElement(c, l.id, conn);
    const out = deleteElements(c, [a.id]);
    expect((out.elements[l.id] as ConnectorElement).from).toEqual({ point: [100, 50] });
  });
});

describe("z-order", () => {
  function three() {
    let c = base();
    const ids = ["a", "b", "c"];
    for (const id of ids) c = addElement(c, id, createShape("basic.rect", { x: 0, y: 0, w: 1, h: 1 }).element);
    return c;
  }

  it("brings elements to the front keeping their relative order", () => {
    expect(bringToFront(three(), ["a", "b"]).order).toEqual(["c", "a", "b"]);
  });

  it("sends elements to the back keeping their relative order", () => {
    expect(sendToBack(three(), ["b", "c"]).order).toEqual(["b", "c", "a"]);
  });

  it("is a no-op when already in place", () => {
    const c = three();
    expect(bringToFront(c, ["c"])).toBe(c);
    expect(sendToBack(c, ["a"])).toBe(c);
  });
});

describe("style and text updates", () => {
  it("updates the style of shapes and connectors, ignores images", () => {
    const s = createShape("basic.rect", { x: 0, y: 0, w: 10, h: 10 });
    const l = createConnector([0, 0], [5, 5]);
    let c = addElement(base(), s.id, s.element);
    c = addElement(c, l.id, l.element);
    const out = updateStyle(c, [s.id, l.id], { stroke: "#ff0000", strokeWidth: 4 });
    expect((out.elements[s.id] as ShapeElement).style).toMatchObject({ stroke: "#ff0000", strokeWidth: 4 });
    expect((out.elements[l.id] as ConnectorElement).style).toEqual({ stroke: "#ff0000", strokeWidth: 4 });
  });

  it("sets fill only where it exists", () => {
    const l = createConnector([0, 0], [5, 5]);
    const c = addElement(base(), l.id, l.element);
    const out = updateStyle(c, [l.id], { fill: "#000" });
    expect(out).toBe(c);
  });

  it("updates text fields and creates text when missing", () => {
    const s = createShape("basic.rect", { x: 0, y: 0, w: 10, h: 10 });
    s.element = { ...(s.element as ShapeElement) };
    delete (s.element as ShapeElement).text;
    const c = addElement(base(), s.id, s.element);
    const out = updateText(c, [s.id], { fontSize: 24 });
    expect((out.elements[s.id] as ShapeElement).text).toMatchObject({ fontSize: 24, value: "" });
    const out2 = updateText(out, [s.id], { value: "Hi", align: "left" });
    expect((out2.elements[s.id] as ShapeElement).text).toEqual({ value: "Hi", fontSize: 24, align: "left" });
  });

  it("updates arrowheads of connectors", () => {
    const l = createConnector([0, 0], [5, 5]);
    const c = addElement(base(), l.id, l.element);
    const out = updateArrows(c, [l.id], { startArrow: "circle", endArrow: "none" });
    expect(out.elements[l.id]).toMatchObject({ startArrow: "circle", endArrow: "none" });
  });

  it("moves one connector end to a free point", () => {
    const l = createConnector([0, 0], [5, 5]);
    const c = addElement(base(), l.id, l.element);
    const out = setConnectorEnd(c, l.id, "to", [50, 60]);
    expect((out.elements[l.id] as ConnectorElement).to).toEqual({ point: [50, 60] });
  });
});

describe("history", () => {
  it("undoes and redoes", () => {
    const c0 = base();
    const s = createShape("basic.rect", { x: 0, y: 0, w: 10, h: 10 });
    const c1 = addElement(c0, s.id, s.element);
    let h = createHistory(c0);
    h = pushHistory(h, c1);
    expect(h.present).toBe(c1);
    h = undo(h);
    expect(h.present).toBe(c0);
    h = redo(h);
    expect(h.present).toBe(c1);
  });

  it("clears the redo branch on a new change", () => {
    const c0 = base();
    const mk = (id: string) => addElement(c0, id, createShape("basic.rect", { x: 0, y: 0, w: 1, h: 1 }).element);
    let h = pushHistory(createHistory(c0), mk("a"));
    h = undo(h);
    h = pushHistory(h, mk("b"));
    expect(h.future).toHaveLength(0);
    expect(redo(h)).toBe(h);
  });

  it("ignores a push of the same canvas and empty undo/redo", () => {
    const c0 = base();
    const h = createHistory(c0);
    expect(pushHistory(h, c0)).toBe(h);
    expect(undo(h)).toBe(h);
    expect(redo(h)).toBe(h);
  });
});
