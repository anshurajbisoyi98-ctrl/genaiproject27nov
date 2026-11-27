import { TaskType } from '@google/generative-ai';
import { NextResponse } from 'next/server';
import { getRagEmbeddingModel, isGeminiAvailable } from '@/lib/gemini';

const MAX_BATCH_SIZE = 32;
const MAX_TEXT_LENGTH = 2_000;

export async function POST(request: Request) {
  if (!isGeminiAvailable()) {
    return NextResponse.json({ error: 'Add GEMINI_API_KEY to enable PDF embeddings.' }, { status: 503 });
  }

  try {
    const body = await request.json() as { texts?: unknown; taskType?: unknown };
    const taskType =
      body.taskType === 'RETRIEVAL_DOCUMENT'
        ? TaskType.RETRIEVAL_DOCUMENT
        : body.taskType === 'RETRIEVAL_QUERY'
          ? TaskType.RETRIEVAL_QUERY
          : null;

    if (
      !Array.isArray(body.texts) ||
      body.texts.length === 0 ||
      body.texts.length > MAX_BATCH_SIZE ||
      !taskType
    ) {
      return NextResponse.json({ error: 'Invalid embedding batch.' }, { status: 400 });
    }

    const texts = (body.texts as unknown[]).filter(
      (text): text is string => typeof text === 'string' && text.length <= MAX_TEXT_LENGTH,
    );
    if (texts.length !== body.texts.length) {
      return NextResponse.json({ error: 'Embedding texts must be strings of 2,000 characters or fewer.' }, { status: 400 });
    }

    const model = getRagEmbeddingModel();
    const result = await model.batchEmbedContents({
      requests: texts.map(text => ({
        content: { role: 'user', parts: [{ text }] },
        taskType,
      })),
    });

    if (result.embeddings.length !== texts.length) {
      return NextResponse.json({ error: 'The embedding service returned an incomplete batch.' }, { status: 502 });
    }

    return NextResponse.json({ embeddings: result.embeddings.map(item => item.values) });
  } catch (error) {
    console.error('RAG embedding error:', error);
    return NextResponse.json({ error: 'Could not create embeddings. Check your Gemini API configuration and try again.' }, { status: 502 });
  }
}
