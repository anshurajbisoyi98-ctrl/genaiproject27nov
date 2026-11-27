export interface EvaluationRecord {
  question: string;
  retrievalMode: string;
  hitRateAt5: number | null;
  mrr: number | null;
  groundedness: number;
  correctness: number | null;
  refusal: boolean;
  answerLatencyMs: number;
  reason: string;
}

export interface EvaluationSummary {
  total: number;
  hitRateAt5: number | null;
  mrr: number | null;
  groundedness: number | null;
  correctness: number | null;
  refusalRate: number | null;
  answerLatencyMs: number | null;
}

export function hitRateAtK(
  retrievedIds: string[],
  relevantIds: string[],
  k = 5,
): number {
  const relevant = new Set(relevantIds);
  return retrievedIds.slice(0, k).some(id => relevant.has(id)) ? 1 : 0;
}

export function reciprocalRank(retrievedIds: string[], relevantIds: string[]): number {
  const relevant = new Set(relevantIds);
  const rank = retrievedIds.findIndex(id => relevant.has(id));
  return rank === -1 ? 0 : 1 / (rank + 1);
}

export function detectRefusal(answer: string): boolean {
  const lowerAnswer = answer.toLocaleLowerCase();
  const refusalPhrases = [
    'i cannot answer',
    "i can't answer",
    "i don't know",
    'not available in the document',
    'not mentioned in the document',
    'i cannot help with that',
    "i'm unable to answer",
  ];
  return refusalPhrases.some(phrase => lowerAnswer.includes(phrase));
}

export function hasCitationWarning(answer: string, sourceCount: number): boolean {
  if (detectRefusal(answer)) return false;
  const citedIndices = [...answer.matchAll(/\[S(\d+)\]/g)].map(match => Number(match[1]));
  return citedIndices.length === 0 || citedIndices.some(index => index < 1 || index > sourceCount);
}

export function summarizeEvaluations(records: EvaluationRecord[]): EvaluationSummary {
  const average = (values: Array<number | null>): number | null => {
    const present = values.filter((value): value is number => value !== null);
    return present.length ? present.reduce((sum, value) => sum + value, 0) / present.length : null;
  };

  return {
    total: records.length,
    hitRateAt5: average(records.map(record => record.hitRateAt5)),
    mrr: average(records.map(record => record.mrr)),
    groundedness: average(records.map(record => record.groundedness)),
    correctness: average(records.map(record => record.correctness)),
    refusalRate: records.length
      ? records.filter(record => record.refusal).length / records.length
      : null,
    answerLatencyMs: average(records.map(record => record.answerLatencyMs)),
  };
}
