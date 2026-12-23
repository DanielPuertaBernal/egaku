import { describe, expect, it } from "vitest";

import type { Canvas, ConnectorElement } from "../format/types";
import { parseClipboard, serializeClipboard } from "./clipboard";
import { connectorPoints } from "./geometry";
import {
  addElement,
  bringToFront,
  copyElements,
  createConnector,
  createHistory,
  createShape,
  deleteElements,
  duplicateElements,
  expandGroups,
  groupElements,
  moveElements,
  newCanvas,
  pasteElements,
  pushHistory,
  selectOnClick,
  sendToBack,
  undo,
  ungroupElements,
} from "./model";

function scene() {
  let c: Canvas = newCanvas("d");
  const ids: Record<string, string> = {};
  const add = (name: string, x: number, y: number) => {
    const s = createShape("basic.rect", { x, y, w: 100, h: 50 });
    ids[name] = s.id;
    c = addElement(c, s.id, s.element);
  };
  add("a", 0, 0);
  add("b", 200, 0);
  add("c", 400, 0);
  add("d", 600, 0);
  return { c, ids };
}

const gid = (c: Canvas, id: string) => (c.elements[id] as { groupId?: string }).groupId;

describe("groupElements", () => {
  it("gives two or more elements one new grp_ id", () => {
    const { c, ids } = scene();
    const g = groupElements(c, [ids.a, ids.b]);
    expect(gid(g, ids.a)).toMatch(/^grp_[0-9A-Z]{26}$/);
    expect(gid(g, ids.a)).toBe(gid(g, ids.b));
    expect(gid(g, ids.c)).toBeUndefined();
  });

  it("does nothing for a selection that already is exactly one group", () => {
    const { c, ids } = scene();
    const g = groupElements(c, [ids.a, ids.b]);
    expect(groupElements(g, [ids.a, ids.b])).toBe(g);
    expect(groupElements(g, [ids.a])).toBe(g);
  });

  it("ignores a single element and returns the same canvas", () => {
    const { c, ids } = scene();
    expect(groupElements(c, [ids.a])).toBe(c);
    expect(groupElements(c, [])).toBe(c);
  });

  it("regroups members of existing groups into one flat group", () => {
    const { c, ids } = scene();
    const g1 = groupElements(c, [ids.a, ids.b]);
    const g2 = groupElements(g1, [ids.c, ids.d]);
    // Selecting one member of each (the editor expands to whole groups) merges all four.
    const g3 = groupElements(g2, [ids.a, ids.c]);
    const id = gid(g3, ids.a);
    expect(id).toBeDefined();
    for (const k of ["a", "b", "c", "d"]) expect(gid(g3, ids[k])).toBe(id);
    expect(id).not.toBe(gid(g1, ids.a));
  });

  it("moving a single member of a group into a new group takes the rest of its old group along", () => {
    const { c, ids } = scene();
    const g1 = groupElements(c, [ids.a, ids.b]);
    const g2 = groupElements(g1, [ids.b, ids.c]);
    expect(gid(g2, ids.a)).toBe(gid(g2, ids.c));
  });
});

describe("expandGroups", () => {
  it("adds every member of the groups the ids belong to, keeping other ids", () => {
    const { c, ids } = scene();
    const g = groupElements(c, [ids.a, ids.b]);
    expect(new Set(expandGroups(g, [ids.a, ids.d]))).toEqual(new Set([ids.a, ids.b, ids.d]));
    expect(expandGroups(g, [ids.c])).toEqual([ids.c]);
    expect(expandGroups(g, ["nope"])).toEqual([]);
  });
});

describe("ungroupElements", () => {
  it("removes the groupId of whole groups and keeps other fields", () => {
    const { c, ids } = scene();
    const g = groupElements(c, [ids.a, ids.b, ids.c]);
    const u = ungroupElements(g, [ids.a]);
    for (const k of ["a", "b", "c"]) expect("groupId" in u.elements[ids[k]]).toBe(false);
    expect(u.elements[ids.a]).toEqual(c.elements[ids.a]);
  });

  it("is a no-op without groups", () => {
    const { c, ids } = scene();
    expect(ungroupElements(c, [ids.a, ids.b])).toBe(c);
  });
});

describe("group-wide operations", () => {
  it("moves, deletes and reorders whole groups when given the expanded selection", () => {
    const { c, ids } = scene();
    const g = groupElements(c, [ids.a, ids.b]);
    const sel = expandGroups(g, [ids.a]);
    const moved = moveElements(g, sel, 10, 5);
    expect(moved.elements[ids.b]).toMatchObject({ x: 210, y: 5 });
    expect(deleteElements(g, sel).order).toEqual([ids.c, ids.d]);
    expect(bringToFront(g, sel).order.slice(-2)).toEqual([ids.a, ids.b]);
    expect(sendToBack(bringToFront(g, sel), sel).order.slice(0, 2)).toEqual([ids.a, ids.b]);
  });

  it("connectors follow elements of a moved group", () => {
    const { c, ids } = scene();
    const link = createConnector({ elementId: ids.a, anchor: "right" }, { elementId: ids.c, anchor: "left" });
    let g = addElement(c, link.id, link.element);
    g = groupElements(g, [ids.a, ids.b]);
    const before = connectorPoints(g, g.elements[link.id] as ConnectorElement);
    const after = connectorPoints(moveElements(g, expandGroups(g, [ids.a]), 0, 40), g.elements[link.id] as ConnectorElement);
    expect(after[0]).toEqual([before[0][0], before[0][1] + 40]);
    expect(after[1]).toEqual(before[1]);
  });
});

describe("copyElements and pasteElements", () => {
  it("pastes copies with new el_ ids, offset, on top, and selects through the returned ids", () => {
    const { c, ids } = scene();
    const payload = copyElements(c, [ids.a, ids.b]);
    const { canvas, ids: pasted } = pasteElements(c, payload, 16);
    expect(pasted).toHaveLength(2);
    for (const id of pasted) expect(id).toMatch(/^el_/);
    expect(pasted).not.toContain(ids.a);
    expect(canvas.order.slice(-2)).toEqual(pasted);
    expect(canvas.elements[pasted[0]]).toMatchObject({ x: 16, y: 16, w: 100, h: 50 });
    expect(canvas.elements[pasted[1]]).toMatchObject({ x: 216, y: 16 });
    // The originals are untouched.
    expect(canvas.elements[ids.a]).toEqual(c.elements[ids.a]);
  });

  it("copies whole groups and gives the copies a new grp_ id of their own", () => {
    const { c, ids } = scene();
    const g = groupElements(c, [ids.a, ids.b]);
    const payload = copyElements(g, [ids.a]);
    expect(Object.keys(payload.elements)).toHaveLength(2);
    const { canvas, ids: pasted } = pasteElements(g, payload, 16);
    const copyGroup = gid(canvas, pasted[0]);
    expect(copyGroup).toMatch(/^grp_/);
    expect(copyGroup).toBe(gid(canvas, pasted[1]));
    expect(copyGroup).not.toBe(gid(g, ids.a));
    expect(gid(canvas, ids.a)).toBe(gid(g, ids.a));
  });

  it("keeps unknown fields of the copied elements", () => {
    const { c, ids } = scene();
    const withExtra: Canvas = { ...c, elements: { ...c.elements, [ids.a]: { ...c.elements[ids.a], future: { k: 1 } } as never } };
    const { canvas, ids: pasted } = pasteElements(withExtra, copyElements(withExtra, [ids.a]), 0);
    expect((canvas.elements[pasted[0]] as unknown as { future: unknown }).future).toEqual({ k: 1 });
  });

  it("re-attaches connectors copied with both ends' elements and offsets their route", () => {
    const { c, ids } = scene();
    const link = createConnector({ elementId: ids.a, anchor: "right" }, { elementId: ids.b, anchor: "left" });
    const withLink = addElement(c, link.id, link.element);
    const { canvas, ids: pasted } = pasteElements(withLink, copyElements(withLink, [ids.a, ids.b, link.id]), 16);
    const copy = canvas.elements[pasted[2]] as ConnectorElement;
    expect(copy.type).toBe("connector");
    expect(copy.from).toEqual({ elementId: pasted[0], anchor: "right" });
    expect(copy.to).toEqual({ elementId: pasted[1], anchor: "left" });
    const pts = connectorPoints(canvas, copy);
    expect(pts[0]).toEqual([116, 41]);
    expect(pts[1]).toEqual([216, 41]);
  });

  it("frees connector ends attached to elements outside the copied set, at their current position", () => {
    const { c, ids } = scene();
    const link = createConnector({ elementId: ids.a, anchor: "right" }, { elementId: ids.b, anchor: "left" });
    const withLink = addElement(c, link.id, link.element);
    const { canvas, ids: pasted } = pasteElements(withLink, copyElements(withLink, [ids.a, link.id]), 16);
    const copy = canvas.elements[pasted[1]] as ConnectorElement;
    expect(copy.from).toEqual({ elementId: pasted[0], anchor: "right" });
    expect(copy.to).toEqual({ point: [216, 41] }); // b's left side (200, 25) offset by 16
    // The original is still attached.
    expect((canvas.elements[link.id] as ConnectorElement).to).toEqual({ elementId: ids.b, anchor: "left" });
  });

  it("frees a connector copied alone at its current position", () => {
    const { c, ids } = scene();
    const link = createConnector({ elementId: ids.a, anchor: "right" }, { elementId: ids.b, anchor: "left" });
    const withLink = addElement(c, link.id, link.element);
    const { canvas, ids: pasted } = pasteElements(withLink, copyElements(withLink, [link.id]), 0);
    const copy = canvas.elements[pasted[0]] as ConnectorElement;
    expect(copy.from).toEqual({ point: [100, 25] });
    expect(copy.to).toEqual({ point: [200, 25] });
  });

  it("cascades: pasting the same payload again with a larger offset lands further away", () => {
    const { c, ids } = scene();
    const payload = copyElements(c, [ids.a]);
    const one = pasteElements(c, payload, 16);
    const two = pasteElements(one.canvas, payload, 32);
    expect(two.canvas.elements[two.ids[0]]).toMatchObject({ x: 32, y: 32 });
    expect(Object.keys(two.canvas.elements)).toHaveLength(6);
  });

  it("pastes nothing for an empty payload", () => {
    const { c } = scene();
    const { canvas, ids } = pasteElements(c, { app: "egaku", kind: "elements", version: 1, elements: {}, order: [] }, 16);
    expect(canvas).toBe(c);
    expect(ids).toEqual([]);
  });

  it("a whole paste is one history step, and cut plus undo brings the elements back", () => {
    const { c, ids } = scene();
    let h = createHistory(c);
    const payload = copyElements(c, [ids.a, ids.b]);
    h = pushHistory(h, deleteElements(h.present, [ids.a, ids.b])); // cut
    expect(h.present.order).toEqual([ids.c, ids.d]);
    h = pushHistory(h, pasteElements(h.present, payload, 0).canvas);
    expect(h.present.order).toHaveLength(4);
    h = undo(h);
    expect(h.present.order).toEqual([ids.c, ids.d]);
    h = undo(h);
    expect(h.present.order).toEqual(c.order);
  });
});

describe("duplicateElements", () => {
  it("copies and pastes in one go, offset by 16", () => {
    const { c, ids } = scene();
    const g = groupElements(c, [ids.a, ids.b]);
    const { canvas, ids: made } = duplicateElements(g, expandGroups(g, [ids.a]), 16);
    expect(made).toHaveLength(2);
    expect(canvas.elements[made[0]]).toMatchObject({ x: 16, y: 16 });
    expect(gid(canvas, made[0])).not.toBe(gid(g, ids.a));
  });
});

describe("system clipboard payload", () => {
  it("round trips through text with a recognizable marker", () => {
    const { c, ids } = scene();
    const payload = copyElements(c, [ids.a, ids.b]);
    const text = serializeClipboard(payload);
    expect(text).toContain('"egaku"');
    expect(parseClipboard(text)).toEqual(payload);
  });

  it("rejects text that is not ours or is malformed", () => {
    expect(parseClipboard("hello")).toBeNull();
    expect(parseClipboard("{}")).toBeNull();
    expect(parseClipboard(JSON.stringify({ app: "other", kind: "elements" }))).toBeNull();
    expect(
      parseClipboard(JSON.stringify({ app: "egaku", kind: "elements", version: 1, elements: { a: { type: "shape", x: "no" } }, order: ["a"] })),
    ).toBeNull();
    expect(
      parseClipboard(JSON.stringify({ app: "egaku", kind: "elements", version: 1, elements: {}, order: ["ghost"] })),
    ).toBeNull();
  });
});

describe("selectOnClick", () => {
  it("a plain click on a group member selects the whole group", () => {
    const { c, ids } = scene();
    const g = groupElements(c, [ids.a, ids.b]);
    expect(new Set(selectOnClick(g, [], ids.b, {}))).toEqual(new Set([ids.a, ids.b]));
    expect(selectOnClick(g, [], ids.c, {})).toEqual([ids.c]);
  });

  it("keeps a multi-selection when clicking one of its members, so it can be dragged", () => {
    const { c, ids } = scene();
    expect(selectOnClick(c, [ids.a, ids.c], ids.c, {})).toEqual([ids.a, ids.c]);
  });

  it("Ctrl+click selects one member of a group", () => {
    const { c, ids } = scene();
    const g = groupElements(c, [ids.a, ids.b]);
    expect(selectOnClick(g, [ids.a, ids.b], ids.b, { ctrl: true })).toEqual([ids.b]);
  });

  it("Shift+click adds or removes a whole group", () => {
    const { c, ids } = scene();
    const g = groupElements(c, [ids.a, ids.b]);
    const added = selectOnClick(g, [ids.c], ids.a, { shift: true });
    expect(new Set(added)).toEqual(new Set([ids.a, ids.b, ids.c]));
    expect(selectOnClick(g, added, ids.b, { shift: true })).toEqual([ids.c]);
  });

  it("Ctrl+Shift+click toggles a single member", () => {
    const { c, ids } = scene();
    const g = groupElements(c, [ids.a, ids.b]);
    expect(selectOnClick(g, [ids.a], ids.b, { shift: true, ctrl: true })).toEqual([ids.a, ids.b]);
    expect(selectOnClick(g, [ids.a, ids.b], ids.b, { shift: true, ctrl: true })).toEqual([ids.a]);
  });
});
