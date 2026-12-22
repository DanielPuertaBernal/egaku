// Renders the document sheet to a canvas, for the PNG and PDF exports.
import { toCanvas } from "html-to-image";

import { safePixelRatio } from "./layout";

const WANTED_PIXEL_RATIO = 2;
const STYLE_ID = "egaku-export-style";

/**
 * Hides editor-only decorations of the live document while it is captured.
 * Controls are hidden, not removed, so the layout (and the block offsets used
 * for page breaks) stays the same as on screen.
 */
const EXPORT_CSS = `
[data-exporting] [data-export-ignore] { visibility: hidden !important; }
[data-exporting] .is-editor-empty::before,
[data-exporting] .is-empty::before { content: none !important; }
[data-exporting] .ProseMirror-selectednode,
[data-exporting] .ProseMirror-selectednode > *,
[data-exporting] .block--selected > .block__frame { outline: none !important; }
[data-exporting] .ProseMirror-gapcursor,
[data-exporting] .ProseMirror-separator,
[data-exporting] .ProseMirror-trailingBreak { display: none !important; }
`;

export interface SheetCapture {
  canvas: HTMLCanvasElement;
  /** Document size in CSS pixels. */
  width: number;
  height: number;
  /** Canvas pixels per CSS pixel. The canvas can be slightly shorter than `height`. */
  scale: number;
}

export async function captureSheet(sheet: HTMLElement): Promise<SheetCapture> {
  const width = Math.ceil(sheet.getBoundingClientRect().width);
  const height = Math.ceil(sheet.scrollHeight);
  const pixelRatio = safePixelRatio(width, height, WANTED_PIXEL_RATIO);

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = EXPORT_CSS;
  document.head.appendChild(style);
  sheet.setAttribute("data-exporting", "");
  try {
    const canvas = await toCanvas(sheet, {
      pixelRatio,
      backgroundColor: "#ffffff",
      style: { boxShadow: "none", borderRadius: "0", margin: "0" },
    });
    return { canvas, width, height, scale: pixelRatio };
  } finally {
    sheet.removeAttribute("data-exporting");
    style.remove();
  }
}

/** Top and bottom of each top-level block, relative to the top of the sheet. */
export function blockBounds(sheet: HTMLElement): { top: number; bottom: number }[] {
  const origin = sheet.getBoundingClientRect().top;
  const root = sheet.querySelector(".ProseMirror");
  if (!root) return [];
  return Array.from(root.children).map((child) => {
    const rect = child.getBoundingClientRect();
    return { top: rect.top - origin, bottom: rect.bottom - origin };
  });
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("The document is too large to render as an image"));
        return;
      }
      blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject);
    }, "image/png");
  });
}
