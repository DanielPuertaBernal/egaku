import { describe, expect, it } from "vitest";

import { describeError } from "./errors";
import { createTranslator } from "./core";
import { catalog } from "./messages";

describe("describeError", () => {
  const es = createTranslator(catalog, "es");
  const en = createTranslator(catalog, "en");

  it("translates coded errors from the Rust core with their parameters", () => {
    const error = { code: "too_large", message: "document.json is too large", params: { entry: "document.json" } };
    expect(describeError(error, en)).toContain("document.json");
    expect(describeError(error, es)).toContain("document.json");
    expect(describeError(error, es)).not.toBe(describeError(error, en));
  });

  it("falls back to the English message for unknown codes and to text for anything else", () => {
    expect(describeError({ code: "brand_new", message: "Something new" }, es)).toBe("Something new");
    expect(describeError(new Error("boom"), es)).toBe("boom");
    expect(describeError("plain", es)).toBe("plain");
  });
});
