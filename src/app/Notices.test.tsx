// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Notices } from "./Notices";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const dismiss = vi.fn();

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  dismiss.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = (notice: Parameters<typeof Notices>[0]["notice"]) =>
  act(() => root.render(<Notices notice={notice} onDismiss={dismiss} />));

describe("Notices", () => {
  it("keeps both live regions mounted while empty, so later text is announced", () => {
    render(null);
    const status = host.querySelector("[role=status]")!;
    const alert = host.querySelector("[role=alert]")!;
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(alert.getAttribute("aria-live")).toBe("assertive");
    expect(status.textContent).toBe("");
    const before = [status, alert];
    render({ kind: "info", text: "Exported to /tmp/a.pdf" });
    expect(host.querySelector("[role=status]")).toBe(before[0]);
    expect(status.textContent).toContain("Exported to /tmp/a.pdf");
    expect(alert.textContent).toBe("");
  });

  it("puts errors in the alert region and dismisses on request", () => {
    render({ kind: "error", text: "Could not save: disk full" });
    expect(host.querySelector("[role=alert]")!.textContent).toContain("Could not save: disk full");
    act(() => host.querySelector<HTMLButtonElement>("button")!.click());
    expect(dismiss).toHaveBeenCalledOnce();
  });
});
