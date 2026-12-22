// Contract for the exports (task T4). The toolbar imports only these names.
import type { JSONContent } from "@tiptap/core";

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
export async function exportMarkdown(_ctx: ExportContext): Promise<string | null> {
  throw new Error("Markdown export is not implemented yet");
}

export async function exportPdf(_ctx: ExportContext): Promise<string | null> {
  throw new Error("PDF export is not implemented yet");
}

export async function exportPng(_ctx: ExportContext): Promise<string | null> {
  throw new Error("PNG export is not implemented yet");
}
