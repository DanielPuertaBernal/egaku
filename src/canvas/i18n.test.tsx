// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Canvas, CanvasElement } from "../format/types";
import { setLanguagePreference } from "../i18n";
import { createTranslator } from "../i18n/core";
import { catalog } from "../i18n/messages";
import { setThemePreference } from "../theme/theme";
import { CanvasEditor } from "./CanvasEditor";
import { PropertiesPanel, type PanelActions } from "./PropertiesPanel";
import { renderCanvasSvg } from "./render";
import { shapeText } from "./shapeText";
import { ShapeLibrary } from "./ShapeLibrary";
import { LIBRARIES, SHAPES, shapesByLibrary } from "./shapes";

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
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const en = createTranslator(catalog, "en");
const es = createTranslator(catalog, "es");
const keysOf = (shapes: ReturnType<typeof shapesByLibrary>) => shapes.flatMap((g) => g.shapes.map((s) => s.key));

describe("shape texts", () => {
  it("has a label and a description in both languages for every shape", () => {
    for (const t of [en, es]) {
      for (const s of SHAPES) {
        const id = s.key.replace(/\./g, "_");
        expect(t.has(`shapes.shape_${id}`), `${t.locale} label ${s.key}`).toBe(true);
        expect(t.has(`shapes.shapeHint_${id}`), `${t.locale} hint ${s.key}`).toBe(true);
      }
    }
    for (const t of [en, es]) {
      for (const library of LIBRARIES) {
        expect(t.has(`shapes.library_${library.id}`), `${t.locale} library ${library.id}`).toBe(true);
      }
    }
    const text = shapeText(es);
    expect(text.label(SHAPES.find((s) => s.key === "flow.decision")!)).toBe("Decisión");
    expect(text.library("flow")).toBe("Diagrama de flujo");
  });

  it("finds a shape by its Spanish label, its English label and its key", () => {
    const text = shapeText(es);
    expect(keysOf(shapesByLibrary("Decisión", text))).toContain("flow.decision");
    expect(keysOf(shapesByLibrary("decision", text))).toContain("flow.decision");
    expect(keysOf(shapesByLibrary("Diamond", text))).toContain("basic.diamond");
    expect(keysOf(shapesByLibrary("flow.decision", text))).toEqual(["flow.decision"]);
    expect(keysOf(shapesByLibrary("Base de datos", text))).toEqual(
      expect.arrayContaining(["flow.database", "infra.database"]),
    );
    expect(shapesByLibrary("zzzzzz", text)).toEqual([]);
  });
});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  setThemePreference("light");
  setLanguagePreference("es");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  localStorage.clear();
});

const noop = () => {};
const actions = new Proxy({}, { get: () => noop }) as PanelActions;

const shape: CanvasElement = {
  type: "shape",
  shape: "flow.decision",
  x: 0,
  y: 0,
  w: 100,
  h: 60,
  rotation: 0,
  style: { fill: "#ffffff", stroke: "#000000", strokeWidth: 2 },
  text: { value: "", fontSize: 16, align: "center" },
};
const doc: Canvas = { version: 1, id: "c", background: "#ffffff", elements: { a: shape }, order: ["a"] };

describe("diagram editor in Spanish", () => {
  it("translates the shape library", () => {
    act(() => root.render(<ShapeLibrary onPlace={noop} isOverStage={() => false} />));
    expect(host.querySelector("aside")!.getAttribute("aria-label")).toBe("Bibliotecas de formas");
    expect(host.querySelector("input")!.getAttribute("placeholder")).toBe("Buscar formas…");
    expect(host.textContent).toContain("Diagrama de flujo");
    expect(host.querySelector('[data-shape="flow.decision"]')!.textContent).toBe("Decisión");
  });

  it("filters the library by a Spanish label", () => {
    act(() => root.render(<ShapeLibrary onPlace={noop} isOverStage={() => false} />));
    const input = host.querySelector("input")!;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setValue.call(input, "paquete");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(Array.from(host.querySelectorAll("[data-shape]")).map((b) => b.getAttribute("data-shape"))).toEqual(["uml.package"]);
  });

  it("translates the properties panel", () => {
    act(() => root.render(<PropertiesPanel canvas={doc} selection={["a"]} actions={actions} />));
    const text = host.textContent!;
    for (const word of ["Forma", "Rotación (grados)", "Ancho", "Relleno", "Sin relleno", "Grosor del contorno", "Alineación del texto", "Traer al frente", "Eliminar"]) {
      expect(text).toContain(word);
    }
    expect(host.querySelector("aside")!.getAttribute("aria-label")).toBe("Propiedades de la selección");
  });

  it("translates the editor chrome and follows a language change", async () => {
    await act(async () => root.render(<CanvasEditor diagramId="d" onClose={noop} />));
    const label = (name: string) => document.querySelector(`[aria-label="${name}"]`);
    expect(document.querySelector("h1")!.textContent).toBe("Editar diagrama");
    expect(label("Deshacer")).not.toBeNull();
    expect(label("Herramientas")).not.toBeNull();
    expect(label("Lienzo del diagrama")).not.toBeNull();
    expect(document.body.textContent).toContain("Listo");
    act(() => setLanguagePreference("en"));
    expect(document.querySelector("h1")!.textContent).toBe("Edit diagram");
    expect(label("Undo")).not.toBeNull();
  });
});

describe("renderCanvasSvg", () => {
  it("does not depend on the language or the theme", () => {
    const opts = { resolveImage: () => undefined };
    const outputs = new Set<string>();
    for (const language of ["en", "es"] as const) {
      for (const theme of ["light", "dark"] as const) {
        setLanguagePreference(language);
        setThemePreference(theme);
        outputs.add(renderCanvasSvg(doc, opts));
      }
    }
    expect(outputs.size).toBe(1);
  });
});
