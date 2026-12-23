// Pure editing operations on a canvas, plus an undo/redo history.
// Every function returns a new canvas and spreads the objects it changes, so
// fields this version does not know about survive editing. When an operation
// changes nothing it returns the same canvas, which the history ignores.

import { ulid } from "ulid";

import type {
  ArrowHead,
  Canvas,
  CanvasElement,
  ConnectorElement,
  ConnectorEnd,
  ShapeElement,
  Stroke,
  TextContent,
  TextElement,
} from "../format/types";
import type { ClipboardPayload } from "./clipboard";
import { connectorEnds, normalizeAngle, type Anchor, type Point, type Rect } from "./geometry";
import { getShape } from "./shapes";

export const DEFAULT_FILL = "#e3eaf4";
export const DEFAULT_STROKE = "#2b4c7e";
export const LINE_STROKE = "#1c2430";

export function newCanvas(id: string): Canvas {
  return { version: 1, id, background: "#ffffff", elements: {}, order: [] };
}

export function newElementId(): string {
  return `el_${ulid()}`;
}

export function createShape(shape: string, rect: Rect): { id: string; element: ShapeElement } {
  return {
    id: newElementId(),
    element: {
      type: "shape",
      shape,
      ...rect,
      rotation: 0,
      style: { fill: getShape(shape)?.container ? "none" : DEFAULT_FILL, stroke: DEFAULT_STROKE, strokeWidth: 2 },
      text: { value: getShape(shape)?.defaultText ?? "", fontSize: 16, align: "center" },
    },
  };
}

export function createText(rect: Rect): { id: string; element: TextElement } {
  return {
    id: newElementId(),
    element: { type: "text", ...rect, rotation: 0, text: { value: "", fontSize: 18, align: "left" } },
  };
}

const asEnd = (end: Point | ConnectorEnd): ConnectorEnd => (Array.isArray(end) ? { point: end } : end);

export function createConnector(
  from: Point | ConnectorEnd,
  to: Point | ConnectorEnd,
  routing: ConnectorElement["routing"] = "straight",
): { id: string; element: ConnectorElement } {
  return {
    id: newElementId(),
    element: {
      type: "connector",
      from: asEnd(from),
      to: asEnd(to),
      routing,
      waypoints: [],
      style: { stroke: LINE_STROKE, strokeWidth: 2 },
      startArrow: "none",
      endArrow: "arrow",
    },
  };
}

export function createImage(assetId: string, rect: Rect): { id: string; element: CanvasElement } {
  return { id: newElementId(), element: { type: "image", assetId, ...rect, rotation: 0 } };
}

function withElements(c: Canvas, changes: Record<string, CanvasElement>): Canvas {
  const ids = Object.keys(changes);
  if (ids.length === 0) return c;
  return { ...c, elements: { ...c.elements, ...changes } };
}

/** Applies `fn` to the listed elements; returns `c` itself when nothing changed. */
function mapElements(
  c: Canvas,
  ids: string[],
  fn: (el: CanvasElement) => CanvasElement,
): Canvas {
  const changes: Record<string, CanvasElement> = {};
  for (const id of ids) {
    const el = c.elements[id];
    if (!el) continue;
    const next = fn(el);
    if (next !== el) changes[id] = next;
  }
  return withElements(c, changes);
}

export function addElement(c: Canvas, id: string, el: CanvasElement): Canvas {
  return {
    ...c,
    elements: { ...c.elements, [id]: el },
    order: [...c.order.filter((x) => x !== id), id],
  };
}

export function moveElements(c: Canvas, ids: string[], dx: number, dy: number): Canvas {
  if (dx === 0 && dy === 0) return c;
  const moving = new Set(ids);
  return mapElements(c, ids, (el) => {
    if (el.type !== "connector") return { ...el, x: el.x + dx, y: el.y + dy };
    const shift = (end: ConnectorEnd): ConnectorEnd =>
      "point" in end ? { ...end, point: [end.point[0] + dx, end.point[1] + dy] } : end;
    const from = shift(el.from);
    const to = shift(el.to);
    // A route only travels with its connector when every attached end travels too.
    const followsAll = [el.from, el.to].every((end) => "point" in end || moving.has(end.elementId));
    const waypoints = followsAll ? (el.waypoints ?? []).map((p): Point => [p[0] + dx, p[1] + dy]) : el.waypoints;
    if (from === el.from && to === el.to && waypoints === el.waypoints) return el;
    return { ...el, from, to, waypoints };
  });
}

export function setBox(c: Canvas, id: string, rect: Rect): Canvas {
  return mapElements(c, [id], (el) => {
    if (el.type === "connector") return el;
    if (el.x === rect.x && el.y === rect.y && el.w === rect.w && el.h === rect.h) return el;
    return { ...el, ...rect };
  });
}

/** Points an end at a free position or at an element's anchor. */
export function setConnectorEnd(
  c: Canvas,
  id: string,
  which: "from" | "to",
  end: Point | ConnectorEnd,
): Canvas {
  return mapElements(c, [id], (el) => (el.type === "connector" ? { ...el, [which]: asEnd(end) } : el));
}

export function attachConnectorEnd(
  c: Canvas,
  id: string,
  which: "from" | "to",
  elementId: string,
  anchor: Anchor,
): Canvas {
  return setConnectorEnd(c, id, which, { elementId, anchor });
}

/** Turns an attached end into a free point where it currently is. */
export function detachConnectorEnd(c: Canvas, id: string, which: "from" | "to"): Canvas {
  const el = c.elements[id];
  if (!el || el.type !== "connector" || "point" in el[which]) return c;
  return setConnectorEnd(c, id, which, connectorEnds(c, el)[which].point);
}

export function setRouting(c: Canvas, ids: string[], routing: ConnectorElement["routing"]): Canvas {
  return mapElements(c, ids, (el) =>
    el.type === "connector" && el.routing !== routing ? { ...el, routing, waypoints: [] } : el,
  );
}

export function setWaypoints(c: Canvas, id: string, waypoints: Point[]): Canvas {
  return mapElements(c, [id], (el) => (el.type === "connector" ? { ...el, waypoints } : el));
}

/** Drops hand-placed bends so the route is automatic again. */
export function resetWaypoints(c: Canvas, ids: string[]): Canvas {
  return mapElements(c, ids, (el) =>
    el.type === "connector" && (el.waypoints?.length ?? 0) > 0 ? { ...el, waypoints: [] } : el,
  );
}

export function deleteElements(c: Canvas, ids: string[]): Canvas {
  const doomed = new Set(ids.filter((id) => c.elements[id]));
  if (doomed.size === 0) return c;
  const elements: Record<string, CanvasElement> = {};
  for (const [id, el] of Object.entries(c.elements)) {
    if (doomed.has(id)) continue;
    if (el.type === "connector") {
      // Ends attached to a deleted element stay where they were drawn.
      const ends = connectorEnds(c, el);
      const free = (end: ConnectorElement["from"], which: "from" | "to") =>
        "elementId" in end && doomed.has(end.elementId) ? { point: ends[which].point } : end;
      const from = free(el.from, "from");
      const to = free(el.to, "to");
      elements[id] = from === el.from && to === el.to ? el : { ...el, from, to };
    } else {
      elements[id] = el;
    }
  }
  return { ...c, elements, order: c.order.filter((id) => !doomed.has(id)) };
}

export function bringToFront(c: Canvas, ids: string[]): Canvas {
  const set = new Set(ids);
  const rest = c.order.filter((id) => !set.has(id));
  const moved = c.order.filter((id) => set.has(id));
  const order = [...rest, ...moved];
  return order.every((id, i) => id === c.order[i]) ? c : { ...c, order };
}

export function sendToBack(c: Canvas, ids: string[]): Canvas {
  const set = new Set(ids);
  const rest = c.order.filter((id) => !set.has(id));
  const moved = c.order.filter((id) => set.has(id));
  const order = [...moved, ...rest];
  return order.every((id, i) => id === c.order[i]) ? c : { ...c, order };
}

// ── Groups ───────────────────────────────────────────────────────────────

export function newGroupId(): string {
  return `grp_${ulid()}`;
}

const groupOf = (el: CanvasElement | undefined): string | undefined => el?.groupId;

/** The ids plus every other member of the groups they belong to, in canvas order. Unknown ids are dropped. */
export function expandGroups(c: Canvas, ids: string[]): string[] {
  const wanted = new Set(ids.filter((id) => c.elements[id]));
  const groups = new Set<string>();
  for (const id of wanted) {
    const g = groupOf(c.elements[id]);
    if (g) groups.add(g);
  }
  if (groups.size === 0) return [...wanted];
  const out = new Set(wanted);
  for (const id of c.order) if (groups.has(groupOf(c.elements[id]) ?? "")) out.add(id);
  return [...out];
}

/**
 * Puts two or more elements into one new group. Elements that already belong to a group
 * bring the rest of that group along, so groups never nest and never keep a lone member.
 */
export function groupElements(c: Canvas, ids: string[]): Canvas {
  const members = expandGroups(c, ids);
  if (members.length < 2) return c;
  const first = c.elements[members[0]].groupId;
  if (first !== undefined && members.every((id) => c.elements[id].groupId === first)) return c;
  const groupId = newGroupId();
  return mapElements(c, members, (el) => ({ ...el, groupId }));
}

/** The selection after a click on `hit`: a click reaches whole groups, Ctrl reaches one member, Shift toggles. */
export function selectOnClick(
  c: Canvas,
  current: string[],
  hit: string,
  mods: { shift?: boolean; ctrl?: boolean },
): string[] {
  const target = mods.ctrl ? [hit] : expandGroups(c, [hit]);
  if (mods.shift) {
    return current.includes(hit)
      ? current.filter((id) => !target.includes(id))
      : [...current, ...target.filter((id) => !current.includes(id))];
  }
  if (mods.ctrl) return target;
  return current.includes(hit) ? current : target;
}

/** Dissolves every group the ids belong to. */
export function ungroupElements(c: Canvas, ids: string[]): Canvas {
  return mapElements(c, expandGroups(c, ids), (el) => {
    if (el.groupId === undefined) return el;
    const { groupId: _gone, ...rest } = el;
    return rest as CanvasElement;
  });
}

// ── Rotation ─────────────────────────────────────────────────────────────

/** Turns boxes to `degrees` clockwise around their centers; connectors have no rotation. */
export function setRotation(c: Canvas, ids: string[], degrees: number): Canvas {
  const rotation = normalizeAngle(degrees);
  return mapElements(c, ids, (el) =>
    el.type === "connector" || (el.rotation ?? 0) === rotation ? el : { ...el, rotation },
  );
}

// ── Clipboard ────────────────────────────────────────────────────────────

/** The elements to copy: the ids plus their groups, with connector ends that leave the set turned into free points. */
export function copyElements(c: Canvas, ids: string[]): ClipboardPayload {
  const chosen = new Set(expandGroups(c, ids));
  const order = c.order.filter((id) => chosen.has(id));
  const elements: Record<string, CanvasElement> = {};
  for (const id of order) {
    const el = c.elements[id];
    if (el.type !== "connector") {
      elements[id] = structuredClone(el);
      continue;
    }
    const ends = connectorEnds(c, el);
    const keep = (end: ConnectorEnd, which: "from" | "to"): ConnectorEnd =>
      "elementId" in end && !chosen.has(end.elementId) ? { point: ends[which].point } : end;
    elements[id] = structuredClone({ ...el, from: keep(el.from, "from"), to: keep(el.to, "to") });
  }
  return { app: "egaku", kind: "elements", version: 1, elements, order };
}

/**
 * Adds copies of a payload on top, shifted by `offset` on both axes. Copies get new element and
 * group ids, and connectors between copied elements attach to the copies. Returns the new ids in order.
 */
export function pasteElements(c: Canvas, payload: ClipboardPayload, offset: number): { canvas: Canvas; ids: string[] } {
  const order = payload.order.filter((id) => payload.elements[id]);
  if (order.length === 0) return { canvas: c, ids: [] };
  const idMap = new Map(order.map((id) => [id, newElementId()]));
  const groupMap = new Map<string, string>();
  const copies: Record<string, CanvasElement> = {};
  for (const id of order) {
    const el = structuredClone(payload.elements[id]);
    if (el.groupId !== undefined) {
      if (!groupMap.has(el.groupId)) groupMap.set(el.groupId, newGroupId());
      el.groupId = groupMap.get(el.groupId);
    }
    if (el.type === "connector") {
      const remap = (end: ConnectorEnd): ConnectorEnd =>
        "elementId" in end ? (idMap.has(end.elementId) ? { ...end, elementId: idMap.get(end.elementId)! } : { point: [0, 0] }) : end;
      el.from = remap(el.from);
      el.to = remap(el.to);
    }
    copies[idMap.get(id)!] = el;
  }
  const newIds = order.map((id) => idMap.get(id)!);
  let canvas: Canvas = { ...c, elements: { ...c.elements, ...copies }, order: [...c.order, ...newIds] };
  canvas = moveElements(canvas, newIds, offset, offset);
  return { canvas, ids: newIds };
}

/** Copy and paste in one step, for Ctrl+D. */
export function duplicateElements(c: Canvas, ids: string[], offset: number): { canvas: Canvas; ids: string[] } {
  return pasteElements(c, copyElements(c, ids), offset);
}

export function updateStyle(
  c: Canvas,
  ids: string[],
  patch: Partial<Stroke & { fill: string }>,
): Canvas {
  return mapElements(c, ids, (el) => {
    if (el.type === "shape") return { ...el, style: { ...el.style, ...patch } };
    if (el.type === "connector") {
      const { fill: _ignored, ...strokePatch } = patch;
      if (Object.keys(strokePatch).length === 0) return el;
      return { ...el, style: { ...el.style, ...strokePatch } };
    }
    return el;
  });
}

export function updateText(c: Canvas, ids: string[], patch: Partial<TextContent>): Canvas {
  return mapElements(c, ids, (el) => {
    if (el.type !== "shape" && el.type !== "text") return el;
    const current: TextContent = el.text ?? { value: "", fontSize: 16, align: "center" };
    return { ...el, text: { ...current, ...patch } };
  });
}

export function updateArrows(
  c: Canvas,
  ids: string[],
  patch: { startArrow?: ArrowHead; endArrow?: ArrowHead },
): Canvas {
  return mapElements(c, ids, (el) => (el.type === "connector" ? { ...el, ...patch } : el));
}

// ── History ──────────────────────────────────────────────────────────────

export interface History {
  past: Canvas[];
  present: Canvas;
  future: Canvas[];
}

const HISTORY_LIMIT = 200;

export function createHistory(present: Canvas): History {
  return { past: [], present, future: [] };
}

export function pushHistory(h: History, next: Canvas): History {
  if (next === h.present) return h;
  return { past: [...h.past, h.present].slice(-HISTORY_LIMIT), present: next, future: [] };
}

export function undo(h: History): History {
  if (h.past.length === 0) return h;
  return {
    past: h.past.slice(0, -1),
    present: h.past[h.past.length - 1],
    future: [h.present, ...h.future],
  };
}

export function redo(h: History): History {
  if (h.future.length === 0) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}

/** Drops the latest change as if it never happened (no redo entry). */
export function discardLast(h: History): History {
  if (h.past.length === 0) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [] };
}
