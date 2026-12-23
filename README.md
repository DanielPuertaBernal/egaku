# Egaku (描く)

Desktop app for Linux and Windows to write block-based documents with diagrams, charts, and images, and export them to Markdown, PDF, or a single image.

## Stack

- Tauri 2 with a Rust core: document model, persistence, and export
- React + TypeScript UI built with Vite

## Product decisions

| Topic | Decision |
|---|---|
| Platforms | Linux and Windows |
| App model | Block-based document; each diagram block opens its own free-form canvas |
| Diagram canvas | Custom editor: smart connectors, images, and libraries of basic, flowchart, UML, entity-relationship, infrastructure, network and cloud shapes |
| Charts | Data chart blocks backed by an editable table that accepts pasted cells from Excel/Sheets |
| Storage | One file per document (zip with JSON and embedded assets) |
| Markdown export | `document.md` plus an `assets/` folder with SVG/PNG files |
| PDF export | Whole document |
| Image export | Whole document as a single long PNG |
| Usage | Local only, single user, no server |

### Scope

- **v1 (done):** document blocks, basic shapes, images, data charts, MD/PDF/PNG export
- **v2 (done):** smart connectors with orthogonal routing, shape libraries (basic, flowchart, UML, infrastructure), grouping, copy and paste, rotation, snapping, vector PDF

## Using Egaku

| Action | How |
|---|---|
| New, open, save, save as | Toolbar, or Ctrl+N, Ctrl+O, Ctrl+S, Ctrl+Shift+S |
| Add an image | Paste it, drop it on the page, or use **Image** (PNG, JPEG, GIF, WebP) |
| Add a chart | **Chart**, then **Edit data**. Paste cells from Excel, Sheets, or LibreOffice into any cell |
| Add a diagram | **Diagram**, then double-click it or press **Edit diagram** |
| Export | **Export** → Markdown, PDF, or Image (PNG) |

The seal next to the document name is filled when everything is saved and outlined when there are unsaved changes.

**Settings** sets the language (Español or English) and the appearance (light or dark). Both follow the system until you choose, and your choice is remembered. Exports always use the light appearance.

In the diagram editor:

- **Shapes:** pick them from the library panel (searchable), click to place or drag onto the canvas. See [docs/shapes.md](docs/shapes.md).
- **Connectors:** draw a line from one shape to another; its ends stick to the shapes and follow them. The line tool stays on after each line, so you can connect several shapes in a row; press Esc to finish. Switch between straight and orthogonal routes in the panel and drag the handles on a line to bend it.
- **Relationship ends:** arrows, UML ends (inheritance, composition, aggregation) and crow's foot ends for entity-relationship models (one, many, zero or many, ...).
- **Containers:** zones such as subnets, VPCs and swimlanes hold other shapes; click their border or header to select them.
- **Line style:** shapes and connectors can be solid, dashed, or dotted (panel, "Line style").
- **Shortcuts:** V select, R rectangle, O ellipse, D diamond, T text, L line; Ctrl+G group, Ctrl+Shift+G ungroup; Ctrl+C / Ctrl+X / Ctrl+V / Ctrl+D copy, cut, paste, duplicate; Delete removes; Ctrl+Z / Ctrl+Shift+Z undo and redo; arrow keys nudge (Shift for 10 px); Ctrl+wheel zooms, wheel or Space+drag pans.
- **Rotation and snapping:** drag the round handle above a shape to rotate it (Shift for 15° steps). Moving, resizing and drawing snap to the grid and to other shapes' edges and centers; hold Alt to move freely.

### Known limitations

- PDF fonts cover Latin scripts (including accents and ñ); Chinese, Japanese, Korean, and emoji are not embedded yet.
- Orthogonal connector routes avoid the two shapes they connect, not other shapes in the way.
- Snapping does not apply to resizing rotated shapes, dragging connector ends, or nudging with the arrow keys; several selected elements cannot be rotated together.
- Images copied from a diagram in one document and pasted into another document show as missing, because images belong to their document.

## Development

```sh
pnpm install
pnpm tauri dev          # run the app
pnpm test               # UI tests (Vitest)
cd src-tauri && cargo test   # format, sessions, exports, IPC contract
pnpm tauri build        # installers for the current platform
```

The npm packages `@tauri-apps/api` and `@tauri-apps/plugin-dialog` are pinned to the same minor versions as the Rust crates; `tauri build` refuses mismatched versions.

Windows installers must be built on Windows (or in CI on a Windows runner).
