import json
from pathlib import Path

CHUNK_SIZE = 500
CHUNK_OVERLAP = 100
INPUT_PATH = Path("data/cleaned.json")
OUTPUT_PATH = Path("data/chunks.json")


def create_chunks():
    """Split cleaned page text into overlapping, page-aware chunks."""
    if CHUNK_SIZE <= 0:
        raise ValueError("CHUNK_SIZE must be greater than zero")
    if not 0 <= CHUNK_OVERLAP < CHUNK_SIZE:
        raise ValueError("CHUNK_OVERLAP must be between zero and CHUNK_SIZE")

    pages = json.loads(INPUT_PATH.read_text(encoding="utf-8"))
    step = CHUNK_SIZE - CHUNK_OVERLAP
    chunks = []

    for page in pages:
        text = page.get("text", "").strip()
        for start in range(0, len(text), step):
            chunk_text = text[start : start + CHUNK_SIZE].strip()
            if chunk_text:
                chunks.append(
                    {
                        "id": f"chunk_{len(chunks)}",
                        "page": int(page["page"]),
                        "text": chunk_text,
                    }
                )

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(
        json.dumps(chunks, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return chunks


if __name__ == "__main__":
    chunks = create_chunks()
    print(f"Created {len(chunks)} chunks in {OUTPUT_PATH}.")
