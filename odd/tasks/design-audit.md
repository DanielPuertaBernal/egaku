# Feature: design-audit

Objective: audit every UI file against the Web Interface Guidelines (skill `web-design-guidelines`, pinned upstream commit 434b7f9) and fix every finding.
Branch: `fix/design-audit` · Delivery: ask-on-risk · Test runners: `pnpm test`, `npx tsc --noEmit -p .`, headless screenshots.

## Specs

- S1: Request (verbatim): "si, lanza la auditoría y corrige todo" — in reply to "¿Lanzo esa auditoría y corrijo lo que encuentre?" about `web-design-guidelines`.
- S2: Findings are reported in the guideline's `file:line` format, each marked fixed or not applicable (with the reason, for example rules that only apply to server rendering or touch devices).

## Tasks

- [ ] T1 (S1-S2) App shell, editor, image block, global styles · delegated (parallel unit: src/App.tsx, src/main.tsx, src/app/**, src/editor/**, src/blocks/image/**, src/styles/**, index.html) · pending
- [ ] T2 (S1-S2) Diagram editor and diagram block · delegated (parallel unit: src/canvas/**, src/blocks/diagram/**) · pending
- [ ] T3 (S1-S2) Chart block · delegated (parallel unit: src/blocks/chart/**) · pending
- [ ] T4 (S1-S2) Seam check, release build · inline · pending

## Log

- L1 (2026-12-22, user): "si, lanza la auditoría y corrige todo".
- L2: Route: three auditor-fixers in parallel with disjoint surfaces (about 4,200 UI lines in total).
