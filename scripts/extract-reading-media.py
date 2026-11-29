"""Export self-contained page-grouped visuals for a bilingual HTML reader."""
import base64
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(sys.executable).resolve().parents[1] / "site-packages"))
import pymupdf


def extract_table_rows(page, table):
    rows = table.extract()
    # Some PyMuPDF versions reorder decimal points during table extraction.
    # Recover numeric cells from their PDF geometry only when all characters agree.
    for row, geometry in zip(rows, table.rows):
        for index, cell in enumerate(geometry.cells[:len(row)]):
            if cell is None:
                continue
            original = page.get_textbox(pymupdf.Rect(cell)).strip()
            extracted = re.sub(r"\s+", "", str(row[index] or ""))
            if (re.fullmatch(r"[+−-]?\d+(?:[.,]\d+)*(?:%|‰)?", original)
                    and sorted(extracted) == sorted(original)):
                row[index] = original
    return rows


def extract_media(source):
    images = []
    tables = []
    outline = []
    with pymupdf.open(source) as document:
        if document.needs_pass:
            raise ValueError("PDF is password protected")
        outline = [{"level": level, "label": title, "page": page}
                   for level, title, page in document.get_toc()
                   if 1 <= page <= len(document)][:200]
        for page_index, page in enumerate(document):
            bounds = page.rect
            text_blocks = [block for block in page.get_text("dict")["blocks"] if block.get("lines")]
            figure_captions = []
            for block in text_blocks:
                text = "\n".join("".join(span["text"] for span in line["spans"]) for line in block["lines"])
                match = re.match(r"\s*(?:Figure|Fig\.|图)\s*(\d+)\s*[.:：．]", text)
                if match:
                    figure_captions.append({"number": int(match[1]), "text": text, "rect": pymupdf.Rect(block["bbox"])})
            if hasattr(page, "find_tables"):
                detected = list(page.find_tables().tables)
                # Most academic tables have horizontal rules but no vertical borders.
                captions = [pymupdf.Rect(line["bbox"]) for block in page.get_text("dict")["blocks"]
                            for line in block.get("lines", [])
                            if re.match(r"\s*(?:Table\s+\d+[.:]|表\s*\d+)",
                                        "".join(span["text"] for span in line["spans"]))]
                if captions:
                    for table in page.find_tables(vertical_strategy="text", horizontal_strategy="lines", min_words_vertical=2).tables:
                        rect = pymupdf.Rect(table.bbox)
                        near_caption = any(abs(c.y0 - rect.y1) < 85 or abs(c.y1 - rect.y0) < 85 for c in captions)
                        if near_caption and not any(rect.intersects(pymupdf.Rect(t.bbox)) for t in detected):
                            detected.append(table)
                for table_index, table in enumerate(detected):
                    rows = extract_table_rows(page, table)
                    cells = [cell for row in rows for cell in row]
                    # Diagram frames are also lines; reject mostly empty grids.
                    filled = sum(bool(str(cell or "").strip()) for cell in cells)
                    if len(rows) >= 2 and max((len(row) for row in rows), default=0) >= 2 and filled >= len(cells) * .5:
                        rect = pymupdf.Rect(table.bbox)
                        # Extend to the horizontal rules: text-based column detection
                        # can otherwise clip the first/last column of a borderless table.
                        rules = []
                        for drawing in page.get_drawings():
                            for item in drawing["items"]:
                                if item[0] == "l":
                                    a, b = item[1:3]
                                    if abs(a.y - b.y) < 1 and rect.y0 - 40 <= a.y <= rect.y1 + 40 and abs(a.x - b.x) >= rect.width * .7 and min(a.x, b.x) < rect.x1 and max(a.x, b.x) > rect.x0:
                                        rules.append(pymupdf.Rect(min(a.x, b.x), a.y - 1, max(a.x, b.x), a.y + 1))
                        for rule in rules:
                            rect |= rule
                        rect = (rect + (-4, -4, 4, 4)) & bounds
                        preview = page.get_pixmap(matrix=pymupdf.Matrix(2, 2), clip=rect, alpha=False)
                        tables.append({
                            "page": page_index + 1,
                            "caption": f"原文第 {page_index + 1} 页 · 表格 {table_index + 1}（自动识别）",
                            "rows": [[str(cell or "") for cell in row[:30]] for row in rows[:150]],
                            "truncated": len(rows) > 150 or any(len(row) > 30 for row in rows),
                            "bbox": list(table.bbox),
                            "dataURL": "data:image/png;base64," + base64.b64encode(preview.tobytes("png")).decode("ascii"),
                        })
            candidates = []
            for image in page.get_image_info():
                rect = pymupdf.Rect(image["bbox"]) & bounds
                if rect.width >= 55 and rect.height >= 40:
                    candidates.append(rect)
            # Vector plots often have no embedded image object.
            for raw in page.cluster_drawings() if hasattr(page, "cluster_drawings") else []:
                rect = pymupdf.Rect(raw) & bounds
                if (rect.width >= 100 and rect.height >= 65
                    and rect.get_area() >= bounds.get_area() * .025
                    and len(page.get_textbox(rect).strip()) <= 550):
                    candidates.append(rect)
            merged = []
            for rect in candidates:
                rect = (rect + (-6, -6, 6, 6)) & bounds
                again = True
                while again:
                    again = False
                    for previous in list(merged):
                        if rect.intersects(previous):
                            rect |= previous
                            merged.remove(previous)
                            again = True
                merged.append(rect)
            # Always include a page preview: compound figures, tables and
            # captions may be missed by the heuristic region detection.
            grouped = {}
            regions = []
            for rect in sorted(merged, key=lambda r: (r.y0, r.x0)):
                possible = [caption for caption in figure_captions
                            if -8 <= caption["rect"].y0 - rect.y1 <= 110
                            and min(rect.x1, caption["rect"].x1) > max(rect.x0, caption["rect"].x0)]
                caption = min(possible, key=lambda entry: abs(entry["rect"].y0 - rect.y1)) if possible else None
                if caption:
                    number = caption["number"]
                    if number in grouped:
                        grouped[number][0] |= rect
                    else:
                        grouped[number] = [rect | caption["rect"], caption]
                else:
                    regions.append([rect, None])
            regions += list(grouped.values())
            regions.sort(key=lambda entry: (entry[1]["number"] if entry[1] else 10000, entry[0].y0, entry[0].x0))
            regions = regions[:16]
            for region_index, (rect, caption) in enumerate(regions + [[bounds, None]]):
                is_page = region_index == len(regions)
                scale = min(2, (850 if is_page else 1300) / max(rect.width, rect.height))
                pixmap = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), clip=rect, alpha=False)
                data = base64.b64encode(pixmap.tobytes("jpeg", jpg_quality=85)).decode("ascii")
                images.append({
                    "page": page_index + 1, "kind": "page" if is_page else "region",
                    "caption": f"原文第 {page_index + 1} 页 · " + ("完整页面预览" if is_page else f"Figure {caption['number']}" if caption else f"图形区域 {region_index + 1}（自动裁切）"),
                    "figureNumber": caption["number"] if caption else None,
                    "anchorText": caption["text"] if caption else "",
                    "dataURL": "data:image/jpeg;base64," + data,
                    "bbox": list(rect),
                })
            # Render labelled display equations from the PDF itself. Extracted
            # text cannot retain fraction bars, matrices or superscript geometry.
            lines = [line for block in text_blocks for line in block["lines"]]
            seen_equations = set()
            for line in lines:
                label = "".join(span["text"] for span in line["spans"]).strip()
                match = re.fullmatch(r"\((\d{1,3})\)", label)
                if not match or label in seen_equations:
                    continue
                seen_equations.add(label)
                rect = pymupdf.Rect(line["bbox"])
                column_left = bounds.x0 if rect.x0 < bounds.width / 2 else bounds.width / 2
                def mathematical(candidate):
                    total = sum(len(span["text"].strip()) for span in candidate["spans"])
                    math = sum(len(span["text"].strip()) for span in candidate["spans"]
                               if re.search(r"CM(?:MI|SY|EX|R|BX)|Math|Symbol", span["font"], re.I))
                    return math > 0 and (total <= 15 or math >= total * .3)
                nearby = [candidate for candidate in lines
                          if candidate["bbox"][0] >= column_left and candidate["bbox"][2] <= rect.x1 + 4
                          and rect.y0 - 32 < candidate["bbox"][1] < rect.y1 + 8
                          and mathematical(candidate)]
                if not nearby:
                    continue
                for candidate in nearby:
                    rect |= pymupdf.Rect(candidate["bbox"])
                rect = (rect + (-5, -5, 5, 5)) & bounds
                pixmap = page.get_pixmap(matrix=pymupdf.Matrix(3, 3), clip=rect, alpha=False)
                images.append({"page": page_index + 1, "kind": "equation", "equationNumber": int(match[1]),
                               "caption": f"公式 {label} · 原文第 {page_index + 1} 页（原版图像）",
                               "anchorText": page.get_textbox(rect), "bbox": list(rect),
                               "dataURL": "data:image/png;base64," + base64.b64encode(pixmap.tobytes("png")).decode("ascii")})
    return {"version": 4, "images": images, "tables": tables, "outline": outline}


if __name__ == "__main__":
    result = extract_media(sys.argv[1])
    Path(sys.argv[2]).write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
