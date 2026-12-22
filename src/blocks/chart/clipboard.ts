import type { ChartCell, ChartTable } from "../../format/types";

const PLAIN = /^-?\d+(\.\d+)?$/;
const COMMA_DECIMAL = /^-?\d+,\d+$/;
const COMMA_GROUPS = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/;
const DOT_GROUPS = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/;

/** Turns cell text into a number when it looks numeric, null when empty, else trimmed text. */
export function parseCell(text: string): ChartCell {
  const t = text.trim();
  if (t === "") return null;
  const s = t.endsWith("%") ? t.slice(0, -1).trim() : t;
  if (PLAIN.test(s)) return Number(s);
  if (COMMA_GROUPS.test(s)) return Number(s.replace(/,/g, ""));
  if (DOT_GROUPS.test(s)) return Number(s.replace(/\./g, "").replace(",", "."));
  if (COMMA_DECIMAL.test(s)) return Number(s.replace(",", "."));
  return t;
}

function splitDelimited(text: string, delimiter: string): string[][] {
  const grid: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let cellStart = true;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cellStart) {
      quoted = true;
      cellStart = false;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
      cellStart = true;
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      grid.push(row);
      row = [];
      cell = "";
      cellStart = true;
    } else {
      cell += ch;
      cellStart = false;
    }
  }
  row.push(cell);
  grid.push(row);
  return grid;
}

/**
 * Parses clipboard text into rows of raw cell strings. Tabs mean TSV (spreadsheets);
 * otherwise several lines with commas mean CSV; anything else is a single cell.
 */
export function parseClipboard(text: string): string[][] {
  const body = text.replace(/\r?\n$/, "");
  if (body === "") return [];
  if (body.includes("\t")) return splitDelimited(body, "\t");
  if (/[\r\n]/.test(body) && body.includes(",")) return splitDelimited(body, ",");
  return [[body]];
}

/**
 * Writes a pasted grid into the table starting at `row`, `col`. Row 0 is the header row
 * (series names), row 1 the first data row; column 0 holds the categories.
 * Rows and columns grow as needed; other cells are kept.
 */
export function applyGrid(table: ChartTable, row: number, col: number, grid: string[][]): ChartTable {
  const matrix: ChartCell[][] = [table.columns.slice(), ...table.rows.map((r) => r.slice())];
  const height = Math.max(matrix.length, row + grid.length);
  const width = Math.max(table.columns.length, col + Math.max(0, ...grid.map((r) => r.length)));

  while (matrix.length < height) matrix.push([]);
  for (let r = 0; r < matrix.length; r++) {
    while (matrix[r].length < width) matrix[r].push(null);
  }
  grid.forEach((cells, dr) => {
    cells.forEach((raw, dc) => {
      matrix[row + dr][col + dc] = row + dr === 0 ? raw.trim() : parseCell(raw);
    });
  });

  const columns = matrix[0].map((name, i) =>
    name === null || name === "" ? (i === 0 ? "Category" : `Series ${i}`) : String(name),
  );
  return { columns, rows: matrix.slice(1) };
}
