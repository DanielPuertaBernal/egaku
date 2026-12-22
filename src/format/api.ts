// Document API backed by the Rust core (src-tauri/src/commands.rs).

import type { JSONContent } from "@tiptap/core";
import { convertFileSrc, invoke } from "@tauri-apps/api/core";

import type { Canvas, Manifest, OpenedDocument } from "./types";

const ASSET_SCHEME = "egaku-asset";
const SESSION_HEADER = "x-egaku-session";

export function newDocument(title?: string): Promise<OpenedDocument> {
  return invoke("document_new", { title });
}

export function openDocument(path: string): Promise<OpenedDocument> {
  return invoke("document_open", { path });
}

/** Saves to `path`, or to the last path used when it is omitted. */
export function saveDocument(
  sessionId: number,
  document: JSONContent,
  path?: string,
): Promise<Manifest> {
  return invoke("document_save", { sessionId, document, path });
}

export function closeDocument(sessionId: number): Promise<void> {
  return invoke("document_close", { sessionId });
}

/** Stores an image (PNG, JPEG, GIF, or WebP) and returns its asset id. */
export async function addAsset(sessionId: number, image: Blob): Promise<string> {
  const bytes = new Uint8Array(await image.arrayBuffer());
  return invoke("asset_add", bytes, {
    headers: { [SESSION_HEADER]: String(sessionId) },
  });
}

export function getCanvas(sessionId: number, diagramId: string): Promise<Canvas | null> {
  return invoke("canvas_get", { sessionId, diagramId });
}

export function putCanvas(
  sessionId: number,
  canvas: Canvas,
  previewSvg: string,
): Promise<void> {
  return invoke("canvas_put", {
    sessionId,
    diagramId: canvas.id,
    canvas,
    previewSvg,
  });
}

/** URL for an image of an open document, usable as `<img src>`. */
export function assetUrl(sessionId: number, assetId: string): string {
  return convertFileSrc(`${sessionId}/assets/${assetId}`, ASSET_SCHEME);
}

/** URL for the cached SVG preview of a diagram block. */
export function previewUrl(sessionId: number, diagramId: string): string {
  return convertFileSrc(`${sessionId}/previews/${diagramId}.svg`, ASSET_SCHEME);
}
