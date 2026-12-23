import { describe, expect, it } from "vitest";

import { columnToName, formatRange, parseAddress, parseRange, toAddress } from "./index";

describe("addresses", () => {
  it("parses A1 style addresses 0-based", () => {
    expect(parseAddress("A1")).toEqual({ col: 0, row: 0, absCol: false, absRow: false });
    expect(parseAddress("B3")).toMatchObject({ col: 1, row: 2 });
    expect(parseAddress("Z1")).toMatchObject({ col: 25 });
    expect(parseAddress("AA10")).toMatchObject({ col: 26, row: 9 });
    expect(parseAddress("ab2")).toMatchObject({ col: 27, row: 1 });
  });

  it("reads absolute markers", () => {
    expect(parseAddress("$B$3")).toEqual({ col: 1, row: 2, absCol: true, absRow: true });
    expect(parseAddress("$B3")).toMatchObject({ absCol: true, absRow: false });
    expect(parseAddress("B$3")).toMatchObject({ absCol: false, absRow: true });
  });

  it("rejects invalid addresses", () => {
    expect(parseAddress("")).toBeNull();
    expect(parseAddress("1A")).toBeNull();
    expect(parseAddress("A0")).toBeNull();
    expect(parseAddress("A")).toBeNull();
    expect(parseAddress("A1B")).toBeNull();
  });

  it("formats addresses", () => {
    expect(toAddress(0, 0)).toBe("A1");
    expect(toAddress(25, 9)).toBe("Z10");
    expect(toAddress(26, 0)).toBe("AA1");
    expect(toAddress(701, 0)).toBe("ZZ1");
    expect(toAddress(702, 0)).toBe("AAA1");
    expect(toAddress(1, 2, { col: true, row: true })).toBe("$B$3");
    expect(toAddress(1, 2, { row: true })).toBe("B$3");
    expect(columnToName(27)).toBe("AB");
  });

  it("parses and normalizes ranges", () => {
    expect(parseRange("A1:C5")).toEqual({ col1: 0, row1: 0, col2: 2, row2: 4 });
    expect(parseRange("C5:A1")).toEqual({ col1: 0, row1: 0, col2: 2, row2: 4 });
    expect(parseRange("$A$1:$B$2")).toEqual({ col1: 0, row1: 0, col2: 1, row2: 1 });
    expect(parseRange("B2")).toEqual({ col1: 1, row1: 1, col2: 1, row2: 1 });
    expect(parseRange("A1:")).toBeNull();
    expect(parseRange("nope")).toBeNull();
  });

  it("formats ranges", () => {
    expect(formatRange({ col1: 0, row1: 0, col2: 2, row2: 4 })).toBe("A1:C5");
    expect(formatRange({ col1: 1, row1: 1, col2: 1, row2: 1 })).toBe("B2");
  });
});
