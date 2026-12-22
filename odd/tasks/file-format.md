# Feature: file-format

Objective: implement the approved `.egaku` v1 format (docs/file-format.md) in the Rust core and expose it to the UI.
Branch: `feat/file-format` · Delivery: ask-on-risk · Test runner: `cargo test` (src-tauri), `pnpm build` (TS typecheck).

## Specs

- S1: Read and write `.egaku` zip containers with the layout in docs/file-format.md: `manifest.json`, `document.json`, `canvases/dgm_<id>.json`, `previews/dgm_<id>.svg`, `assets/<sha256>.<ext>`.
- S2: JSON entries deflate-compressed; images stored uncompressed.
- S3: Saving writes a temp file in the same folder, then renames it over the original.
- S4: Assets not referenced by any block or canvas are dropped on save.
- S5: Unknown fields are preserved on read → write.
- S6: Version handling: `format` must be `"egaku"`; a version newer than supported opens read-only; migrations are applied step by step (only v1 exists, so no migration yet).
- S7: Images are content-addressed: `assetId = <sha256 hex>.<ext>`.
- S8: Expose open/new/save/close, asset add/serve, and canvas get/put to the React UI, with matching TypeScript types for the document, chart, and canvas schemas.

## Tasks

- [x] T1 (S1-S7) Core format module in Rust with tests · inline · 8a78c96 (RED: unresolved `format` module; GREEN: 11 tests pass, clippy clean)
- [x] T2 (S8) Session state, Tauri commands, asset protocol, TS types · inline · a175ba9 (RED: unresolved `session` module; GREEN: 6 session tests pass, 17 total, clippy clean, tsc ok)

## Log

- L1 (2026-12-22, user): "aprobado, empieza a implementarlo" — implement the approved format proposal in docs/file-format.md.
- L2: Route: inline (no parallel units, T2 depends on T1). Forecast ~900 authored lines across two work-unit commits.
- L3: T1 done in 8a78c96: 11 format tests (layout, compression, asset GC, unknown fields, read-only newer versions, atomic save).
- L4: T2 done in a175ba9: sessions, 7 Tauri commands, `egaku-asset://` scheme, TS types and API. Assets stay in memory until close, so undo works after save.
- L5: Not verified: the commands and asset scheme were not run inside a live Tauri window; only the `Sessions` logic they call is tested. Follow-ups: diagram canvases whose block was deleted stay in the file (the spec only garbage-collects assets); no size limit when opening zip files from others.
