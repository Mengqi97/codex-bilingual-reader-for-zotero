import importlib.util
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

try:
    import pymupdf
except ImportError:
    pymupdf = None


@unittest.skipIf(pymupdf is None, "PyMuPDF is optional outside the PDF runtime")
class ReadingMediaTests(unittest.TestCase):
    def test_numeric_cells_use_original_geometry_without_rewriting_other_cells(self):
        script = Path(__file__).parents[1] / "scripts" / "extract-reading-media.py"
        spec = importlib.util.spec_from_file_location("reading_media_numbers", script)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        values = {0: "72.4", 1: "3.14", 2: "Method A", 3: "99.2"}
        page = SimpleNamespace(get_textbox=lambda rect: values[int(rect.x0)])
        table = SimpleNamespace(
            extract=lambda: [["72 4\n.", "3.14", "Method\nA", "92.2", None]],
            rows=[SimpleNamespace(cells=[(i, 0, i + 1, 1) for i in range(4)] + [None])],
        )
        self.assertEqual(module.extract_table_rows(page, table),
                         [["72.4", "3.14", "Method\nA", "92.2", None]])

    def test_horizontal_rule_table_preserves_preview_and_rows(self):
        script = Path(__file__).parents[1] / "scripts" / "extract-reading-media.py"
        spec = importlib.util.spec_from_file_location("reading_media_table", script)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder) / "table.pdf"
            doc = pymupdf.open()
            page = doc.new_page()
            page.insert_text((50, 70), "Table 1. Results")
            for y in (85, 110, 135, 160, 185, 210):
                page.draw_line((50, y), (300, y))
            for y, values in zip((102, 127, 152, 177, 202), (("Method", "Score"), ("Baseline", "51.2"), ("Ours", "72.4"), ("Other", "62.1"), ("Final", "63.2"))):
                for x, value in zip((60, 210), values):
                    page.insert_text((x, y), value)
            doc.save(source)
            doc.close()
            result = module.extract_media(source)
        self.assertEqual(len(result["tables"]), 1)
        table = result["tables"][0]
        self.assertEqual(table["page"], 1)
        self.assertTrue(table["dataURL"].startswith("data:image/png;base64,"))
        self.assertIn("72.4", str(table["rows"]))

    def test_raster_image_and_all_pages_are_embedded(self):
        script = Path(__file__).parents[1] / "scripts" / "extract-reading-media.py"
        spec = importlib.util.spec_from_file_location("reading_media", script)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder) / "source.pdf"
            doc = pymupdf.open()
            page = doc.new_page()
            pixmap = pymupdf.Pixmap(pymupdf.csRGB, pymupdf.IRect(0, 0, 100, 80), False)
            pixmap.clear_with(180)
            page.insert_image(pymupdf.Rect(50, 80, 250, 240), pixmap=pixmap)
            page.insert_text((50, 265), "Figure 1. Original figure caption.")
            doc.new_page().insert_text((50, 50), "Plain second page")
            doc.set_toc([[1, "Introduction", 1], [2, "Results", 2]])
            doc.save(source)
            doc.close()
            result = module.extract_media(source)
        self.assertEqual([i["page"] for i in result["images"] if i["kind"] == "page"], [1, 2])
        self.assertTrue(any(i["kind"] == "region" for i in result["images"]))
        self.assertTrue(any(i.get("figureNumber") == 1 and "Original figure caption" in i["anchorText"] for i in result["images"]))
        self.assertTrue(all(i["dataURL"].startswith("data:image/jpeg;base64,") for i in result["images"]))
        self.assertEqual(result["outline"], [{"level": 1, "label": "Introduction", "page": 1}, {"level": 2, "label": "Results", "page": 2}])


if __name__ == "__main__":
    unittest.main()
