import { NextResponse } from 'next/server';
import { getRagAnswerModel, isGeminiAvailable } from '@/lib/gemini';
import { hasCitationWarning } from '@/lib/rag-evaluation';

const MAX_SOURCES = 8;
const MAX_SOURCE_TEXT = 1_500;
const MAX_CONTEXT_LENGTH = 12_000;

interface AnswerSource {
  id: string;
  source: string;
  page: number;
  text: string;
}

function isAnswerSource(value: unknown): value is AnswerSource {
  if (typeof value !== 'object' || value === null) return false;
  const source = value as Record<string, unknown>;
  return (
    typeof source.id === 'string' &&
    source.id.length <= 40 &&
    typeof source.source === 'string' &&
    source.source.length <= 160 &&
    typeof source.page === 'number' &&
    Number.isInteger(source.page) &&
    source.page > 0 &&
    typeof source.text === 'string' &&
    source.text.length > 0 &&
    source.text.length <= MAX_SOURCE_TEXT
  );
}

export async function POST(request: Request) {
  if (!isGeminiAvailable()) {
    return NextResponse.json({ error: 'Add GEMINI_API_KEY to generate grounded answers.' }, { status: 503 });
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
      !body.sources.every(isAnswerSource)
    ) {
      return NextResponse.json({ error: 'The question or retrieved source passages are invalid.' }, { status: 400 });
    }

    const sources = body.sources as AnswerSource[];
    const contextLength = sources.reduce((total, source) => total + source.text.length, 0);
    if (contextLength > MAX_CONTEXT_LENGTH) {
      return NextResponse.json({ error: 'The retrieved context is too large to answer safely.' }, { status: 413 });
    }

    const prompt = JSON.stringify({
      question: body.question.trim(),
      passages: sources.map((source, index) => ({
        citation: `[S${index + 1}]`,
        source: source.source,
        page: source.page,
        text: source.text,
      })),
    });

    const model = getRagAnswerModel();
    const result = await model.generateContent(prompt);
    const answer = result.response.text().trim();

    if (!answer) {
      return NextResponse.json({ error: 'The answer model returned an empty response.' }, { status: 502 });
    }

    const citationWarning = hasCitationWarning(answer, sources.length);

    return NextResponse.json({
      answer,
      sources,
      citationWarning,
    });
  } catch (error) {
    console.error('RAG answer generation error:', error);
    return NextResponse.json({ error: 'Could not generate an answer from the retrieved passages.' }, { status: 502 });
  }
}
