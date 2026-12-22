#!/usr/bin/env python3
"""Builds the TrueType fonts embedded by the vector PDF export.

Reads the latin and latin-ext .woff subsets from the @fontsource packages,
merges each pair into one TTF and writes it to src/export/pdf/fonts/.
Needs fontTools (no brotli: only .woff files are read).

    python3 scripts/build-pdf-fonts.py
"""
import shutil
from pathlib import Path

from fontTools.merge import Merger
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
MODULES = ROOT / "node_modules" / "@fontsource"
OUT = ROOT / "src" / "export" / "pdf" / "fonts"

# output name -> (package, file stem)
FONTS = {
    "SourceSerif4-Regular": ("source-serif-4", "source-serif-4-{}-400-normal"),
    "SourceSerif4-Bold": ("source-serif-4", "source-serif-4-{}-700-normal"),
    "SourceSerif4-Italic": ("source-serif-4", "source-serif-4-{}-400-italic"),
    "SourceSerif4-BoldItalic": ("source-serif-4", "source-serif-4-{}-700-italic"),
    "IBMPlexMono-Regular": ("ibm-plex-mono", "ibm-plex-mono-{}-400-normal"),
}

# Layout tables are not used by jsPDF; dropping them keeps the files small.
DROP = ["GPOS", "GSUB", "GDEF", "BASE", "STAT", "gasp"]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (package, stem) in FONTS.items():
        files = [MODULES / package / "files" / (stem.format(subset) + ".woff") for subset in ("latin", "latin-ext")]
        merged = Merger().merge([str(f) for f in files])
        for tag in DROP:
            if tag in merged:
                del merged[tag]
        merged.flavor = None
        target = OUT / f"{name}.ttf"
        merged.save(target)
        print(f"{target.relative_to(ROOT)}: {target.stat().st_size} bytes, {len(TTFont(target).getGlyphOrder())} glyphs")
    shutil.copyfile(MODULES / "source-serif-4" / "LICENSE", OUT / "OFL-SourceSerif4.txt")
    shutil.copyfile(MODULES / "ibm-plex-mono" / "LICENSE", OUT / "OFL-IBMPlexMono.txt")


if __name__ == "__main__":
    main()
