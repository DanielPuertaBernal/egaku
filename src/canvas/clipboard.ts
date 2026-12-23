// What a copy puts on the clipboard: a self-contained set of elements. The same
// payload lives in the editor's internal clipboard and, as JSON with a marker,
// on the system clipboard so a paste works in another diagram of this app.

import type { CanvasElement } from "../format/types";

export interface ClipboardPayload {
  app: "egaku";
  kind: "elements";
  version: 1;
  elements: Record<string, CanvasElement>;
  /** Back to front, as on the canvas they were copied from. */
  order: string[];
}

const MAX_ELEMENTS = 5000;

export function serializeClipboard(payload: ClipboardPayload): string {
  return JSON.stringify(payload);
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPoint = (v: unknown): boolean => Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function isEnd(v: unknown): boolean {
  if (!isRecord(v)) return false;
  return "point" in v ? isPoint(v.point) : typeof v.elementId === "string" && typeof v.anchor === "string";
}

function isElement(v: unknown): boolean {
  if (!isRecord(v)) return false;
  if (v.groupId !== undefined && typeof v.groupId !== "string") return false;
  switch (v.type) {
    case "shape":
      return typeof v.shape === "string" && isNum(v.x) && isNum(v.y) && isNum(v.w) && isNum(v.h);
    case "text":
      return isNum(v.x) && isNum(v.y) && isNum(v.w) && isNum(v.h);
    case "image":
      return typeof v.assetId === "string" && isNum(v.x) && isNum(v.y) && isNum(v.w) && isNum(v.h);
    case "connector":
      return isEnd(v.from) && isEnd(v.to);
    default:
      return false;
  }
}

/** The payload in `text`, or null when the text is not one of ours (it comes from outside, so it is checked). */
export function parseClipboard(text: string): ClipboardPayload | null {
  if (!text.includes('"egaku"')) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(raw) || raw.app !== "egaku" || raw.kind !== "elements" || raw.version !== 1) return null;
  if (!isRecord(raw.elements) || !Array.isArray(raw.order)) return null;
  if (raw.order.length > MAX_ELEMENTS) return null;
  const order = raw.order;
  if (!order.every((id) => typeof id === "string" && id in (raw.elements as object))) return null;
  if (!Object.values(raw.elements).every(isElement)) return null;
  return raw as unknown as ClipboardPayload;
}
