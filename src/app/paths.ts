/** File name without folder or extension. Handles Windows and Unix separators. */
export function fileStem(path: string): string {
  const name = path.split(/[\\/]/).pop() ?? path;
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}

/** Name shown for a document: its file name once saved, otherwise its title. */
export function displayName(path: string | null, title: string): string {
  return path ? fileStem(path) : title || "Untitled";
}

/** Adds `extension` (without the dot) unless the path already ends with it. */
export function withExtension(path: string, extension: string): string {
  return path.toLowerCase().endsWith(`.${extension}`) ? path : `${path}.${extension}`;
}
