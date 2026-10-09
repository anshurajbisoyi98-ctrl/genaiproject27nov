import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';
import { GIFT_CONSULTANT_SYSTEM_INSTRUCTION } from './prompts';

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

let geminiClient: GoogleGenerativeAI | null = null;
let giftModel: GenerativeModel | null = null;

export function getGeminiClient(): GoogleGenerativeAI {
  if (!geminiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is not set');
    }
    geminiClient = new GoogleGenerativeAI(apiKey);
  }
  return geminiClient;
}

export function getGiftModel(): GenerativeModel {
  if (!giftModel) {
    const client = getGeminiClient();
    giftModel = client.getGenerativeModel({
      model: GEMINI_MODEL,
      systemInstruction: GIFT_CONSULTANT_SYSTEM_INSTRUCTION,
      generationConfig: {
        temperature: 0.9,
        topP: 0.95,
        maxOutputTokens: 8192,
        responseMimeType: 'application/json',
      },
    });
  }
  return giftModel;
}

export function getAdaptiveQuestionsModel(): GenerativeModel {
  const client = getGeminiClient();
  return client.getGenerativeModel({
    model: GEMINI_MODEL,
    generationConfig: {
      temperature: 0.7,
      topP: 0.9,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json',
    },
  });
}

export function isGeminiAvailable(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}
