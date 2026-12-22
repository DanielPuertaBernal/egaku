// @vitest-environment node
import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { buildPdf } from "./build";
import { FONT_FILES, type FontData } from "./fonts";
import type { FontKey } from "./types";

// The real font files, inlined as data URLs by Vite and decoded into the binary strings jsPDF reads.
const inlined = import.meta.glob<string>("./fonts/*.ttf", { query: "?inline", import: "default", eager: true });
const fonts = Object.fromEntries(
  (Object.keys(FONT_FILES) as FontKey[]).map((key) => {
    const url = inlined[`./fonts/${FONT_FILES[key].file}`];
    return [key, atob(url.slice(url.indexOf(",") + 1))];
  }),
) as FontData;
const latin1 = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

const text = (value: string, marks?: JSONContent["marks"]): JSONContent => ({ type: "text", text: value, ...(marks ? { marks } : {}) });
const sources = { image: async () => null, preview: async () => null };

describe("buildPdf", () => {
  it("produces a valid multi-page PDF with embedded fonts from a TipTap document", async () => {
    const paragraphs = Array.from({ length: 60 }, (_, i) => ({
      type: "paragraph",
      content: [text(`Párrafo ${i}: ¿Qué tal, señor? “Comillas” y guiones — con `), text("negrita", [{ type: "bold" }]), text(" y código "), text("x = 1", [{ type: "code" }])],
    }));
    const document: JSONContent = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 1 }, content: [text("Título")] },
        ...paragraphs,
        { type: "image", attrs: { assetId: "missing.png", alt: "", width: null } },
      ],
    };
    const bytes = await buildPdf({ sessionId: 1, title: "Prueba", document }, { fonts, sources });
    const raw = latin1(bytes);
    expect(raw.startsWith("%PDF-")).toBe(true);
    expect(raw.trimEnd().endsWith("%%EOF")).toBe(true);
    const pages = raw.match(/\/Type\s*\/Page\b(?!s)/g) ?? [];
    expect(pages.length).toBeGreaterThanOrEqual(2);
    expect(raw).toContain("/Title (Prueba)");
    expect(raw).toMatch(/\/FontFile2/);
  });

  it("still produces a one-page PDF for an empty document", async () => {
    const bytes = await buildPdf({ sessionId: 1, title: "Empty", document: { type: "doc", content: [] } }, { fonts, sources });
    expect(latin1(bytes).startsWith("%PDF-")).toBe(true);
  });
});
