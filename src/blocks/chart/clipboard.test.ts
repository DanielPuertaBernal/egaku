import { describe, expect, it } from "vitest";

import { applyGrid, parseCell, parseClipboard } from "./clipboard";

describe("parseCell", () => {
  it.each([
    ["1234.5", 1234.5],
    ["1,234.5", 1234.5],
    ["1.234,5", 1234.5],
    ["1234,5", 1234.5],
    ["-3", -3],
    ["12%", 12],
    ["  42  ", 42],
    ["1,234,567", 1234567],
    ["1.234.567", 1234567],
    ["0", 0],
  ])("reads %j as the number %j", (text, expected) => {
    expect(parseCell(text)).toBe(expected);
  });

  it("turns empty and blank cells into null", () => {
    expect(parseCell("")).toBeNull();
    expect(parseCell("   ")).toBeNull();
  });

  it.each(["Jan", "12abc", "1-2", "--3", "1,2,3x", "$5"])("keeps %j as text", (text) => {
    expect(parseCell(text)).toBe(text);
  });

  it("trims surrounding spaces from text", () => {
    expect(parseCell("  Jan ")).toBe("Jan");
  });
});

describe("parseClipboard", () => {
  it("parses spreadsheet TSV with a trailing newline", () => {
    expect(parseClipboard("a\tb\n1\t2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("handles CRLF line breaks", () => {
    expect(parseClipboard("a\tb\r\n1\t2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("keeps empty cells", () => {
    expect(parseClipboard("a\t\tc\n\t2\t")).toEqual([
      ["a", "", "c"],
      ["", "2", ""],
    ]);
  });

  it("reads quoted cells with tabs, newlines and escaped quotes", () => {
    expect(parseClipboard('"a\tb"\t"line1\nline2"\t"say ""hi"""\n1\t2\t3')).toEqual([
      ["a\tb", "line1\nline2", 'say "hi"'],
      ["1", "2", "3"],
    ]);
  });

  it("falls back to CSV when there are no tabs", () => {
    expect(parseClipboard('Month,Sales\nJan,120\n"Feb, late",150\n')).toEqual([
      ["Month", "Sales"],
      ["Jan", "120"],
      ["Feb, late", "150"],
    ]);
  });

  it("treats a single value as one cell, even with a decimal comma", () => {
    expect(parseClipboard("1,5")).toEqual([["1,5"]]);
    expect(parseClipboard("hello")).toEqual([["hello"]]);
  });

  it("returns an empty grid for empty text", () => {
    expect(parseClipboard("")).toEqual([]);
  });
});

describe("applyGrid", () => {
  const table = {
    columns: ["Month", "Sales"],
    rows: [
      ["Jan", 1],
      ["Feb", 2],
    ],
  };

  it("fills from the given cell and keeps the others", () => {
    const out = applyGrid(table, 2, 1, [["20"]]);
    expect(out.rows).toEqual([
      ["Jan", 1],
      ["Feb", 20],
    ]);
    expect(out.columns).toEqual(["Month", "Sales"]);
  });

  it("does not mutate its input", () => {
    applyGrid(table, 1, 0, [["x"]]);
    expect(table.rows[0][0]).toBe("Jan");
  });

  it("grows rows and columns as needed", () => {
    const out = applyGrid(table, 2, 1, [
      ["5", "6"],
      ["7", "8"],
    ]);
    expect(out.columns).toEqual(["Month", "Sales", "Series 2"]);
    expect(out.rows).toEqual([
      ["Jan", 1, null],
      ["Feb", 5, 6],
      [null, 7, 8],
    ]);
  });

  it("writes into the header row as text, row 0", () => {
    const out = applyGrid(table, 0, 0, [["Mes", "Ventas", "Costos"]]);
    expect(out.columns).toEqual(["Mes", "Ventas", "Costos"]);
    expect(out.rows).toEqual([
      ["Jan", 1, null],
      ["Feb", 2, null],
    ]);
  });

  it("pastes a whole sheet over the top-left corner", () => {
    const out = applyGrid(table, 0, 0, parseClipboard("Q\tA\tB\nx\t1,5\t\ny\t3\t4"));
    expect(out).toEqual({
      columns: ["Q", "A", "B"],
      rows: [
        ["x", 1.5, null],
        ["y", 3, 4],
      ],
    });
  });
});
