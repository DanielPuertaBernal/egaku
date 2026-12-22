import { describe, expect, it } from "vitest";

import { defaultFileName, ensureExtension } from "./files";

describe("ensureExtension", () => {
  it("adds a missing extension", () => {
    expect(ensureExtension("/home/a/notes", "pdf")).toBe("/home/a/notes.pdf");
  });

  it("keeps an existing extension, ignoring case", () => {
    expect(ensureExtension("/home/a/notes.PDF", "pdf")).toBe("/home/a/notes.PDF");
  });

  it("adds the extension after another one", () => {
    expect(ensureExtension("C:\\docs\\v1.2", "md")).toBe("C:\\docs\\v1.2.md");
  });
});

describe("defaultFileName", () => {
  it("uses the title and the extension", () => {
    expect(defaultFileName("My notes", "png")).toBe("My notes.png");
  });

  it("removes characters that file systems reject", () => {
    expect(defaultFileName('a/b:c*"d', "md")).toBe("a-b-c--d.md");
  });

  it("falls back for an empty title", () => {
    expect(defaultFileName("  ", "pdf")).toBe("Untitled.pdf");
  });
});
