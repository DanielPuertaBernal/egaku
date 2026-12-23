// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { collectMedia, fixSvgQuotes, loadMedia, sniffImage } from "./media";

describe("fixSvgQuotes", () => {
  it("turns ECharts' double-quoted font families into well-formed XML", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><text style="font-size:12px;font-family:"IBM Plex Sans", system-ui, sans-serif;">0</text></svg>';
    expect(new DOMParser().parseFromString(svg, "image/svg+xml").getElementsByTagName("parsererror").length).toBeGreaterThan(0);
    const fixed = fixSvgQuotes(svg);
    expect(fixed).toContain("font-family:'IBM Plex Sans', system-ui");
    expect(new DOMParser().parseFromString(fixed, "image/svg+xml").getElementsByTagName("parsererror")).toHaveLength(0);
  });
});

describe("sniffImage", () => {
  it("reads the size of a PNG", () => {
    const png = new Uint8Array(33);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    new DataView(png.buffer).setUint32(16, 640);
    new DataView(png.buffer).setUint32(20, 480);
    expect(sniffImage(png)).toEqual({ format: "PNG", width: 640, height: 480 });
  });

  it("reads the size of a JPEG, skipping other segments", () => {
    const jpeg = Uint8Array.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, // APP0 with an empty body
      0xff, 0xc0, 0x00, 0x0b, 0x08, 0x01, 0xe0, 0x02, 0x80, 0x01, 0x01, 0x11, 0x00, // SOF0 480 x 640
    ]);
    expect(sniffImage(jpeg)).toEqual({ format: "JPEG", width: 640, height: 480 });
  });

  it("returns null for other formats, so they are converted through a canvas", () => {
    expect(sniffImage(Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
  });
});

describe("collectMedia", () => {
  it("finds images, diagrams and charts at any depth", () => {
    const found = collectMedia({
      type: "doc",
      content: [
        { type: "image", attrs: { assetId: "a.png" } },
        { type: "blockquote", content: [{ type: "diagram", attrs: { id: "dgm_1" } }] },
        { type: "chart", attrs: { id: "cht_1" } },
        { type: "sheet", attrs: { id: "sht_1" } },
      ],
    });
    expect([...found.sheets.keys()]).toEqual(["sht_1"]);
    expect([...found.images]).toEqual(["a.png"]);
    expect([...found.diagrams]).toEqual(["dgm_1"]);
    expect([...found.charts.keys()]).toEqual(["cht_1"]);
  });
});

describe("loadMedia with tables", () => {
  const sources = { image: async () => null, preview: async () => null };
  const sheet = {
    id: "sht_1",
    name: " Sales ",
    rows: 8,
    columns: 2,
    headerRow: true,
    cells: { A1: { v: "Item" }, B1: { v: "Qty" }, A2: { v: "Pen" }, B2: { v: "=1+2" }, A3: { v: "Ink" }, B3: { v: "4" } },
  };

  it("renders the header and each used body row as its own SVG, and records the size", async () => {
    const media = await loadMedia({ type: "doc", content: [{ type: "sheet", attrs: sheet }] }, sources);
    expect(media.sizes.sheets?.sht_1).toEqual({ width: 192, rowHeight: 24, header: true, first: 1, end: 3, name: "Sales" });
    expect([...media.svgs.keys()]).toEqual(["sheet:sht_1:h", "sheet:sht_1:1", "sheet:sht_1:2"]);
    const parse = (key: string) => new DOMParser().parseFromString(media.svgs.get(key)!, "image/svg+xml");
    expect(parse("sheet:sht_1:1").querySelectorAll("text")[1].textContent).toBe("3");
    expect(parse("sheet:sht_1:h").querySelectorAll("text")[0].textContent).toBe("Item");
  });

  it("marks a table without rows as unavailable", async () => {
    const media = await loadMedia({ type: "doc", content: [{ type: "sheet", attrs: { ...sheet, rows: 0, cells: {} } }] }, sources);
    expect(media.sizes.sheets?.sht_1).toBeNull();
  });
});
