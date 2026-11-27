# Basic PDF RAG Chatbot & Visual Workbench

A modular PDF question-answering project with a command-line pipeline and a local FastAPI workbench. The live retrieval path uses Sentence Transformers embeddings, a persistent ChromaDB collection, a Cross-Encoder reranker, and Gemini for grounded answers. If the models, API key, or sample PDF are not ready, the browser workbench runs with a built-in three-page AI/ML/RAG demo.

## Requirements

- Python 3.10 or newer
- A text-based PDF at `documents/sample.pdf` for live indexing
- A Gemini API key for generated live answers

## Setup

Create and activate a virtual environment, then install the project dependencies:

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Copy `.env.example` to `.env` and add your Google AI Studio key:

```bash
cp .env.example .env
```

```dotenv
GEMINI_API_KEY=your_real_gemini_api_key
```

Place a selectable-text PDF at `documents/sample.pdf`. The placeholder file in `documents/` explains the expected location. Scanned/image-only PDFs need OCR before ingestion. PDFs and local indexes are ignored by Git.

## Run the CLI pipeline

Run each command from the repository root, in order:

```bash
python load_document.py
python clean_document.py
python chunk_document.py
python vector_database.py
python evaluation.py
python chatbot.py
```

The pipeline extracts each PDF page to `data/pages.json`, cleans it into `data/cleaned.json`, and writes overlapping 500-character chunks to `data/chunks.json`. `vector_database.py` embeds chunks with `sentence-transformers/all-MiniLM-L6-v2` and stores them in `chroma_db/`. The evaluator reports binary Hit Rate@5 for the configured questions; the chatbot starts an interactive prompt where you can ask questions about the indexed document.

`evaluation.py` exposes `test_dataset` near the top of the file. Each item can specify `question` and `relevant_ids`, for example `["chunk_0"]`. If IDs are not supplied, set `relevant_text` to a phrase that should occur in a relevant retrieved passage. Update the three sample questions and labels to match your own PDF before interpreting the score.

## Launch the FastAPI Web UI

From the activated virtual environment:

```bash
python app.py
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). On page load the workbench checks readiness, indexes `documents/sample.pdf` when live dependencies are available, or loads the built-in demo otherwise. It then asks a sample RAG question and runs the retrieval evaluation automatically.

The left panel shows filterable chunks. The right panel compares vector search with Cross-Encoder reranking, displays the grounded answer, and reports Hit Rate@5. Use **Demo** to switch back to local demonstration data or **Index sample.pdf** to request live indexing.

## Deploy the workbench to Netlify

The browser UI is static, but its API is a Python FastAPI application. Netlify serves the UI from `static/` and routes `/api/*` through a Netlify Function to a separate FastAPI service.

1. In Render, create a **Blueprint** from this repository's `main` branch. `render.yaml` creates a free demo API using `requirements-web.txt`; wait for its health check to pass and copy the service's HTTPS origin (for example, `https://your-service.onrender.com`).
2. In the Netlify site connected to this repository, set the `RAG_API_URL` environment variable to that origin. Make it available to **Functions**; do not include a path such as `/api`.
3. Trigger a new Netlify deploy. `netlify.toml` publishes `static/`, and the `/api/*` function proxy forwards requests to Render.

The free Render service may sleep when idle, so its first request can take longer. This deployment configuration intentionally runs the built-in demo: live PDF indexing and Gemini answers require the full dependencies from `requirements.txt`, a configured `GEMINI_API_KEY`, an available PDF, and persistent storage for the vector index. Do not commit the API key or PDF to the repository.

## API endpoints

| Method and route | Purpose |
| --- | --- |
| `GET /` | Serve the workbench. |
| `GET /api/status` | Report PDF, API-key, dependency, and index readiness. |
| `POST /api/ingest?use_demo=true` | Load the built-in demo; pass `false` to index the sample PDF when dependencies are installed. |
| `POST /api/ask` | Retrieve, rerank, and answer a question. |
| `POST /api/evaluate` | Evaluate the configured dataset or a supplied dataset using Hit Rate@K. |
| `/static/*` | Serve workbench assets. |

The live Gemini model is set to `gemini-3.8-flash` in `chatbot.py`. If the configured model is unavailable for your account, change `GEMINI_MODEL` in that module to a model enabled for your Gemini API key.

## Data and evaluation notes

- The live pipeline persists document vectors in `chroma_db/` and intermediate page/chunk JSON in `data/`; both directories are ignored by Git.
- `documents/*.pdf`, `.env`, virtual environments, and Python bytecode are also excluded from version control.
- The demo path uses local token cosine similarity and phrase/overlap scoring. It demonstrates the UI and endpoint contracts; it is not a learned embedding or Cross-Encoder benchmark.
- Hit Rate@5 is 1 when any relevant chunk appears in the first five results, otherwise 0. The aggregate is the mean of per-question binary scores. Labels must match the indexed PDF to make the metric meaningful.
- Gemini generation failures in live mode return the top retrieved passage with a brief availability notice, so retrieved evidence remains inspectable.
