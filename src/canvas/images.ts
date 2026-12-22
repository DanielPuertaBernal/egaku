// Image helpers for the canvas: type checks, sizing, and data URIs for the preview.

import { assetUrl } from "../format/api";
import type { Canvas } from "../format/types";

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
export const MAX_INSERT_WIDTH = 400;

export function isImageType(type: string): boolean {
  return IMAGE_TYPES.includes(type);
}

export function mimeFromAssetId(assetId: string): string {
  const ext = assetId.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "gif":
      return "image/gif";
    case "webp":
      return "image/webp";
    default:
      return "application/octet-stream";
  }
}

/** Natural size scaled to at most 400px wide. */
export function fitImageSize(w: number, h: number): { w: number; h: number } {
  if (!(w > 0) || !(h > 0)) return { w: 200, h: 200 };
  if (w <= MAX_INSERT_WIDTH) return { w, h };
  const scale = MAX_INSERT_WIDTH / w;
  return { w: MAX_INSERT_WIDTH, h: Math.round(h * scale) };
}

export function naturalSize(blob: Blob): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ w: 0, h: 0 });
    };
    img.src = url;
  });
}

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function assetDataUri(sessionId: number, assetId: string): Promise<string | undefined> {
  try {
    const response = await fetch(assetUrl(sessionId, assetId));
    if (!response.ok) return undefined;
    let blob = await response.blob();
    if (!isImageType(blob.type)) blob = new Blob([blob], { type: mimeFromAssetId(assetId) });
    return await blobToDataUri(blob);
  } catch {
    return undefined;
  }
}

/** Data URIs for every image the canvas uses, keyed by asset id. */
export async function collectImageUris(
  canvas: Canvas,
  sessionId: number,
): Promise<Map<string, string>> {
  const ids = new Set<string>();
  for (const el of Object.values(canvas.elements)) {
    if (el.type === "image") ids.add(el.assetId);
  }
  const out = new Map<string, string>();
  await Promise.all(
    [...ids].map(async (id) => {
      const uri = await assetDataUri(sessionId, id);
      if (uri) out.set(id, uri);
    }),
  );
  return out;
}
