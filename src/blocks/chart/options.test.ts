import { describe, expect, it } from "vitest";

import { createChartAttrs } from "./index";
import { buildChartOption, SERIES_COLORS } from "./options";
import type { ChartAttrs } from "../../format/types";

function attrs(patch: Partial<ChartAttrs> = {}): ChartAttrs {
  return {
    ...createChartAttrs(),
    title: "Sales vs costs",
    table: {
      columns: ["Month", "Sales", "Costs"],
      rows: [
        ["Jan", 120, 80],
        ["Feb", 150, "n/a"],
        ["Mar", null, 70],
      ],
    },
    ...patch,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const build = (a: ChartAttrs): any => buildChartOption(a);

describe("buildChartOption", () => {
  it("makes one bar series per column after the first", () => {
    const o = build(attrs());
    expect(o.series).toHaveLength(2);
    expect(o.series.map((s: { type: string }) => s.type)).toEqual(["bar", "bar"]);
    expect(o.series.map((s: { name: string }) => s.name)).toEqual(["Sales", "Costs"]);
    expect(o.xAxis.data).toEqual(["Jan", "Feb", "Mar"]);
  });

  it("turns null and non-numeric cells into gaps", () => {
    const o = build(attrs());
    expect(o.series[0].data).toEqual([120, 150, null]);
    expect(o.series[1].data).toEqual([80, null, 70]);
  });

  it("stacks bar series only when asked", () => {
    expect(build(attrs()).series[0].stack).toBeUndefined();
    const o = build(attrs({ options: { stacked: true, legend: true } }));
    expect(o.series.every((s: { stack?: string }) => s.stack === "total")).toBe(true);
  });

  it("toggles the legend", () => {
    expect(build(attrs()).legend.show).toBe(true);
    expect(build(attrs({ options: { stacked: false, legend: false } })).legend.show).toBe(false);
  });

  it("shows the title", () => {
    expect(build(attrs()).title.text).toBe("Sales vs costs");
    expect(build(attrs({ title: "" })).title.show).toBe(false);
  });

  it("draws lines and areas", () => {
    const line = build(attrs({ kind: "line" }));
    expect(line.series[0].type).toBe("line");
    expect(line.series[0].areaStyle).toBeUndefined();
    const area = build(attrs({ kind: "area", options: { stacked: true, legend: true } }));
    expect(area.series[0].type).toBe("line");
    expect(area.series[0].areaStyle).toBeDefined();
    expect(area.series[1].stack).toBe("total");
  });

  it("draws a pie from the first series and skips gaps", () => {
    const o = build(attrs({ kind: "pie" }));
    expect(o.series).toHaveLength(1);
    expect(o.series[0].type).toBe("pie");
    expect(o.series[0].data).toEqual([
      { name: "Jan", value: 120 },
      { name: "Feb", value: 150 },
    ]);
    expect(o.xAxis).toBeUndefined();
  });

  it("plots scatter against numeric categories", () => {
    const o = build(
      attrs({
        kind: "scatter",
        table: {
          columns: ["x", "y"],
          rows: [
            [1, 10],
            [2.5, null],
            [4, 30],
          ],
        },
      }),
    );
    expect(o.series[0].type).toBe("scatter");
    expect(o.series[0].data).toEqual([
      [1, 10],
      [4, 30],
    ]);
    expect(o.xAxis.type).toBe("value");
  });

  it("plots scatter against the row index for text categories", () => {
    const o = build(attrs({ kind: "scatter" }));
    expect(o.series[0].data).toEqual([
      [0, 120],
      [1, 150],
    ]);
    expect(o.series[1].data).toEqual([
      [0, 80],
      [2, 70],
    ]);
  });

  it("leads the palette with the indigo accent", () => {
    expect(SERIES_COLORS[0]).toBe("#2b4c7e");
    expect(build(attrs()).color).toEqual(SERIES_COLORS);
  });

  it("turns animation off", () => {
    expect(build(attrs()).animation).toBe(false);
  });
});
