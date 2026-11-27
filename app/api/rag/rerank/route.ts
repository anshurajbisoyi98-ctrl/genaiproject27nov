import { NextResponse } from 'next/server';
import { getRagRerankModel, isGeminiAvailable } from '@/lib/gemini';

const MAX_SOURCES = 20;
const MAX_SOURCE_TEXT = 1_500;
const MAX_CONTEXT_LENGTH = 30_000;

interface RerankSource {
  id: string;
  source: string;
  page: number;
  text: string;
}

function isRerankSource(value: unknown): value is RerankSource {
  if (typeof value !== 'object' || value === null) return false;
  const source = value as Record<string, unknown>;
  return (
    typeof source.id === 'string' &&
    source.id.length > 0 &&
    source.id.length <= 40 &&
    typeof source.source === 'string' &&
    source.source.length > 0 &&
    source.source.length <= 160 &&
    typeof source.page === 'number' &&
    Number.isInteger(source.page) &&
    source.page > 0 &&
    typeof source.text === 'string' &&
    source.text.length > 0 &&
    source.text.length <= MAX_SOURCE_TEXT
  );
}

function isScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

export async function POST(request: Request) {
  if (!isGeminiAvailable()) {
    return NextResponse.json({ error: 'Add GEMINI_API_KEY to rerank retrieved passages.' }, { status: 503 });
  }

  try {
    const body = await request.json() as { question?: unknown; sources?: unknown };
    if (
      typeof body.question !== 'string' ||
      !body.question.trim() ||
      body.question.length > 500 ||
      !Array.isArray(body.sources) ||
      body.sources.length === 0 ||
      body.sources.length > MAX_SOURCES ||
      !body.sources.every(isRerankSource)
    ) {
      return NextResponse.json({ error: 'The question or candidate passages are invalid.' }, { status: 400 });
    }

    const sources = body.sources as RerankSource[];
    const ids = sources.map(source => source.id);
    if (new Set(ids).size !== ids.length) {
      return NextResponse.json({ error: 'Candidate passage IDs must be unique.' }, { status: 400 });
    }

    const contextLength = sources.reduce((total, source) => total + source.text.length, 0);
    if (contextLength > MAX_CONTEXT_LENGTH) {
      return NextResponse.json({ error: 'The candidate passages are too large to rerank safely.' }, { status: 413 });
    }

    const prompt = JSON.stringify({
      question: body.question.trim(),
      passages: sources.map(({ id, source, page, text }) => ({ id, source, page, text })),
      requiredOutput: {
        rankings: [{ id: 'one supplied passage ID', score: 0.0 }],
        constraints: [
          'Include each supplied passage ID exactly once.',
          'Sort rankings from most to least useful for answering the question.',
          'Scores must be between 0 and 1 and are relevance estimates, not probabilities.',
        ],
      },
    });

    const result = await getRagRerankModel().generateContent(prompt);
    const raw = result.response.text().trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      throw new Error('The reranker returned an invalid response.');
    }

    const rankings = (parsed as Record<string, unknown>).rankings;
    if (!Array.isArray(rankings) || rankings.length !== ids.length) {
      throw new Error('The reranker did not return every candidate passage.');
    }

    const allowedIds = new Set(ids);
    const rankedIds = new Set<string>();
    const validatedRankings = rankings.map((ranking: unknown) => {
      if (typeof ranking !== 'object' || ranking === null) {
        throw new Error('The reranker returned an invalid candidate score.');
      }
      const item = ranking as Record<string, unknown>;
      if (
        typeof item.id !== 'string' ||
        !allowedIds.has(item.id) ||
        rankedIds.has(item.id) ||
        !isScore(item.score)
      ) {
        throw new Error('The reranker returned an unknown or invalid candidate score.');
      }
      rankedIds.add(item.id);
      return { id: item.id, score: item.score };
    });

    if (rankedIds.size !== ids.length) {
      throw new Error('The reranker omitted candidate passages.');
    }

    const sourceOrder = new Map(ids.map((id, index) => [id, index]));
    validatedRankings.sort(
      (left, right) =>
        right.score - left.score ||
        (sourceOrder.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
          (sourceOrder.get(right.id) ?? Number.MAX_SAFE_INTEGER),
    );

    return NextResponse.json({ rankings: validatedRankings });
  } catch (error) {
    console.error('RAG reranking error:', error);
    return NextResponse.json({ error: 'Could not rerank the retrieved passages. Please try again.' }, { status: 502 });
  }
}
