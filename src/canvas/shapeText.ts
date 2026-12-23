// Translated names of shapes and libraries. The registry in shapes.ts keeps the
// English text (it is also what search falls back to); the stored keys never change.
import type { T } from "../i18n";
import type { LibraryId, ShapeTexts } from "./shapes";

type CanvasKey = Parameters<T>[0];

const suffix = (key: string) => key.replace(/\./g, "_");

const LIBRARY_KEYS: Record<LibraryId, CanvasKey> = {
  basic: "canvas.libraryBasic",
  flow: "canvas.libraryFlow",
  uml: "canvas.libraryUml",
  infra: "canvas.libraryInfra",
};

/** Texts in the translator's language; any missing entry falls back to the English registry. */
export function shapeText(t: T): ShapeTexts {
  const pick = (key: string, fallback: string) => (t.has(key) ? t(key as CanvasKey) : fallback);
  return {
    label: (def) => pick(`canvas.shape_${suffix(def.key)}`, def.label),
    description: (def) => pick(`canvas.shapeHint_${suffix(def.key)}`, def.description),
    library: (id) => t(LIBRARY_KEYS[id]),
  };
}
