// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Canvas, CanvasElement } from "../format/types";
import { setLanguagePreference } from "../i18n";
import { toolAfterCreate } from "./CanvasEditor";
import { PropertiesPanel, type PanelActions } from "./PropertiesPanel";

vi.mock("../app/session", () => ({
  useSession: () => ({ sessionId: "s", readOnly: false, markDirty: () => {} }),
}));
vi.mock("../format/api", () => ({
  getCanvas: () => Promise.resolve(null),
  putCanvas: () => Promise.resolve(),
  addAsset: () => Promise.resolve("a"),
  assetUrl: () => "asset://x",
  previewUrl: () => "preview://x",
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  setLanguagePreference("es");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
});

const connector: CanvasElement = {
  type: "connector",
  from: { point: [0, 0] },
  to: { point: [100, 0] },
  routing: "straight",
  waypoints: [],
  style: { stroke: "#000000", strokeWidth: 2, dash: "dotted" },
  startArrow: "none",
  endArrow: "arrow",
};
const shape: CanvasElement = {
  type: "shape",
  shape: "basic.rect",
  x: 0,
  y: 0,
  w: 100,
  h: 60,
  rotation: 0,
  style: { fill: "#ffffff", stroke: "#000000", strokeWidth: 2 },
};
const doc: Canvas = { version: 1, id: "c", background: "#ffffff", elements: { l: connector, s: shape }, order: ["s", "l"] };

function renderPanel(selection: string[]) {
  const style = vi.fn();
  const actions = new Proxy({ style } as Partial<PanelActions>, {
    get: (target, key) => (target as Record<string, unknown>)[key as string] ?? (() => {}),
  }) as PanelActions;
  act(() => root.render(<PropertiesPanel canvas={doc} selection={selection} actions={actions} />));
  const select = host.querySelector<HTMLSelectElement>("#cv-dash")!;
  return { style, select };
}

describe("line style", () => {
  it("shows the current line style of a connector and changes it", () => {
    const { style, select } = renderPanel(["l"]);
    expect(host.querySelector('label[for="cv-dash"]')!.textContent).toBe("Estilo de línea");
    expect(select.value).toBe("dotted");
    expect([...select.options].map((o) => o.textContent)).toEqual(["Continua", "Discontinua", "Punteada"]);
    act(() => {
      select.value = "dashed";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(style).toHaveBeenCalledWith({ dash: "dashed" }, "dash");
  });

  it("treats a shape without a line style as solid", () => {
    const { select } = renderPanel(["s"]);
    expect(select.value).toBe("solid");
  });
});

describe("tool after drawing", () => {
  it("keeps the line tool so several connections can be drawn in a row", () => {
    expect(toolAfterCreate("line")).toBe("line");
  });

  it("returns to selection after drawing a shape or a text", () => {
    expect(toolAfterCreate("basic.rect")).toBe("select");
    expect(toolAfterCreate("text")).toBe("select");
  });
});
