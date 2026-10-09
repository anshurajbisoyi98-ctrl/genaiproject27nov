// ─── Core Types for GiftMuse ───────────────────────────────────────────────

export interface RecipientInfo {
  relationship: string;
  gender?: string;
  ageRange: string;
  occasion: string;
  budget: string;
  location?: string;
  giftType?: string;
  familiarity: string;
}

export interface QAEntry {
  questionId: string;
  question: string;
  answer: string;
  category: string;
}

export interface AdaptiveQuestion {
  id: string;
  question: string;
  hint?: string;
  category: string;
  inputType: 'text' | 'choice' | 'multiChoice' | 'scale';
  options?: string[];
  required: boolean;
}

export interface GiftIdea {
  title: string;
  concept: string;
  whyItFits: string;
  personalization: string[];
  budget: string;
  effort: 'Low' | 'Medium' | 'High';
  category: string;
  uniquenessScore: number;
  emotionalImpact: number;
  practicality: number;
  occasionFit: number;
}

export interface RecipientProfile {
  relationship: string;
  persona: string;
  interests: string[];
  personality: string[];
  emotionalStyle: string;
  giftPreferences: string[];
}

export interface BestMatch {
  title: string;
  reason: string;
}

export interface GiftRecommendations {
  recipientProfile: RecipientProfile;
  summary: string;
  giftIdeas: GiftIdea[];
  bestMatch: BestMatch;
  presentationIdea: string;
  messageToInclude: string;
  buyingKeywords: string[];
}

export interface GiftRequest {
  recipient: RecipientInfo;
  answers: QAEntry[];
  refinement?: string;
  previousRecommendations?: GiftRecommendations;
}

export interface AppState {
  step: 'landing' | 'persona' | 'questions' | 'loading' | 'results';
  recipient: RecipientInfo | null;
  answers: QAEntry[];
  adaptiveQuestions: AdaptiveQuestion[];
  currentQuestionIndex: number;
  recommendations: GiftRecommendations | null;
  refinementHistory: string[];
  isDemo: boolean;
}
