import { describe, expect, it } from "vitest";

import { MAX_CANVAS_PIXELS, MAX_CANVAS_SIDE, computePageSlices, safePixelRatio } from "./layout";

describe("safePixelRatio", () => {
  it("keeps the wanted ratio for ordinary documents", () => {
    expect(safePixelRatio(760, 3000, 2)).toBe(2);
  });

  it("lowers the ratio when the height would pass the canvas side limit", () => {
    const ratio = safePixelRatio(760, 12000, 2);
    expect(ratio).toBeLessThan(2);
    expect(12000 * ratio).toBeLessThanOrEqual(MAX_CANVAS_SIDE);
  });

  it("lowers the ratio when the total pixels would be too many", () => {
    const ratio = safePixelRatio(15000, 15000, 2);
    expect(15000 * ratio * 15000 * ratio).toBeLessThanOrEqual(MAX_CANVAS_PIXELS);
    expect(ratio).toBeGreaterThan(0);
  });

  it("never rounds up past a limit", () => {
    for (const height of [8191, 8193, 10001, 20000, 33333]) {
      const ratio = safePixelRatio(760, height, 2);
      expect(Math.ceil(height * ratio)).toBeLessThanOrEqual(MAX_CANVAS_SIDE);
    }
  });

  it("falls back to the wanted ratio for empty sizes", () => {
    expect(safePixelRatio(0, 0, 2)).toBe(2);
  });
});

describe("computePageSlices", () => {
  it("returns no pages for an empty document", () => {
    expect(computePageSlices({ blocks: [], pageHeight: 1000, totalHeight: 0 })).toEqual([]);
  });

  it("uses one page when everything fits", () => {
    const blocks = [
      { top: 0, bottom: 100 },
      { top: 120, bottom: 300 },
    ];
    expect(computePageSlices({ blocks, pageHeight: 1000, totalHeight: 320 })).toEqual([
      { start: 0, end: 320 },
    ]);
  });

  it("breaks between blocks and skips the gap at the top of the next page", () => {
    const blocks = [
      { top: 0, bottom: 400 },
      { top: 420, bottom: 800 },
      { top: 820, bottom: 1200 },
    ];
    const pages = computePageSlices({ blocks, pageHeight: 1000, totalHeight: 1220 });
    expect(pages).toEqual([
      { start: 0, end: 800 },
      { start: 820, end: 1220 },
    ]);
  });

  it("slices a block that is taller than a page", () => {
    const blocks = [{ top: 0, bottom: 2500 }];
    const pages = computePageSlices({ blocks, pageHeight: 1000, totalHeight: 2500 });
    expect(pages).toEqual([
      { start: 0, end: 1000 },
      { start: 1000, end: 2000 },
      { start: 2000, end: 2500 },
    ]);
  });

  it("slices a tall block that follows a short one without leaving an empty page", () => {
    const blocks = [
      { top: 0, bottom: 100 },
      { top: 120, bottom: 1700 },
    ];
    const pages = computePageSlices({ blocks, pageHeight: 1000, totalHeight: 1700 });
    expect(pages[0]).toEqual({ start: 0, end: 100 });
    expect(pages[1]).toEqual({ start: 120, end: 1120 });
    expect(pages[pages.length - 1].end).toBe(1700);
    for (const page of pages) expect(page.end - page.start).toBeLessThanOrEqual(1000);
  });

  it("covers every block and never exceeds the page height", () => {
    const blocks = Array.from({ length: 30 }, (_, i) => ({ top: i * 150, bottom: i * 150 + 130 }));
    const pages = computePageSlices({ blocks, pageHeight: 700, totalHeight: 4500 });
    for (const page of pages) expect(page.end - page.start).toBeLessThanOrEqual(700);
    expect(pages[0].start).toBe(0);
    expect(pages[pages.length - 1].end).toBe(4500);
    // Every page edge falls between blocks, since all blocks fit a page.
    for (const page of pages.slice(0, -1)) {
      expect(blocks.some((b) => b.bottom === page.end)).toBe(true);
    }
  });

  it("rejects a non-positive page height", () => {
    expect(() => computePageSlices({ blocks: [], pageHeight: 0, totalHeight: 10 })).toThrow();
  });
});
