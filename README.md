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

### Proposed scope

- **v1:** document blocks, basic shapes, images, data charts, MD/PDF/PNG export
- **v2:** smart connectors and shape libraries; the v1 canvas model must already allow for them

## Development

```sh
pnpm install
pnpm tauri dev
```
