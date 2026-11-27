'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { EmbeddedQuery, RagChunk, RetrievedChunk, TextChunk, retrieveHybrid } from '@/lib/rag';
import {
  detectRefusal,
  EvaluationRecord,
  hitRateAtK,
  reciprocalRank,
  summarizeEvaluations,
} from '@/lib/rag-evaluation';

type WorkStatus = 'idle' | 'reading' | 'embedding' | 'searching' | 'answering' | 'evaluating';

interface ApiError {
  error?: string;
}

interface IngestResponse {
  chunks: TextChunk[];
  pageCount: number;
}

interface EmbedResponse {
  embeddings: number[][];
}

interface PrepareQueryResponse {
  queries: EmbeddedQuery[];
}

interface AnswerResponse {
  answer: string;
  sources: Array<Pick<RagChunk, 'id' | 'source' | 'page' | 'text'>>;
  citationWarning: boolean;
}

interface AnswerResult extends AnswerResponse {
  question: string;
  queries: string[];
  retrieved: RetrievedChunk[];
  elapsedMs: number;
  useMultiQuery: boolean;
  useHybrid: boolean;
  useReranker: boolean;
}

interface RerankResponse {
  rankings: Array<{ id: string; score: number }>;
}

interface EvaluateResponse {
  groundedness: number;
  correctness: number | null;
  reason: string;
}

async function requestJson<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => ({})) as T & ApiError;
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}.`);
  }
  return data;
}

export default function RagWorkbench() {
  const [files, setFiles] = useState<File[]>([]);
  const [chunks, setChunks] = useState<RagChunk[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [question, setQuestion] = useState('');
  const [useMultiQuery, setUseMultiQuery] = useState(true);
  const [useHybrid, setUseHybrid] = useState(true);
  const [useReranker, setUseReranker] = useState(false);
  const [status, setStatus] = useState<WorkStatus>('idle');
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [referencePages, setReferencePages] = useState('');
  const [referenceAnswer, setReferenceAnswer] = useState('');
  const [evaluation, setEvaluation] = useState<EvaluationRecord | null>(null);
  const [evaluationRuns, setEvaluationRuns] = useState<EvaluationRecord[]>([]);

  const isBusy = status !== 'idle';

  async function handleIndex(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!files.length || isBusy) return;

    setError('');
    setChunks([]);
    setPageCount(0);
    setResult(null);
    setEvaluation(null);
    setEvaluationRuns([]);
    setStatus('reading');
    setProgress('Reading PDF pages and creating page-aware chunks…');

    try {
      const formData = new FormData();
      files.forEach(file => formData.append('files', file));
      const parsed = await requestJson<IngestResponse>('/api/rag/ingest', {
        method: 'POST',
        body: formData,
      });

      const indexed: RagChunk[] = [];
      setPageCount(parsed.pageCount);
      setStatus('embedding');

      for (let offset = 0; offset < parsed.chunks.length; offset += 32) {
        const batch = parsed.chunks.slice(offset, offset + 32);
        setProgress(`Embedding chunks ${offset + 1}–${offset + batch.length} of ${parsed.chunks.length}…`);
        const embedded = await requestJson<EmbedResponse>('/api/rag/embed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            texts: batch.map(chunk => chunk.text),
            taskType: 'RETRIEVAL_DOCUMENT',
          }),
        });

        if (
          embedded.embeddings.length !== batch.length ||
          embedded.embeddings.some(vector => !vector.length || vector.some(value => !Number.isFinite(value)))
        ) {
          throw new Error('The embedding service returned invalid vectors. Please retry indexing.');
        }

        indexed.push(...batch.map((chunk, index) => ({
          ...chunk,
          embedding: embedded.embeddings[index],
        })));
      }

      setChunks(indexed);
      setProgress('');
      setStatus('idle');
    } catch (caught) {
      setChunks([]);
      setPageCount(0);
      setProgress('');
      setError(caught instanceof Error ? caught.message : 'PDF indexing failed. Please try again.');
      setStatus('idle');
    }
  }

  async function handleAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!chunks.length || !question.trim() || isBusy) return;

    setError('');
    setResult(null);
    setEvaluation(null);
    const startedAt = performance.now();

    try {
      setStatus('searching');
      setProgress('Expanding the question and searching your PDF chunks…');
      const prepared = await requestJson<PrepareQueryResponse>('/api/rag/prepare-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question.trim(), useMultiQuery }),
      });
      const candidates = retrieveHybrid(chunks, prepared.queries, useHybrid, useReranker ? 20 : 8);

      if (!candidates.length) {
        throw new Error('No matching passages were found in the indexed PDFs.');
      }

      let retrieved = candidates;
      if (useReranker) {
        setProgress('Reranking the top candidates with Gemini…');
        const reranked = await requestJson<RerankResponse>('/api/rag/rerank', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: question.trim(),
            sources: candidates.map(({ id, source, page, text }) => ({ id, source, page, text })),
          }),
        });
        const candidatesById = new Map(candidates.map(candidate => [candidate.id, candidate]));
        const rankedIds = new Set(reranked.rankings.map(item => item.id));
        if (
          reranked.rankings.length !== candidates.length ||
          rankedIds.size !== candidates.length ||
          reranked.rankings.some(item => !candidatesById.has(item.id) || !Number.isFinite(item.score))
        ) {
          throw new Error('The reranking service returned invalid candidate rankings. Please retry.');
        }
        retrieved = reranked.rankings.slice(0, 8).flatMap(({ id, score }) => {
          const candidate = candidatesById.get(id);
          return candidate ? [{ ...candidate, rerankScore: score }] : [];
        });
      } else {
        retrieved = candidates.slice(0, 8);
      }

      setStatus('answering');
      setProgress('Writing an answer from the retrieved passages…');
      const response = await requestJson<AnswerResponse>('/api/rag/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: question.trim(),
          sources: retrieved.map(({ id, source, page, text }) => ({ id, source, page, text })),
        }),
      });

      setResult({
        ...response,
        question: question.trim(),
        queries: prepared.queries.map(item => item.query),
        retrieved,
        elapsedMs: Math.round(performance.now() - startedAt),
        useMultiQuery,
        useHybrid,
        useReranker,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not answer that question. Please try again.');
    } finally {
      setProgress('');
      setStatus('idle');
    }
  }

  async function handleEvaluate() {
    if (!result || isBusy) return;

    setError('');
    setEvaluation(null);
    const pageReferences = referencePages
      .split(',')
      .map(reference => reference.trim())
      .filter(Boolean);
    const pageKeys = new Set<string>();

    for (const reference of pageReferences) {
      const match = reference.match(/^(.+):(\d+)$/);
      if (!match) {
        setError('Enter relevant pages as filename:page, separated by commas.');
        return;
      }
      pageKeys.add(`${match[1].trim()}:${Number(match[2])}`);
    }

    const availablePageKeys = new Set(chunks.map(chunk => `${chunk.source}:${chunk.page}`));
    const unmatchedPage = [...pageKeys].find(page => !availablePageKeys.has(page));
    if (unmatchedPage) {
      setError(`Could not find ${unmatchedPage} in the indexed PDFs. Check the filename and page number.`);
      return;
    }

    const relevantIds = chunks
      .filter(chunk => pageKeys.has(`${chunk.source}:${chunk.page}`))
      .map(chunk => chunk.id);

    setStatus('evaluating');
    setProgress('Scoring groundedness and correctness with the configured Gemini judge…');
    try {
      const judged = await requestJson<EvaluateResponse>('/api/rag/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: result.question,
          answer: result.answer,
          sources: result.retrieved.map(({ id, source, page, text }) => ({ id, source, page, text })),
          referenceAnswer: referenceAnswer.trim() || null,
        }),
      });

      const retrievalMode = [
        result.useMultiQuery ? 'Multi-query' : 'Single-query',
        result.useHybrid ? 'Hybrid' : 'Vector-only',
        result.useReranker ? 'Gemini rerank' : 'No rerank',
      ].join(' / ');
      const retrievedIds = result.retrieved.map(chunk => chunk.id);
      const record: EvaluationRecord = {
        question: result.question,
        retrievalMode,
        hitRateAt5: pageKeys.size ? hitRateAtK(retrievedIds, relevantIds, 5) : null,
        mrr: pageKeys.size ? reciprocalRank(retrievedIds, relevantIds) : null,
        groundedness: judged.groundedness,
        correctness: judged.correctness,
        refusal: detectRefusal(result.answer),
        answerLatencyMs: result.elapsedMs,
        reason: judged.reason,
      };
      setEvaluation(record);
      setEvaluationRuns(previous => [record, ...previous]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not evaluate this answer. Please try again.');
    } finally {
      setProgress('');
      setStatus('idle');
    }
  }

  const evaluationSummary = summarizeEvaluations(evaluationRuns);
  const formatScore = (score: number | null) =>
    score === null ? '—' : `${(score * 100).toFixed(0)}%`;

  return (
    <main className="min-h-screen px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 transition hover:text-rose-600">
          <span aria-hidden="true">←</span> Back to AIBot
        </Link>

        <header className="mb-10 mt-8 max-w-3xl">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-rose-600">PDF knowledge assistant</p>
          <h1 className="font-display text-4xl font-semibold text-gray-900 sm:text-5xl">
            Ask your PDFs.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-gray-500 sm:text-lg">
            Upload documents, then ask questions using multi-query expansion and hybrid semantic + keyword retrieval.
            Answers include page-based evidence so you can check the source yourself.
          </p>
        </header>

        {error && (
          <div role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <section className="card" aria-labelledby="upload-heading">
            <div className="mb-5 flex items-start gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-xl" aria-hidden="true">📄</span>
              <div>
                <h2 id="upload-heading" className="font-display text-xl font-semibold text-gray-900">Build your document index</h2>
                <p className="mt-1 text-sm text-gray-500">PDF text is extracted and split into page-cited chunks.</p>
              </div>
            </div>

            <form onSubmit={handleIndex} className="space-y-4">
              <label
                htmlFor="pdf-files"
                className="flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50/40 px-5 py-6 text-center transition hover:border-rose-400 hover:bg-rose-50"
              >
                <span className="text-3xl" aria-hidden="true">⬆️</span>
                <span className="mt-3 text-sm font-semibold text-gray-700">
                  {files.length ? `${files.length} PDF${files.length === 1 ? '' : 's'} selected` : 'Choose up to 4 PDF files'}
                </span>
                <span className="mt-1 text-xs text-gray-400">10 MB per file, 20 MB total</span>
              </label>
              <input
                id="pdf-files"
                type="file"
                accept="application/pdf,.pdf"
                multiple
                disabled={isBusy}
                onChange={event => {
                  setFiles(Array.from(event.target.files ?? []));
                  setChunks([]);
                  setPageCount(0);
                  setResult(null);
                  setEvaluation(null);
                  setEvaluationRuns([]);
                  setError('');
                }}
                className="sr-only"
              />

              {files.length > 0 && (
                <ul className="space-y-2" aria-label="Selected PDF files">
                  {files.map((file, index) => (
                    <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-3 rounded-xl bg-white/70 px-3 py-2 text-xs text-gray-600">
                      <span className="min-w-0 truncate">{file.name}</span>
                      <span className="shrink-0 text-gray-400">{(file.size / (1024 * 1024)).toFixed(1)} MB</span>
                    </li>
                  ))}
                </ul>
              )}

              <button type="submit" disabled={!files.length || isBusy} className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50">
                {status === 'reading' || status === 'embedding' ? 'Building index…' : chunks.length ? 'Replace document index' : 'Extract and index PDFs'}
              </button>
            </form>

            {progress && (
              <p role="status" aria-live="polite" className="mt-4 text-sm text-gray-500">{progress}</p>
            )}

            {chunks.length > 0 && status === 'idle' && (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white/70 p-3">
                  <p className="text-xs text-gray-400">Pages read</p>
                  <p className="mt-1 text-lg font-semibold text-gray-800">{pageCount}</p>
                </div>
                <div className="rounded-xl bg-white/70 p-3">
                  <p className="text-xs text-gray-400">Chunks indexed</p>
                  <p className="mt-1 text-lg font-semibold text-gray-800">{chunks.length}</p>
                </div>
              </div>
            )}

            <p className="mt-5 text-xs leading-relaxed text-gray-400">
              Uses recursive 800-character chunks with 120-character overlap. Scanned PDFs need OCR first.
              Extracted text and vectors stay in this tab&apos;s memory and are cleared when you refresh.
            </p>
          </section>

          <section className="card" aria-labelledby="question-heading">
            <div className="mb-5 flex items-start gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-xl" aria-hidden="true">🔎</span>
              <div>
                <h2 id="question-heading" className="font-display text-xl font-semibold text-gray-900">Ask a grounded question</h2>
                <p className="mt-1 text-sm text-gray-500">Choose retrieval upgrades to compare their behavior.</p>
              </div>
            </div>

            <form onSubmit={handleAsk} className="space-y-4">
              <label htmlFor="rag-question" className="sr-only">Question about your PDFs</label>
              <textarea
                id="rag-question"
                value={question}
                onChange={event => setQuestion(event.target.value)}
                maxLength={500}
                rows={4}
                placeholder="What does the document say about…?"
                className="input resize-y"
                disabled={!chunks.length || isBusy}
              />
              <div className="flex flex-col gap-3 rounded-xl bg-white/60 p-4 sm:flex-row sm:gap-6">
                <label className="flex items-start gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={useMultiQuery}
                    onChange={event => setUseMultiQuery(event.target.checked)}
                    disabled={isBusy}
                    className="mt-0.5 accent-rose-600"
                  />
                  <span><strong className="text-gray-800">Multi-query</strong><br />Search with question rewrites</span>
                </label>
                <label className="flex items-start gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={useHybrid}
                    onChange={event => setUseHybrid(event.target.checked)}
                    disabled={isBusy}
                    className="mt-0.5 accent-rose-600"
                  />
                  <span><strong className="text-gray-800">Hybrid search</strong><br />Fuse vector + BM25 results</span>
                </label>
                <label className="flex items-start gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={useReranker}
                    onChange={event => setUseReranker(event.target.checked)}
                    disabled={isBusy}
                    className="mt-0.5 accent-rose-600"
                  />
                  <span><strong className="text-gray-800">Gemini reranking</strong><br />Rescore top 20 candidates</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={!chunks.length || !question.trim() || isBusy}
                className="btn-secondary w-full disabled:cursor-not-allowed disabled:opacity-50"
              >
                {status === 'searching' || status === 'answering' ? 'Searching your PDFs…' : 'Search and answer'}
              </button>
              {!chunks.length && (
                <p className="text-center text-xs text-gray-400">Index at least one PDF to enable questions.</p>
              )}
            </form>
          </section>
        </div>

        {result && (
          <section className="mt-8 space-y-6" aria-labelledby="answer-heading" aria-live="polite">
            <div className="card">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-600">Answer from your documents</p>
                  <h2 id="answer-heading" className="mt-1 font-display text-2xl font-semibold text-gray-900">Response</h2>
                </div>
                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-500">
                  {result.elapsedMs} ms
                </span>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-7 text-gray-700">{result.answer}</p>
              {result.citationWarning && (
                <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  The answer did not include a valid source citation. Verify it against the passages below.
                </p>
              )}
            </div>

            <div className="card">
              <div className="mb-5">
                <p className="text-xs font-bold uppercase tracking-wider text-rose-600">Optional benchmark</p>
                <h3 className="mt-1 font-display text-xl font-semibold text-gray-900">Evaluate this answer</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Score retrieval against labeled pages and ask Gemini to judge groundedness. Correctness is scored only when you provide a reference answer.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="text-sm font-medium text-gray-700">
                  Relevant pages (optional)
                  <input
                    value={referencePages}
                    onChange={event => setReferencePages(event.target.value)}
                    disabled={isBusy}
                    placeholder="guide.pdf:2, guide.pdf:5"
                    className="input mt-2"
                  />
                  <span className="mt-1 block text-xs font-normal text-gray-400">
                    Used for Hit Rate@5 and MRR. Match the displayed PDF filename and page number.
                  </span>
                </label>
                <label className="text-sm font-medium text-gray-700">
                  Reference answer (optional)
                  <textarea
                    value={referenceAnswer}
                    onChange={event => setReferenceAnswer(event.target.value)}
                    maxLength={2_000}
                    rows={3}
                    disabled={isBusy}
                    placeholder="A short verified answer for correctness scoring"
                    className="input mt-2 resize-y"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={handleEvaluate}
                disabled={isBusy}
                className="btn-primary mt-4 w-full disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {status === 'evaluating' ? 'Evaluating…' : 'Evaluate answer'}
              </button>

              {evaluation && (
                <div className="mt-5 rounded-xl border border-rose-100 bg-rose-50/50 p-4">
                  <h4 className="font-semibold text-gray-800">Evaluation scores</h4>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    <div><dt className="text-xs text-gray-500">Hit Rate@5</dt><dd className="mt-1 font-semibold text-gray-800">{formatScore(evaluation.hitRateAt5)}</dd></div>
                    <div><dt className="text-xs text-gray-500">MRR</dt><dd className="mt-1 font-semibold text-gray-800">{formatScore(evaluation.mrr)}</dd></div>
                    <div><dt className="text-xs text-gray-500">Groundedness</dt><dd className="mt-1 font-semibold text-gray-800">{formatScore(evaluation.groundedness)}</dd></div>
                    <div><dt className="text-xs text-gray-500">Correctness</dt><dd className="mt-1 font-semibold text-gray-800">{formatScore(evaluation.correctness)}</dd></div>
                    <div><dt className="text-xs text-gray-500">Refusal detected</dt><dd className="mt-1 font-semibold text-gray-800">{evaluation.refusal ? 'Yes' : 'No'}</dd></div>
                    <div><dt className="text-xs text-gray-500">Answer latency</dt><dd className="mt-1 font-semibold text-gray-800">{evaluation.answerLatencyMs} ms</dd></div>
                  </dl>
                  <p className="mt-3 text-xs leading-relaxed text-gray-600">{evaluation.reason}</p>
                </div>
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="card">
                <h3 className="font-semibold text-gray-800">Search queries</h3>
                <p className="mt-1 text-xs text-gray-400">The original question and generated variants used for retrieval.</p>
                <ol className="mt-4 space-y-2">
                  {result.queries.map((query, index) => (
                    <li key={`${query}-${index}`} className="rounded-lg bg-white/70 px-3 py-2 text-sm text-gray-600">
                      <span className="mr-2 text-xs font-bold text-rose-500">{index + 1}</span>{query}
                    </li>
                  ))}
                </ol>
              </div>
              <div className="card">
                <h3 className="font-semibold text-gray-800">Retrieved evidence</h3>
                <p className="mt-1 text-xs text-gray-400">Top passages after reciprocal-rank fusion.</p>
                <ol className="mt-4 space-y-3">
                  {result.retrieved.map((chunk, index) => (
                    <li key={chunk.id} className="rounded-xl border border-black/5 bg-white/60 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-gray-700">
                          [S{index + 1}] {chunk.source}, page {chunk.page}
                        </p>
                        <span className="text-[11px] text-gray-400">
                          {chunk.rerankScore === undefined
                            ? `RRF ${chunk.rrfScore.toFixed(4)}`
                            : `Gemini ${chunk.rerankScore.toFixed(2)} · RRF ${chunk.rrfScore.toFixed(4)}`}
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-4 text-xs leading-relaxed text-gray-500">{chunk.text}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </section>
        )}

        {evaluationRuns.length > 0 && (
          <section className="card mt-8" aria-labelledby="evaluation-matrix-heading">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-rose-600">RAG benchmark</p>
                <h2 id="evaluation-matrix-heading" className="mt-1 font-display text-2xl font-semibold text-gray-900">Evaluation matrix</h2>
                <p className="mt-1 text-sm text-gray-500">Aggregate scores across evaluations in this tab.</p>
              </div>
              <button
                type="button"
                onClick={() => setEvaluationRuns([])}
                className="text-xs font-medium text-gray-500 underline decoration-gray-300 underline-offset-4 hover:text-rose-600"
              >
                Clear runs
              </button>
            </div>
            <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              <div className="rounded-lg bg-white/70 p-3"><dt className="text-xs text-gray-500">Runs</dt><dd className="mt-1 font-semibold text-gray-800">{evaluationSummary.total}</dd></div>
              <div className="rounded-lg bg-white/70 p-3"><dt className="text-xs text-gray-500">Avg. Hit Rate@5</dt><dd className="mt-1 font-semibold text-gray-800">{formatScore(evaluationSummary.hitRateAt5)}</dd></div>
              <div className="rounded-lg bg-white/70 p-3"><dt className="text-xs text-gray-500">Avg. MRR</dt><dd className="mt-1 font-semibold text-gray-800">{formatScore(evaluationSummary.mrr)}</dd></div>
              <div className="rounded-lg bg-white/70 p-3"><dt className="text-xs text-gray-500">Avg. groundedness</dt><dd className="mt-1 font-semibold text-gray-800">{formatScore(evaluationSummary.groundedness)}</dd></div>
              <div className="rounded-lg bg-white/70 p-3"><dt className="text-xs text-gray-500">Avg. correctness</dt><dd className="mt-1 font-semibold text-gray-800">{formatScore(evaluationSummary.correctness)}</dd></div>
              <div className="rounded-lg bg-white/70 p-3"><dt className="text-xs text-gray-500">Refusal rate</dt><dd className="mt-1 font-semibold text-gray-800">{formatScore(evaluationSummary.refusalRate)}</dd></div>
              <div className="rounded-lg bg-white/70 p-3"><dt className="text-xs text-gray-500">Avg. answer latency</dt><dd className="mt-1 font-semibold text-gray-800">{evaluationSummary.answerLatencyMs === null ? '—' : `${Math.round(evaluationSummary.answerLatencyMs)} ms`}</dd></div>
            </dl>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-black/10 text-gray-500">
                    <th className="px-3 py-2 font-semibold">Question</th>
                    <th className="px-3 py-2 font-semibold">Retrieval</th>
                    <th className="px-3 py-2 font-semibold">Hit Rate@5</th>
                    <th className="px-3 py-2 font-semibold">MRR</th>
                    <th className="px-3 py-2 font-semibold">Groundedness</th>
                    <th className="px-3 py-2 font-semibold">Correctness</th>
                    <th className="px-3 py-2 font-semibold">Refusal</th>
                    <th className="px-3 py-2 font-semibold">Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluationRuns.map((run, index) => (
                    <tr key={`${run.question}-${index}`} className="border-b border-black/5 align-top text-gray-700">
                      <td className="max-w-64 px-3 py-3">{run.question}</td>
                      <td className="whitespace-nowrap px-3 py-3">{run.retrievalMode}</td>
                      <td className="px-3 py-3">{formatScore(run.hitRateAt5)}</td>
                      <td className="px-3 py-3">{formatScore(run.mrr)}</td>
                      <td className="px-3 py-3">{formatScore(run.groundedness)}</td>
                      <td className="px-3 py-3">{formatScore(run.correctness)}</td>
                      <td className="px-3 py-3">{run.refusal ? 'Yes' : 'No'}</td>
                      <td className="whitespace-nowrap px-3 py-3">{run.answerLatencyMs} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <footer className="mt-10 text-center text-xs text-gray-400">
          Answers are generated from retrieved passages. Check the cited PDF pages for important decisions.
        </footer>
      </div>
    </main>
  );
}
