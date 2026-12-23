// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dialog = vi.hoisted(() => ({ ask: vi.fn(), open: vi.fn(), save: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => dialog);
const api = vi.hoisted(() => ({
  newDocument: vi.fn(),
  openDocument: vi.fn(),
  saveDocument: vi.fn(),
  closeDocument: vi.fn(async () => undefined),
}));
vi.mock("../format/api", () => api);

import { setLanguagePreference } from "../i18n";
import { ExportMenu } from "./ExportMenu";
import { Notices } from "./Notices";
import { Toolbar } from "./Toolbar";
import { useDocument } from "./useDocument";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  setLanguagePreference("en");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  Object.values(dialog).forEach((mock) => mock.mockReset());
  api.newDocument.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
});

const noop = () => undefined;
const toolbar = (
  <Toolbar editor={null} name="Doc" dirty={false} readOnly={false} onNew={noop} onOpen={noop} onSave={noop} onInsertImage={noop} onExport={noop} />
);
const labels = () => Array.from(host.querySelectorAll("[aria-label]")).map((el) => el.getAttribute("aria-label"));

describe("translated app shell", () => {
  it("renders the toolbar in Spanish and switches live", () => {
    setLanguagePreference("es");
    act(() => root.render(toolbar));
    expect(labels()).toContain("Guardar (Ctrl+S)");
    expect(labels()).toContain("Formato de texto");
    expect(host.textContent).toContain("Exportar");
    act(() => setLanguagePreference("en"));
    expect(labels()).toContain("Save (Ctrl+S)");
    expect(host.textContent).toContain("Export");
  });

  it("renders the Export menu in Spanish and switches live", () => {
    setLanguagePreference("es");
    act(() => root.render(<ExportMenu disabled={false} onExport={noop} />));
    act(() => host.querySelector<HTMLButtonElement>("button[aria-haspopup]")!.click());
    expect(host.querySelector("[role=menu]")!.getAttribute("aria-label")).toBe("Exportar");
    expect(host.textContent).toContain("Imagen (PNG)");
    act(() => setLanguagePreference("en"));
    expect(host.textContent).toContain("Image (PNG)");
  });

  it("translates the dismiss button of a notice", () => {
    setLanguagePreference("es");
    act(() => root.render(<Notices notice={{ kind: "info", text: "x" }} onDismiss={noop} />));
    expect(host.querySelector("button")!.textContent).toBe("Cerrar");
  });
});

function Probe({ onReady }: { onReady(doc: ReturnType<typeof useDocument>): void }) {
  const doc = useDocument();
  onReady(doc);
  return <p id="notice">{doc.notice?.text ?? ""}</p>;
}

describe("useDocument", () => {
  it("shows a translated message for a coded error from the core", async () => {
    setLanguagePreference("es");
    api.newDocument.mockRejectedValue({ code: "no_path", message: "Choose where to save", params: {} });
    await act(async () => root.render(<Probe onReady={noop} />));
    expect(host.querySelector("#notice")!.textContent).toBe(
      "No se pudo crear un documento: Elige dónde guardar el documento.",
    );
  });

  it("asks before discarding with translated texts", async () => {
    setLanguagePreference("es");
    api.newDocument.mockResolvedValue({ sessionId: 1, path: null, manifest: { title: "T" }, document: null, readOnly: false });
    dialog.ask.mockResolvedValue(false);
    let doc!: ReturnType<typeof useDocument>;
    await act(async () => root.render(<Probe onReady={(d) => (doc = d)} />));
    act(() => doc.markDirty());
    await act(async () => {
      await doc.confirmDiscard();
    });
    expect(dialog.ask).toHaveBeenCalledWith("Este documento tiene cambios sin guardar. ¿Quieres descartarlos?", {
      title: "Cambios sin guardar",
      kind: "warning",
      okLabel: "Descartar cambios",
      cancelLabel: "Seguir editando",
    });
  });
});
