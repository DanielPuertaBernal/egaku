import { describe, expect, it } from "vitest";

import { dateToSerial, formatDate, formatValue, serialToDate } from "./index";

describe("formatValue", () => {
  it("shows errors, booleans, blanks and text", () => {
    expect(formatValue({ error: "#DIV/0!" }, "number", "en")).toBe("#DIV/0!");
    expect(formatValue(true, "general", "en")).toBe("TRUE");
    expect(formatValue(false, "general", "es")).toBe("FALSO");
    expect(formatValue(true, "general", "es")).toBe("VERDADERO");
    expect(formatValue(null, "currency", "en")).toBe("");
    expect(formatValue("abc", "percent", "en")).toBe("abc");
  });

  it("formats general numbers without noise", () => {
    expect(formatValue(1234.5, "general", "en")).toBe("1234.5");
    expect(formatValue(1234.5, "general", "es")).toBe("1234,5");
    expect(formatValue(0.1 + 0.2, "general", "en")).toBe("0.3");
    expect(formatValue(-7, undefined, "en")).toBe("-7");
    expect(formatValue(1e15, "general", "en")).toBe("1000000000000000");
  });

  it("formats number, integer, percent and currency in English", () => {
    expect(formatValue(1234.5, "number", "en")).toBe("1,234.50");
    expect(formatValue(1234.5, "integer", "en")).toBe("1,235");
    expect(formatValue(0.256, "percent", "en")).toBe("25.60%");
    expect(formatValue(1234.5, "currency", "en")).toBe("$1,234.50");
    expect(formatValue(-5, "currency", "en")).toBe("-$5.00");
    expect(formatValue(1.005, "number", "en")).toBe("1.01");
  });

  it("formats with decimal comma and dot thousands in Spanish", () => {
    expect(formatValue(1234.5, "number", "es")).toBe("1.234,50");
    expect(formatValue(1234567.891, "number", "es")).toBe("1.234.567,89");
    expect(formatValue(1234.5, "integer", "es")).toBe("1.235");
    expect(formatValue(0.256, "percent", "es")).toBe("25,60%");
    expect(formatValue(1234.5, "currency", "es")).toBe("$1.234,50");
    expect(formatValue(999, "number", "es")).toBe("999,00");
  });

  it("formats dates", () => {
    expect(dateToSerial(new Date(2024, 0, 15))).toBe(45306);
    expect(serialToDate(45306)).toEqual({ year: 2024, month: 1, day: 15 });
    expect(formatDate(45306, "en")).toBe("01/15/2024");
    expect(formatDate(45306, "es")).toBe("15/01/2024");
    expect(formatValue(45306, "date", "es")).toBe("15/01/2024");
  });
});
