import { describe, expect, it } from "vitest";

import { MAX_CANVAS_PIXELS, MAX_CANVAS_SIDE, safePixelRatio } from "./layout";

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
