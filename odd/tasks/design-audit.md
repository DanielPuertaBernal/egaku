# Feature: design-audit

Objective: audit every UI file against the Web Interface Guidelines (skill `web-design-guidelines`, pinned upstream commit 434b7f9) and fix every finding.
Branch: `fix/design-audit` · Delivery: ask-on-risk · Test runners: `pnpm test`, `npx tsc --noEmit -p .`, headless screenshots.

## Specs

- S1: Request (verbatim): "si, lanza la auditoría y corrige todo" — in reply to "¿Lanzo esa auditoría y corrijo lo que encuentre?" about `web-design-guidelines`.
- S2: Findings are reported in the guideline's `file:line` format, each marked fixed or not applicable (with the reason, for example rules that only apply to server rendering or touch devices).

## Tasks

- [x] T1 (S1-S2) App shell, editor, image block, global styles · delegated · 1f19ad8 (RED: missing ExportMenu/Notices; GREEN: 9 new tests)
- [x] T2 (S1-S2) Diagram editor and diagram block · delegated · a727cc9 (RED: missing modalFocus; GREEN: 11 new tests)
- [x] T3 (S1-S2) Chart block · delegated · f3b4325 + bc5e102 sentence case (RED: missing summary/DataEditor test modules; GREEN: 65 chart tests)
- [x] T4 (S1-S2) Seam check, release build · inline · 490 vitest, tsc clean, integrated headless screenshot, release build

## Log

- L1 (2026-12-22, user): "si, lanza la auditoría y corrige todo".
- L2: Route: three auditor-fixers in parallel with disjoint surfaces (about 4,200 UI lines in total).
- L3 (2026-12-22, user): "usa mayúscula solo inicial en toda la app". The guideline rule asking for Title Case is n/a by product decision; the chart and shell labels were reverted to sentence case, and the canvas agent was told mid-task.
- L4 (2026-12-22, user): "cuando teminas lanza el app" - launch the app for the user when everything is done.
- L5: Left open as noted by the auditors: library shapes are 39 Tab stops (no roving tabindex); rotating and bending connectors have no keyboard alternative beyond the Rotation field; chart colors in options.ts stay literal for the standalone SVG export.
