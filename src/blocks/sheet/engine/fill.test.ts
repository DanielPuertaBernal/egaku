import { describe, expect, it } from "vitest";

import { fillSeries } from "./index";

describe("fillSeries numbers", () => {
  it("continues arithmetic progressions", () => {
    expect(fillSeries(["1", "2", "3"], 3, "down")).toEqual(["4", "5", "6"]);
    expect(fillSeries(["10", "20"], 2, "right")).toEqual(["30", "40"]);
    expect(fillSeries(["5", "3"], 3, "down")).toEqual(["1", "-1", "-3"]);
    expect(fillSeries(["0.5", "1"], 2, "down")).toEqual(["1.5", "2"]);
  });

  it("copies a single number", () => {
    expect(fillSeries(["7"], 3, "down")).toEqual(["7", "7", "7"]);
  });

  it("goes backward for up and left", () => {
    expect(fillSeries(["1", "2", "3"], 3, "up")).toEqual(["0", "-1", "-2"]);
    expect(fillSeries(["5", "10"], 2, "left")).toEqual(["0", "-5"]);
  });
});

describe("fillSeries text", () => {
  it("increments trailing numbers", () => {
    expect(fillSeries(["Item 1"], 2, "down")).toEqual(["Item 2", "Item 3"]);
    expect(fillSeries(["Item 1", "Item 2"], 2, "down")).toEqual(["Item 3", "Item 4"]);
    expect(fillSeries(["Q2"], 2, "up")).toEqual(["Q1", "Q0"]);
    expect(fillSeries(["Row 009"], 2, "down")).toEqual(["Row 010", "Row 011"]);
    expect(fillSeries(["Item 2", "Item 4"], 1, "right")).toEqual(["Item 6"]);
  });

  it("repeats text without a trailing number", () => {
    expect(fillSeries(["hello"], 2, "down")).toEqual(["hello", "hello"]);
    expect(fillSeries(["a", "b"], 5, "down")).toEqual(["a", "b", "a", "b", "a"]);
    expect(fillSeries(["Item 1", "Other 2"], 3, "down")).toEqual(["Item 1", "Other 2", "Item 1"]);
  });
});

describe("fillSeries month and weekday names", () => {
  it("continues English and Spanish months, keeping case style", () => {
    expect(fillSeries(["January"], 2, "down")).toEqual(["February", "March"]);
    expect(fillSeries(["Nov"], 3, "down")).toEqual(["Dec", "Jan", "Feb"]);
    expect(fillSeries(["enero"], 2, "down")).toEqual(["febrero", "marzo"]);
    expect(fillSeries(["Ene"], 2, "down")).toEqual(["Feb", "Mar"]);
    expect(fillSeries(["DICIEMBRE"], 2, "down")).toEqual(["ENERO", "FEBRERO"]);
    expect(fillSeries(["Jan", "Mar"], 2, "down")).toEqual(["May", "Jul"]);
    expect(fillSeries(["Mar"], 2, "up")).toEqual(["Feb", "Jan"]);
  });

  it("continues weekdays", () => {
    expect(fillSeries(["Monday"], 3, "down")).toEqual(["Tuesday", "Wednesday", "Thursday"]);
    expect(fillSeries(["sat"], 2, "right")).toEqual(["sun", "mon"]);
    expect(fillSeries(["lunes"], 2, "down")).toEqual(["martes", "miércoles"]);
    expect(fillSeries(["Sáb"], 2, "down")).toEqual(["Dom", "Lun"]);
    expect(fillSeries(["Monday"], 2, "up")).toEqual(["Sunday", "Saturday"]);
  });
});

describe("fillSeries formulas", () => {
  it("shifts relative references by the offset", () => {
    expect(fillSeries(["=A1+B1"], 2, "down")).toEqual(["=A2+B2", "=A3+B3"]);
    expect(fillSeries(["=A1*$B$1"], 2, "right")).toEqual(["=B1*$B$1", "=C1*$B$1"]);
    expect(fillSeries(["=A5"], 2, "up")).toEqual(["=A4", "=A3"]);
    expect(fillSeries(["=C1"], 1, "left")).toEqual(["=B1"]);
  });

  it("repeats a multi-cell formula pattern with the full block offset", () => {
    expect(fillSeries(["=A1", "=A2"], 3, "down")).toEqual(["=A3", "=A4", "=A5"]);
    expect(fillSeries(["1", "=A1"], 2, "down")).toEqual(["1", "=A3"]);
  });
});

describe("fillSeries edge cases", () => {
  it("returns nothing for empty requests", () => {
    expect(fillSeries([], 3, "down")).toEqual([]);
    expect(fillSeries(["1"], 0, "down")).toEqual([]);
  });

  it("repeats mixed or empty sources", () => {
    expect(fillSeries(["", ""], 3, "down")).toEqual(["", "", ""]);
    expect(fillSeries(["1", "x"], 3, "down")).toEqual(["1", "x", "1"]);
  });
});

describe("fillSeries uneven numbers", () => {
  it("fits a line through uneven values like Excel", () => {
    expect(fillSeries(["1", "2", "6"], 1, "down")).toEqual(["8"]);
  });
});
