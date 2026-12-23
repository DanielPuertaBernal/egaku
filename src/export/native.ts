// Typed wrappers for the export commands in src-tauri/src/export.rs.
import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";

import { getI18n } from "../i18n";
import { defaultFileName, ensureExtension } from "./files";

const PATH_HEADER = "x-egaku-path";

export interface ChartSvg {
  id: string;
  svg: string;
}

export interface MarkdownExportRequest {
  sessionId: number;
  path: string;
  markdown: string;
  images: string[];
  diagrams: string[];
  charts: ChartSvg[];
}

export function writeMarkdownExport(payload: MarkdownExportRequest): Promise<void> {
  return invoke("export_markdown", { payload });
}

/** Writes bytes to `path` atomically. The bytes travel as the raw request body. */
export function writeFile(path: string, bytes: Uint8Array): Promise<void> {
  return invoke("file_write", bytes, {
    headers: { [PATH_HEADER]: encodeURIComponent(path) },
  });
}

/** Asks where to save. Resolves to a path ending in `.ext`, or null when cancelled. */
export async function askSavePath(
  title: string,
  ext: string,
  filterName: "filterMarkdown" | "filterPdf" | "filterPng",
): Promise<string | null> {
  const { t } = getI18n();
  const chosen = await save({
    defaultPath: defaultFileName(title, ext, t("export.untitled")),
    filters: [{ name: t(`export.${filterName}`), extensions: [ext] }],
  });
  return chosen ? ensureExtension(chosen, ext) : null;
}
