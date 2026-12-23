// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setLanguagePreference } from "../../i18n";
import { SettingsMenu } from "../SettingsMenu";
import { createUpdateService, type UpdateBackend, type UpdateHandle } from "./service";
import { UpdatesProvider } from "./UpdatesProvider";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

function fakeBackend(overrides: Partial<UpdateBackend> = {}): UpdateBackend {
  return {
    supported: true,
    manualOnInstallError: false,
    currentVersion: async () => "0.3.0",
    check: async () => null,
    relaunch: vi.fn(async () => undefined),
    openReleases: vi.fn(async () => undefined),
    ...overrides,
  };
}

const found = (install: UpdateHandle["install"] = async () => undefined): UpdateHandle => ({
  version: "0.4.0",
  notes: "Faster saves",
  install,
});

function mount(backend: UpdateBackend, confirmDiscard = async () => true, children: ReactNode = <SettingsMenu />) {
  const service = createUpdateService({ backend });
  act(() =>
    root.render(
      <UpdatesProvider service={service} confirmDiscard={confirmDiscard}>
        {children}
      </UpdatesProvider>,
    ),
  );
  return service;
}

beforeEach(() => {
  setLanguagePreference("en");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
});

const settle = () => act(async () => void (await Promise.resolve()));
const openMenu = async () => {
  await act(async () => host.querySelector<HTMLButtonElement>("button[aria-haspopup=menu]")!.click());
  await settle();
};
const menuItem = (text: string) =>
  Array.from(document.querySelectorAll<HTMLElement>("[role=menuitem]")).find((el) => el.textContent?.includes(text))!;
const dialog = () => document.querySelector<HTMLElement>("[role=dialog]");
const button = (name: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent === name)!;

describe("Settings: updates", () => {
  it("shows the current version and the check item", async () => {
    mount(fakeBackend());
    await openMenu();
    expect(host.textContent).toContain("Version 0.3.0");
    expect(menuItem("Check for updates")).toBeTruthy();
  });

  it("goes from checking to up to date", async () => {
    let finish!: (value: UpdateHandle | null) => void;
    mount(fakeBackend({ check: () => new Promise((resolve) => (finish = resolve)) }));
    await openMenu();
    await act(async () => menuItem("Check for updates").click());
    expect(menuItem("Checking for updates")).toBeTruthy();
    await act(async () => finish(null));
    expect(menuItem("Egaku is up to date")).toBeTruthy();
  });

  it("shows a failed check", async () => {
    mount(fakeBackend({ check: async () => Promise.reject(new Error("offline")) }));
    await openMenu();
    await act(async () => menuItem("Check for updates").click());
    expect(menuItem("Could not check for updates")).toBeTruthy();
  });

  it("opens the update dialog, which Later closes while Settings keeps offering it", async () => {
    mount(fakeBackend({ check: async () => found() }));
    await openMenu();
    await act(async () => menuItem("Check for updates").click());
    expect(dialog()?.textContent).toContain("Egaku 0.4.0 is ready to install.");
    expect(dialog()?.textContent).toContain("Faster saves");
    await act(async () => button("Later").click());
    expect(dialog()).toBeNull();
    expect(menuItem("Version 0.4.0 is available")).toBeTruthy();
    await act(async () => menuItem("Version 0.4.0 is available").click());
    expect(dialog()).not.toBeNull();
  });

  it("toggles automatic checks, on by default and remembered", async () => {
    mount(fakeBackend());
    await openMenu();
    expect(menuItem("Automatic update checks").textContent).toContain("On");
    await act(async () => menuItem("Automatic update checks").click());
    expect(menuItem("Automatic update checks").textContent).toContain("Off");
    expect(localStorage.getItem("egaku.autoUpdates")).toBe("off");
  });

  it("is hidden when updating is unsupported, such as in a browser", async () => {
    mount(fakeBackend({ supported: false }));
    await openMenu();
    expect(menuItem("Check for updates")).toBeUndefined();
    expect(host.textContent).not.toContain("Version 0.3.0");
  });

  it("renders in Spanish", async () => {
    setLanguagePreference("es");
    mount(fakeBackend({ check: async () => found() }));
    await openMenu();
    expect(host.textContent).toContain("Versión 0.3.0");
    expect(menuItem("Búsqueda automática de actualizaciones").textContent).toContain("Activada");
    await act(async () => menuItem("Buscar actualizaciones").click());
    expect(dialog()?.textContent).toContain("Actualización disponible");
    expect(dialog()?.textContent).toContain("Egaku 0.4.0 está lista para instalarse.");
    expect(button("Instalar y reiniciar")).toBeTruthy();
    expect(button("Más tarde")).toBeTruthy();
  });
});

describe("update dialog", () => {
  it("installs and restarts after asking about unsaved changes", async () => {
    const backend = fakeBackend({ check: async () => found() });
    const confirmDiscard = vi.fn(async () => true);
    mount(backend, confirmDiscard);
    await openMenu();
    await act(async () => menuItem("Check for updates").click());
    await act(async () => button("Install and restart").click());
    expect(confirmDiscard).toHaveBeenCalledTimes(1);
    expect(backend.relaunch).toHaveBeenCalledTimes(1);
  });

  it("does not restart when the person keeps editing", async () => {
    const backend = fakeBackend({ check: async () => found() });
    mount(backend, async () => false);
    await openMenu();
    await act(async () => menuItem("Check for updates").click());
    await act(async () => button("Install and restart").click());
    expect(backend.relaunch).not.toHaveBeenCalled();
    expect(dialog()).not.toBeNull();
  });

  it("shows a quiet notice when the install fails, without blocking anything", async () => {
    mount(fakeBackend({ check: async () => found(async () => Promise.reject(new Error("disk full"))) }));
    await openMenu();
    await act(async () => menuItem("Check for updates").click());
    await act(async () => button("Install and restart").click());
    expect(dialog()).toBeNull();
    expect(document.querySelector(".update-notice")?.textContent).toContain("The update could not be installed: disk full");
    expect(document.querySelector("[role=alert]")).toBeNull();
  });

  it("sends .deb and .rpm installs to the releases page", async () => {
    const backend = fakeBackend({
      manualOnInstallError: true,
      check: async () => found(async () => Promise.reject(new Error("not an AppImage"))),
    });
    mount(backend);
    await openMenu();
    await act(async () => menuItem("Check for updates").click());
    await act(async () => button("Install and restart").click());
    expect(dialog()?.textContent).toContain("cannot update itself");
    await act(async () => button("Open the releases page").click());
    expect(backend.openReleases).toHaveBeenCalledTimes(1);
  });
});

describe("outside Tauri", () => {
  it("does nothing quietly: no check, no dialog, no notice", async () => {
    vi.useFakeTimers();
    try {
      const backend = fakeBackend({ supported: false, check: vi.fn(async () => found()) });
      mount(backend, async () => true, <p>editor</p>);
      await act(async () => void (await vi.advanceTimersByTimeAsync(2 * 24 * 60 * 60 * 1000)));
      expect(backend.check).not.toHaveBeenCalled();
      expect(dialog()).toBeNull();
      expect(document.querySelector(".update-notice")?.textContent).toBe("");
    } finally {
      vi.useRealTimers();
    }
  });
});
