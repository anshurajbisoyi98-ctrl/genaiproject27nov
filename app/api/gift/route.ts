import { NextRequest, NextResponse } from 'next/server';
import { GiftRequest } from '@/lib/types';
import { getGiftModel, isGeminiAvailable } from '@/lib/gemini';
import { buildGiftPrompt, DEMO_RECOMMENDATIONS } from '@/lib/prompts';
import { validateGiftRecommendations, parseAIResponse } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as GiftRequest;

    // Validate required fields
    if (!body.recipient || !body.recipient.relationship) {
      return NextResponse.json(
        { error: 'Invalid request: recipient information is required' },
        { status: 400 }
      );
    }

    // Demo mode fallback
    if (!isGeminiAvailable()) {
      await new Promise(resolve => setTimeout(resolve, 2500)); // simulate AI thinking
      return NextResponse.json({
        ...DEMO_RECOMMENDATIONS,
        isDemo: true,
        demoMessage: 'Running in DEMO MODE — add your GEMINI_API_KEY to .env for real AI-powered recommendations.'
      });
    }

    // Real Gemini call
    const model = getGiftModel();
    const prompt = buildGiftPrompt(body);

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    // Parse and validate
    const rawData = parseAIResponse(responseText);
    const validated = validateGiftRecommendations(rawData);

    return NextResponse.json(validated);

  } catch (error) {
    console.error('Gift API error:', error);

    // Handle specific error types
    if (error instanceof Error) {
      if (error.message.includes('GEMINI_API_KEY')) {
        return NextResponse.json(
          { error: 'API key not configured. Please add GEMINI_API_KEY to your environment.' },
          { status: 503 }
        );
      }
      if (error.message.includes('quota') || error.message.includes('rate')) {
        return NextResponse.json(
          { error: 'Rate limit reached. Please try again in a moment.' },
          { status: 429 }
        );
      }
      if (error.message.includes('high demand') || error.message.includes('503')) {
        return NextResponse.json(
          { error: 'The AI provider is temporarily busy. Please try again in a moment.' },
          { status: 503 }
        );
      }
      if (error.message.includes('not found') || error.message.includes('not supported')) {
        return NextResponse.json(
          { error: 'The configured Gemini model is unavailable. Set GEMINI_MODEL to a supported model and try again.' },
          { status: 502 }
        );
      }
      if (error.message.includes('parse') || error.message.includes('JSON')) {
        return NextResponse.json(
          { error: 'AI response format error. Please try again.' },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      { error: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
