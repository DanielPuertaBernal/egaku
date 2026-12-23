/** Autofill: continues a series from the selected cells. */

import { shiftFormula } from "./refs";
import type { FillDirection } from "./types";
import { numberToText, parseNumberText } from "./values";

const clean = (n: number) => numberToText(Number(n.toPrecision(12)));

/** Next `count` numbers after `nums`: arithmetic when evenly spaced, else a least-squares line like Excel. */
function projectNumbers(nums: number[], count: number): number[] {
  const n = nums.length;
  if (n === 1) return Array.from({ length: count }, () => nums[0]);
  const step = nums[1] - nums[0];
  const uniform = nums.every((x, i) => i === 0 || Math.abs(x - nums[i - 1] - step) < 1e-9 * Math.max(1, Math.abs(step)));
  if (uniform) return Array.from({ length: count }, (_, k) => nums[n - 1] + step * (k + 1));
  const mx = (n - 1) / 2;
  const my = nums.reduce((s, y) => s + y, 0) / n;
  let sxy = 0;
  let sxx = 0;
  nums.forEach((y, x) => {
    sxy += (x - mx) * (y - my);
    sxx += (x - mx) ** 2;
  });
  const slope = sxy / sxx;
  return Array.from({ length: count }, (_, k) => my + slope * (n + k - mx));
}

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

const NAME_LISTS: string[][] = [
  ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"],
  ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
  ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
  ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"],
  ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
  ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"],
  ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"],
];

function applyCase(name: string, like: string): string {
  if (like.length > 1 && like === like.toUpperCase()) return name.toUpperCase();
  if (like === like.toLowerCase()) return name;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Continues month or weekday names. Returns null when the sources are not all in one list with an even step. */
function fillNames(src: string[], count: number, back: boolean): string[] | null {
  for (const list of NAME_LISTS) {
    const norm = list.map(strip);
    const idx = src.map((s) => norm.indexOf(strip(s.trim().toLowerCase())));
    if (idx.some((i) => i < 0)) continue;
    const size = list.length;
    const mod = (x: number) => ((x % size) + size) % size;
    const step = src.length > 1 ? mod(idx[1] - idx[0]) : back ? size - 1 : 1;
    if (src.length > 1 && !idx.every((x, i) => i === 0 || mod(x - idx[i - 1]) === step)) return null;
    const last = src[src.length - 1].trim();
    const lastIdx = idx[idx.length - 1];
    const unaccented = strip(list[lastIdx]) !== list[lastIdx] && last.toLowerCase() === norm[lastIdx];
    return Array.from({ length: count }, (_, k) => {
      const name = list[mod(lastIdx + step * (k + 1))];
      return applyCase(unaccented ? strip(name) : name, last);
    });
  }
  return null;
}

/** Continues text ending in a number: "Item 1", "Item 2" → "Item 3". */
function fillTextNumber(src: string[], count: number, back: boolean): string[] | null {
  const parts = src.map((s) => /^([\s\S]*?)(\d+)$/.exec(s));
  if (parts.some((p) => !p || p[1] === "")) return null;
  const prefix = parts[0]![1];
  if (parts.some((p) => p![1] !== prefix)) return null;
  const nums = parts.map((p) => Number(p![2]));
  const lastDigits = parts[parts.length - 1]![2];
  const next = nums.length === 1 ? Array.from({ length: count }, (_, k) => nums[0] + (back ? -1 : 1) * (k + 1)) : projectNumbers(nums, count);
  const pad = lastDigits.length > 1 && lastDigits.startsWith("0") ? lastDigits.length : 0;
  return next.map((n) => {
    const r = Math.round(n);
    return prefix + (r < 0 ? String(r) : String(r).padStart(pad, "0"));
  });
}

/**
 * Values for the `count` cells that follow a selection when its fill handle is dragged.
 * `sources` are the raw inputs of the selected cells in sheet order (top to bottom or left to right);
 * the result starts at the cell next to the selection and moves away from it.
 *
 * Rules, first match wins: formulas are shifted by their offset; numbers continue an arithmetic
 * progression (a single number is copied); text ending in a number is incremented; month and
 * weekday names (English and Spanish, full or 3-letter) continue keeping their case; otherwise the
 * source pattern repeats. `up` and `left` fill backward.
 */
export function fillSeries(sources: string[], count: number, direction: FillDirection): string[] {
  const n = sources.length;
  if (n === 0 || count <= 0) return [];
  const back = direction === "up" || direction === "left";
  const src = back ? [...sources].reverse() : sources;

  const repeat = (): string[] =>
    Array.from({ length: count }, (_, k) => {
      const raw = src[k % n];
      if (!raw.startsWith("=")) return raw;
      const off = n * (Math.floor(k / n) + 1) * (back ? -1 : 1);
      const vertical = direction === "down" || direction === "up";
      return shiftFormula(raw, vertical ? off : 0, vertical ? 0 : off);
    });

  if (src.some((s) => s.startsWith("="))) return repeat();

  const nums = src.map((s) => parseNumberText(s));
  if (nums.every((x) => x !== null)) {
    if (n === 1) return repeat();
    return projectNumbers(nums as number[], count).map(clean);
  }

  return fillTextNumber(src, count, back) ?? fillNames(src, count, back) ?? repeat();
}
