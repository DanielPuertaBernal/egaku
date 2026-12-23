import { describe, expect, it } from "vitest";

import { evaluateSheet, parseInput } from "./index";
import { calc, err, sheet } from "./helpers.test-util";

describe("literal input", () => {
  it("parses numbers, booleans, empties and text", () => {
    expect(parseInput("12")).toBe(12);
    expect(parseInput("12.5")).toBe(12.5);
    expect(parseInput("12,5")).toBe(12.5);
    expect(parseInput("-3")).toBe(-3);
    expect(parseInput("50%")).toBe(0.5);
    expect(parseInput("TRUE")).toBe(true);
    expect(parseInput("falso")).toBe(false);
    expect(parseInput("")).toBeNull();
    expect(parseInput("hello")).toBe("hello");
    expect(parseInput("12abc")).toBe("12abc");
  });

  it("evaluates literal cells into values", () => {
    const m = evaluateSheet(sheet({ A1: "12", A2: "x", A3: "TRUE", A4: "" }));
    expect(m.get("A1")).toBe(12);
    expect(m.get("A2")).toBe("x");
    expect(m.get("A3")).toBe(true);
    expect(m.get("A4")).toBeNull();
  });
});

describe("operators", () => {
  it("applies Excel precedence", () => {
    expect(calc("=1+2*3")).toBe(7);
    expect(calc("=(1+2)*3")).toBe(9);
    expect(calc("=2^3^2")).toBe(64);
    expect(calc("=-2^2")).toBe(4);
    expect(calc("=2^-1")).toBe(0.5);
    expect(calc("=10-2-3")).toBe(5);
    expect(calc("=8/2/2")).toBe(2);
    expect(calc("=1+2&3")).toBe("33");
    expect(calc("=1+1=2")).toBe(true);
    expect(calc("=\"a\"&\"b\"=\"ab\"")).toBe(true);
  });

  it("supports unary minus, plus and percent", () => {
    expect(calc("=-A1", { A1: "4" })).toBe(-4);
    expect(calc("=+3")).toBe(3);
    expect(calc("=50%")).toBe(0.5);
    expect(calc("=200*10%")).toBe(20);
    expect(calc("=-50%")).toBe(-0.5);
  });

  it("compares numbers, text (case-insensitive) and booleans", () => {
    expect(calc("=2>1")).toBe(true);
    expect(calc("=2<=1")).toBe(false);
    expect(calc("=1<>2")).toBe(true);
    expect(calc("=\"abc\"=\"ABC\"")).toBe(true);
    expect(calc("=\"a\"<\"b\"")).toBe(true);
    expect(calc("=1<\"a\"")).toBe(true);
    expect(calc("=A1=0", {})).toBe(true);
    expect(calc("=A1=\"\"", {})).toBe(true);
  });

  it("concatenates with &", () => {
    expect(calc("=\"x\"&1.5")).toBe("x1.5");
    expect(calc("=A1&B1", { A1: "a", B1: "7" })).toBe("a7");
    expect(calc("=\"say \"\"hi\"\"\"")).toBe("say \"hi\"");
  });

  it("parses literals and keywords", () => {
    expect(calc("=TRUE")).toBe(true);
    expect(calc("=falso")).toBe(false);
    expect(calc("=VERDADERO")).toBe(true);
    expect(calc("=.5+1")).toBe(1.5);
    expect(calc("=  1 +  2 ")).toBe(3);
  });
});

describe("references", () => {
  it("reads cells, absolutes and empty cells as 0", () => {
    expect(calc("=A1+B1", { A1: "1", B1: "2" })).toBe(3);
    expect(calc("=$A$1*2", { A1: "5" })).toBe(10);
    expect(calc("=A1+1")).toBe(1);
    expect(calc("=a1", { A1: "7" })).toBe(7);
    expect(calc("=A1", {})).toBe(0);
  });

  it("follows chains of formulas in any order", () => {
    const m = evaluateSheet(sheet({ A1: "=B1+1", B1: "=C1+1", C1: "1" }));
    expect(m.get("A1")).toBe(3);
  });

  it("coerces numeric text in arithmetic and rejects other text", () => {
    expect(calc("=A1+1", { A1: "'x" })).toEqual(err("#VALUE!"));
    expect(calc("=\"3\"+1")).toBe(4);
    expect(calc("=\"3,5\"+1")).toBe(4.5);
    expect(calc("=TRUE+1")).toBe(2);
    expect(calc("=\"abc\"+1")).toEqual(err("#VALUE!"));
    expect(calc("=\"\"+1")).toEqual(err("#VALUE!"));
  });

  it("returns #REF! outside the sheet", () => {
    expect(calc("=Z99")).toEqual(err("#REF!"));
    expect(calc("=SUM(A1:A99)")).toEqual(err("#REF!"));
  });

  it("uses a range alone as #VALUE!", () => {
    expect(calc("=A1:A3")).toEqual(err("#VALUE!"));
  });
});

describe("errors", () => {
  it("reports the Excel error codes", () => {
    expect(calc("=1/0")).toEqual(err("#DIV/0!"));
    expect(calc("=NOPE(1)")).toEqual(err("#NAME?"));
    expect(calc("=foo")).toEqual(err("#NAME?"));
    expect(calc("=1+")).toEqual(err("#VALUE!"));
    expect(calc("=(1")).toEqual(err("#VALUE!"));
    expect(calc("=SQRT(-1)")).toEqual(err("#NUM!"));
    expect(calc("=VLOOKUP(9,A1:B2,2,FALSE)", { A1: "1", B1: "x" })).toEqual(err("#N/A"));
    expect(calc("=#REF!+1")).toEqual(err("#REF!"));
  });

  it("propagates errors through cells and functions", () => {
    const m = evaluateSheet(sheet({ A1: "=1/0", A2: "=A1+1", A3: "=SUM(A1:A2)", A4: "=\"x\"&A1" }));
    for (const a of ["A2", "A3", "A4"]) expect(m.get(a)).toEqual(err("#DIV/0!"));
  });

  it("detects cycles", () => {
    const m = evaluateSheet(sheet({ A1: "=B1", B1: "=A1", C1: "=C1+1", D1: "=A1+1", E1: "=SUM(E1:E2)" }));
    expect(m.get("A1")).toEqual(err("#CIRC!"));
    expect(m.get("B1")).toEqual(err("#CIRC!"));
    expect(m.get("C1")).toEqual(err("#CIRC!"));
    expect(m.get("D1")).toEqual(err("#CIRC!"));
    expect(m.get("E1")).toEqual(err("#CIRC!"));
  });

  it("does not evaluate the branch IF does not take", () => {
    const m = evaluateSheet(sheet({ A1: "=IF(TRUE,1,A1)" }));
    expect(m.get("A1")).toBe(1);
  });
});

const data = { A1: "1", A2: "2", A3: "3", A4: "x", A5: "", B1: "10", B2: "20", B3: "30" };

describe.each([
  // [english, spanish]
  ["SUM", "SUMA"],
])("math %s/%s", (en, es) => {
  it("sums ranges, scalars and ignores text and blanks in ranges", () => {
    for (const f of [en, es]) {
      expect(calc(`=${f}(A1:A5)`, data)).toBe(6);
      expect(calc(`=${f}(A1:A3;B1)`, data)).toBe(16);
      expect(calc(`=${f}(1,2,"3",TRUE)`)).toBe(7);
      expect(calc(`=${f}(1,"x")`)).toEqual(err("#VALUE!"));
    }
  });
});

describe("math and statistics", () => {
  it("AVERAGE / PROMEDIO ignores text and blanks", () => {
    expect(calc("=AVERAGE(A1:A5)", data)).toBe(2);
    expect(calc("=promedio(A1:A3,B1)", data)).toBe(4);
    expect(calc("=AVERAGE(A4:A5)", data)).toEqual(err("#DIV/0!"));
  });

  it("MIN and MAX", () => {
    expect(calc("=MIN(A1:A5;B1:B3)", data)).toBe(1);
    expect(calc("=MAX(A1:A5,B1:B3)", data)).toBe(30);
    expect(calc("=min(A4:A5)", data)).toBe(0);
    expect(calc("=MAX(B1:B3,100)", data)).toBe(100);
  });

  it("COUNT counts numbers and COUNTA non-empty cells", () => {
    expect(calc("=COUNT(A1:A5)", data)).toBe(3);
    expect(calc("=CONTAR(A1:B5)", data)).toBe(6);
    expect(calc("=COUNTA(A1:A5)", data)).toBe(4);
    expect(calc("=CONTARA(A1:A5)", data)).toBe(4);
    expect(calc("=COUNT(1,\"x\",TRUE,\"2\")")).toBe(3);
  });

  it("PRODUCT, MEDIAN", () => {
    expect(calc("=PRODUCT(A1:A3)", data)).toBe(6);
    expect(calc("=PRODUCTO(2,3,4)")).toBe(24);
    expect(calc("=MEDIAN(A1:A3)", data)).toBe(2);
    expect(calc("=MEDIANA(1,2,3,4)")).toBe(2.5);
    expect(calc("=MEDIAN(A4:A5)", data)).toEqual(err("#NUM!"));
  });

  it("ROUND family rounds half away from zero", () => {
    expect(calc("=ROUND(2.5,0)")).toBe(3);
    expect(calc("=ROUND(-2.5)")).toBe(-3);
    expect(calc("=ROUND(1.005,2)")).toBe(1.01);
    expect(calc("=REDONDEAR(1234.567;-2)")).toBe(1200);
    expect(calc("=ROUNDUP(1.21,1)")).toBe(1.3);
    expect(calc("=REDONDEAR.MAS(-1.21,1)")).toBe(-1.3);
    expect(calc("=ROUNDDOWN(1.29,1)")).toBe(1.2);
    expect(calc("=REDONDEAR.MENOS(-1.29,1)")).toBe(-1.2);
  });

  it("ABS, SQRT, POWER, MOD, INT", () => {
    expect(calc("=ABS(-3)")).toBe(3);
    expect(calc("=SQRT(9)")).toBe(3);
    expect(calc("=RAIZ(16)")).toBe(4);
    expect(calc("=POWER(2,10)")).toBe(1024);
    expect(calc("=POTENCIA(2;3)")).toBe(8);
    expect(calc("=MOD(7,3)")).toBe(1);
    expect(calc("=RESIDUO(-7,3)")).toBe(2);
    expect(calc("=MOD(1,0)")).toEqual(err("#DIV/0!"));
    expect(calc("=INT(-1.5)")).toBe(-2);
    expect(calc("=ENTERO(2.9)")).toBe(2);
    expect(calc("=POWER(0,-1)")).toEqual(err("#DIV/0!"));
  });
});

describe("logic", () => {
  it("IF / SI with optional else", () => {
    expect(calc("=IF(A1>1,\"big\",\"small\")", { A1: "2" })).toBe("big");
    expect(calc("=SI(A1>1;\"big\";\"small\")", { A1: "0" })).toBe("small");
    expect(calc("=IF(FALSE,1)")).toBe(false);
    expect(calc("=IF(\"x\",1,2)")).toEqual(err("#VALUE!"));
    expect(calc("=IF(0,1,2)")).toBe(2);
  });

  it("AND / OR / NOT and Spanish Y / O / NO", () => {
    expect(calc("=AND(TRUE,1,A1>0)", { A1: "1" })).toBe(true);
    expect(calc("=Y(TRUE;FALSE)")).toBe(false);
    expect(calc("=OR(FALSE,0)")).toBe(false);
    expect(calc("=O(FALSE;1)")).toBe(true);
    expect(calc("=NOT(TRUE)")).toBe(false);
    expect(calc("=NO(0)")).toBe(true);
    expect(calc("=AND(A1:A3)", data)).toBe(true);
  });

  it("IFERROR / SI.ERROR", () => {
    expect(calc("=IFERROR(1/0,\"none\")")).toBe("none");
    expect(calc("=SI.ERROR(5,\"none\")")).toBe(5);
    expect(calc("=iferror(NOPE(),0)")).toBe(0);
  });
});

describe("conditional functions", () => {
  const d = { A1: "1", A2: "5", A3: "10", A4: "apple", A5: "Apple", B1: "100", B2: "200", B3: "300", B4: "400", B5: "500" };

  it("SUMIF / SUMAR.SI", () => {
    expect(calc("=SUMIF(A1:A5,\">4\")", d)).toBe(15);
    expect(calc("=SUMIF(A1:A5,\">4\",B1:B5)", d)).toBe(500);
    expect(calc("=SUMAR.SI(A1:A5;\"apple\";B1:B5)", d)).toBe(900);
    expect(calc("=SUMIF(A1:A5,\"<>1\",B1:B5)", d)).toBe(1400);
    expect(calc("=SUMIF(A1:A5,5,B1:B5)", d)).toBe(200);
  });

  it("COUNTIF / CONTAR.SI", () => {
    expect(calc("=COUNTIF(A1:A5,\">=5\")", d)).toBe(2);
    expect(calc("=CONTAR.SI(A1:A5,\"APPLE\")", d)).toBe(2);
    expect(calc("=COUNTIF(A1:A5,\"<>0\")", d)).toBe(5);
    expect(calc("=COUNTIF(A1:A5,\"app*\")", d)).toBe(2);
    expect(calc("=COUNTIF(A1:A5,\"<5\")", d)).toBe(1);
    expect(calc("=COUNTIF(C1:C3,\"=\")", d)).toBe(3);
  });

  it("AVERAGEIF / PROMEDIO.SI", () => {
    expect(calc("=AVERAGEIF(A1:A5,\">1\",B1:B5)", d)).toBe(250);
    expect(calc("=PROMEDIO.SI(A1:A3;\">1\")", d)).toBe(7.5);
    expect(calc("=AVERAGEIF(A1:A3,\">99\")", d)).toEqual(err("#DIV/0!"));
  });
});

describe("lookup", () => {
  const t = { A1: "id", B1: "name", A2: "1", B2: "one", A3: "2", B3: "Two", A4: "Bob", B4: "7" };

  it("VLOOKUP / BUSCARV matches exactly", () => {
    expect(calc("=VLOOKUP(2,A2:B4,2,FALSE)", t)).toBe("Two");
    expect(calc("=BUSCARV(1;A2:B4;2;0)", t)).toBe("one");
    expect(calc("=VLOOKUP(\"bob\",A2:B4,2)", t)).toBe(7);
    expect(calc("=VLOOKUP(5,A2:B4,2,FALSE)", t)).toEqual(err("#N/A"));
    expect(calc("=VLOOKUP(1,A2:B4,3,FALSE)", t)).toEqual(err("#REF!"));
    expect(calc("=VLOOKUP(1,A2:B4,0,FALSE)", t)).toEqual(err("#VALUE!"));
  });
});

describe("text and dates", () => {
  it("CONCAT / CONCATENATE / CONCATENAR", () => {
    expect(calc("=CONCAT(\"a\",1,TRUE)")).toBe("a1TRUE");
    expect(calc("=CONCATENATE(A1,\"-\",B1)", { A1: "x", B1: "y" })).toBe("x-y");
    expect(calc("=CONCATENAR(\"a\";\"b\")")).toBe("ab");
    expect(calc("=CONCAT(A1:A2)", { A1: "p", A2: "q" })).toBe("pq");
  });

  it("LEN, UPPER, LOWER, TRIM and the Spanish names", () => {
    expect(calc("=LEN(\"hello\")")).toBe(5);
    expect(calc("=LARGO(12345)")).toBe(5);
    expect(calc("=UPPER(\"abc\")")).toBe("ABC");
    expect(calc("=MAYUSC(\"abc\")")).toBe("ABC");
    expect(calc("=LOWER(\"ABC\")")).toBe("abc");
    expect(calc("=MINUSC(\"ABC\")")).toBe("abc");
    expect(calc("=TRIM(\"  a   b  \")")).toBe("a b");
    expect(calc("=ESPACIOS(\" x \")")).toBe("x");
  });

  it("LEFT / RIGHT and Spanish names", () => {
    expect(calc("=LEFT(\"abcdef\",2)")).toBe("ab");
    expect(calc("=LEFT(\"abc\")")).toBe("a");
    expect(calc("=IZQUIERDA(\"abcdef\";3)")).toBe("abc");
    expect(calc("=RIGHT(\"abcdef\",2)")).toBe("ef");
    expect(calc("=DERECHA(\"abcdef\";9)")).toBe("abcdef");
    expect(calc("=LEFT(\"abc\",-1)")).toEqual(err("#VALUE!"));
  });

  it("TODAY / HOY returns an injectable date serial", () => {
    const today = () => new Date(2024, 0, 15);
    expect(calc("=TODAY()", {}, { today })).toBe(45306);
    expect(calc("=HOY()", {}, { today })).toBe(45306);
    expect(calc("=TODAY()+1", {}, { today })).toBe(45307);
    expect(typeof calc("=TODAY()")).toBe("number");
  });
});

describe("edge cases", () => {
  it("treats a single text reference like a range in SUM and mixes separators", () => {
    expect(calc("=SUM(A1)", { A1: "x" })).toBe(0);
    expect(calc("=SUM(A1,B1;2)", { A1: "1", B1: "2" })).toBe(5);
    expect(calc("=IF(SUM(A1:A2)>2;MAX(A1,A2);0)", { A1: "1", A2: "2" })).toBe(2);
  });

  it("ignores cells outside the grid and wrong argument counts", () => {
    const m = evaluateSheet(sheet({ A1: "1", Z99: "5" }, 5, 5));
    expect([...m.keys()]).toEqual(["A1"]);
    expect(calc("=ROUND(1,2,3)")).toEqual(err("#VALUE!"));
    expect(calc("=SUM()")).toEqual(err("#VALUE!"));
  });

  it("overflow gives #NUM!", () => {
    expect(calc("=10^400")).toEqual(err("#NUM!"));
  });
});
