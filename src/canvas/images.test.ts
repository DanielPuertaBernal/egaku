import { describe, expect, it } from "vitest";

import { fitImageSize, isImageType, mimeFromAssetId } from "./images";
import { createHistory, discardLast, newCanvas, pushHistory } from "./model";

describe("fitImageSize", () => {
  it("scales wide images down to at most 400px keeping the ratio", () => {
    expect(fitImageSize(800, 600)).toEqual({ w: 400, h: 300 });
  });

  it("keeps small images as they are", () => {
    expect(fitImageSize(120, 80)).toEqual({ w: 120, h: 80 });
  });

  it("falls back to a square for broken sizes", () => {
    expect(fitImageSize(0, 0)).toEqual({ w: 200, h: 200 });
  });
});

describe("image types", () => {
  it("accepts PNG, JPEG, GIF and WebP only", () => {
    for (const t of ["image/png", "image/jpeg", "image/gif", "image/webp"]) expect(isImageType(t)).toBe(true);
    expect(isImageType("image/svg+xml")).toBe(false);
    expect(isImageType("text/plain")).toBe(false);
  });

  it("derives a mime type from an asset id", () => {
    expect(mimeFromAssetId("9f86.png")).toBe("image/png");
    expect(mimeFromAssetId("9f86.jpg")).toBe("image/jpeg");
    expect(mimeFromAssetId("9f86.webp")).toBe("image/webp");
    expect(mimeFromAssetId("9f86.bin")).toBe("application/octet-stream");
  });
});

describe("discardLast", () => {
  it("drops the last change without leaving a redo entry", () => {
    const c0 = newCanvas("d");
    const c1 = { ...c0, background: "#000" };
    const h = discardLast(pushHistory(createHistory(c0), c1));
    expect(h.present).toBe(c0);
    expect(h.past).toHaveLength(0);
    expect(h.future).toHaveLength(0);
  });
});
