// Draws laid-out pages into a jsPDF document: vector text, shapes, images and SVG.
import type { jsPDF } from "jspdf";

import { getI18n } from "../../i18n";
import { FONT_FILES, type FontData } from "./fonts";
import type { LoadedMedia } from "./media";
import type { DrawOp, FontKey, Measurer, PageGeometry, PdfPage } from "./types";

const FOOTER_COLOR = "#5b6677";
const MUTED = "#5b6677";

export function registerFonts(pdf: jsPDF, data: FontData): void {
  for (const key of Object.keys(FONT_FILES) as FontKey[]) {
    const { file, family, style } = FONT_FILES[key];
    pdf.addFileToVFS(file, data[key]);
    pdf.addFont(file, family, style);
  }
}

function useFont(pdf: jsPDF, font: FontKey, size: number): void {
  const { family, style } = FONT_FILES[font];
  pdf.setFont(family, style);
  pdf.setFontSize(size);
}

export function pdfMeasurer(pdf: jsPDF): Measurer {
  return {
    width(text, font, size) {
      useFont(pdf, font, size);
      return pdf.getTextWidth(text);
    },
  };
}

async function drawSvg(pdf: jsPDF, source: string, op: Extract<DrawOp, { type: "svg" }>): Promise<void> {
  const { svg2pdf } = await import("svg2pdf.js");
  const root = new DOMParser().parseFromString(source, "image/svg+xml").documentElement;
  // Only the embedded fonts can be used in the PDF; other families would fall back to a standard font.
  for (const element of Array.from(root.querySelectorAll("text, tspan"))) {
    const target = element as SVGElement;
    target.style.removeProperty("font-family");
    target.setAttribute("font-family", FONT_FILES.serif.family);
    // Without an explicit style svg2pdf may pick any of the registered variants.
    if (!target.style.fontStyle && !target.hasAttribute("font-style")) target.setAttribute("font-style", "normal");
    if (!target.style.fontWeight && !target.hasAttribute("font-weight")) target.setAttribute("font-weight", "normal");
  }
  // svg2pdf reads computed styles, so the element has to be in the document while it is drawn.
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none";
  host.appendChild(document.importNode(root, true));
  document.body.appendChild(host);
  try {
    // svg2pdf only sets the font when it differs from its parent's, so start from the regular one.
    useFont(pdf, "serif", 11);
    await svg2pdf(host.firstElementChild as SVGElement, pdf, { x: op.x, y: op.y, width: op.w, height: op.h });
  } finally {
    host.remove();
  }
}

function placeholder(pdf: jsPDF, op: { x: number; y: number }, text: string): void {
  useFont(pdf, "serif-italic", 11);
  pdf.setTextColor(MUTED);
  pdf.text(text, op.x, op.y + 11);
}

async function drawOp(pdf: jsPDF, op: DrawOp, media: LoadedMedia): Promise<void> {
  switch (op.type) {
    case "text":
      useFont(pdf, op.font, op.size);
      pdf.setTextColor(op.color);
      pdf.text(op.text, op.x, op.y, { baseline: "alphabetic" });
      return;
    case "rect":
      pdf.setFillColor(op.color);
      pdf.rect(op.x, op.y, op.w, op.h, "F");
      return;
    case "line":
      pdf.setDrawColor(op.color);
      pdf.setLineWidth(op.width);
      pdf.line(op.x1, op.y1, op.x2, op.y2);
      return;
    case "ellipse":
      pdf.setFillColor(op.color);
      pdf.setDrawColor(op.color);
      pdf.setLineWidth(0.6);
      pdf.ellipse(op.cx, op.cy, op.r, op.r, op.filled ? "F" : "S");
      return;
    case "link":
      pdf.link(op.x, op.y, op.w, op.h, { url: op.url });
      return;
    case "image": {
      const image = media.images.get(op.key.slice("image:".length));
      try {
        if (!image) throw new Error("missing");
        pdf.addImage(image.data, image.format, op.x, op.y, op.w, op.h);
      } catch {
        placeholder(pdf, op, getI18n().t("export.imageUnavailable"));
      }
      return;
    }
    case "svg": {
      const source = media.svgs.get(op.key);
      try {
        if (!source) throw new Error("missing");
        await drawSvg(pdf, source, op);
      } catch {
        const kind = op.key.startsWith("chart:") ? "chart" : op.key.startsWith("sheet:") ? "sheet" : "diagram";
        placeholder(pdf, op, getI18n().t(`export.${kind}Unavailable`));
      }
    }
  }
}

export async function renderPages(pdf: jsPDF, pages: PdfPage[], media: LoadedMedia, geometry: PageGeometry): Promise<void> {
  // jsPDF starts with one page; the layout may produce none for an empty document.
  const total = Math.max(1, pages.length);
  for (let index = 1; index < total; index++) pdf.addPage();
  for (let index = 0; index < pages.length; index++) {
    pdf.setPage(index + 1);
    for (const op of pages[index].ops) await drawOp(pdf, op, media);
  }
  for (let index = 1; index <= total; index++) {
    pdf.setPage(index);
    useFont(pdf, "serif", 9);
    pdf.setTextColor(FOOTER_COLOR);
    pdf.text(`${index} / ${total}`, geometry.width / 2, geometry.height - geometry.margin / 2 + 3, { align: "center" });
  }
}
