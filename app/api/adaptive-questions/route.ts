import { NextRequest, NextResponse } from 'next/server';
import { RecipientInfo, QAEntry } from '@/lib/types';
import { getAdaptiveQuestionsModel, isGeminiAvailable } from '@/lib/gemini';
import { buildAdaptiveQuestionsPrompt, DEMO_ADAPTIVE_QUESTIONS } from '@/lib/prompts';
import { validateAdaptiveQuestions, parseAIResponse } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as { recipient: RecipientInfo; existingAnswers?: QAEntry[] };

    if (!body.recipient) {
      return NextResponse.json({ error: 'recipient is required' }, { status: 400 });
    }

    // Demo mode
    if (!isGeminiAvailable()) {
      await new Promise(resolve => setTimeout(resolve, 800));
      return NextResponse.json({
        questions: DEMO_ADAPTIVE_QUESTIONS,
        isDemo: true
      });
    }

    const model = getAdaptiveQuestionsModel();
    const prompt = buildAdaptiveQuestionsPrompt(body.recipient, body.existingAnswers || []);

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    const rawData = parseAIResponse(responseText);
    const questions = validateAdaptiveQuestions(rawData);

    if (questions.length === 0) {
      // Fallback to demo questions if something went wrong
      return NextResponse.json({ questions: DEMO_ADAPTIVE_QUESTIONS });
    }

    return NextResponse.json({ questions });

  } catch (error) {
    console.error('Adaptive questions API error:', error);
    // Graceful fallback to demo questions
    return NextResponse.json({ questions: DEMO_ADAPTIVE_QUESTIONS, isDemo: true });
  }
}
