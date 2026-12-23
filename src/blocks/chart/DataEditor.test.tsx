// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { createChartAttrs } from "./index";
import { ChartSummaryTable } from "./ChartSummaryTable";
import { DataEditor } from "./DataEditor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement | null = null;
const mount = (el: React.ReactElement) => {
  host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host!).render(el));
  return host;
};
afterEach(() => {
  host?.remove();
  host = null;
});

describe("DataEditor accessibility", () => {
  it("exposes its id so the toggle can reference it", () => {
    const el = mount(<DataEditor id="editor-1" attrs={createChartAttrs()} onChange={() => {}} />);
    expect(el.querySelector("#editor-1")).not.toBeNull();
  });

  it("labels every cell with its column and row, and marks value cells numeric", () => {
    const el = mount(<DataEditor id="e" attrs={createChartAttrs()} onChange={() => {}} />);
    const value = el.querySelector<HTMLInputElement>('input[data-r="1"][data-c="1"]')!;
    expect(value.getAttribute("aria-label")).toBe("Series 1, row 1 (A)");
    expect(value.getAttribute("inputmode")).toBe("decimal");
    expect(value.getAttribute("autocomplete")).toBe("off");
    const category = el.querySelector<HTMLInputElement>('input[data-r="1"][data-c="0"]')!;
    expect(category.hasAttribute("inputmode")).toBe(false);
  });

  it("uses row headers for the category column", () => {
    const el = mount(<DataEditor id="e" attrs={createChartAttrs()} onChange={() => {}} />);
    expect(el.querySelectorAll('tbody th[scope="row"]').length).toBe(3);
  });

  it("names remove buttons after the row category", () => {
    const el = mount(<DataEditor id="e" attrs={createChartAttrs()} onChange={() => {}} />);
    const labels = [...el.querySelectorAll("button.chart-editor__icon")].map((b) => b.getAttribute("aria-label"));
    expect(labels).toContain("Remove row 2 (B)");
    expect(labels).toContain("Remove column Series 1");
  });
});

describe("ChartSummaryTable", () => {
  it("renders the data as a captioned table with formatted numbers", () => {
    const attrs = createChartAttrs();
    attrs.table.rows[0][1] = 12345;
    const el = mount(<ChartSummaryTable attrs={attrs} locale="en-US" />);
    expect(el.querySelector("caption")?.textContent).toBe("Bar chart data");
    expect(el.querySelectorAll('thead th[scope="col"]').length).toBe(2);
    expect(el.querySelector("tbody td")?.textContent).toBe("12,345");
  });
});
