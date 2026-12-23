import { describe, expect, it } from "vitest";

import { createTranslator, defineMessages, interpolate, resolveLocale } from "./core";

describe("resolveLocale", () => {
  it("uses an explicit choice as is", () => {
    expect(resolveLocale("es", ["en-US"])).toBe("es");
    expect(resolveLocale("en", ["es-CO"])).toBe("en");
  });

  it("follows the first supported system language, else English", () => {
    expect(resolveLocale("system", ["es-CO", "en-US"])).toBe("es");
    expect(resolveLocale("system", ["fr-FR", "es_ES"])).toBe("es");
    expect(resolveLocale("system", ["en-GB"])).toBe("en");
    expect(resolveLocale("system", ["de-DE"])).toBe("en");
    expect(resolveLocale("system", [])).toBe("en");
  });
});

describe("interpolate", () => {
  it("fills named placeholders and formats numbers for the locale", () => {
    expect(interpolate("Saved {name}", { name: "plan" }, "en")).toBe("Saved plan");
    expect(interpolate("{count} rows", { count: 1234.5 }, "es")).toBe("1234,5 rows");
    expect(interpolate("{count} rows", { count: 1234.5 }, "en")).toBe("1,234.5 rows");
  });

  it("leaves unknown placeholders visible", () => {
    expect(interpolate("Hi {who}", {}, "en")).toBe("Hi {who}");
  });
});

describe("createTranslator", () => {
  const catalog = {
    app: defineMessages({ en: { save: "Save", hello: "Hello {name}" }, es: { save: "Guardar", hello: "Hola {name}" } }),
    canvas: defineMessages({ en: { done: "Done" }, es: { done: "Listo" } }),
  };

  it("looks keys up by namespace in the chosen locale", () => {
    const t = createTranslator(catalog, "es");
    expect(t("app.save")).toBe("Guardar");
    expect(t("app.hello", { name: "Ana" })).toBe("Hola Ana");
    expect(t("canvas.done")).toBe("Listo");
    expect(createTranslator(catalog, "en")("canvas.done")).toBe("Done");
  });

  it("knows whether a key exists", () => {
    const t = createTranslator(catalog, "en");
    expect(t.has("app.save")).toBe(true);
    expect(t.has("app.missing")).toBe(false);
  });
});
