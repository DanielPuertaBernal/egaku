import { describe, expect, it } from "vitest";

import { displayName, fileStem, withExtension } from "./paths";

describe("fileStem", () => {
  it("strips folders and the extension on Unix and Windows paths", () => {
    expect(fileStem("/home/me/notes/Q3 report.egaku")).toBe("Q3 report");
    expect(fileStem("C:\\Users\\me\\Q3 report.egaku")).toBe("Q3 report");
  });

  it("keeps names without an extension or starting with a dot", () => {
    expect(fileStem("/tmp/notes")).toBe("notes");
    expect(fileStem("/tmp/.hidden")).toBe(".hidden");
  });
});

describe("displayName", () => {
  it("prefers the file name, then the title, then Untitled", () => {
    expect(displayName("/a/plan.egaku", "Something else")).toBe("plan");
    expect(displayName(null, "Draft")).toBe("Draft");
    expect(displayName(null, "")).toBe("Untitled");
  });
});

describe("withExtension", () => {
  it("adds the extension only when missing, ignoring case", () => {
    expect(withExtension("/a/plan", "egaku")).toBe("/a/plan.egaku");
    expect(withExtension("/a/plan.EGAKU", "egaku")).toBe("/a/plan.EGAKU");
  });
});
