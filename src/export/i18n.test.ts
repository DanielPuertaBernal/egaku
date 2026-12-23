// @vitest-environment jsdom
import type { JSONContent } from "@tiptap/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const save = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/plugin-dialog", () => ({ save }));
const toCanvas = vi.hoisted(() => vi.fn());
vi.mock("html-to-image", () => ({ toCanvas }));

import { setLanguagePreference } from "../i18n";
import { askSavePath } from "./native";
import { documentToMarkdown } from "./markdown";
import { layoutDocument, A4 } from "./pdf/layout";
import { captureSheet } from "./raster";

const doc: JSONContent = {
  type: "doc",
  content: [
    { type: "diagram", attrs: { id: "d1" } },
    { type: "chart", attrs: { id: "c1", title: "" } },
  ],
};

beforeEach(() => save.mockReset());
afterEach(() => {
  setLanguagePreference("en");
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("export text follows the UI language", () => {
  it("names untitled diagrams and charts in Markdown", () => {
    setLanguagePreference("es");
    expect(documentToMarkdown(doc).markdown).toBe("![Diagrama](assets/d1.svg)\n\n![Gráfico](assets/c1.svg)\n");
    setLanguagePreference("en");
    expect(documentToMarkdown(doc).markdown).toBe("![Diagram](assets/d1.svg)\n\n![Chart](assets/c1.svg)\n");
  });

  it("translates the save dialog filter and the default file name", async () => {
    save.mockResolvedValue(null);
    setLanguagePreference("es");
    await askSavePath("  ", "pdf", "filterPdf");
    expect(save).toHaveBeenLastCalledWith({
      defaultPath: "Sin título.pdf",
      filters: [{ name: "Documento PDF", extensions: ["pdf"] }],
    });
    setLanguagePreference("en");
    await askSavePath("Notes", "png", "filterPng");
    expect(save).toHaveBeenLastCalledWith({
      defaultPath: "Notes.png",
      filters: [{ name: "PNG image", extensions: ["png"] }],
    });
  });

  it("translates the PDF placeholders", () => {
    const measure = { width: (text: string) => text.length * 5 };
    const sizes = { images: { i1: null }, diagrams: { d1: null }, charts: { c1: null } };
    const d: JSONContent = {
      type: "doc",
      content: [{ type: "image", attrs: { assetId: "i1" } }, ...(doc.content ?? [])],
    };
    const texts = () =>
      layoutDocument(d, { measure, media: sizes, page: A4 })
        .flatMap((page) => page.ops)
        .flatMap((op) => (op.type === "text" ? [op.text] : []))
        .join("");
    setLanguagePreference("es");
    expect(texts()).toContain("[Imagen no disponible]");
    expect(texts()).toContain("[Vista previa del diagrama no disponible]");
    expect(texts()).toContain("[Gráfico no disponible]");
  });
});

describe("PNG capture", () => {
  it("renders with the light appearance", async () => {
    let theme: string | null = null;
    toCanvas.mockImplementation(async (node: HTMLElement) => {
      theme = node.closest("[data-theme]")?.getAttribute("data-theme") ?? null;
      return document.createElement("canvas");
    });
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(100);
    document.documentElement.setAttribute("data-theme", "dark");
    const sheet = document.createElement("div");
    document.body.appendChild(sheet);
    await captureSheet(sheet);
    document.documentElement.removeAttribute("data-theme");
    expect(theme).toBe("light");
  });
});
