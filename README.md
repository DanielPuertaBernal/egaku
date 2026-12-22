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
| Diagram canvas | Custom editor: basic shapes, smart connectors, images, shape libraries |
| Charts | Data chart blocks backed by an editable table that accepts pasted cells from Excel/Sheets |
| Storage | One file per document (zip with JSON and embedded assets) |
| Markdown export | `document.md` plus an `assets/` folder with SVG/PNG files |
| PDF export | Whole document |
| Image export | Whole document as a single long PNG |
| Usage | Local only, single user, no server |

### Scope

- **v1 (done):** document blocks, basic shapes, images, data charts, MD/PDF/PNG export
- **v2:** smart connectors and shape libraries; the v1 canvas format already has the fields they need

## Using Egaku

| Action | How |
|---|---|
| New, open, save, save as | Toolbar, or Ctrl+N, Ctrl+O, Ctrl+S, Ctrl+Shift+S |
| Add an image | Paste it, drop it on the page, or use **Image** (PNG, JPEG, GIF, WebP) |
| Add a chart | **Chart**, then **Edit data**. Paste cells from Excel, Sheets, or LibreOffice into any cell |
| Add a diagram | **Diagram**, then double-click it or press **Edit diagram** |
| Export | **Export** → Markdown, PDF, or Image (PNG) |

The seal next to the document name is filled when everything is saved and outlined when there are unsaved changes.

Diagram editor shortcuts: V select, R rectangle, O ellipse, D diamond, T text, L line; Delete removes; Ctrl+Z / Ctrl+Shift+Z undo and redo; arrow keys nudge (Shift for 10 px); Ctrl+wheel zooms, wheel or Space+drag pans.

### Known limitations

- PDF export is a picture of each page: text in the PDF cannot be selected or searched.
- PNG and PDF export capture the document as shown on screen, at the sheet's width.
- The diagram editor has no grouping, copy and paste of shapes, rotation handles, or snapping yet.
- Diagram canvases whose block was deleted stay inside the `.egaku` file; only unused images are removed on save.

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
