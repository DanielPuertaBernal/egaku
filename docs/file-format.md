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

Standard TipTap JSON (`editor.getJSON()`). Text blocks use the stock nodes (paragraph, heading, lists, code block, table). Egaku adds three custom block nodes:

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
    "options": { "stacked": false, "legend": true }
  }
}
```

- The data lives inline in the node, so table edits are part of the document's undo history.
- The first column holds the categories and each remaining column is a series.
- `kind` is one of `bar`, `line`, `area`, `pie`, or `scatter`.
- Cells are strings or numbers; empty cells are `null`.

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

Every ID is a prefixed ULID: `dgm_`, `cht_`, or `el_` followed by the ULID. IDs are unique within the document, sortable by creation time, and safe to use in file names.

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
