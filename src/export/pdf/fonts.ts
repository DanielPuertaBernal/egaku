// The TrueType fonts embedded in the PDF (built by scripts/build-pdf-fonts.py), loaded on demand.
import monoUrl from "./fonts/IBMPlexMono-Regular.ttf?url";
import serifBoldItalicUrl from "./fonts/SourceSerif4-BoldItalic.ttf?url";
import serifBoldUrl from "./fonts/SourceSerif4-Bold.ttf?url";
import serifItalicUrl from "./fonts/SourceSerif4-Italic.ttf?url";
import serifUrl from "./fonts/SourceSerif4-Regular.ttf?url";
import type { FontKey } from "./types";

/** Font files as the binary strings jsPDF keeps in its virtual file system. */
export type FontData = Record<FontKey, string>;

export const FONT_FILES: Record<FontKey, { file: string; family: string; style: "normal" | "bold" | "italic" | "bolditalic" }> = {
  serif: { file: "SourceSerif4-Regular.ttf", family: "SourceSerif4", style: "normal" },
  "serif-bold": { file: "SourceSerif4-Bold.ttf", family: "SourceSerif4", style: "bold" },
  "serif-italic": { file: "SourceSerif4-Italic.ttf", family: "SourceSerif4", style: "italic" },
  "serif-bolditalic": { file: "SourceSerif4-BoldItalic.ttf", family: "SourceSerif4", style: "bolditalic" },
  mono: { file: "IBMPlexMono-Regular.ttf", family: "IBMPlexMono", style: "normal" },
};

const URLS: Record<FontKey, string> = {
  serif: serifUrl,
  "serif-bold": serifBoldUrl,
  "serif-italic": serifItalicUrl,
  "serif-bolditalic": serifBoldItalicUrl,
  mono: monoUrl,
};

export function toBinaryString(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return out;
}

export async function loadFontData(): Promise<FontData> {
  const entries = await Promise.all(
    (Object.keys(URLS) as FontKey[]).map(async (key) => {
      const response = await fetch(URLS[key]);
      if (!response.ok) throw new Error(`Could not load the PDF font ${FONT_FILES[key].file}`);
      return [key, toBinaryString(await response.arrayBuffer())] as const;
    }),
  );
  return Object.fromEntries(entries) as FontData;
}
