<div align="center">

<img src="assets/logo-wordmark.svg" alt="Egaku" width="360">

**Write documents that mix text, diagrams, charts and images, then export them to Markdown, PDF or PNG.**

[![Latest release](https://img.shields.io/github/v/release/DanielPuertaBernal/egaku?style=flat-square&color=2b4c7e&label=release)](https://github.com/DanielPuertaBernal/egaku/releases/latest)
[![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20Linux-1c2430?style=flat-square)](https://github.com/DanielPuertaBernal/egaku/releases/latest)
[![Built with Tauri](https://img.shields.io/badge/built%20with-Tauri%202-c8372d?style=flat-square)](https://tauri.app)

[![Download for Windows](https://img.shields.io/badge/Download%20for-Windows-2b4c7e?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/DanielPuertaBernal/egaku/releases/latest)
[![Download for Linux](https://img.shields.io/badge/Download%20for-Linux-1c2430?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/DanielPuertaBernal/egaku/releases/latest)

</div>

<p align="center">
  <img src="docs/images/document-light.png" alt="An Egaku document with a heading, paragraphs, an architecture diagram and a bar chart" width="720">
</p>

Egaku (描く, "to draw" in Japanese) is a desktop app for people who explain things with more than words. A document is a stack of blocks: text, images, data charts and free-form diagrams drawn in Egaku's own canvas editor. Everything is stored locally in one file, with no account and no server.

<table>
<tr>
<td width="33%" valign="top"><b>📝 Documents</b><br>Headings, lists, quotes, code and images in one clean page.</td>
<td width="33%" valign="top"><b>🧩 Diagrams</b><br>A built-in canvas with 120+ shapes in seven libraries: basic, flowchart, UML, entity-relationship, infrastructure, network and cloud.</td>
<td width="33%" valign="top"><b>📊 Tables and charts</b><br>Data tables with spreadsheet formulas, and charts linked to them that update as the numbers change.</td>
</tr>
<tr>
<td valign="top"><b>📤 Export</b><br>Markdown with assets, vector PDF, or one long PNG.</td>
<td valign="top"><b>🌗 Your way</b><br>Spanish or English, light or dark, following your system by default.</td>
<td valign="top"><b>🔄 Always current</b><br>Signed automatic updates, checked at launch and every day.</td>
</tr>
</table>

## Download

Go to the [latest release](https://github.com/DanielPuertaBernal/egaku/releases/latest) and pick the file for your system:

| System | File | Notes |
|---|---|---|
| Windows | `*_x64-setup.exe` | Recommended installer |
| Windows | `*.msi` | For managed or scripted installs |
| Linux | `*.AppImage` | Runs anywhere and updates itself from inside the app |
| Linux | `*.deb` | Debian, Ubuntu and derivatives |
| Linux | `*.rpm` | Fedora, openSUSE and derivatives |

### Install

**Windows 10 or 11.** Run `Egaku_x.y.z_x64-setup.exe` and follow the installer. It installs Microsoft Edge WebView2 if your system does not have it yet.

**Linux (AppImage).** Make the file executable and run it:

```sh
chmod +x Egaku_*_amd64.AppImage
./Egaku_*_amd64.AppImage
```

**Linux (Debian, Ubuntu).** `sudo apt install ./Egaku_*_amd64.deb`

**Linux (Fedora, openSUSE).** `sudo dnf install ./Egaku-*.x86_64.rpm` or `sudo zypper install ./Egaku-*.x86_64.rpm`

> **Windows shows a SmartScreen warning?** The installers are not code-signed yet, so Windows may say "Windows protected your PC". Select **More info**, then **Run anyway**.

## What you can do

### Write documents

Documents are made of blocks. Write headings, paragraphs, lists, quotes and code, then drop in an image, a chart or a diagram wherever it belongs. Images can be pasted, dropped on the page or inserted from a file (PNG, JPEG, GIF, WebP).

| Action | How |
|---|---|
| New, open, save, save as | Toolbar, or Ctrl+N, Ctrl+O, Ctrl+S, Ctrl+Shift+S |
| Add an image | Paste it, drop it on the page, or use **Image** |
| Add a table | **Table**, then type; Tab moves right, Enter starts the next row |
| Add a chart | **Chart**, then **Edit data**; or select a range in a table and press **Create chart** |
| Add a diagram | **Diagram**, then double-click it or press **Edit diagram** |
| Export | **Export** → Markdown, PDF or Image (PNG) |

The seal next to the document name is filled when everything is saved and outlined when there are unsaved changes.

### Draw diagrams

Each diagram block opens a full canvas editor with a searchable shape library, a properties panel and smart connectors.

<p align="center">
  <img src="docs/images/diagram-editor.png" alt="The diagram editor with the shape library on the left, a cloud architecture on the canvas and the line properties panel on the right" width="720">
</p>

- **Seven shape libraries:** basic, flowchart, UML, entity-relationship, infrastructure, network and cloud. The full list is in [docs/shapes.md](docs/shapes.md).
- **Connectors that stay attached:** draw a line from one shape to another and its ends follow the shapes. The line tool stays on after each line, so you can connect several shapes in a row; press Esc to finish. Switch between straight and orthogonal routes and drag the handles to bend a line.
- **Connector ends:** arrows, UML ends (inheritance, composition, aggregation) and crow's foot ends for entity-relationship models (one, many, zero or many, and more).
- **Line styles:** shapes and connectors can be solid, dashed or dotted.
- **Containers:** zones such as subnets, VPCs and swimlanes hold other shapes.
- **Precise editing:** grouping, copy and paste, rotation, and snapping to the grid and to other shapes (hold Alt to move freely).

Shortcuts: V select, R rectangle, O ellipse, D diamond, T text, L line; Ctrl+G group, Ctrl+Shift+G ungroup; Ctrl+C, Ctrl+X, Ctrl+V and Ctrl+D copy, cut, paste and duplicate; Delete removes; Ctrl+Z and Ctrl+Shift+Z undo and redo; arrow keys nudge (Shift for 10 px); Ctrl+wheel zooms, wheel or Space+drag pans. Drag the round handle above a shape to rotate it (Shift for 15° steps).

### Tables with formulas

A table block works like a small spreadsheet. Type values and formulas, and the totals update as you go.

<p align="center">
  <img src="docs/images/tables.png" alt="A table of sales per region with SUM totals, and a bar chart linked to it" width="720">
</p>

- **Formulas:** `=B2*C2`, ranges such as `A1:B5`, absolute references (`$A$1`) and the operators `+ - * / ^ & %` and comparisons.
- **Functions in English or Spanish:** SUM/SUMA, AVERAGE/PROMEDIO, MIN, MAX, COUNT/CONTAR, ROUND/REDONDEAR, IF/SI, SUMIF/SUMAR.SI, COUNTIF/CONTAR.SI, VLOOKUP/BUSCARV, CONCAT, LEFT/IZQUIERDA, TODAY/HOY and more. Errors read like Excel's: `#DIV/0!`, `#REF!`, `#NAME?`.
- **Spreadsheet habits:** Σ AutoSum, a fill handle that continues series (1, 2, 3…, months, weekdays, "Item 1") and copies formulas, copy and paste with Excel and Google Sheets, insert and delete rows and columns, sorting, number formats (number, percent, currency, date), bold, alignment and column widths.
- **Linked charts:** select a range and press **Create chart**. The chart follows the table: edit a number, add a row, and it updates. Undo reverts both together.

### Chart your data

A chart block is backed by an editable table. Paste cells straight from Excel, Google Sheets or LibreOffice into any cell, pick the chart type (bar, line, area, pie or scatter) and give it a title.

<p align="center">
  <img src="docs/images/chart-editor.png" alt="A bar chart of latency by service next to its editable data table" width="720">
</p>

### Export anywhere

**Export** writes the whole document in the format you need. Exports always use the light appearance.

<p align="center">
  <img src="docs/images/export-menu.png" alt="The Export menu with Markdown, PDF and Image (PNG)" width="560">
</p>

| Format | Result |
|---|---|
| Markdown | `document.md` plus an `assets/` folder with SVG and PNG files |
| PDF | The whole document in A4 pages, with vector diagrams |
| Image (PNG) | The whole document as one long image |

### Spanish and English, light and dark

**Settings** sets the language (Español or English) and the appearance (light or dark). Both follow the system until you choose, and your choice is remembered.

<p align="center">
  <img src="docs/images/document-dark.png" alt="The same document in dark mode" width="720">
</p>

### Stay up to date

Egaku checks for new versions when it starts and again every 24 hours while it is open. You can also check by hand from **Settings** → **Check for updates**. When an update is available, the app asks first, then downloads it, installs it and restarts. Updates are signed.

On Linux only the AppImage can update itself. If you installed the `.deb` or `.rpm`, the app tells you a new version exists and you download the new package from the [releases page](https://github.com/DanielPuertaBernal/egaku/releases/latest).

## Documentation

- [User manual (Spanish)](docs/manual/README.md): every feature step by step, with screenshots.
- [Technical documentation (Spanish)](docs/architecture/README.md): architecture, use cases, flows and export pipelines, with diagrams made in Egaku.
- [File format](docs/file-format.md) and [shape libraries](docs/shapes.md).
- [Updates and releases](docs/updates.md): how updates work and how a release is cut.

## Feedback

Found a bug or have an idea? [Open an issue](https://github.com/DanielPuertaBernal/egaku/issues/new). Please include your system, the Egaku version (shown in **Settings**) and the steps to reproduce.

## Known limitations

- PDF fonts cover Latin scripts (including accents and ñ); Chinese, Japanese, Korean and emoji are not embedded yet.
- Orthogonal connector routes avoid the two shapes they connect, not other shapes in the way.
- Snapping does not apply to resizing rotated shapes, dragging connector ends or nudging with the arrow keys; several selected elements cannot be rotated together.
- Images copied from a diagram in one document and pasted into another document show as missing, because images belong to their document.

## Files and formats

A document is a single `.egaku` file: a zip with the document JSON, one JSON file per diagram canvas and the embedded images. See [docs/file-format.md](docs/file-format.md) for the layout and [docs/shapes.md](docs/shapes.md) for the shape libraries.

## Development

Egaku is a [Tauri 2](https://tauri.app) app: a Rust core for the document model, persistence and export, and a React + TypeScript UI built with Vite.

```sh
pnpm install
pnpm tauri dev          # run the app
pnpm test               # UI tests (Vitest)
cd src-tauri && cargo test   # format, sessions, exports, IPC contract
pnpm tauri build        # installers for the current platform
```

The npm packages `@tauri-apps/api` and `@tauri-apps/plugin-dialog` are pinned to the same minor versions as the Rust crates; `tauri build` refuses mismatched versions.

Windows installers must be built on Windows (or in CI on a Windows runner).
