/** Display formatting of computed values. */

import { formatDate } from "./dates";
import { isError, type CellFormat, type Locale, type Value } from "./types";
import { roundTo } from "./values";

const plain = new Intl.NumberFormat("en-US", { maximumFractionDigits: 10, useGrouping: false });

function fixedDigits(abs: number, decimals: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: false,
  }).format(abs);
}

/** Localizes "1234.50": decimal comma and "." thousands in Spanish, "." and "," in English. */
function localize(digits: string, locale: Locale, group: boolean): string {
  const [int, frac] = digits.split(".");
  const thousands = locale === "es" ? "." : ",";
  const grouped = group ? int.replace(/\B(?=(\d{3})+(?!\d))/g, thousands) : int;
  return frac === undefined ? grouped : grouped + (locale === "es" ? "," : ".") + frac;
}

function fixed(n: number, decimals: number, locale: Locale, group: boolean): string {
  const r = roundTo(n, decimals, "round");
  return (r < 0 ? "-" : "") + localize(fixedDigits(Math.abs(r), decimals), locale, group);
}

/**
 * Text shown for a value. Errors show their code; booleans show TRUE/FALSE (VERDADERO/FALSO in Spanish);
 * non-numbers ignore the number format. Currency uses a "$" prefix.
 */
export function formatValue(value: Value, format: CellFormat | undefined, locale: Locale): string {
  if (value === null) return "";
  if (isError(value)) return value.error;
  if (typeof value === "boolean") return locale === "es" ? (value ? "VERDADERO" : "FALSO") : value ? "TRUE" : "FALSE";
  if (typeof value === "string") return value;
  switch (format) {
    case "number":
      return fixed(value, 2, locale, true);
    case "integer":
      return fixed(value, 0, locale, true);
    case "percent":
      return fixed(value * 100, 2, locale, true) + "%";
    case "currency": {
      const s = fixed(value, 2, locale, true);
      return s.startsWith("-") ? `-$${s.slice(1)}` : `$${s}`;
    }
    case "date":
      return formatDate(value, locale);
    default: {
      const s = plain.format(Number(value.toPrecision(12)));
      return locale === "es" ? s.replace(".", ",") : s;
    }
  }
}
