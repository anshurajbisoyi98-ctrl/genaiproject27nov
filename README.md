# AIBot

AIBot helps you find thoughtful, personalized gifts and answer questions from your own PDFs. Share what you know about a gift recipient for personalized recommendations, or open the PDF assistant to search and get page-cited answers from your documents.

## How it works

1. **Describe the recipient.** Enter your relationship, their age range, the occasion, your budget, and how well you know them. You can also add their gender/persona, location, and a preferred gift type.
2. **Answer adaptive questions.** AIBot asks follow-up questions about interests, personality, lifestyle, emotional preferences, memories, and constraints. Questions are generated from the recipient details so they can focus on what will make the recommendations more useful.
3. **Explore personalized recommendations.** The results include a recipient profile, a short summary, and typically 6–8 varied gift ideas. Each idea includes a concept, why it suits the recipient, personalization tips, an approximate budget, effort level, and fit scores. AIBot also highlights a best match and suggests how to present the gift and what message to include.
4. **Compare and refine.** Use Grid or List to browse the gift cards, or choose **Matrix** to compare all recommendations in one table. The matrix lists each idea's category and budget alongside four scores out of 10: uniqueness, emotional impact, practicality, and occasion fit. The best-match row is highlighted; on narrow screens, scroll the table horizontally to see every score. Refine suggestions with quick prompts or the AI chat, and start over whenever you want to enter a different recipient.

## Ask your PDFs: multi-query hybrid RAG

Open **Ask your PDFs** from the landing page to use AIBot's document question-answering workflow. Upload up to four text-based PDFs and ask questions that must be answered from those documents.

### Retrieval pipeline

1. **Extract and chunk.** PDF.js reads each page and preserves its file name and one-based page number. Repeated page lines and page-number-only lines are removed, then page text is split into recursive 800-character chunks with 120 characters of overlap. Page boundaries are kept so every retrieved chunk can be cited. Scanned PDFs have no selectable text and must be OCR-processed before upload.
2. **Embed once per index.** Chunks are embedded in batches with Gemini's `gemini-embedding-001` model using the `RETRIEVAL_DOCUMENT` task type. The vectors and chunk text stay in the current browser tab's memory; refreshing clears the index.
3. **Expand the question.** Multi-query mode asks the configured Gemini model for up to three alternate search phrasings and retains the original question. Each query is embedded as `RETRIEVAL_QUERY`, matching the document embedding task.
4. **Search two ways.** Dense search ranks chunks by cosine similarity. Hybrid mode also runs BM25 keyword search, which helps find exact names, numbers, and codes that semantic search may miss. Disable either option in the interface to compare retrieval behavior.
5. **Fuse and optionally rerank.** Reciprocal rank fusion (RRF, rank constant 60) merges the ranked lists without comparing their incompatible raw scores. With **Gemini reranking** enabled, the top 20 candidates are rescored for relevance by the configured Gemini model and the best eight continue. This adds a model-based reranking step inspired by the teacher demo's Cross-Encoder stage, but it is not itself a Cross-Encoder. Turn it off to compare the RRF ranking directly.
6. **Answer with citations.** The top eight chunks are sent to Gemini with instructions to answer only from the supplied passages and cite them as `[S1]`, `[S2]`, etc. If the evidence is insufficient, the model is instructed to say it does not know. The result shows the search queries, retrieved page excerpts, RRF and optional reranking scores, and elapsed time so you can inspect a run.

### Evaluate retrieval and answers

After an answer is generated, expand the optional benchmark fields to evaluate the run:

- Enter relevant pages using the exact displayed PDF filename and page number, such as `guide.pdf:2, guide.pdf:5`. A page is relevant when any indexed chunk from it appears in the retrieved results. **Hit Rate@5** is 1 when a relevant chunk appears in the first five results and 0 otherwise; **MRR** is the reciprocal rank of the first relevant chunk. Leave the field blank to omit retrieval metrics.
- Optionally provide a verified reference answer. Gemini scores answer **groundedness** against retrieved passages and **correctness** against the reference answer. Correctness is `—` when no reference is supplied; the judge does not guess. A phrase-based refusal detector reports whether the answer matches a small set of common refusal phrases.
- Repeat evaluations with different retrieval settings to compare results in the evaluation matrix. It shows each run and averages Hit Rate@5, MRR, groundedness, correctness, refusal rate, and answer latency. Latency is measured for search, optional reranking, and answer generation, excluding the judge request. Runs exist only in the current tab and can be cleared; no cost estimate is shown.

Evaluation is a diagnostic aid, not a guarantee of quality: LLM judge scores can vary, and retrieval scores depend on accurate page labels. The evaluation request sends the question, retrieved passages, generated answer, and optional reference answer to the configured Gemini judge model. `GEMINI_JUDGE_MODEL` selects that model and defaults to `GEMINI_MODEL`.

## APIs and services

The only external service required for PDF RAG is the **Google Gemini API**. Create a key in [Google AI Studio](https://aistudio.google.com/apikey) and set `GEMINI_API_KEY` in `.env.local`. Gemini handles document/query embeddings, optional query rewriting, grounded answers, optional reranking, and optional evaluation. `GEMINI_MODEL` selects the generation model; `GEMINI_JUDGE_MODEL` optionally selects a separate model for reranking and evaluation. No Cohere, ChromaDB, Python service, or Cross-Encoder download is required.

The browser calls these AIBot route handlers; you do not need to configure separate keys for them:

| Method and route | Purpose |
| --- | --- |
| `POST /api/rag/ingest` | Extract page text and create chunks from uploaded PDFs. |
| `POST /api/rag/embed` | Embed document chunks or search queries with Gemini. |
| `POST /api/rag/prepare-query` | Optionally rewrite a question and embed its search queries. |
| `POST /api/rag/rerank` | Optional Gemini relevance reranking of the top 20 candidates. |
| `POST /api/rag/answer` | Generate a grounded answer from retrieved passages. |
| `POST /api/rag/evaluate` | Judge groundedness and optional reference-answer correctness. |
| `POST /api/adaptive-questions` | Generate follow-up questions for the gift flow. |
| `POST /api/gift` | Generate or refine gift recommendations. |

Unlike the teacher demo's persistent ChromaDB index, AIBot keeps extracted text and vectors in the current browser tab. Uploading and indexing a PDF starts the workflow; refreshing clears that in-memory index.

### Limits and data handling

- Upload up to four PDFs, 10 MB per file and 20 MB combined. The combined documents may contain up to 500 pages and produce up to 500 chunks.
- Text is extracted in memory; PDFs and indexes are not written to disk. Chunk text is sent to Gemini for embeddings, and retrieved passages are sent to Gemini to generate the answer. Do not upload documents you are not allowed to share with that provider.
- This feature requires `GEMINI_API_KEY`; unlike gift generation, PDF RAG has no offline demo mode. `GEMINI_MODEL` controls query rewriting and answer generation. `GEMINI_JUDGE_MODEL` optionally controls reranking and evaluation. Embeddings use `gemini-embedding-001`.
- Retrieval output is evidence for review, not a correctness guarantee. Check the cited page in the source PDF, especially for scanned layouts, tables, formulas, and multi-column pages.

## Run locally

```bash
npm install
cp .env.example .env.local
# Add your Google AI Studio key to .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Without `GEMINI_API_KEY`, gift discovery uses sample demo recommendations, so you can try that flow without an API key. Demo results are examples, not recommendations generated from the recipient's answers. PDF RAG requires a key.

## Configuration

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | For AI features | Google AI Studio API key. Gift discovery falls back to demo recommendations without it; PDF RAG requires it. |
| `GEMINI_MODEL` | No | Gemini model for gift generation, query rewriting, and answers. Defaults to `gemini-2.5-flash`. |
| `GEMINI_JUDGE_MODEL` | No | Gemini model for RAG reranking, groundedness, and correctness evaluation. Defaults to `GEMINI_MODEL`. |

## Project structure

- `app/page.tsx` — the discovery flow and results page.
- `app/rag/page.tsx` — the PDF question-answering workspace.
- `app/api/adaptive-questions/route.ts` — generates follow-up questions.
- `app/api/gift/route.ts` — generates or refines recommendations, with a demo fallback.
- `app/api/rag/` — PDF ingestion, embedding, query expansion, and grounded answer endpoints.
- `app/api/rag/rerank/route.ts` — optionally reranks the top retrieval candidates with Gemini.
- `app/api/rag/evaluate/route.ts` — validates evaluator inputs and judges groundedness and optional correctness.
- `components/` — forms, question flow, recommendation cards, result views, refinement chat, and the RAG workspace.
- `lib/rag.ts` — page chunking, cosine similarity, BM25, reciprocal rank fusion, and hybrid retrieval.
- `lib/rag-evaluation.ts` — Hit@k, MRR, refusal detection, and evaluation summaries.
- `lib/prompts.ts` — AI prompts and demo recommendations.
- `lib/types.ts` — shared application data types.
- `lib/validation.ts` — parses and validates recommendation responses.
- `lib/gemini.ts` — Gemini client configuration.
- `next.config.ts` — keeps PDF.js external so its Node worker can load correctly in route handlers.

## Scripts

- `npm run dev` — start the development server
- `npm run lint` — run ESLint
- `npm run build` — create a production build
- `npm run start` — serve the production build
