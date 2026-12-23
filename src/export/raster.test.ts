// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toCanvas = vi.hoisted(() => vi.fn());
vi.mock("html-to-image", () => ({ toCanvas }));

import { EXPORT_END_EVENT, EXPORT_START_EVENT } from "./events";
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

  it("asks blocks to render in full before copying the page, and lets them go after", async () => {
    const live = sheet();
    const order: string[] = [];
    const onStart = () => {
      order.push("start");
      // A block that renders more on export: the copy must include it.
      live.insertAdjacentHTML("beforeend", '<p data-late="">row 100</p>');
    };
    const onEnd = () => order.push("end");
    window.addEventListener(EXPORT_START_EVENT, onStart);
    window.addEventListener(EXPORT_END_EVENT, onEnd);
    try {
      await captureSheet(live);
    } finally {
      window.removeEventListener(EXPORT_START_EVENT, onStart);
      window.removeEventListener(EXPORT_END_EVENT, onEnd);
    }
    expect(order).toEqual(["start", "end"]);
    expect(seen!.node.querySelector("[data-late]")).not.toBeNull();
  });

  it("lets blocks go back to normal even when the capture fails", async () => {
    toCanvas.mockRejectedValueOnce(new Error("boom"));
    const onEnd = vi.fn();
    window.addEventListener(EXPORT_END_EVENT, onEnd);
    await expect(captureSheet(sheet())).rejects.toThrow("boom");
    window.removeEventListener(EXPORT_END_EVENT, onEnd);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("keeps the canvas inside the safe size limits", async () => {
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(30000);
    await captureSheet(sheet());
    const ratio = seen?.options.pixelRatio as number;
    expect(30000 * ratio).toBeLessThanOrEqual(16384);
  });

  it("hides the editing aids of a table in the copy, always on the light theme", async () => {
    const live = sheet();
    live.setAttribute("data-theme", "dark");
    live.innerHTML =
      '<div class="ProseMirror"><div data-sheet-id="s1">' +
      '<div class="toolbar" data-export-ignore>tools</div>' +
      '<div class="formula-bar" data-export-ignore>fx</div>' +
      '<table><tr><td>1</td></tr></table>' +
      '<div class="selection" data-export-hide></div><div class="fill-handle" data-export-hide></div>' +
      "</div></div>";
    const seenStyles: Record<string, { display: string; visibility: string }> = {};
    toCanvas.mockImplementation(async (node: HTMLElement) => {
      for (const name of ["toolbar", "formula-bar", "selection", "fill-handle"]) {
        const { display, visibility } = getComputedStyle(node.querySelector(`.${name}`)!);
        seenStyles[name] = { display, visibility };
      }
      seen = { node, options: {}, attached: true, marked: true };
      return document.createElement("canvas");
    });
    await captureSheet(live);
    expect(seenStyles.toolbar.visibility).toBe("hidden");
    expect(seenStyles["formula-bar"].visibility).toBe("hidden");
    expect(seenStyles.selection.display).toBe("none");
    expect(seenStyles["fill-handle"].display).toBe("none");
    expect(seen?.node.getAttribute("data-theme")).toBe("light");
    expect(live.getAttribute("data-theme")).toBe("dark");
    expect(live.querySelector(".selection")).not.toBeNull();
  });
});
