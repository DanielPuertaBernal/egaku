import { describe, expect, it } from "vitest";

import { createChartAttrs, renderChartSvg } from "./index";

describe("renderChartSvg", () => {
  it("returns a standalone SVG with the title", () => {
    const svg = renderChartSvg({ ...createChartAttrs(), title: "Quarterly revenue" });
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain("Quarterly revenue");
  });

  it("uses the requested size and a white background", () => {
    const svg = renderChartSvg(createChartAttrs(), { width: 500, height: 300 });
    expect(svg).toContain('width="500"');
    expect(svg).toContain('height="300"');
    expect(svg.toLowerCase()).toContain("#ffffff");
  });

  it.each(["bar", "line", "area", "pie", "scatter"] as const)("renders %s charts", (kind) => {
    const svg = renderChartSvg({ ...createChartAttrs(), kind });
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.length).toBeGreaterThan(300);
  });
});
