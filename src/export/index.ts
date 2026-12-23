// The three exports of the toolbar: Markdown (with an assets folder), PDF and PNG.
import type { JSONContent } from "@tiptap/core";

import { renderChartSvg } from "../blocks/chart";
import { documentToMarkdown } from "./markdown";
import { askSavePath, writeFile, writeMarkdownExport } from "./native";
import { buildPdf } from "./pdf/build";
import { canvasToPng, captureSheet } from "./raster";

export interface ExportContext {
  sessionId: number;
  /** Used for default file names. */
  title: string;
  /** The editor's current content (`editor.getJSON()`), saved or not. */
  document: JSONContent;
  /** The rendered document (the `.sheet` element), for PNG. */
  sheet: HTMLElement;
}

/** Each export asks where to save. It resolves to the written path, or null if cancelled. */
export async function exportMarkdown(ctx: ExportContext): Promise<string | null> {
  const path = await askSavePath(ctx.title, "md", "filterMarkdown");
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
  const path = await askSavePath(ctx.title, "png", "filterPng");
  if (!path) return null;
  await writeFile(path, await canvasToPng(await captureSheet(ctx.sheet)));
  return path;
}

/** A vector PDF laid out from the document itself, so it does not depend on the screen. */
export async function exportPdf(ctx: ExportContext): Promise<string | null> {
  const path = await askSavePath(ctx.title, "pdf", "filterPdf");
  if (!path) return null;
  await writeFile(path, await buildPdf({ sessionId: ctx.sessionId, title: ctx.title, document: ctx.document }));
  return path;
}
