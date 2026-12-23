// File name helpers for the export dialogs.

/** Adds `.ext` unless the path already ends with it (case-insensitive). */
export function ensureExtension(path: string, ext: string): string {
  return path.toLowerCase().endsWith(`.${ext.toLowerCase()}`) ? path : `${path}.${ext}`;
}

export function defaultFileName(title: string, ext: string, fallback = "Untitled"): string {
  const base = title.replace(/[\\/:*?"<>|]/g, "-").trim();
  return `${base || fallback}.${ext}`;
}
