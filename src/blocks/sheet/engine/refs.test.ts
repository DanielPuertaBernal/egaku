import { describe, expect, it } from "vitest";

import { adjustReferences, applyStructureChange, shiftFormula } from "./index";
import { sheet } from "./helpers.test-util";

describe("shiftFormula", () => {
  it("shifts relative references and ranges", () => {
    expect(shiftFormula("=A1+B2", 1, 0)).toBe("=A2+B3");
    expect(shiftFormula("=A1+B2", 0, 2)).toBe("=C1+D2");
    expect(shiftFormula("=SUM(A1:B3)", 2, 1)).toBe("=SUM(B3:C5)");
  });

  it("keeps absolute parts", () => {
    expect(shiftFormula("=$A$1+A1", 3, 3)).toBe("=$A$1+D4");
    expect(shiftFormula("=$A1+A$1", 2, 2)).toBe("=$A3+C$1");
  });

  it("leaves text, numbers and function names alone", () => {
    expect(shiftFormula("=IF(A1>0,\"A1\",LOG10(5))", 1, 0)).toBe("=IF(A2>0,\"A1\",LOG10(5))");
    expect(shiftFormula("plain A1", 1, 1)).toBe("plain A1");
  });

  it("turns references shifted off the sheet into #REF!", () => {
    expect(shiftFormula("=A1+B2", -1, 0)).toBe("=#REF!+B1");
    expect(shiftFormula("=B1", 0, -2)).toBe("=#REF!");
    expect(shiftFormula("=SUM(A1:B2)", -1, 0)).toBe("=SUM(#REF!)");
    expect(shiftFormula("=$A$1", -5, -5)).toBe("=$A$1");
  });
});

describe("adjustReferences", () => {
  it("moves references on row insert", () => {
    const c = { axis: "row", index: 2, delta: 1 } as const;
    expect(adjustReferences("=A1+A3+$A$4", c)).toBe("=A1+A4+$A$5");
  });

  it("moves references on column insert", () => {
    const c = { axis: "column", index: 1, delta: 2 } as const;
    expect(adjustReferences("=A1+B1+$C$2", c)).toBe("=A1+D1+$E$2");
  });

  it("grows ranges when inserting inside them", () => {
    expect(adjustReferences("=SUM(A1:A5)", { axis: "row", index: 2, delta: 1 })).toBe("=SUM(A1:A6)");
    expect(adjustReferences("=SUM(A3:A5)", { axis: "row", index: 0, delta: 2 })).toBe("=SUM(A5:A7)");
    expect(adjustReferences("=SUM(A1:A5)", { axis: "row", index: 5, delta: 1 })).toBe("=SUM(A1:A5)");
  });

  it("turns references to deleted cells into #REF! and shifts the rest up", () => {
    const c = { axis: "row", index: 1, delta: -1 } as const;
    expect(adjustReferences("=A1+A2+A3", c)).toBe("=A1+#REF!+A2");
    expect(adjustReferences("=B1+B2", { axis: "column", index: 0, delta: -1 })).toBe("=A1+A2");
    expect(adjustReferences("=A1+B1", { axis: "column", index: 0, delta: -1 })).toBe("=#REF!+A1");
  });

  it("shrinks ranges on delete and #REF!s fully deleted ones", () => {
    expect(adjustReferences("=SUM(A1:A5)", { axis: "row", index: 2, delta: -2 })).toBe("=SUM(A1:A3)");
    expect(adjustReferences("=SUM(A1:A5)", { axis: "row", index: 0, delta: -1 })).toBe("=SUM(A1:A4)");
    expect(adjustReferences("=SUM(A1:A5)", { axis: "row", index: 4, delta: -1 })).toBe("=SUM(A1:A4)");
    expect(adjustReferences("=SUM(A3:A4)", { axis: "row", index: 2, delta: -2 })).toBe("=SUM(#REF!)");
    expect(adjustReferences("=SUM(A4:A8)", { axis: "row", index: 1, delta: -4 })).toBe("=SUM(A2:A4)");
  });

  it("ignores other axes, strings and non-formulas", () => {
    expect(adjustReferences("=A1+B2", { axis: "column", index: 5, delta: 1 })).toBe("=A1+B2");
    expect(adjustReferences("=\"A3\"&A3", { axis: "row", index: 0, delta: 1 })).toBe("=\"A3\"&A4");
    expect(adjustReferences("A3", { axis: "row", index: 0, delta: 1 })).toBe("A3");
  });
});

describe("applyStructureChange", () => {
  it("moves cells, adjusts formulas and updates the grid size on insert", () => {
    const attrs = sheet({ A1: "1", A2: "2", A3: "=A1+A2" }, 5, 3);
    const out = applyStructureChange(attrs, { axis: "row", index: 1, delta: 1 });
    expect(out.rows).toBe(6);
    expect(out.cells["A1"].v).toBe("1");
    expect(out.cells["A2"]).toBeUndefined();
    expect(out.cells["A3"].v).toBe("2");
    expect(out.cells["A4"].v).toBe("=A1+A3");
  });

  it("drops deleted cells and removes column widths on delete", () => {
    const attrs = { ...sheet({ A1: "1", B1: "2", C1: "=A1+B1" }, 2, 3), colWidths: [10, 20, 30] };
    const out = applyStructureChange(attrs, { axis: "column", index: 1, delta: -1 });
    expect(out.columns).toBe(2);
    expect(out.cells["B1"].v).toBe("=A1+#REF!");
    expect(out.cells["C1"]).toBeUndefined();
    expect(out.colWidths).toEqual([10, 30]);
  });
});
