// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { createChartAttrs, renderChartSvg } from "./index";

describe("renderChartSvg output", () => {
  it("is well-formed XML, so exported .svg files open in any viewer", () => {
    const attrs = { ...createChartAttrs(), title: "Sales & costs <2026>" };
    const doc = new DOMParser().parseFromString(renderChartSvg(attrs), "image/svg+xml");
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    expect(doc.documentElement.localName).toBe("svg");
  });
});
