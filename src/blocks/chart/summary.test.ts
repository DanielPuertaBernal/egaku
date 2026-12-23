import { describe, expect, it } from "vitest";

import { createChartAttrs } from "./index";
import { chartLabel, formatNumber } from "./summary";

describe("chartLabel", () => {
  it("names the kind, the title and the data size", () => {
    const attrs = { ...createChartAttrs(), title: "Quarterly revenue" };
    expect(chartLabel(attrs)).toBe("Bar chart: Quarterly revenue. 3 categories, 1 series.");
  });

  it("works without a title and with singular counts", () => {
    const attrs = createChartAttrs();
    attrs.kind = "pie";
    attrs.table = { columns: ["Category", "A", "B"], rows: [["x", 1, 2]] };
    expect(chartLabel(attrs)).toBe("Pie chart. 1 category, 2 series.");
  });
});

describe("formatNumber", () => {
  it("groups digits and leaves empty cells blank", () => {
    expect(formatNumber(1234567.5, "en-US")).toBe("1,234,567.5");
    expect(formatNumber(null, "en-US")).toBe("");
    expect(formatNumber("text", "en-US")).toBe("text");
  });
});
