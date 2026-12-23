// The app's language: a small store with a React hook and a plain getter for
// code outside React (exports, node views, error handlers).
import { useSyncExternalStore } from "react";

import { createTranslator, resolveLocale, type Locale, type LocalePreference, type Translator } from "./core";
import { catalog, type AppCatalog } from "./messages";

export type { Locale, LocalePreference } from "./core";
export { describeError } from "./errors";

export type T = Translator<AppCatalog>;

const STORAGE_KEY = "egaku.language";

function systemLanguages(): readonly string[] {
  return typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language];
}

function readPreference(): LocalePreference {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "es" || saved === "system") return saved;
  } catch {
    // Storage can be unavailable; fall back to the system language.
  }
  return "system";
}

interface State {
  preference: LocalePreference;
  locale: Locale;
  t: T;
}

function build(preference: LocalePreference): State {
  const locale = resolveLocale(preference, systemLanguages());
  return { preference, locale, t: createTranslator(catalog, locale) };
}

let state = build(readPreference());
const listeners = new Set<() => void>();

function publish(next: State) {
  state = next;
  if (typeof document !== "undefined") document.documentElement.lang = next.locale;
  listeners.forEach((listener) => listener());
}

export function setLanguagePreference(preference: LocalePreference) {
  try {
    localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // Not persisted; the choice still applies to this session.
  }
  publish(build(preference));
}

/** Current language for code outside React. */
export function getI18n(): State {
  return state;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onSystemChange = () => {
    if (state.preference === "system") publish(build("system"));
  };
  window.addEventListener("languagechange", onSystemChange);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("languagechange", onSystemChange);
  };
}

export function useI18n() {
  const current = useSyncExternalStore(subscribe, getI18n);
  return { ...current, setPreference: setLanguagePreference };
}

if (typeof document !== "undefined") document.documentElement.lang = state.locale;
