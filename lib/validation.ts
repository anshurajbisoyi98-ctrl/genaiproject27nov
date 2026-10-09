import { GiftRecommendations, AdaptiveQuestion } from './types';

// ─── Validate GiftRecommendations ────────────────────────────────────────────

export function validateGiftRecommendations(data: unknown): GiftRecommendations {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid response: not an object');
  }

  const d = data as Record<string, unknown>;

  // Validate recipientProfile
  if (!d.recipientProfile || typeof d.recipientProfile !== 'object') {
    throw new Error('Missing recipientProfile');
  }
  const profile = d.recipientProfile as Record<string, unknown>;

  // Validate giftIdeas array
  if (!Array.isArray(d.giftIdeas) || d.giftIdeas.length === 0) {
    throw new Error('Missing or empty giftIdeas array');
  }

  // Validate bestMatch
  if (!d.bestMatch || typeof d.bestMatch !== 'object') {
    throw new Error('Missing bestMatch');
  }
  const bestMatch = d.bestMatch as Record<string, unknown>;

  return {
    recipientProfile: {
      relationship: String(profile.relationship || ''),
      persona: String(profile.persona || ''),
      interests: Array.isArray(profile.interests) ? profile.interests.map(String) : [],
      personality: Array.isArray(profile.personality) ? profile.personality.map(String) : [],
      emotionalStyle: String(profile.emotionalStyle || ''),
      giftPreferences: Array.isArray(profile.giftPreferences) ? profile.giftPreferences.map(String) : [],
    },
    summary: String(d.summary || ''),
    giftIdeas: (d.giftIdeas as unknown[]).map((idea, i) => {
      const g = idea as Record<string, unknown>;
      return {
        title: String(g.title || `Gift Idea ${i + 1}`),
        concept: String(g.concept || ''),
        whyItFits: String(g.whyItFits || ''),
        personalization: Array.isArray(g.personalization) ? g.personalization.map(String) : [],
        budget: String(g.budget || ''),
        effort: (['Low', 'Medium', 'High'].includes(String(g.effort)) ? g.effort : 'Medium') as 'Low' | 'Medium' | 'High',
        category: String(g.category || 'General'),
        uniquenessScore: clampScore(g.uniquenessScore),
        emotionalImpact: clampScore(g.emotionalImpact),
        practicality: clampScore(g.practicality),
        occasionFit: clampScore(g.occasionFit),
      };
    }),
    bestMatch: {
      title: String(bestMatch.title || ''),
      reason: String(bestMatch.reason || ''),
    },
    presentationIdea: String(d.presentationIdea || ''),
    messageToInclude: String(d.messageToInclude || ''),
    buyingKeywords: Array.isArray(d.buyingKeywords) ? d.buyingKeywords.map(String) : [],
  };
}

// ─── Validate AdaptiveQuestions ──────────────────────────────────────────────

export function validateAdaptiveQuestions(data: unknown): AdaptiveQuestion[] {
  if (!data || typeof data !== 'object') return [];
  const d = data as Record<string, unknown>;
  if (!Array.isArray(d.questions)) return [];

  return d.questions.map((q, i) => {
    const question = q as Record<string, unknown>;
    return {
      id: String(question.id || `q_${i}`),
      question: String(question.question || ''),
      hint: question.hint ? String(question.hint) : undefined,
      category: String(question.category || 'general'),
      inputType: (['text', 'choice', 'multiChoice', 'scale'].includes(String(question.inputType)) 
        ? question.inputType 
        : 'text') as 'text' | 'choice' | 'multiChoice' | 'scale',
      options: Array.isArray(question.options) ? question.options.map(String) : undefined,
      required: Boolean(question.required),
    };
  }).filter(q => q.question.length > 0);
}

function clampScore(value: unknown): number {
  const n = Number(value);
  if (isNaN(n)) return 5;
  return Math.max(0, Math.min(10, Math.round(n)));
}

// ─── Parse AI JSON response ──────────────────────────────────────────────────

export function parseAIResponse(text: string): unknown {
  // Try direct parse first
  try {
    return JSON.parse(text);
  } catch {
    // Try to extract JSON from markdown code blocks
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1].trim());
      } catch {
        // continue
      }
    }
    
    // Try to find raw JSON object
    const objMatch = text.match(/\{[\s\S]*\}/);
    if (objMatch) {
      try {
        return JSON.parse(objMatch[0]);
      } catch {
        // continue
      }
    }
    
    throw new Error('Could not parse AI response as JSON');
  }
}
