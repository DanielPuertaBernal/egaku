import { describe, expect, it } from "vitest";

import { addColumn, addRow, removeColumn, removeRow, setCell, setHeader } from "./table";

const table = {
  columns: ["Month", "Sales", "Costs"],
  rows: [
    ["Jan", 1, 2],
    ["Feb", 3, 4],
  ],
};

describe("table edits", () => {
  it("adds an empty row", () => {
    expect(addRow(table).rows[2]).toEqual([null, null, null]);
    expect(table.rows).toHaveLength(2);
  });

  it("adds a column with a default name and empty cells", () => {
    const out = addColumn(table);
    expect(out.columns).toEqual(["Month", "Sales", "Costs", "Series 3"]);
    expect(out.rows.map((r) => r[3])).toEqual([null, null]);
  });

  it("removes a row", () => {
    expect(removeRow(table, 0).rows).toEqual([["Feb", 3, 4]]);
  });

  it("keeps at least one row", () => {
    expect(removeRow({ columns: ["a", "b"], rows: [["x", 1]] }, 0).rows).toHaveLength(1);
  });

  it("removes a series column", () => {
    const out = removeColumn(table, 1);
    expect(out.columns).toEqual(["Month", "Costs"]);
    expect(out.rows).toEqual([
      ["Jan", 2],
      ["Feb", 4],
    ]);
  });

  it("keeps the category column and at least one series", () => {
    expect(removeColumn(table, 0)).toBe(table);
    const small = { columns: ["a", "b"], rows: [["x", 1]] };
    expect(removeColumn(small, 1)).toBe(small);
  });

  it("sets a cell from text", () => {
    expect(setCell(table, 0, 1, "1,5").rows[0]).toEqual(["Jan", 1.5, 2]);
    expect(setCell(table, 1, 0, "Mar").rows[1][0]).toBe("Mar");
    expect(setCell(table, 1, 2, "").rows[1][2]).toBeNull();
  });

  it("sets a header", () => {
    expect(setHeader(table, 2, "Spend").columns).toEqual(["Month", "Sales", "Spend"]);
  });
});
