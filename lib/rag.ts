export interface RagChunk {
  id: string;
  source: string;
  page: number;
  text: string;
  embedding: number[];
}

export interface TextChunk {
  id: string;
  source: string;
  page: number;
  text: string;
}

export interface EmbeddedQuery {
  query: string;
  embedding: number[];
}

export interface RetrievedChunk extends RagChunk {
  rrfScore: number;
  semanticScore: number;
  rerankScore?: number;
}

export function splitPageIntoChunks(
  pageText: string,
  chunkSize = 800,
  overlap = 120,
): string[] {
  const text = pageText
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!text) return [];
  if (chunkSize <= 0 || overlap < 0 || overlap >= chunkSize) {
    throw new Error('Chunk size must be positive and overlap must be smaller than the chunk size.');
  }

  const separators = ['\n\n', '\n', '. ', ' ', ''];
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    const maxEnd = Math.min(start + chunkSize, text.length);
    let end = maxEnd;

    if (maxEnd < text.length) {
      for (const separator of separators) {
        if (!separator) continue;
        const boundary = text.lastIndexOf(separator, maxEnd - separator.length);
        if (boundary >= start + Math.floor(chunkSize * 0.5)) {
          end = boundary + separator.length;
          break;
        }
      }
    }

    if (end <= start) end = maxEnd;
    const chunk = text.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= text.length) break;

    let nextStart = Math.max(start + 1, end - overlap);
    while (nextStart < end && !/\s/.test(text[nextStart])) nextStart += 1;
    start = nextStart;
  }

  return chunks;
}

function tokenize(text: string): string[] {
  return text.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function cosineSimilarity(left: number[], right: number[]): number {
  if (!left.length || left.length !== right.length) return 0;

  let dot = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;

  for (let index = 0; index < left.length; index += 1) {
    const a = left[index];
    const b = right[index];
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
    dot += a * b;
    leftMagnitude += a * a;
    rightMagnitude += b * b;
  }

  const denominator = Math.sqrt(leftMagnitude * rightMagnitude);
  return denominator ? dot / denominator : 0;
}

export function bm25Search<T extends { id: string; text: string }>(
  query: string,
  documents: T[],
  limit = 20,
): Array<{ id: string; score: number }> {
  if (!documents.length || limit <= 0) return [];

  const queryTerms = tokenize(query);
  if (!queryTerms.length) return [];

  const tokenizedDocuments = documents.map(document => tokenize(document.text));
  const averageLength =
    tokenizedDocuments.reduce((sum, tokens) => sum + tokens.length, 0) / documents.length;
  if (!averageLength) return [];

  const documentFrequency = new Map<string, number>();
  for (const tokens of tokenizedDocuments) {
    for (const term of new Set(tokens)) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }

  const k1 = 1.5;
  const b = 0.75;
  return documents
    .map((document, index) => {
      const tokens = tokenizedDocuments[index];
      const termFrequency = new Map<string, number>();
      for (const term of tokens) {
        termFrequency.set(term, (termFrequency.get(term) ?? 0) + 1);
      }

      const score = queryTerms.reduce((total, term) => {
        const frequency = termFrequency.get(term) ?? 0;
        const documentCount = documentFrequency.get(term) ?? 0;
        if (!frequency || !documentCount) return total;

        const inverseFrequency = Math.log(
          1 + (documents.length - documentCount + 0.5) / (documentCount + 0.5),
        );
        const lengthNormalization =
          frequency +
          k1 * (1 - b + b * (tokens.length / averageLength));
        return total + inverseFrequency * (frequency * (k1 + 1)) / lengthNormalization;
      }, 0);

      return { id: document.id, score };
    })
    .filter(result => result.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}

export function reciprocalRankFusion(
  rankings: string[][],
  rankConstant = 60,
): Array<{ id: string; score: number }> {
  const scores = new Map<string, number>();

  for (const ranking of rankings) {
    ranking.forEach((id, index) => {
      scores.set(id, (scores.get(id) ?? 0) + 1 / (rankConstant + index + 1));
    });
  }

  return [...scores.entries()]
    .map(([id, score]) => ({ id, score }))
    .sort((left, right) => right.score - left.score || left.id.localeCompare(right.id));
}

export function retrieveHybrid(
  chunks: RagChunk[],
  queries: EmbeddedQuery[],
  useHybrid: boolean,
  topK = 8,
): RetrievedChunk[] {
  if (!chunks.length || !queries.length || topK <= 0) return [];

  const rankings: string[][] = [];
  const semanticScores = new Map<string, number>();

  for (const { embedding, query } of queries) {
    const denseRanking = chunks
      .map(chunk => {
        const score = cosineSimilarity(embedding, chunk.embedding);
        semanticScores.set(chunk.id, Math.max(score, semanticScores.get(chunk.id) ?? -1));
        return { id: chunk.id, score };
      })
      .sort((left, right) => right.score - left.score)
      .slice(0, 20)
      .map(result => result.id);
    rankings.push(denseRanking);

    if (useHybrid) {
      rankings.push(bm25Search(query, chunks, 20).map(result => result.id));
    }
  }

  const chunksById = new Map(chunks.map(chunk => [chunk.id, chunk]));
  return reciprocalRankFusion(rankings)
    .slice(0, topK)
    .flatMap(({ id, score }) => {
      const chunk = chunksById.get(id);
      return chunk
        ? [{ ...chunk, rrfScore: score, semanticScore: semanticScores.get(id) ?? 0 }]
        : [];
    });
}
