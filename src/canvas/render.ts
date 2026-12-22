import type { Canvas } from "../format/types";
import { canvasBounds } from "./geometry";
import { canvasNodes, escapeXml, serialize, type ImageResolver } from "./scene";

const PADDING = 24;

export interface RenderOptions {
  /** Returns a data URI for an asset id. SVGs shown through <img> cannot load files. */
  resolveImage: ImageResolver;
}

/** Standalone SVG of a canvas: the cached preview and the export image. */
export function renderCanvasSvg(canvas: Canvas, { resolveImage }: RenderOptions): string {
  const bounds = canvasBounds(canvas);
  let x = 0;
  let y = 0;
  let w = 240;
  let h = 120;
  if (bounds) {
    x = Math.floor(bounds.x - PADDING);
    y = Math.floor(bounds.y - PADDING);
    w = Math.max(Math.ceil(bounds.w + 2 * PADDING), 48);
    h = Math.max(Math.ceil(bounds.h + 2 * PADDING), 48);
  }
  const background = escapeXml(canvas.background || "#ffffff");
  const body = canvasNodes(canvas, resolveImage).map(serialize).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${background}"/>` +
    body +
    `</svg>`
  );
}
