// Pure helpers for the raster exports (PNG and PDF).

/** Conservative limits that hold for WebKitGTK (Linux) and WebView2 (Windows). */
export const MAX_CANVAS_SIDE = 16384;
export const MAX_CANVAS_PIXELS = 268_435_456;

/** The pixel ratio to use so the canvas stays inside the limits. Never rounds up past them. */
export function safePixelRatio(width: number, height: number, wanted: number): number {
  if (!(width > 0) || !(height > 0)) return wanted;
  const limit = Math.min(
    wanted,
    MAX_CANVAS_SIDE / width,
    MAX_CANVAS_SIDE / height,
    Math.sqrt(MAX_CANVAS_PIXELS / (width * height)),
  );
  // Two decimals, rounded down, then a small margin so ceil(size * ratio) stays in range.
  let ratio = Math.floor(limit * 100) / 100;
  while (
    ratio > 0.01 &&
    (Math.ceil(width * ratio) > MAX_CANVAS_SIDE ||
      Math.ceil(height * ratio) > MAX_CANVAS_SIDE ||
      Math.ceil(width * ratio) * Math.ceil(height * ratio) > MAX_CANVAS_PIXELS)
  ) {
    ratio = Math.round((ratio - 0.01) * 100) / 100;
  }
  return Math.max(ratio, 0.01);
}

export interface BlockBounds {
  top: number;
  bottom: number;
}

export interface PageSlice {
  start: number;
  end: number;
}

const EPSILON = 0.5;

/**
 * Splits a document of `totalHeight` into pages of at most `pageHeight`.
 * Pages break at the bottom of a top-level block when one fits; a block taller
 * than a page is sliced. A page that starts after a block break skips the gap
 * up to the next block.
 */
export function computePageSlices(input: {
  blocks: BlockBounds[];
  pageHeight: number;
  totalHeight: number;
}): PageSlice[] {
  const { pageHeight, totalHeight } = input;
  if (!(pageHeight > 0)) throw new Error("pageHeight must be positive");
  const blocks = [...input.blocks].sort((a, b) => a.top - b.top);
  const pages: PageSlice[] = [];

  let start = 0;
  while (start < totalHeight - EPSILON) {
    const limit = start + pageHeight;
    if (limit >= totalHeight - EPSILON) {
      pages.push({ start, end: totalHeight });
      break;
    }
    const cut = blocks
      .filter((b) => b.bottom > start + EPSILON && b.bottom <= limit + EPSILON)
      .reduce<number | null>((best, b) => (best === null || b.bottom > best ? b.bottom : best), null);
    if (cut === null) {
      pages.push({ start, end: limit });
      start = limit;
      continue;
    }
    pages.push({ start, end: cut });
    const next = blocks.find((b) => b.top >= cut - EPSILON);
    start = next && next.top < totalHeight ? Math.max(cut, next.top) : cut;
  }
  return pages;
}
