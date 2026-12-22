// Pure helpers for the PNG export.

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
