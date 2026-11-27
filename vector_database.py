import json
from pathlib import Path

import chromadb

from embeddings import create_embeddings

ROOT = Path(__file__).resolve().parent
CHUNKS_PATH = ROOT / "data" / "chunks.json"
DB_PATH = str(ROOT / "chroma_db")
COLLECTION_NAME = "rag_documents"

client = chromadb.PersistentClient(path=DB_PATH)
collection = client.get_or_create_collection(
    name=COLLECTION_NAME,
    metadata={"hnsw:space": "cosine"},
)


def store_vectors():
    """Replace the persisted collection contents with the current chunk file."""
    chunks = json.loads(CHUNKS_PATH.read_text(encoding="utf-8"))
    existing_ids = collection.get()["ids"]
    if existing_ids:
        collection.delete(ids=existing_ids)
    if not chunks:
        return 0

    vectors = create_embeddings([chunk["text"] for chunk in chunks])
    collection.add(
        ids=[chunk["id"] for chunk in chunks],
        documents=[chunk["text"] for chunk in chunks],
        embeddings=vectors.tolist(),
        metadatas=[{"page": int(chunk["page"])} for chunk in chunks],
    )
    return len(chunks)


def retrieve_documents(question, top_k=5):
    if top_k <= 0 or collection.count() == 0:
        return []

    query_vector = create_embeddings([question])[0]
    results = collection.query(
        query_embeddings=[query_vector.tolist()],
        n_results=min(top_k, collection.count()),
        include=["documents", "metadatas", "distances"],
    )

    documents = []
    for index, chunk_id in enumerate(results["ids"][0]):
        documents.append(
            {
                "id": chunk_id,
                "text": results["documents"][0][index],
                "page": int(results["metadatas"][0][index]["page"]),
                "distance": float(results["distances"][0][index]),
            }
        )
    return documents


if __name__ == "__main__":
    count = store_vectors()
    print(f"Stored {count} vectors in the {COLLECTION_NAME} collection.")
