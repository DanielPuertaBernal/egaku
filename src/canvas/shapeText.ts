// Translated names of shapes and libraries. The registry in shapes.ts keeps the
// English text (it is also what search falls back to); the stored keys never change.
import type { T } from "../i18n";
import type { LibraryId, ShapeTexts } from "./shapes";

type MessageKey = Parameters<T>[0];

const suffix = (key: string) => key.replace(/\./g, "_");

/** Texts in the translator's language; any missing entry falls back to the English registry. */
export function shapeText(t: T): ShapeTexts {
  const pick = (key: string, fallback: string) => (t.has(key) ? t(key as MessageKey) : fallback);
  return {
    label: (def) => pick(`shapes.shape_${suffix(def.key)}`, def.label),
    description: (def) => pick(`shapes.shapeHint_${suffix(def.key)}`, def.description),
    library: (id: LibraryId) => pick(`shapes.library_${id}`, id),
  };
}
