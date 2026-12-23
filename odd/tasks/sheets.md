# Data tables (sheets) with formulas and linked charts

Objective: a table block where the user builds data tables with basic spreadsheet functions, and can create charts linked to a table range. Branch `feat/sheets` (worktree `../egaku-worktrees/sheets`, based on `feat/shape-libraries`). Delivery: local work-unit commits, fast-forward to master after review. Runner: `pnpm test` (vitest), `npx tsc --noEmit -p .`.

## Specs

- S1. "en el modulo de datos me gustaria que se explorara un poco mas a ser un modulo donde se puedan crear tablas y ya es mi decision si de esa tabla de datos crear los graficos" — a new "Tabla" block, independent of charts. A chart is created from a table only when the user asks: a "Crear gráfica" action on the selected range.
- S2. Decision (user, 2026-12-22): charts made from a table are LINKED ("Vinculada"): the chart reads the table and updates when the data or formulas change; a table can feed several charts; if the table is deleted, the chart says it lost its source. Implementation choice: the chart keeps a synced snapshot in its existing `table` attr, so rendering and exports keep working, plus `source: { sheetId, range }`.
- S3. "que tengamos las funciones basicas de excel como suma resta multi promedios autocompletar campos todo lo basico de excel para esa gestion de tablas":
  - **Values and formulas:** a cell holds a literal (number, text, boolean) or a formula starting with `=`.
  - **References:** `A1`, ranges `A1:B5`, and absolute `$A$1`.
  - **Operators:** `+ - * / ^ &`, the comparisons `= <> < > <= >=`, unary minus, `%`, and parentheses.
  - **Functions:**
    - **Math and statistics:** SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, PRODUCT, MEDIAN, ROUND, ROUNDUP, ROUNDDOWN, ABS, SQRT, POWER, MOD, INT.
    - **Logic:** IF, AND, OR, NOT, IFERROR.
    - **Conditional:** SUMIF, COUNTIF, AVERAGEIF.
    - **Lookup:** VLOOKUP (exact match).
    - **Text:** CONCAT/CONCATENATE, LEN, UPPER, LOWER, TRIM, LEFT, RIGHT.
    - **Dates:** TODAY.
  - **Spanish names:** every function is also accepted under its Spanish Excel name: SUMA, PROMEDIO, MIN, MAX, CONTAR, CONTARA, PRODUCTO, MEDIANA, REDONDEAR, REDONDEAR.MAS, REDONDEAR.MENOS, ABS, RAIZ, POTENCIA, RESIDUO, ENTERO, SI, Y, O, NO, SI.ERROR, SUMAR.SI, CONTAR.SI, PROMEDIO.SI, BUSCARV, CONCAT/CONCATENAR, LARGO, MAYUSC, MINUSC, ESPACIOS, IZQUIERDA, DERECHA, HOY.
  - **Syntax:** argument separators `,` or `;`. Function names are case-insensitive.
  - **Errors:** `#DIV/0!`, `#REF!`, `#NAME?`, `#VALUE!`, `#N/A`, `#NUM!`, and `#CIRC!` for circular references.
  - **Autofill** ("autocompletar"): dragging the fill handle continues series and copies formulas with relative references shifted.
    - Series: numbers with a step, and text ending in a number ("Item 1" → "Item 2").
    - Month and weekday names in English and Spanish.
    - A single number or text is copied as is.
  - **Basic table management:**
    - Select cells and ranges, and move with arrows, Tab, Enter, and F2 or a double-click to edit.
    - Delete clears the cells, and a formula bar shows the raw content.
    - Copy and paste TSV with Excel and Google Sheets.
    - Insert and delete rows and columns; formula references are adjusted, and deleted ones become `#REF!`.
    - Sort the table by a column, ascending or descending.
    - Number formats: general, number with 2 decimals, integer, percent, currency.
    - Bold, alignment, a header row, resizable column widths, and an AutoSum (Σ) button.
    - Undo and redo through the editor history.
- S4. Exports: Markdown writes the table as a GFM table of computed, formatted values. PDF draws the table as vectors (render it to SVG and reuse the chart/diagram vector path or the layout engine). PNG shows it as on screen. Linked charts export their synced data.
- S5. Spanish and English UI, light and dark themes, sentence case; the table sits in the document flow (the grid itself may use the theme's sheet colors; exports always light).
- S6. File format: the table is a `sheet` block node in document.json. Document it in docs/file-format.md. (An unknown-block fallback for older apps is deferred: not requested.)

## Design contract

- `src/format/types.ts`:
  - `SheetAttrs { id: string /* "sht_<ulid>" */; name: string; rows: number; columns: number; cells: Record<string, SheetCell> /* sparse, keyed "A1" */; colWidths?: number[]; headerRow: boolean }`
  - `SheetCell { v: string /* raw input, "=..." for formulas */; format?: "general" | "number" | "integer" | "percent" | "currency"; align?: "left" | "center" | "right"; bold?: boolean }`
  - `ChartAttrs.source?: { sheetId: string; range: string }`
- Engine, `src/blocks/sheet/engine/` (pure TS, no DOM). Signatures:
  - `evaluateSheet(attrs): Map<string, Value>`, where `Value = number | string | boolean | null | { error: ErrorCode }`.
  - `parseAddress`, `toAddress`, `parseRange`.
  - `shiftFormula(raw, dRow, dCol)`.
  - `adjustReferences(raw, change: { axis: "row" | "column"; index: number; delta: number })`.
  - `fillSeries(sources: string[], count: number, direction)`.
  - `formatValue(value, format, locale)`.
  - `rangeToChartTable(attrs, values, range): ChartTable`.

## Contract in the tree (parent, before phase 2)

- Types `SheetAttrs`, `SheetCell`, `CellFormat` live in src/format/types.ts (engine re-exports them). `ChartAttrs.source?: { sheetId; range }`.
- Engine API: src/blocks/sheet/engine/index.ts (see its doc comments): evaluateSheet, parseInput, valuesInRange, parseAddress, toAddress, parseRange, formatRange, shiftFormula, adjustReferences, applyStructureChange, fillSeries, formatValue, formatDate, rangeToChartTable.
- Stubs: src/blocks/sheet/index.ts exports `SheetBlock` (node `sheet`), owned by T2. src/blocks/sheet/link.ts exports `createLinkedChart(editor, sheetId, range): boolean` and the `SheetChartLink` extension, owned by T3. Both are registered in src/editor/extensions.ts. Messages area `sheet` (src/i18n/messages/sheet.ts) is owned by T2.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S3 (engine), S6 types | delegated writer (phase 1) | done | 4e6f422 |
| T2 | S1, S3 (UI), S5 | delegated writer (phase 2, parallel with T3) | done | 1a02bc0 + fixes |
| T3 | S1, S2, S4, S6 | delegated writer (phase 2, parallel with T2) | done | 7dce76a + fixes |
| T4 | all | inline seam check, screenshots, docs, review | done | see log |

## Log

- L1 (2026-12-22, user): "en el modulo de datos me gustaria que se explorara un pocomas a se un modulo donde de puedan crear tablas y ya es mi desicion si de desa tabla de datos crear los graficos, una cosa tambien que quiero en el modulo de datos es que tengamos las fuciones basicas de excel como suma resta multi promedios atocompletar campos todo lo basico de excel para esa gestion de tablas"
- L2 (2026-12-22, user answer): "Cuando crees una gráfica a partir de una tabla de datos, ¿qué debe pasar si después cambias la tabla?" = "Vinculada (Recomendado)".
- L3: T1 engine done (76 tests). Parent moved the sheet types to src/format/types.ts, added ChartAttrs.source and the phase 2 stubs.
- L4: T2 and T3 done. Parent found by screenshot: the block used the class `.sheet` (the document page) and Tab at the last column / Enter after Tabs lost typed data; fixed with RED tests (Excel-style data entry, a row is added when leaving the last row).
- L5: Independent verifier: B1 linked chart ranges did not follow row/column inserts and deletes; B2 PNG export dropped rows of long tables. Fixed in one batch with its probes as tests (structure meta on the transaction, export start/end events). Also: copied tables get fresh ids, Spanish copy unified ("gráfico", tú). Known limit: sorting a range that includes a total row moves the total row too. pnpm test 1225 passed, tsc clean.
- L6 (2026-12-22, user): "dale termina la 0.4.0" — README and Spanish manual sections for tables with screenshots; version 0.4.0.
