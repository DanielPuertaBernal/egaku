// @vitest-environment jsdom
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { tabTarget, useModalFocus } from "./modalFocus";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Dialog() {
  const ref = useRef<HTMLDivElement>(null);
  useModalFocus(ref);
  return (
    <div ref={ref} tabIndex={-1} data-testid="dialog">
      <button id="a">A</button>
      <button id="gone" disabled>
        gone
      </button>
      <div inert>
        <button id="inert">inert</button>
      </div>
      <input hidden id="hidden" />
      <button id="b">B</button>
    </div>
  );
}

let host: HTMLDivElement;
let outside: HTMLButtonElement;
let root: Root;

beforeEach(() => {
  outside = document.createElement("button");
  outside.id = "outside";
  document.body.append(outside);
  outside.focus();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  outside.remove();
});

const tab = (shiftKey = false) => {
  const ev = new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true });
  act(() => {
    document.activeElement!.dispatchEvent(ev);
  });
  return ev;
};

describe("useModalFocus", () => {
  it("moves focus into the dialog and returns it on close", () => {
    act(() => root.render(<Dialog />));
    expect(document.activeElement).toBe(host.querySelector("[data-testid=dialog]"));
    act(() => root.render(null));
    expect(document.activeElement).toBe(outside);
  });

  it("wraps Tab from the last control to the first and Shift+Tab back", () => {
    act(() => root.render(<Dialog />));
    host.querySelector<HTMLElement>("#b")!.focus();
    expect(tab().defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe("a");
    expect(tab(true).defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe("b");
  });

  it("lets Tab through in the middle of the dialog", () => {
    act(() => root.render(<Dialog />));
    host.querySelector<HTMLElement>("#a")!.focus();
    expect(tab().defaultPrevented).toBe(false);
  });

  it("pulls Tab from the dialog container into the first control", () => {
    act(() => root.render(<Dialog />));
    expect(tab().defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe("a");
  });

  it("makes the page behind inert while open", () => {
    act(() => root.render(<Dialog />));
    expect(outside.hasAttribute("inert")).toBe(true);
    act(() => root.render(null));
    expect(outside.hasAttribute("inert")).toBe(false);
  });
});

describe("tabTarget", () => {
  it("returns null when there is nothing to wrap", () => {
    const a = document.createElement("button");
    const b = document.createElement("button");
    expect(tabTarget([a, b], a, false)).toBeNull();
    expect(tabTarget([], null, false)).toBeNull();
  });
});
