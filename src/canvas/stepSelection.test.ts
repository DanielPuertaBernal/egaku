import { describe, expect, it } from "vitest";

import { stepSelection } from "./stepSelection";

const order = ["a", "b", "c"];

describe("stepSelection", () => {
  it("selects the first element on Tab with nothing selected", () => {
    expect(stepSelection(order, [], false)).toEqual(["a"]);
  });
  it("selects the last element on Shift+Tab with nothing selected", () => {
    expect(stepSelection(order, [], true)).toEqual(["c"]);
  });
  it("steps forward and backward through a single selection", () => {
    expect(stepSelection(order, ["a"], false)).toEqual(["b"]);
    expect(stepSelection(order, ["c"], true)).toEqual(["b"]);
  });
  it("returns null past either end so focus can leave the canvas", () => {
    expect(stepSelection(order, ["c"], false)).toBeNull();
    expect(stepSelection(order, ["a"], true)).toBeNull();
    expect(stepSelection([], [], false)).toBeNull();
  });
  it("steps from the last member of a multiple selection", () => {
    expect(stepSelection(order, ["a", "b"], false)).toEqual(["c"]);
  });
});
