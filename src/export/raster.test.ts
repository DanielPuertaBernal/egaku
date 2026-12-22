// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toCanvas = vi.hoisted(() => vi.fn());
vi.mock("html-to-image", () => ({ toCanvas }));

import { EXPORT_WIDTH, captureSheet } from "./raster";

describe("captureSheet", () => {
  let seen: { node: HTMLElement; options: Record<string, unknown>; attached: boolean; marked: boolean } | null;

  beforeEach(() => {
    seen = null;
    toCanvas.mockReset();
    toCanvas.mockImplementation(async (node: HTMLElement, options: Record<string, unknown>) => {
      seen = { node, options, attached: node.isConnected, marked: node.hasAttribute("data-exporting") };
      return document.createElement("canvas");
    });
    // jsdom has no layout: report a fixed content height.
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(1234);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  function sheet(): HTMLElement {
    const el = document.createElement("div");
    el.className = "sheet";
    el.style.width = "500px";
    el.innerHTML = '<div class="ProseMirror"><p>Hello</p></div>';
    document.body.appendChild(el);
    return el;
  }

  it("renders a copy of the sheet at the fixed width and padding, whatever the window size", async () => {
    const live = sheet();
    await captureSheet(live);
    expect(EXPORT_WIDTH).toBe(760);
    expect(seen?.node).not.toBe(live);
    expect(seen?.attached).toBe(true);
    expect(seen?.marked).toBe(true);
    expect(seen?.node.style.width).toBe("760px");
    expect(seen?.node.style.maxWidth).toBe("760px");
    expect(seen?.node.style.padding).toBe("56px 72px");
    expect(seen?.options).toMatchObject({ width: 760, height: 1234 });
  });

  it("leaves the live sheet and the document clean", async () => {
    const live = sheet();
    await captureSheet(live);
    expect(live.style.width).toBe("500px");
    expect(live.hasAttribute("data-exporting")).toBe(false);
    expect(document.querySelectorAll(".sheet")).toHaveLength(1);
    expect(document.getElementById("egaku-export-style")).toBeNull();
  });

  it("keeps the canvas inside the safe size limits", async () => {
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(30000);
    await captureSheet(sheet());
    const ratio = seen?.options.pixelRatio as number;
    expect(30000 * ratio).toBeLessThanOrEqual(16384);
  });
});
