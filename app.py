import importlib.util
import logging
import math
import os
import re
from collections import Counter
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from clean_document import clean_text
from evaluation import test_dataset

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

ROOT = Path(__file__).resolve().parent
PDF_PATH = ROOT / "documents" / "sample.pdf"
STATIC_PATH = ROOT / "static"
CHUNK_SIZE = 500
CHUNK_OVERLAP = 100

STATE = {"mode": "demo", "pages": [], "cleaned_pages": [], "chunks": []}

DEMO_PAGES = [
    {
        "page": 1,
        "text": (
            "Artificial intelligence (AI) is the field of building computer systems "
            "that perform tasks associated with human intelligence, such as language "
            "understanding, pattern recognition, planning, and problem solving. AI "
            "systems use data and algorithms to make predictions or decisions. A "
            "model is a learned representation that maps input to useful output."
        ),
    },
    {
        "page": 2,
        "text": (
            "Machine learning (ML) is a branch of artificial intelligence in which "
            "systems learn patterns from examples rather than relying only on "
            "handwritten rules. Training adjusts a model using data; evaluation "
            "measures how well it works on examples it has not seen. Supervised "
            "learning uses labeled examples, while unsupervised learning looks for "
            "structure in unlabeled data."
        ),
    },
    {
        "page": 3,
        "text": (
            "Deep learning uses multi-layer neural networks to learn increasingly "
            "complex representations from data. Retrieval-augmented generation "
            "(RAG) combines information retrieval with text generation: a retriever "
            "finds relevant passages, and a language model uses those passages as "
            "context for an answer. Grounded RAG answers should be supported by the "
            "retrieved sources and should acknowledge when evidence is missing."
        ),
    },
]

app = FastAPI(title="PDF RAG Workbench")
app.mount("/static", StaticFiles(directory=STATIC_PATH), name="static")


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    top_k: int = Field(default=5, ge=1, le=20)
    fetch_k: int = Field(default=10, ge=1, le=50)


class EvaluationRequest(BaseModel):
    k: int = Field(default=5, ge=1, le=20)
    dataset: list[dict[str, Any]] | None = None


def _module_installed(module_name):
    try:
        return importlib.util.find_spec(module_name) is not None
    except (ImportError, ModuleNotFoundError, ValueError):
        return False


def _has_real_api_key():
    key = os.getenv("GEMINI_API_KEY", "").strip()
    return bool(key and key != "put_your_gemini_api_key_here")


def _live_dependencies_installed():
    return all(
        _module_installed(module_name)
        for module_name in (
            "pypdf",
            "sentence_transformers",
            "chromadb",
            "google.genai",
        )
    )


def _chunk_pages(pages):
    step = CHUNK_SIZE - CHUNK_OVERLAP
    chunks = []
    for page in pages:
        text = page["text"]
        for start in range(0, len(text), step):
            part = text[start : start + CHUNK_SIZE].strip()
            if part:
                chunks.append(
                    {
                        "id": f"chunk_{len(chunks)}",
                        "page": int(page["page"]),
                        "text": part,
                    }
                )
    return chunks


def _load_demo_state():
    pages = [dict(page) for page in DEMO_PAGES]
    cleaned_pages = [
        {"page": page["page"], "text": clean_text(page["text"])} for page in pages
    ]
    STATE.update(
        mode="demo",
        pages=pages,
        cleaned_pages=cleaned_pages,
        chunks=_chunk_pages(cleaned_pages),
    )


def _tokens(text):
    return re.findall(r"[a-z0-9]+", text.casefold())


_STOP_WORDS = {
    "a",
    "an",
    "and",
    "are",
    "does",
    "explain",
    "for",
    "how",
    "is",
    "it",
    "of",
    "the",
    "to",
    "what",
    "when",
    "where",
    "which",
    "who",
    "why",
}


def _demo_similarity(question, text):
    query_tokens = [token for token in _tokens(question) if token not in _STOP_WORDS]
    document_tokens = _tokens(text)
    if not query_tokens or not document_tokens:
        return 0.0, 0.0

    query_counts = Counter(query_tokens)
    document_counts = Counter(document_tokens)
    shared = set(query_counts) & set(document_counts)
    dot_product = sum(query_counts[token] * document_counts[token] for token in shared)
    query_norm = math.sqrt(sum(count * count for count in query_counts.values()))
    document_norm = math.sqrt(
        sum(count * count for count in document_counts.values())
    )
    cosine = dot_product / (query_norm * document_norm) if dot_product else 0.0
    overlap = len(shared) / len(set(query_tokens))
    phrase_bonus = 0.15 if " ".join(query_tokens) in " ".join(document_tokens) else 0
    return cosine, min(1.0, overlap + phrase_bonus)


def _demo_results(question, top_k, fetch_k):
    vector_candidates = []
    for chunk in STATE["chunks"]:
        cosine, overlap = _demo_similarity(question, chunk["text"])
        vector_candidates.append(
            {
                **chunk,
                "distance": float(1 - cosine),
                "_cosine": cosine,
                "_overlap": overlap,
            }
        )

    vector_candidates.sort(key=lambda item: item["_cosine"], reverse=True)
    vector_results = [
        {key: value for key, value in item.items() if not key.startswith("_")}
        for item in vector_candidates[:fetch_k]
    ]

    reranked_candidates = [
        {
            **item,
            "rerank_score": float(item["_cosine"] * 0.65 + item["_overlap"] * 0.35),
        }
        for item in vector_candidates[:fetch_k]
    ]
    reranked_candidates.sort(
        key=lambda item: item["rerank_score"],
        reverse=True,
    )
    reranked_results = [
        {key: value for key, value in item.items() if not key.startswith("_")}
        for item in reranked_candidates[:top_k]
    ]
    return vector_results, reranked_results


@app.get("/")
def home():
    return FileResponse(STATIC_PATH / "index.html")


@app.get("/api/status")
def get_status():
    from evaluation import test_dataset as default_dataset

    api_key_set = _has_real_api_key()
    sentence_transformers_installed = _module_installed("sentence_transformers")
    pdf_exists = PDF_PATH.is_file()
    live_ready = (
        pdf_exists
        and api_key_set
        and sentence_transformers_installed
        and _live_dependencies_installed()
    )
    return {
        "pdf_exists": pdf_exists,
        "api_key_set": api_key_set,
        "sentence_transformers_installed": sentence_transformers_installed,
        "live_ready": live_ready,
        "active_mode": STATE["mode"],
        "pages_count": len(STATE["pages"]),
        "chunks_count": len(STATE["chunks"]),
        "default_dataset": default_dataset,
    }


@app.post("/api/ingest")
def ingest(use_demo: bool = True):
    live_available = (
        not use_demo
        and PDF_PATH.is_file()
        and _module_installed("pypdf")
        and _module_installed("sentence_transformers")
        and _module_installed("chromadb")
    )
    if live_available:
        try:
            from chunk_document import create_chunks
            from clean_document import clean_document as clean_pages
            from load_document import load_document
            from vector_database import store_vectors

            pages = load_document()
            cleaned_pages = clean_pages()
            chunks = create_chunks()
            store_vectors()
            STATE.update(
                mode="live",
                pages=pages,
                cleaned_pages=cleaned_pages,
                chunks=chunks,
            )
            return {
                "mode": "live",
                "pages_count": len(pages),
                "chunks_count": len(chunks),
                "message": "PDF extracted, cleaned, chunked, and indexed.",
                "pages": pages,
                "chunks": chunks,
            }
        except (FileNotFoundError, ValueError) as error:
            raise HTTPException(status_code=400, detail=str(error)) from error
        except Exception:
            logger.exception("Live PDF indexing failed")
            raise HTTPException(
                status_code=503,
                detail="Live indexing failed. Check the PDF and model dependencies.",
            )

    _load_demo_state()
    return {
        "mode": "demo",
        "pages_count": len(STATE["pages"]),
        "chunks_count": len(STATE["chunks"]),
        "message": "Loaded the built-in three-page AI, ML, and RAG demo.",
        "pages": STATE["pages"],
        "chunks": STATE["chunks"],
    }


@app.post("/api/ask")
def ask(request: AskRequest):
    question = request.question.strip()
    if not question:
        raise HTTPException(status_code=422, detail="Question cannot be blank.")

    if STATE["mode"] == "live":
        try:
            from cross_encoder import rerank_documents
            from vector_database import retrieve_documents

            vector_results = retrieve_documents(question, top_k=request.fetch_k)
            reranked_results = rerank_documents(
                question,
                top_k=request.top_k,
                fetch_k=request.fetch_k,
            )
        except Exception:
            logger.exception("Live retrieval failed")
            raise HTTPException(
                status_code=503,
                detail="Live retrieval failed. Re-index the PDF and check model dependencies.",
            )

        try:
            from chatbot import ask_question

            answer = ask_question(question)
            notice = None
        except Exception:
            logger.exception("Gemini answer generation failed")
            fallback = (reranked_results or vector_results or [None])[0]
            if fallback is None:
                return {
                    "answer": "I don't know. The answer is not in the document.",
                    "notice": "Gemini is unavailable and no grounded passage was retrieved.",
                    "vector_results": vector_results,
                    "reranked_results": reranked_results,
                }
            answer = (
                "Gemini is temporarily unavailable. The top retrieved passage is:\n\n"
                f"[Page {fallback['page']}] {fallback['text']}"
            )
            notice = "Gemini request failed; showing the top retrieved passage."

        return {
            "answer": answer,
            "notice": notice,
            "vector_results": vector_results,
            "reranked_results": reranked_results,
        }

    vector_results, reranked_results = _demo_results(
        question,
        request.top_k,
        request.fetch_k,
    )
    best = reranked_results[0] if reranked_results else None
    if not best or best["rerank_score"] <= 0.05:
        answer = "I don't know. The answer is not in the document."
    else:
        answer = (
            "Based on the document:\n\n"
            f"[Page {best['page']}] {best['text']}"
        )
    return {
        "answer": answer,
        "notice": "Demo mode uses local token similarity; no external model is called.",
        "vector_results": vector_results,
        "reranked_results": reranked_results,
    }


@app.post("/api/evaluate")
def evaluate(request: EvaluationRequest):
    dataset = request.dataset if request.dataset is not None else test_dataset
    rows = []
    hits = 0

    for item in dataset:
        question = str(item.get("question", "")).strip()
        if not question:
            continue
        relevant_ids = item.get("relevant_ids") or []
        relevant_text = str(item.get("relevant_text", "")).casefold()

        if STATE["mode"] == "live":
            try:
                from cross_encoder import rerank_documents

                retrieved = rerank_documents(
                    question,
                    top_k=request.k,
                    fetch_k=max(request.k * 2, 10),
                )
            except Exception:
                logger.exception("Live retrieval evaluation failed")
                raise HTTPException(
                    status_code=503,
                    detail="Live evaluation failed. Check the indexed collection.",
                )
        else:
            _, retrieved = _demo_results(
                question,
                request.k,
                max(request.k * 2, 10),
            )

        if not relevant_ids and relevant_text:
            relevant_ids = [
                document["id"]
                for document in retrieved
                if relevant_text in document["text"].casefold()
            ]

        retrieved_ids = [document["id"] for document in retrieved]
        hit = 0
        for document in retrieved[: request.k]:
            if document["id"] in relevant_ids or (
                relevant_text and relevant_text in document["text"].casefold()
            ):
                hit = 1
                break

        hits += hit
        rows.append(
            {
                "question": question,
                "relevant_ids": relevant_ids,
                "retrieved_ids": retrieved_ids,
                "hit_rate": hit,
                "retrieved": retrieved,
            }
        )

    total = len(rows)
    return {
        "k": request.k,
        "total": total,
        "hits": hits,
        "hit_rate": hits / total if total else 0.0,
        "rows": rows,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)
