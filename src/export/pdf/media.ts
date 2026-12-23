// Fetches the images, diagram previews and charts of a document for the PDF export.
import type { JSONContent } from "@tiptap/core";

import { renderChartSvg } from "../../blocks/chart";
import { evaluateSheet } from "../../blocks/sheet/engine";
import { renderSheetSvg, SHEET_ROW_HEIGHT, sheetRows, sheetWidth } from "../../blocks/sheet/svg";
import type { ChartAttrs, SheetAttrs } from "../../format/types";
import { getI18n } from "../../i18n";
import type { MediaSize, MediaSizes } from "./types";

export interface RasterImage {
  format: "PNG" | "JPEG";
  data: Uint8Array;
}

export interface LoadedMedia {
  sizes: MediaSizes;
  /** Keyed by asset id. */
  images: Map<string, RasterImage>;
  /** Keyed by `diagram:<id>`, `chart:<id>`, `sheet:<id>:h` and `sheet:<id>:<row>`. */
  svgs: Map<string, string>;
}

export interface MediaSources {
  /** Resolves to the bytes of an image asset, or null when it is missing. */
  image(assetId: string): Promise<Uint8Array | null>;
  /** Resolves to the SVG preview of a diagram, or null when there is none. */
  preview(diagramId: string): Promise<string | null>;
}

interface Found {
  images: Set<string>;
  diagrams: Set<string>;
  charts: Map<string, ChartAttrs>;
  sheets: Map<string, SheetAttrs>;
}

export function collectMedia(doc: JSONContent): Found {
  const found: Found = { images: new Set(), diagrams: new Set(), charts: new Map(), sheets: new Map() };
  const walk = (node: JSONContent) => {
    if (node.type === "image" && node.attrs?.assetId) found.images.add(String(node.attrs.assetId));
    else if (node.type === "diagram" && node.attrs?.id) found.diagrams.add(String(node.attrs.id));
    else if (node.type === "chart" && node.attrs?.id) found.charts.set(String(node.attrs.id), node.attrs as ChartAttrs);
    else if (node.type === "sheet" && node.attrs?.id) found.sheets.set(String(node.attrs.id), node.attrs as SheetAttrs);
    node.content?.forEach(walk);
  };
  walk(doc);
  return found;
}

/** Format and size of a PNG or JPEG, or null for anything else. */
export function sniffImage(bytes: Uint8Array): (MediaSize & { format: "PNG" | "JPEG" }) | null {
  if (bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16);
    const height = view.getUint32(20);
    return width > 0 && height > 0 ? { format: "PNG", width, height } : null;
  }
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = bytes[i + 1];
      if (marker === 0xff) {
        i++;
        continue;
      }
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
        i += 2;
        continue;
      }
      const length = (bytes[i + 2] << 8) | bytes[i + 3];
      const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isFrame) {
        const height = (bytes[i + 5] << 8) | bytes[i + 6];
        const width = (bytes[i + 7] << 8) | bytes[i + 8];
        return width > 0 && height > 0 ? { format: "JPEG", width, height } : null;
      }
      i += 2 + length;
    }
  }
  return null;
}

/**
 * ECharts writes `font-family:"IBM Plex Sans", ...` inside a double-quoted `style` attribute,
 * which is not well-formed XML. Single quotes keep the same CSS and parse as XML.
 */
export function fixSvgQuotes(svg: string): string {
  return svg.replace(/font-family:\s*"([^"]*)"/g, "font-family:'$1'");
}

/** Size in CSS pixels from the `width`/`height` attributes or the `viewBox` of an SVG string. */
export function svgSize(svg: string): MediaSize {
  const root = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
  if (!root || root.localName !== "svg" || root.getElementsByTagName("parsererror").length > 0) return null;
  const number = (value: string | null) => {
    const parsed = value && !value.endsWith("%") ? Number.parseFloat(value) : Number.NaN;
    return parsed > 0 ? parsed : null;
  };
  const width = number(root.getAttribute("width"));
  const height = number(root.getAttribute("height"));
  if (width && height) return { width, height };
  const box = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (box && box.length === 4 && box[2] > 0 && box[3] > 0) return { width: box[2], height: box[3] };
  return null;
}

/** GIF, WebP and other browser formats are redrawn through a canvas as PNG. */
async function convertToPng(bytes: Uint8Array): Promise<{ data: Uint8Array; width: number; height: number } | null> {
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart]));
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return null;
    return { data: new Uint8Array(await blob.arrayBuffer()), width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}

async function loadImage(bytes: Uint8Array): Promise<(RasterImage & { size: MediaSize }) | null> {
  const known = sniffImage(bytes);
  if (known) return { format: known.format, data: bytes, size: { width: known.width, height: known.height } };
  const png = await convertToPng(bytes);
  return png ? { format: "PNG", data: png.data, size: { width: png.width, height: png.height } } : null;
}

/** Never throws: whatever cannot be loaded is reported as missing and shown as a placeholder. */
export async function loadMedia(doc: JSONContent, sources: MediaSources): Promise<LoadedMedia> {
  const found = collectMedia(doc);
  const loaded: LoadedMedia = {
    sizes: { images: {}, diagrams: {}, charts: {}, sheets: {} },
    images: new Map(),
    svgs: new Map(),
  };
  await Promise.all([
    ...[...found.images].map(async (id) => {
      loaded.sizes.images[id] = null;
      try {
        const bytes = await sources.image(id);
        const image = bytes ? await loadImage(bytes) : null;
        if (!image) return;
        loaded.images.set(id, { format: image.format, data: image.data });
        loaded.sizes.images[id] = image.size;
      } catch {
        // A missing or undecodable image is drawn as a placeholder.
      }
    }),
    ...[...found.diagrams].map(async (id) => {
      loaded.sizes.diagrams[id] = null;
      try {
        const svg = await sources.preview(id);
        const size = svg ? svgSize(svg) : null;
        if (!svg || !size) return;
        loaded.svgs.set(`diagram:${id}`, svg);
        loaded.sizes.diagrams[id] = size;
      } catch {
        // Same for a diagram without a preview.
      }
    }),
  ]);
  for (const [id, attrs] of found.charts) {
    loaded.sizes.charts[id] = null;
    try {
      const svg = fixSvgQuotes(renderChartSvg(attrs));
      const size = svgSize(svg);
      if (!size) continue;
      loaded.svgs.set(`chart:${id}`, svg);
      loaded.sizes.charts[id] = size;
    } catch {
      // A chart that cannot be rendered is drawn as a placeholder.
    }
  }
  const { locale } = getI18n();
  for (const [id, attrs] of found.sheets) {
    loaded.sizes.sheets![id] = null;
    try {
      const values = evaluateSheet(attrs);
      const shown = sheetRows(attrs, values);
      if (shown.end <= shown.first && !shown.header) continue;
      if (shown.header) loaded.svgs.set(`sheet:${id}:h`, renderSheetSvg(attrs, values, locale, { header: true }));
      for (let row = shown.first; row < shown.end; row++) {
        loaded.svgs.set(`sheet:${id}:${row}`, renderSheetSvg(attrs, values, locale, { rows: [row, row + 1] }));
      }
      loaded.sizes.sheets![id] = {
        width: sheetWidth(attrs),
        rowHeight: SHEET_ROW_HEIGHT,
        header: shown.header,
        first: shown.first,
        end: shown.end,
        name: attrs.name.trim(),
      };
    } catch {
      // A table that cannot be rendered is drawn as a placeholder.
    }
  }
  return loaded;
}
