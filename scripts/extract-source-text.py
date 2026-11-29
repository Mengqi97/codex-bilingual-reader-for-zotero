"""Extract page-separated text using the bundled PDF runtime."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(sys.executable).resolve().parents[1] / 'site-packages'))
import pymupdf
with pymupdf.open(sys.argv[1]) as document:
    Path(sys.argv[2]).write_text('\f'.join(page.get_text() for page in document), encoding='utf-8')
