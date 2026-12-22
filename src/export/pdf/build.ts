// Builds the vector PDF of a document: embedded fonts, selectable text, SVG drawn as vectors.
import type { JSONContent } from "@tiptap/core";
import { jsPDF } from "jspdf";

import { assetUrl, previewUrl } from "../../format/api";
import { loadFontData, type FontData } from "./fonts";
import { A4, layoutDocument } from "./layout";
import { loadMedia, type MediaSources } from "./media";
import { pdfMeasurer, registerFonts, renderPages } from "./render";

export interface PdfInput {
  sessionId: number;
  title: string;
  document: JSONContent;
}

export interface PdfDependencies {
  fonts?: FontData;
  sources?: MediaSources;
}

async function fetchBytes(url: string): Promise<Uint8Array | null> {
  const response = await fetch(url);
  return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
}

function appSources(sessionId: number): MediaSources {
  return {
    image: (assetId) => fetchBytes(assetUrl(sessionId, assetId)),
    async preview(diagramId) {
      const response = await fetch(previewUrl(sessionId, diagramId));
      return response.ok ? response.text() : null;
    },
  };
}

export async function buildPdf(input: PdfInput, deps: PdfDependencies = {}): Promise<Uint8Array> {
  const [fonts, media] = await Promise.all([
    deps.fonts ?? loadFontData(),
    loadMedia(input.document, deps.sources ?? appSources(input.sessionId)),
  ]);
  const pdf = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait", compress: true });
  registerFonts(pdf, fonts);
  pdf.setProperties({ title: input.title });
  const pages = layoutDocument(input.document, { measure: pdfMeasurer(pdf), media: media.sizes, page: A4 });
  await renderPages(pdf, pages, media, A4);
  return new Uint8Array(pdf.output("arraybuffer"));
}
