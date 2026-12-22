# Feature: editor-v1

Objective: deliver Egaku v1, a working desktop editor on top of the `.egaku` format (README "Proposed scope", docs/file-format.md).
Branch: `feat/editor-v1` · Delivery: ask-on-risk · Test runners: `pnpm test` (Vitest), `cargo test` (src-tauri), `pnpm build` (tsc + Vite).

## Specs

- S1: Original request (verbatim): "quiero hacer una app para pc linux y windows que me permita poner figuras en draw.io y poenr texto pegar images y los grafical me deje exporetar en md pdf o foto".
- S2: Document shell: create, open, save, and save-as `.egaku` files through native dialogs; Ctrl+N / Ctrl+O / Ctrl+S / Ctrl+Shift+S; unsaved-changes prompt before discarding work; window title shows the document title and a dirty marker; read-only documents cannot be edited or saved.
- S3: Text editing with TipTap StarterKit: paragraphs, headings, bold/italic/underline/strike/code, links, lists, quotes, code blocks, rules, undo/redo.
- S4: Images: paste or drop images into the document; stored with `addAsset` and rendered through `assetUrl`.
- S5: Chart blocks (`chart` node per docs/file-format.md): bar, line, area, pie, scatter; an editable table that accepts cells pasted from Excel/Sheets ("Tabla editable + pegar").
- S6: Diagram blocks (`diagram` node): the block shows the SVG preview and opens a canvas editor with basic shapes (`basic.rect`, `basic.ellipse`, `basic.diamond`), free text, lines (connectors with free ends), and images; move, resize, style, delete, z-order, undo/redo, zoom/pan; saving stores the canvas and a regenerated preview.
- S7: Markdown export: "MD + carpeta assets": `document.md` plus `assets/` with images, diagram SVGs, and chart SVGs.
- S8: PDF export of the whole document.
- S9: Image export: "Documento completo" as a single long PNG.
- S10 (assumption, from README scope): smart connectors and shape libraries are v2 and out of scope here; the canvas must keep the format fields that v2 needs.

## Tasks

- [ ] T1 (S2-S4) App shell, document lifecycle, TipTap editor, image blocks, block/export contracts · inline · pending
- [ ] T2 (S6) Canvas editor and diagram block · delegated (parallel unit, src/canvas, src/blocks/diagram) · pending
- [ ] T3 (S5) Chart block · delegated (parallel unit, src/blocks/chart) · pending
- [ ] T4 (S7-S9) Exports · delegated (parallel unit, src/export, src-tauri/src/export.rs) · pending
- [ ] T5 (S1-S10) Integration, seam check, headless UI check, release build · inline · pending

## Log

- L1 (2026-12-22, user): "si estas autorizado hacer todo lo que necesites no pares hcasta teminar" — in reply to "¿Empiezo con el editor?".
- L2: Merged feat/file-format into master locally (fast-forward, not pushed) as the base for this branch.
- L3: Route: T1 inline, because it sets the contracts the others use. T2-T4 are independent units with disjoint edit surfaces, each several hundred lines, so they run as parallel writers (Writer trigger a). T5 inline. Forecast ~3500 authored lines.
