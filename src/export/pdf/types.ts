// Shared types of the vector PDF export. Coordinates are PDF points, origin at the top left.

export type FontKey = "serif" | "serif-bold" | "serif-italic" | "serif-bolditalic" | "mono";

export type DrawOp =
  | { type: "text"; x: number; y: number; text: string; font: FontKey; size: number; color: string }
  | { type: "rect"; x: number; y: number; w: number; h: number; color: string }
  | { type: "line"; x1: number; y1: number; x2: number; y2: number; width: number; color: string }
  | { type: "ellipse"; cx: number; cy: number; r: number; filled: boolean; color: string }
  | { type: "link"; x: number; y: number; w: number; h: number; url: string }
  /** `key` is `image:<assetId>`, `diagram:<id>` or `chart:<id>`; the renderer resolves it. */
  | { type: "image"; x: number; y: number; w: number; h: number; key: string }
  | { type: "svg"; x: number; y: number; w: number; h: number; key: string };

export interface PdfPage {
  ops: DrawOp[];
}

export interface Measurer {
  width(text: string, font: FontKey, size: number): number;
}

/** Natural size in CSS pixels of a media resource, or null when it could not be loaded. */
export type MediaSize = { width: number; height: number } | null;

export interface MediaSizes {
  images: Record<string, MediaSize>;
  diagrams: Record<string, MediaSize>;
  charts: Record<string, MediaSize>;
}

export interface PageGeometry {
  width: number;
  height: number;
  margin: number;
}
