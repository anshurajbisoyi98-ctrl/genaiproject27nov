import { NextResponse } from 'next/server';
import { getRagJudgeModel, isGeminiAvailable } from '@/lib/gemini';

const MAX_SOURCES = 8;
const MAX_SOURCE_TEXT = 1_500;
const MAX_CONTEXT_LENGTH = 12_000;

interface EvaluationSource {
  id: string;
  source: string;
  page: number;
  text: string;
}

function isEvaluationSource(value: unknown): value is EvaluationSource {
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
    return NextResponse.json({ error: 'Add GEMINI_API_KEY to evaluate answers.' }, { status: 503 });
  }

  try {
    const body = await request.json() as {
      question?: unknown;
      answer?: unknown;
      sources?: unknown;
      referenceAnswer?: unknown;
    };
    if (
      typeof body.question !== 'string' ||
      !body.question.trim() ||
      body.question.length > 500 ||
      typeof body.answer !== 'string' ||
      !body.answer.trim() ||
      body.answer.length > 5_000 ||
      !Array.isArray(body.sources) ||
      body.sources.length === 0 ||
      body.sources.length > MAX_SOURCES ||
      !body.sources.every(isEvaluationSource) ||
      (body.referenceAnswer !== undefined &&
        body.referenceAnswer !== null &&
        (typeof body.referenceAnswer !== 'string' || body.referenceAnswer.length > 2_000))
    ) {
      return NextResponse.json({ error: 'The question, answer, reference, or retrieved passages are invalid.' }, { status: 400 });
    }

    const sources = body.sources as EvaluationSource[];
    const contextLength = sources.reduce((total, source) => total + source.text.length, 0);
    if (contextLength > MAX_CONTEXT_LENGTH) {
      return NextResponse.json({ error: 'The retrieved context is too large to evaluate safely.' }, { status: 413 });
    }

    const referenceAnswer =
      typeof body.referenceAnswer === 'string' && body.referenceAnswer.trim()
        ? body.referenceAnswer.trim()
        : null;
    const prompt = JSON.stringify({
      question: body.question.trim(),
      passages: sources.map((source, index) => ({
        citation: `[S${index + 1}]`,
        source: source.source,
        page: source.page,
        text: source.text,
      })),
      referenceAnswer,
      generatedAnswer: body.answer.trim(),
      scoring: {
        groundedness: 'Score how much of the generated answer is supported by the passages.',
        correctness: referenceAnswer
          ? 'Compare the generated answer with the reference answer.'
          : 'Return null because no reference answer was supplied.',
      },
    });

    const result = await getRagJudgeModel().generateContent(prompt);
    const raw = result.response.text().trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const judged: unknown = JSON.parse(raw);
    if (typeof judged !== 'object' || judged === null) {
      throw new Error('The evaluator returned an invalid response.');
    }

    const scores = judged as Record<string, unknown>;
    if (
      !isScore(scores.groundedness) ||
      (scores.correctness !== null && !isScore(scores.correctness)) ||
      (!referenceAnswer && scores.correctness !== null) ||
      typeof scores.reason !== 'string'
    ) {
      throw new Error('The evaluator returned invalid scores.');
    }

    return NextResponse.json({
      groundedness: scores.groundedness,
      correctness: scores.correctness,
      reason: scores.reason.slice(0, 500),
    });
  } catch (error) {
    console.error('RAG answer evaluation error:', error);
    return NextResponse.json({ error: 'Could not evaluate the answer. Please try again.' }, { status: 502 });
  }
}
