import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
INPUT_PATH = ROOT / "data" / "pages.json"
OUTPUT_PATH = ROOT / "data" / "cleaned.json"


def clean_text(text):
    text = re.sub(r"[\x00-\x08\x0b-\x1f\x7f]", " ", text or "")
    return re.sub(r"\s+", " ", text).strip()


def clean_document():
    """Clean extracted page text and persist the cleaned pages."""
    pages = json.loads(INPUT_PATH.read_text(encoding="utf-8"))
    cleaned_pages = [
        {"page": int(page["page"]), "text": clean_text(page.get("text", ""))}
        for page in pages
    ]

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(
        json.dumps(cleaned_pages, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return cleaned_pages


if __name__ == "__main__":
    pages = clean_document()
    print(f"Cleaned {len(pages)} pages into {OUTPUT_PATH}.")
