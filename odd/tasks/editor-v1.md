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

- [x] T1 (S2-S4) App shell, document lifecycle, TipTap editor, image blocks, block/export contracts · inline · 1226858 (RED: block insert replaced the selected block, seen in a headless screenshot; GREEN: 7 vitest, 17 cargo tests, tsc ok)
- [x] T2 (S6) Canvas editor and diagram block · delegated (parallel unit, src/canvas, src/blocks/diagram) · e5d4b4b (RED: missing modules; GREEN: 59 canvas tests, scripted headless interaction checks)
- [x] T3 (S5) Chart block · delegated (parallel unit, src/blocks/chart) · 52fb364 (RED: 6 failures before code; GREEN: 56 chart tests, tsc clean in surface, headless screenshots)
- [x] T4 (S7-S9) Exports · delegated (parallel unit, src/export, src-tauri/src/export.rs) · c18bc65 (RED: missing modules + 3 Rust defects found; GREEN: 52 export vitest, 11 Rust unit tests, headless file_write check)
- [x] T5 (S1-S10) Integration, seam check, headless UI check, release build · inline · f1d8f46 + docs commit (174 vitest, 29 cargo tests incl. IPC contract, tsc, clippy, release build, .deb, real window launch)

## Log

- L1 (2026-12-22, user): "si estas autorizado hacer todo lo que necesites no pares hcasta teminar" — in reply to "¿Empiezo con el editor?".
- L2: Merged feat/file-format into master locally (fast-forward, not pushed) as the base for this branch.
- L3: Route: T1 inline, because it sets the contracts the others use. T2-T4 are independent units with disjoint edit surfaces, each several hundred lines, so they run as parallel writers (Writer trigger a). T5 inline. Forecast ~3500 authored lines.
- L4: T3 52fb364, T2 e5d4b4b, T4 c18bc65 merged into the tree from three parallel writers, each in its own folder; one seam check afterwards: 174 vitest and 28 cargo tests green.
- L5: The headless end-to-end run (type, image, chart, diagram draw, Ctrl+S, three exports) produced correct save, canvas_put, export_markdown and file_write calls with no console errors.
- L6: Real release build: `tauri build` refused mismatched JS/Rust Tauri versions, because rustc 1.91 cannot use the newest crates. Pinned @tauri-apps/api ~2.12 and plugin-dialog ~2.8. The real window, tiled at 749 px by Hyprland, cut off the toolbar, so it now wraps; verified at 749 px. The IPC contract is now tested on Tauri's mock runtime (tests/ipc.rs); a mutation check with a renamed argument failed as expected.
- L7: Not verified in a real window: native dialogs, real paste from the system clipboard, PNG/PDF capture in WebKitGTK. Windows build not run (needs Windows). PDF export is raster. Lazy-loaded exporters cut the main chunk from 1.97 MB to 1.28 MB.
