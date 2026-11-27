import json
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent
PDF_PATH = ROOT / "documents" / "sample.pdf"
OUTPUT_PATH = ROOT / "data" / "pages.json"


def load_document():
    """Extract selectable text from each PDF page and persist it as JSON."""
    if not PDF_PATH.is_file():
        raise FileNotFoundError(f"PDF not found: {PDF_PATH}")

    reader = PdfReader(str(PDF_PATH))
    pages = []
    has_selectable_text = False

    for page_number, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""
        has_selectable_text = has_selectable_text or bool(text.strip())
        pages.append({"page": page_number, "text": text})

    if not has_selectable_text:
        raise ValueError(f"No selectable text found in {PDF_PATH}")

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(
        json.dumps(pages, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return pages


if __name__ == "__main__":
    pages = load_document()
    print(f"Extracted text from {len(pages)} PDF pages into {OUTPUT_PATH}.")
