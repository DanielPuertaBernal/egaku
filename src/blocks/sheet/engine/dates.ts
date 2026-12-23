/** Excel date serials (days since 1899-12-30) and a simple date format. */

import type { Locale } from "./types";

const EPOCH = Date.UTC(1899, 11, 30);
const DAY = 86_400_000;

/** Serial number of the local calendar day of `date`. */
export function dateToSerial(date: Date): number {
  return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - EPOCH) / DAY);
}

/** Calendar parts of a serial number (the fraction is ignored). `month` is 1-based. */
export function serialToDate(serial: number): { year: number; month: number; day: number } {
  const d = new Date(EPOCH + Math.floor(serial) * DAY);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** "MM/DD/YYYY" in English, "DD/MM/YYYY" in Spanish. */
export function formatDate(serial: number, locale: Locale): string {
  const { year, month, day } = serialToDate(serial);
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return locale === "es" ? `${p(day)}/${p(month)}/${p(year, 4)}` : `${p(month)}/${p(day)}/${p(year, 4)}`;
}
