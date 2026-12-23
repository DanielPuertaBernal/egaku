import { describe, expect, it } from "vitest";

import { evaluateSheet, rangeToChartTable } from "./index";
import { sheet } from "./helpers.test-util";

const attrs = sheet({
  A1: "Month", B1: "Sales", C1: "Notes",
  A2: "Jan", B2: "10", C2: "ok",
  A3: "Feb", B3: "=B2*2", C3: "",
  A4: "2024", B4: "=1/0", C4: "x",
});

describe("rangeToChartTable", () => {
  it("uses the first row as header and the first column as categories", () => {
    const values = evaluateSheet(attrs);
    expect(rangeToChartTable(attrs, values, "A1:B3")).toEqual({
      columns: ["Month", "Sales"],
      rows: [["Jan", 10], ["Feb", 20]],
    });
  });

  it("turns non-numeric series cells into null and numeric categories into text", () => {
    const values = evaluateSheet(attrs);
    expect(rangeToChartTable(attrs, values, "A1:C4")).toEqual({
      columns: ["Month", "Sales", "Notes"],
      rows: [["Jan", 10, null], ["Feb", 20, null], ["2024", null, null]],
    });
  });

  it("accepts reversed ranges and handles a header-only range", () => {
    const values = evaluateSheet(attrs);
    expect(rangeToChartTable(attrs, values, "B3:A1").columns).toEqual(["Month", "Sales"]);
    expect(rangeToChartTable(attrs, values, "A1:B1")).toEqual({ columns: ["Month", "Sales"], rows: [] });
  });

  it("falls back to an empty table for an invalid range", () => {
    expect(rangeToChartTable(attrs, new Map(), "nope")).toEqual({ columns: [], rows: [] });
  });
});
