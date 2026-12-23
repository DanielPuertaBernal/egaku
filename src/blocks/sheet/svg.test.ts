// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import type { SheetAttrs } from "../../format/types";
import { evaluateSheet } from "./engine";
import { renderSheetSvg, SHEET_ROW_HEIGHT, sheetRows, sheetWidth } from "./svg";

const sheet = (over: Partial<SheetAttrs> = {}): SheetAttrs => ({
  id: "sht_1",
  name: "Sales",
  rows: 6,
  columns: 3,
  headerRow: true,
  cells: {
    A1: { v: "Item" },
    B1: { v: "Price" },
    C1: { v: "Note" },
    A2: { v: "Pen" },
    B2: { v: "1234.5", format: "currency" },
    C2: { v: "a < b & \"c\"", bold: true },
    A3: { v: "Ink" },
    B3: { v: "=B2/2", format: "number" },
    C3: { v: "x", align: "right" },
    B4: { v: "=1/0" },
  },
  ...over,
});

const render = (attrs: SheetAttrs, locale: "en" | "es" = "en", part?: Parameters<typeof renderSheetSvg>[3]) =>
  renderSheetSvg(attrs, evaluateSheet(attrs), locale, part);
const parse = (svg: string) => new DOMParser().parseFromString(svg, "image/svg+xml");
const texts = (svg: string) => [...parse(svg).querySelectorAll("text")].map((t) => t.textContent);

describe("renderSheetSvg", () => {
  it("is well-formed XML with the cell text, even for markup characters", () => {
    const doc = parse(render(sheet()));
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    expect(doc.documentElement.getAttribute("xmlns")).toBe("http://www.w3.org/2000/svg");
    expect(texts(render(sheet()))).toEqual(expect.arrayContaining(["Item", "Pen", 'a < b & "c"']));
  });

  it("formats values in the requested language", () => {
    expect(texts(render(sheet(), "en"))).toEqual(expect.arrayContaining(["$1,234.50", "617.25"]));
    expect(texts(render(sheet(), "es"))).toEqual(expect.arrayContaining(["$1.234,50", "617,25"]));
  });

  it("shows error codes and leaves empty cells out", () => {
    const list = texts(render(sheet()));
    expect(list).toContain("#DIV/0!");
    expect(list.filter((t) => t === "")).toHaveLength(0);
  });

  it("styles the header, bold cells and alignment", () => {
    const svg = parse(render(sheet()));
    const byText = (s: string) => [...svg.querySelectorAll("text")].find((t) => t.textContent === s)!;
    expect(byText("Item").getAttribute("font-weight")).toBe("bold");
    expect(byText("Pen").getAttribute("font-weight")).toBe("normal");
    expect(byText('a < b & "c"').getAttribute("font-weight")).toBe("bold");
    expect(byText("$1,234.50").getAttribute("text-anchor")).toBe("end");
    expect(byText("Pen").getAttribute("text-anchor")).toBe("start");
    expect(byText("x").getAttribute("text-anchor")).toBe("end");
    expect(byText("#DIV/0!").getAttribute("text-anchor")).toBe("middle");
    expect(svg.querySelector("rect")?.getAttribute("fill")).toBe("#eef1f4");
  });

  it("has no header styling when the table has no header row", () => {
    const svg = parse(render(sheet({ headerRow: false })));
    expect(svg.querySelector("rect")).toBeNull();
    expect([...svg.querySelectorAll("text")].find((t) => t.textContent === "Item")?.getAttribute("font-weight")).toBe("normal");
  });

  it("uses the column widths and leaves out empty rows at the end", () => {
    const attrs = sheet({ colWidths: [100, 50, 200] });
    expect(sheetWidth(attrs)).toBe(350);
    const root = parse(render(attrs)).documentElement;
    expect(root.getAttribute("width")).toBe("350");
    // Header, then rows 2 to 4; rows 5 and 6 are empty.
    expect(sheetRows(attrs, evaluateSheet(attrs))).toEqual({ header: true, first: 1, end: 4 });
    expect(root.getAttribute("height")).toBe(String(4 * SHEET_ROW_HEIGHT));
  });

  it("draws only the requested part, with or without the header", () => {
    const attrs = sheet();
    expect(texts(render(attrs, "en", { header: true }))).toEqual(["Item", "Price", "Note"]);
    const body = render(attrs, "en", { rows: [2, 3] });
    expect(texts(body)).toEqual(["Ink", "617.25", "x"]);
    expect(parse(body).documentElement.getAttribute("height")).toBe(String(SHEET_ROW_HEIGHT));
  });

  it("cuts text that does not fit its column", () => {
    const attrs = sheet({ colWidths: [40, 96, 96], cells: { A1: { v: "A very long heading" } } });
    const [text] = texts(render(attrs));
    expect(text!.endsWith("…")).toBe(true);
    expect(text!.length).toBeLessThan("A very long heading".length);
  });
});
