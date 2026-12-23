// Light and dark appearance: a small store with a React hook.
import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";
export type ThemePreference = Theme | "system";

const STORAGE_KEY = "egaku.theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): Theme {
  if (preference !== "system") return preference;
  return systemPrefersDark ? "dark" : "light";
}

/** Sets the attribute the design tokens key on, and the native color scheme. */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches;
}

function readPreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
  } catch {
    // Storage can be unavailable; follow the system.
  }
  return "system";
}

interface State {
  preference: ThemePreference;
  theme: Theme;
}

let state: State = { preference: "system", theme: "light" };
const listeners = new Set<() => void>();
const windowThemeListeners = new Set<(preference: ThemePreference) => void>();

function publish(preference: ThemePreference) {
  state = { preference, theme: resolveTheme(preference, systemPrefersDark()) };
  if (typeof document !== "undefined") applyTheme(state.theme);
  windowThemeListeners.forEach((listener) => listener(preference));
  listeners.forEach((listener) => listener());
}

export function setThemePreference(preference: ThemePreference) {
  try {
    localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // Not persisted; the choice still applies to this session.
  }
  publish(preference);
}

export function getTheme(): State {
  return state;
}

/** Lets the app mirror the choice on the native window (title bar). */
export function onThemePreference(listener: (preference: ThemePreference) => void) {
  windowThemeListeners.add(listener);
  listener(state.preference);
  return () => windowThemeListeners.delete(listener);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = typeof window.matchMedia === "function" ? window.matchMedia(DARK_QUERY) : null;
  const onSystemChange = () => {
    if (state.preference === "system") publish("system");
  };
  media?.addEventListener("change", onSystemChange);
  return () => {
    listeners.delete(listener);
    media?.removeEventListener("change", onSystemChange);
  };
}

export function useTheme() {
  const current = useSyncExternalStore(subscribe, getTheme);
  return { ...current, setPreference: setThemePreference };
}

/** Applies the saved choice. Call once before the first render to avoid a flash. */
export function initTheme() {
  publish(readPreference());
}
