#!/usr/bin/env python3
"""Reduce BabelDOC's duplicated inner margins without nesting its text layer."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path


def load_pymupdf():
    portable_root = Path(sys.executable).resolve().parents[1]
    sys.path.insert(0, str(portable_root / "site-packages"))
    import pymupdf  # type: ignore

    return pymupdf


def compact(input_path: Path, output_path: Path, trim_points: float) -> None:
    pymupdf = load_pymupdf()
    source = pymupdf.open(input_path)
    destination = pymupdf.open()
    try:
        destination.insert_pdf(source)
        for page in destination:
            width = page.rect.width
            height = page.rect.height
            half_width = width / 2
            trim = min(max(0.0, trim_points), half_width * 0.2)
            if width < height * 1.2 or trim <= 0 or page.rotation:
                continue

            # BabelDOC's dual page contains one top-level Form XObject for each
            # language. Re-embedding the complete page twice with show_pdf_page
            # adds another Form layer. PDF.js then misplaces selection boxes for
            # CJK text even though the page still renders correctly. Clip and
            # transform the original two forms in the page content stream so the
            # visible glyphs and selectable character coordinates share exactly
            # the same transform.
            top_level_forms = sorted(
                (entry for entry in page.get_xobjects() if entry[2] == 0),
                key=lambda entry: entry[3][0],
            )
            contents = page.get_contents()
            if len(top_level_forms) != 2 or len(contents) != 1:
                continue
            left_form, right_form = top_level_forms
            left_box = pymupdf.Rect(left_form[3])
            right_box = pymupdf.Rect(right_form[3])
            tolerance = 2.0
            if (
                abs(left_box.x0) > tolerance
                or abs(left_box.x1 - half_width) > tolerance
                or abs(right_box.x0 - half_width) > tolerance
                or abs(right_box.x1 - width) > tolerance
            ):
                continue

            compact_half = half_width - trim
            translation = -2 * trim
            stream = (
                f"q 0 0 {compact_half:g} {height:g} re W n /{left_form[1]} Do Q\n"
                f"q {compact_half:g} 0 {compact_half:g} {height:g} re W n "
                f"1 0 0 1 {translation:g} 0 cm /{right_form[1]} Do Q\n"
            ).encode("ascii")
            destination.update_stream(contents[0], stream)
            page.set_mediabox(pymupdf.Rect(0, 0, width - 2 * trim, height))

        destination.set_metadata(source.metadata)
        if table_of_contents := source.get_toc():
            destination.set_toc(table_of_contents)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        destination.save(output_path, garbage=4, deflate=True)
    finally:
        destination.close()
        source.close()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("input_pdf", type=Path)
    parser.add_argument("output_pdf", type=Path)
    parser.add_argument("--trim-points", type=float, default=80.0)
    args = parser.parse_args()
    compact(args.input_pdf, args.output_pdf, args.trim_points)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
