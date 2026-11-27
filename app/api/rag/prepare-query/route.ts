import { TaskType } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import {
  getRagEmbeddingModel,
  getRagQueryModel,
  isGeminiAvailable,
} from '@/lib/gemini';

const MAX_QUESTION_LENGTH = 500;
const MAX_QUERY_VARIANTS = 3;

function parseQueryVariants(responseText: string): string[] {
  const parsed: unknown = JSON.parse(responseText);
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('queries' in parsed) ||
    !Array.isArray(parsed.queries) ||
    !parsed.queries.every(query => typeof query === 'string')
  ) {
    throw new Error('The model returned invalid query variants.');
  }
  return parsed.queries;
}

export async function POST(request: Request) {
  if (!isGeminiAvailable()) {
    return NextResponse.json({ error: 'Add GEMINI_API_KEY to enable PDF search.' }, { status: 503 });
  }

  try {
    const body = await request.json() as { question?: unknown; useMultiQuery?: unknown };
    if (
      typeof body.question !== 'string' ||
      !body.question.trim() ||
      body.question.length > MAX_QUESTION_LENGTH ||
      (body.useMultiQuery !== undefined && typeof body.useMultiQuery !== 'boolean')
    ) {
      return NextResponse.json({ error: 'Enter a question of 1–500 characters.' }, { status: 400 });
    }

    const question = body.question.trim();
    const useMultiQuery = body.useMultiQuery !== false;
    let queries = [question];

    if (useMultiQuery) {
      const model = getRagQueryModel();
      const result = await model.generateContent(JSON.stringify({
        task: `Create up to ${MAX_QUERY_VARIANTS} distinct search rewrites for this question.`,
        question,
      }));
      const variants = parseQueryVariants(result.response.text())
        .map(query => query.trim().slice(0, MAX_QUESTION_LENGTH))
        .filter(Boolean);
      const seen = new Set([question.toLocaleLowerCase()]);
      queries = [
        question,
        ...variants.filter(query => {
          const normalized = query.toLocaleLowerCase();
          if (seen.has(normalized)) return false;
          seen.add(normalized);
          return true;
        }).slice(0, MAX_QUERY_VARIANTS),
      ];
    }

    const embeddingModel = getRagEmbeddingModel();
    const result = await embeddingModel.batchEmbedContents({
      requests: queries.map(query => ({
        content: { role: 'user', parts: [{ text: query }] },
        taskType: TaskType.RETRIEVAL_QUERY,
      })),
    });

    if (result.embeddings.length !== queries.length) {
      return NextResponse.json({ error: 'The embedding service returned an incomplete query batch.' }, { status: 502 });
    }

    return NextResponse.json({
      queries: queries.map((query, index) => ({
        query,
        embedding: result.embeddings[index].values,
      })),
    });
  } catch (error) {
    console.error('RAG query preparation error:', error);
    return NextResponse.json({ error: 'Could not prepare the search. Check your Gemini API configuration and try again.' }, { status: 502 });
  }
}
