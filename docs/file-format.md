# Egaku file format (v1)

Status: proposal.

## Container

A document is one `.egaku` file: a zip archive with this layout:

```
my-notes.egaku
├── manifest.json          # format identity and metadata
├── document.json          # TipTap (ProseMirror) document JSON
├── canvases/
│   └── dgm_<id>.json      # one file per diagram canvas
├── previews/
│   └── dgm_<id>.svg       # cached render of each canvas
└── assets/
    └── <sha256>.<ext>     # images, content-addressed
```

Rules:

- JSON entries are deflate-compressed; images in `assets/` are stored uncompressed because they are already compressed.
- Saving writes to a temporary file in the same folder and then renames it over the original, so a crash never leaves a half-written document.
- Canvases and previews whose diagram block is no longer in the document are dropped on save.
- Assets that no block or kept canvas references are dropped on save.
- On open, entries are limited to 64 MiB each and 1 GiB in total once decompressed, so a damaged or hostile file cannot exhaust memory.
- Readers keep unknown fields, so an older Egaku does not delete data written by a newer one.

## manifest.json

```json
{
  "format": "egaku",
  "version": 1,
  "appVersion": "0.1.0",
  "title": "Q3 report",
  "createdAt": "2026-12-22T10:00:00Z",
  "modifiedAt": "2026-12-22T11:30:00Z"
}
```

`version` is an integer. When Egaku opens an older version, the Rust core migrates it step by step (`v1 → v2 → ...`) before handing it to the UI. If a file's version is newer than the app supports, Egaku opens it read-only.

## document.json

Standard TipTap JSON (`editor.getJSON()`). Text blocks use the stock nodes (paragraph, heading, lists, code block, table). Egaku adds four custom block nodes:

### image

```json
{ "type": "image", "attrs": { "assetId": "9f86d0…a08.png", "alt": "", "width": 640 } }
```

`assetId` points to `assets/`. The document never stores filesystem paths or base64 data.

### diagram

```json
{ "type": "diagram", "attrs": { "id": "dgm_01JFQ3…", "width": 800 } }
```

The canvas lives in `canvases/<id>.json`. In the document the block shows `previews/<id>.svg`, so opening a document does not load every canvas. The preview is regenerated each time the canvas is saved, and Markdown export reuses it.

Each canvas has its own undo history because it is edited in its own view.

### chart

```json
{
  "type": "chart",
  "attrs": {
    "id": "cht_01JFQ4…",
    "kind": "bar",
    "title": "Sales vs costs",
    "table": {
      "columns": ["Month", "Sales", "Costs"],
      "rows": [["Jan", 120, 80], ["Feb", 150, 95]]
    },
    "options": { "stacked": false, "legend": true },
    "source": { "sheetId": "sht_01JFQ5…", "range": "A1:C3" }
  }
}
```

- The data lives inline in the node, so table edits are part of the document's undo history.
- The first column holds the categories and each remaining column is a series.
- `kind` is one of `bar`, `line`, `area`, `pie`, or `scatter`.
- Cells are strings or numbers; empty cells are `null`.
- `source` is optional (absent or `null` for a chart with its own data). It links the chart to a `sheet` block: `sheetId` is the table's `id` and `range` is an A1 range such as `A1:C3` (see [sheet](#sheet)).
  - The first row of the range names the series, the first column holds the categories, and non-numeric cells in the series columns are `null`.
  - A linked chart keeps a synced copy of the range in `table`: the app rewrites `table` whenever the table's values change, in the same undo step as the edit. So exports, and readers that do not know about `source`, always find the data inline and ignore the link.
  - If the table is deleted, the chart keeps its last `table` and the app offers to turn it into a chart with its own data (it removes `source`). If the new range has no data, the previous `table` is kept.

### sheet

A data table with formulas. It is an atom block, like `chart`.

```json
{
  "type": "sheet",
  "attrs": {
    "id": "sht_01JFQ5…",
    "name": "Sales",
    "rows": 20,
    "columns": 6,
    "headerRow": true,
    "colWidths": [140, 96, 96, 96, 96, 96],
    "cells": {
      "A1": { "v": "Month", "bold": true },
      "B1": { "v": "Sales", "bold": true, "align": "right" },
      "A2": { "v": "Jan" },
      "B2": { "v": "1200", "format": "currency" },
      "A3": { "v": "Feb" },
      "B3": { "v": "=B2*1.1", "format": "currency" },
      "B4": { "v": "=SUM(B2:B3)", "format": "currency", "bold": true }
    }
  }
}
```

Attributes:

- `id`: `sht_<ulid>`, unique in the document. Charts refer to it through `source.sheetId`.
- `name`: the table's name. Exports print it above the table, and a new linked chart uses it as its title.
- `rows`, `columns`: the size of the grid.
- `headerRow`: when true the first row is a header: it is styled as one in exports, and the first row of a linked chart's range names its series either way.
- `colWidths`: optional widths in CSS pixels, one per column. A missing entry uses the default (96).
- `cells`: a sparse map keyed by address. Columns are letters (`A`, `B`, ... `Z`, `AA`, ...) and rows are numbers starting at 1, so `A1` is the top-left cell. Empty cells are absent; keys outside `rows` x `columns` are ignored.

Cell fields:

- `v` (string, required): the raw input. A text that starts with `=` is a formula; anything else is a literal. Literals that read as a number (`12`, `-3.5`, `12,5`, `1e3`), a percentage (`15%`, stored as 0.15) or `TRUE` / `FALSE` (`VERDADERO` / `FALSO`) are typed as such; the rest is text. Computed values are never stored: they are derived when the table is shown or exported.
- `format` (optional): `general` (default), `number` (2 decimals, thousands separators), `integer`, `percent` (the value times 100, with `%`), `currency` (`$` prefix, 2 decimals) or `date` (the number is a date serial, days since 1899-12-30). Separators follow the UI language (`1,234.50` in English, `1.234,50` in Spanish). Formats only affect numbers.
- `align` (optional): `left`, `center` or `right`. The default is right for numbers, left for text and centered for booleans and errors.
- `bold` (optional): true for bold text.

Formula syntax:

- **References:** `A1`, ranges `A1:B5`, and absolute `$A$1`, `$A1`, `A$1`.
- **Literals:** numbers, text in double quotes (`"a ""quoted"" word"`), `TRUE` and `FALSE` (`VERDADERO` and `FALSO` also work).
- **Operators:** `+ - * / ^ &` (text join), the comparisons `= <> < > <= >=`, unary minus, the postfix `%` and parentheses.
- **Calls:** `NAME(arg, arg, ...)`. Arguments are separated by `,` or `;`. Function names are case-insensitive, and every function has an English and a Spanish name; both are accepted in any file, whatever the UI language.
- Fill and structure changes rewrite references: relative references shift when a formula is filled or copied, and references to deleted rows or columns become `#REF!`.

Functions (English / Spanish):

| Group | Functions |
|---|---|
| Math and statistics | `SUM` / `SUMA`, `AVERAGE` / `PROMEDIO`, `MIN`, `MAX`, `COUNT` / `CONTAR`, `COUNTA` / `CONTARA`, `PRODUCT` / `PRODUCTO`, `MEDIAN` / `MEDIANA`, `ROUND` / `REDONDEAR`, `ROUNDUP` / `REDONDEAR.MAS`, `ROUNDDOWN` / `REDONDEAR.MENOS`, `ABS`, `SQRT` / `RAIZ`, `POWER` / `POTENCIA`, `MOD` / `RESIDUO`, `INT` / `ENTERO` |
| Logic | `IF` / `SI`, `AND` / `Y`, `OR` / `O`, `NOT` / `NO`, `IFERROR` / `SI.ERROR` |
| Conditional | `SUMIF` / `SUMAR.SI`, `COUNTIF` / `CONTAR.SI`, `AVERAGEIF` / `PROMEDIO.SI` |
| Lookup | `VLOOKUP` / `BUSCARV` (exact match) |
| Text | `CONCAT` and `CONCATENATE` / `CONCAT` and `CONCATENAR`, `LEN` / `LARGO`, `UPPER` / `MAYUSC`, `LOWER` / `MINUSC`, `TRIM` / `ESPACIOS`, `LEFT` / `IZQUIERDA`, `RIGHT` / `DERECHA` |
| Dates | `TODAY` / `HOY` |

Errors: a cell that cannot be computed shows one of these codes, and formulas that use it propagate it (except `IFERROR` / `SI.ERROR`).

| Code | Meaning |
|---|---|
| `#DIV/0!` | Division by zero |
| `#REF!` | The reference points at a deleted row or column, or outside the grid |
| `#NAME?` | Unknown function name |
| `#VALUE!` | A value of the wrong type, or a formula that does not parse |
| `#N/A` | A lookup found no match |
| `#NUM!` | An invalid number, such as the square root of a negative |
| `#CIRC!` | Circular reference |

Older versions of Egaku do not know the `sheet` node and cannot show it; a fallback for them is not defined yet. A linked chart is still readable there, because it keeps its own copy of the data.

## canvases/dgm_<id>.json

```json
{
  "version": 1,
  "id": "dgm_01JFQ3…",
  "background": "#ffffff",
  "elements": {
    "el_a": {
      "type": "shape",
      "shape": "basic.rect",
      "x": 100, "y": 80, "w": 160, "h": 60, "rotation": 0,
      "style": { "fill": "#e8f0fe", "stroke": "#1a73e8", "strokeWidth": 2 },
      "text": { "value": "Start", "fontSize": 14, "align": "center" }
    },
    "el_b": {
      "type": "image",
      "assetId": "9f86d0…a08.png",
      "x": 400, "y": 60, "w": 200, "h": 120, "rotation": 0
    },
    "el_c": {
      "type": "connector",
      "from": { "elementId": "el_a", "anchor": "auto" },
      "to": { "point": [400, 120] },
      "routing": "straight",
      "waypoints": [],
      "style": { "stroke": "#333333", "strokeWidth": 2, "dash": "dashed" },
      "startArrow": "none",
      "endArrow": "arrow"
    },
    "el_d": {
      "type": "text",
      "x": 100, "y": 200, "w": 200, "h": 30, "rotation": 0,
      "text": { "value": "Free note", "fontSize": 16, "align": "left" }
    }
  },
  "order": ["el_b", "el_a", "el_c", "el_d"]
}
```

`startArrow` and `endArrow` accept these values:

- General: `none`, `arrow`, `triangle`, `circle`
- UML: `triangleOpen` (inheritance), `diamond` (composition), `diamondOpen` (aggregation)
- Entity-relationship crow's foot: `one`, `onlyOne`, `zeroOrOne`, `many`, `oneOrMany`, `zeroOrMany`

New values are added over time. A reader that meets a value it does not know draws `none`.

Element types are `shape`, `image`, `text`, and `connector`. `order` is the z-order, from back to front.

Any element may carry `"groupId": "grp_<ulid>"`. Elements with the same `groupId` are selected, moved, and copied together. Groups do not nest in v2.

`rotation` is in degrees, clockwise, around the element's center.

The `style` of shapes and connectors may carry `"dash"`: `"solid"`, `"dashed"`, or `"dotted"`. It is optional: when it is absent, the line is solid, so files written before it existed read unchanged.

The shape keys of each library are listed in [shapes.md](shapes.md).

### Designed for v2 from day one

- **Shape libraries.** `shape` is a library-qualified key: `basic.rect`, `basic.ellipse`, `basic.diamond`, later `flow.decision`, `uml.class`, and so on. A shape the app does not recognize renders as a labeled placeholder box, and its data is kept.
- **Smart connectors.** Each end of a connector is either attached (`{ "elementId", "anchor" }`) or free (`{ "point": [x, y] }`). A plain line in v1 is a connector with two free ends. In v2, attaching ends to shapes and using `routing: "orthogonal"` with `waypoints` needs no format change.

## IDs

Every ID is a prefixed ULID: `dgm_`, `cht_`, `sht_`, or `el_` followed by the ULID. IDs are unique within the document, sortable by creation time, and safe to use in file names.

## Runtime API

The Rust core keeps each open document in memory as a session. The UI talks to it through `src/format/api.ts`:

| Function | Rust command | Purpose |
|---|---|---|
| `newDocument(title?)` | `document_new` | Start an empty document |
| `openDocument(path)` | `document_open` | Read a `.egaku` file |
| `saveDocument(sessionId, document, path?)` | `document_save` | Write the file; reuses the last path when `path` is omitted |
| `closeDocument(sessionId)` | `document_close` | Drop the session |
| `addAsset(sessionId, blob)` | `asset_add` | Store an image; the bytes travel raw, not as JSON |
| `getCanvas` / `putCanvas` | `canvas_get` / `canvas_put` | Load or store a canvas with its SVG preview |
| `assetUrl` / `previewUrl` | `egaku-asset://` scheme | URLs for `<img src>` |

Read-only sessions reject every change. Assets stay in memory until the session closes, so undoing the removal of an image still works after a save; only the file on disk drops unreferenced assets.

## Out of scope

Nested groups, layers, comments, and version history inside the file.
