// @vitest-environment jsdom
import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { buildPdf } from "./build";
import { FONT_FILES, type FontData } from "./fonts";
import type { FontKey } from "./types";

const inlined = import.meta.glob<string>("./fonts/*.ttf", { query: "?inline", import: "default", eager: true });
const fonts = Object.fromEntries(
  (Object.keys(FONT_FILES) as FontKey[]).map((key) => {
    const url = inlined[`./fonts/${FONT_FILES[key].file}`];
    return [key, atob(url.slice(url.indexOf(",") + 1))];
  }),
) as FontData;
const sources = { image: async () => null, preview: async () => null };
const pageCount = (bytes: Uint8Array) => (new TextDecoder("latin1").decode(bytes).match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length;

const sheet = (rows: number): JSONContent => ({
  type: "sheet",
  attrs: {
    id: "sht_1",
    name: "Sales",
    rows,
    columns: 3,
    headerRow: true,
    cells: {
      A1: { v: "Item" },
      B1: { v: "Qty" },
      C1: { v: "Total" },
      ...Object.fromEntries(Array.from({ length: rows - 1 }, (_, i) => [`A${i + 2}`, { v: `Item ${i + 1}` }])),
      ...Object.fromEntries(Array.from({ length: rows - 1 }, (_, i) => [`B${i + 2}`, { v: String(i + 1) }])),
      ...Object.fromEntries(Array.from({ length: rows - 1 }, (_, i) => [`C${i + 2}`, { v: `=B${i + 2}*2`, format: "number" }])),
    },
  },
});

describe("buildPdf with tables", () => {
  it("draws a short table on one page and a tall one across several", async () => {
    const make = (rows: number) => buildPdf({ sessionId: 1, title: "T", document: { type: "doc", content: [sheet(rows)] } }, { fonts, sources });
    const short = await make(6);
    const tall = await make(120);
    expect(pageCount(short)).toBe(1);
    expect(pageCount(tall)).toBeGreaterThanOrEqual(3);
  });
});
