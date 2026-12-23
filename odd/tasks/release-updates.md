# Public release, README, logo and in-app updates

Objective: a polished public README with screenshots and download buttons, a logo, a GitHub release with Windows and Linux installers built by CI, and in-app update checks (daily and from Settings). Branch `feat/release-updates` (worktree `../egaku-worktrees/release`, based on `develop`). Delivery: commits on develop, PR develop → main, tag `v0.3.0` on main. Runner: `pnpm test`, `npx tsc --noEmit -p .`, `cargo test` in src-tauri.

## Specs

- S1. "en el readme agrega fotos del producto" — README with real screenshots of the app: the document, the diagram editor, a chart, and dark mode.
- S2. "publicar una release" — a GitHub Release built by CI (GitHub Actions) on a `v*` tag, with Windows (NSIS .exe, .msi) and Linux (.AppImage, .deb, .rpm) installers.
- S3. "crear un logo" — a logo for Egaku used as the app icon (every size Tauri needs) and in the README.
- S4. "poner los botones para descargar de windows y linux" — download buttons in the README that point to the latest release.
- S5. "la forma de que las personas no tengan que bajarse cada actualizacion sino que el cheque si hay actualizaciones en el repo cada dia en la noche o agrega un boton en la configuracion de buscar actualizaciones y descargar la actualizacion" — the app checks the GitHub releases for a newer version on start and every 24 hours while open. Settings has "Buscar actualizaciones". When an update exists, the user is asked, then it downloads, installs and restarts. Updates are signed (Tauri updater). Assumption: a closed app cannot check, so it checks at launch instead of at night. On Linux only the AppImage can self-update; .deb and .rpm users are told to download the new package.
- S6. Spanish and English, light and dark, sentence case, no AI attribution anywhere.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S1, S3, S4, S6 | delegated writer R (parallel) | done | 1b9d2eb |
| T2 | S2, S5, S6 | delegated writer U (parallel) | done | ec88643, c550b6f |
| T3 | S2, S5 | inline: signing secret, merge PR, tag, watch CI, verify release | pending | |

Risk: item 2 (update signing key) and item 5 (release CI, installers): independent verifier before tagging.

## Log

- L1 (2026-12-22, user): "laza una agren especializado de en el redme agrega fotos del producito publicar una release crear un logo y poner los botones para descargar de widows y linux ademas, laza un agente en que desarrolle la forma de que las personas no tnega que bajase cada acutlizacion sion que el cheqeu si hay aculizacioens en el rpo cada dia en al nuche o agrega un boton en la configuracion de buiscar aculizcioens y descargar la aculizacion"
- L2: R and U done. U paused once: pnpm add would have written through the shared node_modules symlink; the parent gave the worktree its own node_modules after R finished. Signing key at ~/.tauri/egaku-updater.key (no password), public key in tauri.conf.json.
- L3: Independent verifier: no blockers; applied its note to prefer NSIS in latest.json. Local signed AppImage build OK (Egaku_0.3.0_amd64.AppImage + .sig). pnpm test 1046 passed, tsc clean, cargo test passed.
