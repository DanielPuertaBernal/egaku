// The three exports of the toolbar: Markdown (with an assets folder), PDF and PNG.
import type { JSONContent } from "@tiptap/core";
import { jsPDF } from "jspdf";

import { renderChartSvg } from "../blocks/chart";
import { computePageSlices } from "./layout";
import { documentToMarkdown } from "./markdown";
import { askSavePath, writeFile, writeMarkdownExport } from "./native";
import { blockBounds, canvasToPng, captureSheet } from "./raster";

export interface ExportContext {
  sessionId: number;
  /** Used for default file names. */
  title: string;
  /** The editor's current content (`editor.getJSON()`), saved or not. */
  document: JSONContent;
  /** The rendered document (the `.sheet` element), for PDF and PNG. */
  sheet: HTMLElement;
}

/** Each export asks where to save. It resolves to the written path, or null if cancelled. */
export async function exportMarkdown(ctx: ExportContext): Promise<string | null> {
  const path = await askSavePath(ctx.title, "md", "Markdown");
  if (!path) return null;
  const result = documentToMarkdown(ctx.document);
  await writeMarkdownExport({
    sessionId: ctx.sessionId,
    path,
    markdown: result.markdown,
    images: result.images,
    diagrams: result.diagrams,
    charts: result.charts.map((chart) => ({ id: chart.id, svg: renderChartSvg(chart) })),
  });
  return path;
}

export async function exportPng(ctx: ExportContext): Promise<string | null> {
  const path = await askSavePath(ctx.title, "png", "PNG image");
  if (!path) return null;
  const { canvas } = await captureSheet(ctx.sheet);
  await writeFile(path, await canvasToPng(canvas));
  return path;
}

// A4 portrait, in points.
const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 40;

export async function exportPdf(ctx: ExportContext): Promise<string | null> {
  const path = await askSavePath(ctx.title, "pdf", "PDF document");
  if (!path) return null;

  const capture = await captureSheet(ctx.sheet);
  const contentWidth = PAGE_WIDTH - 2 * MARGIN;
  const contentHeight = PAGE_HEIGHT - 2 * MARGIN;
  // Points per CSS pixel: the sheet is scaled to fill the page width.
  const toPoints = contentWidth / capture.width;
  const slices = computePageSlices({
    blocks: blockBounds(ctx.sheet),
    pageHeight: contentHeight / toPoints,
    totalHeight: capture.height,
  });

  const pdf = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait", compress: true });
  pdf.setProperties({ title: ctx.title });
  slices.forEach((slice, index) => {
    if (index > 0) pdf.addPage();
    const sy = Math.round(slice.start * capture.scale);
    const sh = Math.max(1, Math.min(capture.canvas.height - sy, Math.round((slice.end - slice.start) * capture.scale)));
    const piece = document.createElement("canvas");
    piece.width = capture.canvas.width;
    piece.height = sh;
    const context = piece.getContext("2d");
    if (!context) throw new Error("Could not prepare a PDF page");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, piece.width, piece.height);
    context.drawImage(capture.canvas, 0, sy, piece.width, sh, 0, 0, piece.width, sh);
    pdf.addImage(piece.toDataURL("image/jpeg", 0.92), "JPEG", MARGIN, MARGIN, contentWidth, (sh / capture.scale) * toPoints);
  });
  await writeFile(path, new Uint8Array(pdf.output("arraybuffer")));
  return path;
}
