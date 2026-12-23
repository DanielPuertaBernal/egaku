import type { JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { A4, layoutDocument } from "./layout";
import type { DrawOp, FontKey, Measurer, MediaSizes, PdfPage } from "./types";

// Every character is half the font size wide; bold is 20% wider, mono is fixed.
const measurer: Measurer = {
  width: (text: string, font: FontKey, size: number) =>
    text.length * size * 0.5 * (font === "serif-bold" || font === "serif-bolditalic" ? 1.2 : 1),
};

const none: MediaSizes = { images: {}, diagrams: {}, charts: {} };
const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });
const p = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const t = (text: string, ...marks: NonNullable<JSONContent["marks"]>): JSONContent => ({
  type: "text",
  text,
  ...(marks.length ? { marks } : {}),
});
const mark = (type: string, attrs?: Record<string, unknown>) => ({ type, ...(attrs ? { attrs } : {}) });
const h = (level: number, text: string): JSONContent => ({ type: "heading", attrs: { level }, content: [t(text)] });
const li = (...content: JSONContent[]): JSONContent => ({ type: "listItem", content });
const ul = (...items: JSONContent[]): JSONContent => ({ type: "bulletList", content: items });
const ol = (start: number, ...items: JSONContent[]): JSONContent => ({ type: "orderedList", attrs: { start }, content: items });

// Content width 200pt, content height 300pt.
const small = { width: 312, height: 412, margin: 56 };

function layout(content: JSONContent, media: MediaSizes = none, page = small): PdfPage[] {
  return layoutDocument(content, { measure: measurer, media, page });
}

type TextOp = Extract<DrawOp, { type: "text" }>;
const texts = (page: PdfPage): TextOp[] => page.ops.filter((op): op is TextOp => op.type === "text");
const allTexts = (pages: PdfPage[]): TextOp[] => pages.flatMap(texts);
/** The text of each visual line, grouped by baseline. */
function lines(page: PdfPage): string[] {
  const rows = new Map<number, string>();
  for (const op of texts(page)) rows.set(op.y, (rows.get(op.y) ?? "") + op.text);
  return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, text]) => text);
}
const words = (count: number, word = "word") => Array.from({ length: count }, () => word).join(" ");

describe("inline layout", () => {
  it("wraps by measured width and drops the space at the line break", () => {
    // 11pt body: 5.5pt per character, 200pt = 36 characters.
    const pages = layout(doc(p(t(`${"a".repeat(20)} ${"b".repeat(20)} ${"c".repeat(10)}`))));
    expect(lines(pages[0])).toEqual([`${"a".repeat(20)}`, `${"b".repeat(20)} ${"c".repeat(10)}`]);
  });

  it("keeps the font of each mark and advances x by the measured width", () => {
    const pages = layout(doc(p(t("one "), t("two", mark("bold")), t(" "), t("three", mark("italic")), t(" four", mark("bold"), mark("italic")))));
    const ops = texts(pages[0]);
    expect(ops.map((op) => [op.text, op.font])).toEqual([
      ["one ", "serif"],
      ["two", "serif-bold"],
      [" ", "serif"],
      ["three", "serif-italic"],
      [" four", "serif-bolditalic"],
    ]);
    expect(ops[1].x).toBeCloseTo(ops[0].x + 4 * 5.5);
    expect(ops[2].x).toBeCloseTo(ops[1].x + 3 * 5.5 * 1.2);
  });

  it("does not break between a marked word and the punctuation glued to it", () => {
    const pages = layout(doc(p(t("x".repeat(30) + " "), t("bold", mark("bold")), t(".")) ));
    expect(lines(pages[0])).toEqual(["x".repeat(30), "bold."]);
  });

  it("splits a word wider than the line", () => {
    const pages = layout(doc(p(t("y".repeat(50)))));
    expect(lines(pages[0])).toEqual(["y".repeat(36), "y".repeat(14)]);
  });

  it("breaks the line on a hard break", () => {
    const pages = layout(doc(p(t("first"), { type: "hardBreak" }, t("second"))));
    expect(lines(pages[0])).toEqual(["first", "second"]);
  });

  it("uses a smaller mono font and a background for inline code", () => {
    const pages = layout(doc(p(t("see "), t("x = 1", mark("code")))));
    const code = texts(pages[0]).find((op) => op.font === "mono");
    expect(code?.size).toBeCloseTo(11 * 0.85);
    expect(pages[0].ops.some((op) => op.type === "rect")).toBe(true);
  });

  it("draws strike and underline as lines through the text", () => {
    const pages = layout(doc(p(t("gone", mark("strike")), t(" "), t("under", mark("underline")))));
    const drawn = pages[0].ops.filter((op) => op.type === "line");
    expect(drawn).toHaveLength(2);
    const baseline = texts(pages[0])[0].y;
    const [strike, under] = drawn as Extract<DrawOp, { type: "line" }>[];
    expect(strike.y1).toBeLessThan(baseline);
    expect(under.y1).toBeGreaterThan(baseline);
  });

  it("adds a link annotation covering the linked text, colored and underlined", () => {
    const pages = layout(doc(p(t("go "), t("here", mark("link", { href: "https://example.com" })))));
    const link = pages[0].ops.find((op) => op.type === "link") as Extract<DrawOp, { type: "link" }>;
    expect(link.url).toBe("https://example.com");
    expect(link.x).toBeCloseTo(56 + 3 * 5.5);
    expect(link.w).toBeCloseTo(4 * 5.5);
    expect(pages[0].ops.some((op) => op.type === "line")).toBe(true);
  });
});

describe("blocks", () => {
  it("sizes headings 1 to 3 in descending order, in bold", () => {
    const pages = layout(doc(h(1, "A"), h(2, "B"), h(3, "C"), p(t("D"))));
    const sizes = texts(pages[0]).map((op) => op.size);
    expect(sizes[0]).toBeGreaterThan(sizes[1]);
    expect(sizes[1]).toBeGreaterThan(sizes[2]);
    expect(sizes[2]).toBeGreaterThan(sizes[3]);
    expect(texts(pages[0])[0].font).toBe("serif-bold");
  });

  it("numbers ordered lists from the start attribute and indents the text", () => {
    const pages = layout(doc(ol(3, li(p(t("c"))), li(p(t("d"))))));
    const ops = texts(pages[0]);
    expect(ops.map((op) => op.text)).toEqual(["3.", "c", "4.", "d"]);
    expect(ops[1].x).toBeGreaterThan(56);
    expect(ops[0].x).toBeLessThan(ops[1].x);
  });

  it("draws a bullet per item and indents nested lists further", () => {
    const pages = layout(doc(ul(li(p(t("outer")), ul(li(p(t("inner"))))))));
    const bullets = pages[0].ops.filter((op) => op.type === "ellipse") as Extract<DrawOp, { type: "ellipse" }>[];
    expect(bullets).toHaveLength(2);
    expect(bullets[1].cx).toBeGreaterThan(bullets[0].cx);
    const [outer, inner] = texts(pages[0]);
    expect(inner.x).toBeGreaterThan(outer.x);
  });

  it("indents blockquote text, mutes its color and draws a rule on its left", () => {
    const pages = layout(doc(p(t("plain")), { type: "blockquote", content: [p(t("quoted one")), p(t("quoted two"))] }));
    const [plain, one, two] = texts(pages[0]);
    expect(one.x).toBeGreaterThan(plain.x);
    expect(one.color).not.toBe(plain.color);
    const rules = pages[0].ops.filter((op) => op.type === "rect") as Extract<DrawOp, { type: "rect" }>[];
    expect(rules).toHaveLength(1);
    expect(rules[0].x).toBeCloseTo(56);
    // One continuous rule over both paragraphs.
    expect(rules[0].y).toBeLessThan(one.y);
    expect(rules[0].y + rules[0].h).toBeGreaterThan(two.y);
  });

  it("wraps code block lines, keeps blank lines and puts a background behind them", () => {
    const code = `${"m".repeat(60)}\n\nshort`;
    const pages = layout(doc({ type: "codeBlock", content: [t(code)] }));
    const ops = texts(pages[0]);
    expect(ops.every((op) => op.font === "mono")).toBe(true);
    expect(ops.map((op) => op.text)).toHaveLength(3);
    expect(ops[0].text.length + ops[1].text.length).toBe(60);
    expect(ops[2].text).toBe("short");
    const panel = pages[0].ops[0];
    expect(panel.type).toBe("rect");
  });

  it("draws a horizontal rule", () => {
    const pages = layout(doc(p(t("a")), { type: "horizontalRule" }, p(t("b"))));
    expect(pages[0].ops.filter((op) => op.type === "line")).toHaveLength(1);
  });

  it("skips empty paragraphs and yields no pages for an empty document", () => {
    expect(layout(doc(p(), p()))).toEqual([]);
  });
});

describe("pagination", () => {
  it("flows paragraphs onto further pages", () => {
    const pages = layout(doc(...Array.from({ length: 30 }, (_, i) => p(t(`paragraph ${i}`)))));
    expect(pages.length).toBeGreaterThan(1);
    expect(allTexts(pages).map((op) => op.text)).toHaveLength(30);
    for (const op of allTexts(pages)) expect(op.y).toBeLessThan(412 - 56);
  });

  it("keeps a heading with the next lines of its paragraph", () => {
    // Fill the page until only the heading fits, then the paragraph follows.
    let pages: PdfPage[] = [];
    for (let fill = 10; fill < 20; fill++) {
      pages = layout(doc(...Array.from({ length: fill }, () => p(t("filler"))), h(2, "Heading"), p(t(words(40)))));
      const heading = pages.findIndex((page) => texts(page).some((op) => op.text === "Heading"));
      const body = pages.findIndex((page) => texts(page).some((op) => op.text.startsWith("word")));
      expect(body).toBe(heading);
    }
  });

  it("never leaves a single line of a paragraph alone at the bottom or the top of a page", () => {
    for (let fill = 10; fill < 20; fill++) {
      const pages = layout(doc(...Array.from({ length: fill }, () => p(t("filler"))), p(t(words(30)))));
      for (const page of pages) {
        const rows = lines(page);
        const last = rows[rows.length - 1];
        if (pages.length > 1 && page !== pages[0]) {
          expect(rows.length).toBeGreaterThan(1);
          expect(last).toBeDefined();
        }
      }
      const counts = pages.map((page) => lines(page).filter((row) => row.startsWith("word")).length);
      for (const count of counts) expect(count).not.toBe(1);
    }
  });

  it("moves an image that does not fit to the next page and keeps it whole", () => {
    const media: MediaSizes = { ...none, images: { "a.png": { width: 616, height: 400 } } };
    const image: JSONContent = { type: "image", attrs: { assetId: "a.png", alt: "", width: null } };
    const filler = Array.from({ length: 9 }, () => p(t("filler")));
    const pages = layout(doc(...filler, image), media);
    expect(pages).toHaveLength(2);
    const op = pages[1].ops.find((o) => o.type === "image") as Extract<DrawOp, { type: "image" }>;
    expect(op.key).toBe("image:a.png");
    expect(op.w).toBeCloseTo(200);
    expect(op.h).toBeCloseTo((200 * 400) / 616);
  });

  it("scales an image taller than the page down to fit", () => {
    const media: MediaSizes = { ...none, images: { "t.png": { width: 100, height: 3000 } } };
    const pages = layout(doc({ type: "image", attrs: { assetId: "t.png", alt: "", width: null } }), media);
    expect(pages).toHaveLength(1);
    const op = pages[0].ops.find((o) => o.type === "image") as Extract<DrawOp, { type: "image" }>;
    expect(op.h).toBeLessThanOrEqual(300);
    expect(op.w / op.h).toBeCloseTo(100 / 3000);
    expect(op.y).toBeGreaterThanOrEqual(56);
  });

  it("honors the width attribute of an image, centered, never wider than the text", () => {
    const media: MediaSizes = { ...none, images: { "w.png": { width: 616, height: 308 } } };
    const pages = layout(doc({ type: "image", attrs: { assetId: "w.png", alt: "", width: 308 } }), media);
    const op = pages[0].ops.find((o) => o.type === "image") as Extract<DrawOp, { type: "image" }>;
    expect(op.w).toBeCloseTo(100);
    expect(op.x).toBeCloseTo(56 + 50);
  });
});

describe("media blocks", () => {
  it("draws diagrams and charts as svg", () => {
    const media: MediaSizes = {
      ...none,
      diagrams: { dgm_1: { width: 400, height: 200 } },
      charts: { cht_1: { width: 720, height: 400 } },
    };
    const pages = layout(
      doc(
        { type: "diagram", attrs: { id: "dgm_1", width: null } },
        { type: "chart", attrs: { id: "cht_1", kind: "bar", title: "", table: { columns: [], rows: [] }, options: {} } },
      ),
      media,
    );
    const svgs = pages.flatMap((page) => page.ops.filter((o) => o.type === "svg")) as Extract<DrawOp, { type: "svg" }>[];
    expect(svgs.map((s) => s.key)).toEqual(["diagram:dgm_1", "chart:cht_1"]);
    expect(svgs[0].h / svgs[0].w).toBeCloseTo(0.5);
    expect(svgs[1].w).toBeCloseTo(200);
  });

  it("replaces a missing image, diagram preview or chart with a muted line", () => {
    const pages = layout(
      doc(
        { type: "image", attrs: { assetId: "gone.png", alt: "", width: null } },
        { type: "diagram", attrs: { id: "dgm_2", width: null } },
      ),
    );
    const ops = allTexts(pages);
    expect(ops.map((op) => op.text.toLowerCase())).toEqual([
      expect.stringContaining("image"),
      expect.stringContaining("diagram"),
    ]);
    expect(ops.every((op) => op.color !== "#1c2430")).toBe(true);
  });
});

describe("defaults", () => {
  it("lays out on A4 with margins of 56pt", () => {
    expect(A4).toEqual({ width: 595.28, height: 841.89, margin: 56 });
    const pages = layoutDocument(doc(p(t("hi"))), { measure: measurer, media: none });
    expect(texts(pages[0])[0].x).toBe(56);
  });
});

describe("tables (sheets)", () => {
  type SvgOp = Extract<DrawOp, { type: "svg" }>;
  const svgs = (pages: PdfPage[]) => pages.map((page) => page.ops.filter((o): o is SvgOp => o.type === "svg"));
  const table = (rows: number, over: Partial<{ header: boolean; name: string; width: number }> = {}): MediaSizes => ({
    ...none,
    sheets: { sht_1: { width: over.width ?? 616, rowHeight: 24, header: over.header ?? true, first: over.header === false ? 0 : 1, end: rows, name: over.name ?? "" } },
  });
  const node: JSONContent = { type: "sheet", attrs: { id: "sht_1" } };

  it("draws the header row and then each body row as a vector, scaled to the text column", () => {
    const [page] = svgs(layout(doc(node), table(4)));
    expect(page.map((o) => o.key)).toEqual(["sheet:sht_1:h", "sheet:sht_1:1", "sheet:sht_1:2", "sheet:sht_1:3"]);
    // 616px is the full text column (200pt): 24px rows become 24 * 200 / 616 pt.
    expect(page[0].w).toBeCloseTo(200);
    expect(page[0].h).toBeCloseTo((24 * 200) / 616);
    expect(page[1].y).toBeCloseTo(page[0].y + page[0].h);
  });

  it("keeps a narrow table at its relative size, left-aligned", () => {
    const [page] = svgs(layout(doc(node), table(3, { width: 308 })));
    expect(page[0].w).toBeCloseTo(100);
    expect(page[0].x).toBe(56);
  });

  it("breaks a tall table across pages by rows and repeats the header on each page", () => {
    const pages = svgs(layout(doc(node), table(80)));
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) expect(page[0].key).toBe("sheet:sht_1:h");
    const rows = pages.flatMap((page) => page.filter((o) => o.key !== "sheet:sht_1:h").map((o) => o.key));
    expect(rows).toEqual(Array.from({ length: 79 }, (_, i) => `sheet:sht_1:${i + 1}`));
    // Nothing runs past the bottom margin.
    for (const page of pages) for (const o of page) expect(o.y + o.h).toBeLessThanOrEqual(412 - 56 + 0.01);
  });

  it("has no repeated header when the table has none", () => {
    const pages = svgs(layout(doc(node), table(80, { header: false })));
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.flat().some((o) => o.key.endsWith(":h"))).toBe(false);
  });

  it("writes the table name in bold above it, once", () => {
    const pages = layout(doc(node), table(80, { name: "Sales" }));
    const captions = allTexts(pages).filter((op) => op.text === "Sales");
    expect(captions).toHaveLength(1);
    expect(captions[0].font).toBe("serif-bold");
    expect(captions[0].y).toBeLessThan(svgs(pages)[0][0].y);
  });

  it("shows a muted line when the table could not be rendered", () => {
    const ops = allTexts(layout(doc(node)));
    expect(ops.map((op) => op.text)).toEqual(["[Table not available]"]);
  });

  it("keeps text around the table in order", () => {
    const pages = layout(doc(p(t("before")), node, p(t("after"))), table(3));
    expect(allTexts(pages).map((op) => op.text)).toEqual(["before", "after"]);
    const [before, after] = allTexts(pages);
    expect(svgs(pages)[0][0].y).toBeGreaterThan(before.y);
    expect(svgs(pages)[0][0].y).toBeLessThan(after.y);
  });
});
