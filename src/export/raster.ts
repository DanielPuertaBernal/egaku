// Renders the document sheet to a canvas, for the PNG export.
import { toCanvas } from "html-to-image";

import { getI18n } from "../i18n";
import { safePixelRatio } from "./layout";
import { EXPORT_END_EVENT, EXPORT_START_EVENT } from "./events";

const WANTED_PIXEL_RATIO = 2;
const STYLE_ID = "egaku-export-style";

/**
 * Hides editor-only decorations of the sheet copy while it is captured. Controls
 * (`data-export-ignore`) are hidden, not removed, so the layout stays the same as on screen;
 * editing aids that take no room (`data-export-hide`) are removed from the layout.
 */
const EXPORT_CSS = `
[data-exporting] [data-export-ignore] { visibility: hidden !important; }
/* For editing aids that take no room in the layout (selection frames, the fill handle). */
[data-exporting] [data-export-hide] { display: none !important; }
[data-exporting] .is-editor-empty::before,
[data-exporting] .is-empty::before { content: none !important; }
[data-exporting] .ProseMirror { min-height: 0 !important; }
[data-exporting] .ProseMirror-selectednode,
[data-exporting] .ProseMirror-selectednode > *,
[data-exporting] .block--selected > .block__frame { outline: none !important; }
[data-exporting] .ProseMirror-gapcursor,
[data-exporting] .ProseMirror-separator,
[data-exporting] .ProseMirror-trailingBreak { display: none !important; }
`;

/** The PNG is always rendered at this layout width, so it looks the same on any window size. */
export const EXPORT_WIDTH = 760;
const EXPORT_PADDING = "56px 72px";

/** Resolves when the images of `root` have loaded, so their height is known. */
async function imagesLoaded(root: HTMLElement): Promise<void> {
  const pending = Array.from(root.querySelectorAll("img")).filter((img) => !img.complete);
  await Promise.all(pending.map((img) => img.decode().catch(() => undefined)));
}

/**
 * Renders the sheet to a canvas at `EXPORT_WIDTH`. A copy of the sheet is laid out offscreen
 * at that width (the app's CSS shrinks the padding on narrow windows, so the sheet's own
 * width and padding are set inline), which also leaves the live editor untouched.
 */
export async function captureSheet(sheet: HTMLElement): Promise<HTMLCanvasElement> {
  // Long tables render only the rows in view; this makes every block render in full first.
  window.dispatchEvent(new Event(EXPORT_START_EVENT));
  try {
    return await copyAndRender(sheet);
  } finally {
    window.dispatchEvent(new Event(EXPORT_END_EVENT));
  }
}

async function copyAndRender(sheet: HTMLElement): Promise<HTMLCanvasElement> {
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = EXPORT_CSS;
  document.head.appendChild(style);

  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-100000px;top:0;pointer-events:none";
  const copy = sheet.cloneNode(true) as HTMLElement;
  copy.setAttribute("data-exporting", "");
  // Exports are always light: the tokens inside the copy come from the light set.
  copy.setAttribute("data-theme", "light");
  Object.assign(copy.style, {
    boxSizing: "border-box",
    width: `${EXPORT_WIDTH}px`,
    maxWidth: `${EXPORT_WIDTH}px`,
    minHeight: "0",
    margin: "0",
    padding: EXPORT_PADDING,
    colorScheme: "light",
    color: "var(--ink)",
    boxShadow: "none",
    borderRadius: "0",
  });
  host.appendChild(copy);
  document.body.appendChild(host);
  try {
    await imagesLoaded(copy);
    const height = Math.ceil(copy.scrollHeight);
    return await toCanvas(copy, {
      pixelRatio: safePixelRatio(EXPORT_WIDTH, height, WANTED_PIXEL_RATIO),
      backgroundColor: "#ffffff",
      width: EXPORT_WIDTH,
      height,
    });
  } finally {
    host.remove();
    style.remove();
  }
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error(getI18n().t("export.imageTooLarge")));
        return;
      }
      blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject);
    }, "image/png");
  });
}
