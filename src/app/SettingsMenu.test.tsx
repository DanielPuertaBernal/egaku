// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getI18n, setLanguagePreference } from "../i18n";
import { getTheme, setThemePreference } from "../theme/theme";
import { SettingsMenu } from "./SettingsMenu";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  setLanguagePreference("en");
  setThemePreference("light");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<SettingsMenu />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
});

const trigger = () => host.querySelector<HTMLButtonElement>("button[aria-haspopup=menu]")!;
const item = (name: string) =>
  Array.from(host.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]")).find((b) => b.textContent === name)!;

describe("SettingsMenu", () => {
  it("switches the language, translates itself and remembers the choice", () => {
    act(() => trigger().click());
    act(() => item("Español").click());
    expect(getI18n().locale).toBe("es");
    expect(document.documentElement.lang).toBe("es");
    expect(localStorage.getItem("egaku.language")).toBe("es");
    expect(trigger().textContent).toBe("Ajustes");
    expect(document.activeElement).toBe(trigger());
  });

  it("switches to the dark appearance and marks the current choice", () => {
    act(() => trigger().click());
    act(() => item("Dark").click());
    expect(getTheme().theme).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("egaku.theme")).toBe("dark");
    act(() => trigger().click());
    expect(item("Dark").getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(item("English"));
  });
});
