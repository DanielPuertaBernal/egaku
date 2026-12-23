// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ExportMenu } from "./ExportMenu";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const onExport = vi.fn();

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  onExport.mockReset();
  act(() => root.render(<ExportMenu disabled={false} onExport={onExport} />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const trigger = () => host.querySelector<HTMLButtonElement>("button[aria-haspopup]")!;
const items = () => Array.from(host.querySelectorAll<HTMLButtonElement>("[role=menuitem]"));
const press = (key: string, target: Element = document.activeElement ?? document.body) =>
  act(() => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
const openByClick = () => act(() => trigger().click());

describe("ExportMenu keyboard behavior", () => {
  it("focuses the first item when opened and links the trigger to the menu", () => {
    openByClick();
    expect(document.activeElement).toBe(items()[0]);
    const menu = host.querySelector("[role=menu]")!;
    expect(trigger().getAttribute("aria-controls")).toBe(menu.id);
    expect(items().every((item) => item.tabIndex === -1)).toBe(true);
  });

  it("opens from the trigger with ArrowDown (first item) and ArrowUp (last item)", () => {
    trigger().focus();
    press("ArrowDown");
    expect(document.activeElement).toBe(items()[0]);
    press("Escape");
    trigger().focus();
    press("ArrowUp");
    expect(document.activeElement).toBe(items()[2]);
  });

  it("moves with arrows, wraps, and supports Home and End", () => {
    openByClick();
    press("ArrowDown");
    expect(document.activeElement).toBe(items()[1]);
    press("ArrowDown");
    press("ArrowDown");
    expect(document.activeElement).toBe(items()[0]);
    press("ArrowUp");
    expect(document.activeElement).toBe(items()[2]);
    press("Home");
    expect(document.activeElement).toBe(items()[0]);
    press("End");
    expect(document.activeElement).toBe(items()[2]);
  });

  it("closes on Escape and returns focus to the trigger", () => {
    openByClick();
    press("Escape");
    expect(host.querySelector("[role=menu]")).toBeNull();
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger());
  });

  it("closes on Tab without trapping focus", () => {
    openByClick();
    press("Tab");
    expect(host.querySelector("[role=menu]")).toBeNull();
  });

  it("exports the chosen format and returns focus to the trigger", () => {
    openByClick();
    press("ArrowDown");
    act(() => items()[1].click());
    expect(onExport).toHaveBeenCalledWith("pdf");
    expect(host.querySelector("[role=menu]")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("closes on an outside press without stealing focus", () => {
    openByClick();
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    act(() => {
      outside.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    });
    expect(host.querySelector("[role=menu]")).toBeNull();
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });
});
