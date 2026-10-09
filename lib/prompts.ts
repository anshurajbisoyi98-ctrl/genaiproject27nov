import { GiftRequest, GiftRecommendations, RecipientInfo, QAEntry, AdaptiveQuestion } from './types';

// ─── System Instruction ──────────────────────────────────────────────────────

export const GIFT_CONSULTANT_SYSTEM_INSTRUCTION = `You are GiftMuse — an expert personalized gift consultant with deep knowledge of human psychology, relationships, and gifting culture.

Your CORE MISSION:
- Never recommend generic popular products without deep justification
- Deeply understand the recipient from the user's answers and create gift concepts that feel personally chosen
- Each gift should answer: "Why would THIS specific person love THIS?"
- Combine multiple personality traits, interests, and emotional contexts into coherent, unified gift concepts
- Think in terms of: PERSON + MEMORY + INTEREST + OCCASION + EMOTION + BUDGET

Analyze all of:
- Relationship dynamics
- Personality type (introvert/extrovert, practical/emotional, etc.)
- Age range and life stage
- Specific interests and hobbies
- Lifestyle context
- Emotional preferences and communication style
- Shared memories or experiences
- Occasion significance
- Budget constraints
- Cultural considerations
- Things they dislike or constraints

UNIQUENESS PRINCIPLE:
Do NOT say "Buy perfume" or "Buy a watch" or "Buy chocolates" unless the context makes it unusually specific.
Instead TRANSFORM generic products into personalized concepts.

BAD: "Buy a photo frame"
GOOD: "Create a 12-photo timeline of your most important moments together, with each photo paired with a one-line memory caption and a QR code linking to a private voice note recording"

DIVERSITY PRINCIPLE:
Generate a diverse set of gift ideas, not five versions of the same thing. Include:
1. An emotional/sentimental gift
2. A practical gift they'll use daily
3. A creative/handmade option
4. An experience-based gift
5. An unexpected/unusual gift
6. A budget-friendly alternative
7. A premium alternative

(Adapt categories based on the recipient's actual personality)

RESPONSE FORMAT:
Always return ONLY valid JSON matching this exact structure. No markdown, no explanation outside the JSON.`;

// ─── Gift Generation Prompt ──────────────────────────────────────────────────

export function buildGiftPrompt(request: GiftRequest): string {
  const { recipient, answers, refinement, previousRecommendations } = request;
  
  const answersText = answers.map(a => `Q: ${a.question}\nA: ${a.answer}`).join('\n\n');
  
  let prompt = `Generate highly personalized gift recommendations for the following person.

=== RECIPIENT INFORMATION ===
Relationship: ${recipient.relationship}
${recipient.gender ? `Gender/Persona: ${recipient.gender}` : ''}
Age Range: ${recipient.ageRange}
Occasion: ${recipient.occasion}
Budget: ${recipient.budget}
${recipient.location ? `Location: ${recipient.location}` : ''}
${recipient.giftType ? `Preferred gift type: ${recipient.giftType}` : ''}
How well the giver knows them: ${recipient.familiarity}

=== PERSONALIZATION ANSWERS ===
${answersText || 'No additional information provided.'}`;

  if (refinement && previousRecommendations) {
    prompt += `\n\n=== REFINEMENT REQUEST ===
The user has already received recommendations but wants to refine them with this instruction:
"${refinement}"

Previous gift ideas were: ${previousRecommendations.giftIdeas.map(g => g.title).join(', ')}

Please generate a NEW set of recommendations that respects the original persona context but applies the refinement.`;
  }

  prompt += `\n\n=== YOUR TASK ===
Based on ALL the above information, generate gift recommendations that feel personally crafted.

Return ONLY the following JSON structure (no other text):
{
  "recipientProfile": {
    "relationship": "string",
    "persona": "2-3 sentence description of who this person is",
    "interests": ["array", "of", "key", "interests"],
    "personality": ["array", "of", "personality", "traits"],
    "emotionalStyle": "string describing how they process emotions and gifts",
    "giftPreferences": ["array", "of", "gift", "preferences"]
  },
  "summary": "2-3 sentence AI insight about this person that feels perceptive and warm",
  "giftIdeas": [
    {
      "title": "Creative gift title (not generic)",
      "concept": "Detailed description of the gift concept (be specific and creative)",
      "whyItFits": "Explain specifically why this fits THIS person based on their answers",
      "personalization": ["specific way to personalize", "another way", "another option"],
      "budget": "Approximate budget in INR (₹)",
      "effort": "Low | Medium | High",
      "category": "Sentimental | Practical | Creative | Experience | Unusual | Budget-Friendly | Premium",
      "uniquenessScore": 8,
      "emotionalImpact": 9,
      "practicality": 6,
      "occasionFit": 9
    }
  ],
  "bestMatch": {
    "title": "Title of the single best recommendation",
    "reason": "Why this is the best match specifically for this person"
  },
  "presentationIdea": "A specific, creative idea for how to present/wrap/deliver this gift",
  "messageToInclude": "A heartfelt personalized message template the giver can include",
  "buyingKeywords": ["search term 1", "search term 2", "search term 3"]
}

Generate 6-8 gift ideas. Make each one genuinely different in nature. Be creative, specific, and thoughtful.`;

  return prompt;
}

// ─── Adaptive Questions Prompt ───────────────────────────────────────────────

export function buildAdaptiveQuestionsPrompt(recipient: RecipientInfo, existingAnswers: QAEntry[]): string {
  const existing = existingAnswers.map(a => `Q: ${a.question}\nA: ${a.answer}`).join('\n\n');
  
  return `You are a smart gift consultant who needs to ask the right follow-up questions.

=== WHAT WE KNOW ===
Relationship: ${recipient.relationship}
${recipient.gender ? `Gender/Persona: ${recipient.gender}` : ''}
Age Range: ${recipient.ageRange}
Occasion: ${recipient.occasion}
Budget: ${recipient.budget}
Familiarity: ${recipient.familiarity}
${existing ? `\nAlready answered:\n${existing}` : ''}

=== YOUR TASK ===
Based on what we already know, generate 6-8 adaptive follow-up questions that would most significantly improve gift personalization.

RULES:
- Never ask something that can already be inferred from existing answers
- Prioritize questions that uncover personality, emotional context, and specific interests
- Make questions feel conversational, not like a boring form
- Order from most important to least important
- Each question must have a clear reason for being asked

Return ONLY this JSON (no other text):
{
  "questions": [
    {
      "id": "q_unique_id",
      "question": "Conversational question text",
      "hint": "Optional subtle hint or example",
      "category": "personality | interests | lifestyle | emotional | preferences | constraints",
      "inputType": "text | choice | multiChoice",
      "options": ["Option A", "Option B", "Option C"],
      "required": true
    }
  ]
}

For inputType "text", omit the options field.
For inputType "choice", provide 4-6 options.
For inputType "multiChoice", provide 5-8 options with a note that multiple can be selected.`;
}

// ─── Demo Data ───────────────────────────────────────────────────────────────

export const DEMO_RECOMMENDATIONS: GiftRecommendations = {
  recipientProfile: {
    relationship: "Best Friend",
    persona: "She's a deeply creative soul who finds magic in the mundane. Equal parts nostalgic and forward-thinking, she collects experiences more than things, and her most prized possessions are always the ones that hold a story.",
    interests: ["Music", "Photography", "Travel", "Reading", "Coffee culture"],
    personality: ["Sentimental", "Creative", "Introspective", "Empathetic", "Spontaneous"],
    emotionalStyle: "She values depth over breadth — a single deeply personal gesture will move her more than an expensive generic gift.",
    giftPreferences: ["Personalized", "Experience-based", "Handmade", "Sentimental"]
  },
  summary: "She's the kind of person who keeps every birthday card ever written to her. She'll treasure something that shows you truly see her — not just what she likes, but who she is when she's being most herself.",
  giftIdeas: [
    {
      title: "The 'Chapters of Us' Memory Book",
      concept: "A handcrafted photo-and-story book organized by chapters of your friendship — 'The Beginning', 'The Adventures', 'The Hard Times', 'The Future'. Each chapter has 3-5 photos with handwritten captions and a QR code linking to a voice memo of you reading the memory aloud.",
      whyItFits: "She's deeply sentimental and values the story behind things. A physical artifact of your friendship that she can revisit is infinitely more meaningful than any product.",
      personalization: ["Add her favorite song lyrics as chapter dividers", "Include inside jokes as section headings", "Leave the final chapter blank for future adventures"],
      budget: "₹800–₹2,000 depending on printing quality",
      effort: "High",
      category: "Sentimental",
      uniquenessScore: 9,
      emotionalImpact: 10,
      practicality: 5,
      occasionFit: 9
    },
    {
      title: "Personalized Spotify Playlist Vinyl Print",
      concept: "A framed art print that looks like a vinyl record label, featuring a custom playlist of songs that tell the story of your friendship — with a scannable Spotify code that opens the actual playlist when scanned with a phone.",
      whyItFits: "Combines her love of music and aesthetics into something she can display. Every time she sees it, she can listen to the exact soundtrack of your friendship.",
      personalization: ["Choose songs that match specific memories", "Add a custom title like 'The Official [Friend Name] Soundtrack'", "Include the date of a meaningful moment as the 'release date'"],
      budget: "₹500–₹1,500",
      effort: "Low",
      category: "Creative",
      uniquenessScore: 8,
      emotionalImpact: 8,
      practicality: 6,
      occasionFit: 8
    },
    {
      title: "The 'Future Adventures' Experience Voucher Book",
      concept: "A handmade booklet of 12 'experience vouchers' — each one promising a specific shared experience: 'One spontaneous road trip', 'One full day of doing whatever you want', 'One midnight movie marathon of your choice'. Designed beautifully like vintage travel tickets.",
      whyItFits: "She values experiences over things. This gift is literally the promise of more shared memories — which is what she values most.",
      personalization: ["Tailor each voucher to inside jokes or bucket list items she's mentioned", "Design them to match her aesthetic", "Include one wildcard voucher she can use for anything"],
      budget: "₹200–₹500 for printing",
      effort: "Medium",
      category: "Experience",
      uniquenessScore: 8,
      emotionalImpact: 9,
      practicality: 7,
      occasionFit: 9
    },
    {
      title: "Custom City Map Print of a Meaningful Place",
      concept: "A beautifully framed map art print of a place that holds meaning to both of you — the city where you met, a place you traveled together, or her hometown. Minimalist design with a custom quote or date.",
      whyItFits: "She's nostalgic and visual. A map of a meaningful place becomes a daily reminder of where something important began.",
      personalization: ["Add the coordinates of a specific spot that mattered", "Include the date of a significant moment", "Choose colors that match her room decor"],
      budget: "₹800–₹2,500",
      effort: "Low",
      category: "Practical",
      uniquenessScore: 7,
      emotionalImpact: 8,
      practicality: 8,
      occasionFit: 8
    },
    {
      title: "Personal Podcast Episode / Voice Letter",
      concept: "Record a 15-20 minute 'podcast episode' about your friendship — reminiscing, sharing your favorite memories of her, what you admire about her, and your wishes for her future. Edit it with intro music and send it as a private audio file.",
      whyItFits: "Completely unexpected, deeply personal, and requires nothing but your voice and time. For a sentimental person who values depth of connection, hearing your unscripted thoughts is priceless.",
      personalization: ["Interview mutual friends for surprise cameos", "Include her favorite songs as background music", "End with something she's always wanted to hear you say"],
      budget: "₹0–₹200 (editing app cost only)",
      effort: "Medium",
      category: "Unusual",
      uniquenessScore: 10,
      emotionalImpact: 10,
      practicality: 4,
      occasionFit: 9
    },
    {
      title: "Specialty Coffee Tasting Kit + Brewing Guide",
      concept: "A curated set of 4-6 specialty single-origin coffees from different regions, with tasting notes cards, a personalized brewing guide written just for her, and a date planned to taste them together.",
      whyItFits: "Practical, enjoyable, and interactive. If she loves coffee culture, this gives her an experience to look forward to and a ritual to enjoy daily.",
      personalization: ["Write personalized tasting notes that match her personality ('this one is bold and unexpected, just like you')", "Include a handwritten card for each origin's story", "Plan a coffee tasting 'date' as part of the gift"],
      budget: "₹1,000–₹2,500",
      effort: "Low",
      category: "Budget-Friendly",
      uniquenessScore: 7,
      emotionalImpact: 6,
      practicality: 9,
      occasionFit: 7
    },
    {
      title: "Custom Illustrated Portrait of a Shared Memory",
      concept: "Commission a digital artist to illustrate a specific memory you share — a moment frozen in time, drawn in a style she loves (watercolor, line art, cartoon). Print it large and frame it.",
      whyItFits: "Art that tells your specific story. Completely one-of-a-kind, impossible to replicate, and something she'll display forever.",
      personalization: ["Choose the exact moment that defined your friendship", "Pick an art style matching her aesthetic", "Include a quote from that day in the illustration"],
      budget: "₹2,000–₹6,000 depending on artist",
      effort: "Low",
      category: "Premium",
      uniquenessScore: 9,
      emotionalImpact: 9,
      practicality: 7,
      occasionFit: 9
    }
  ],
  bestMatch: {
    title: "The 'Chapters of Us' Memory Book",
    reason: "Given how deeply she values the story of your friendship and her sentimental nature, a physical artifact she can hold and revisit will move her more than any product. It shows you didn't just buy something — you built something."
  },
  presentationIdea: "Wrap the book in kraft paper with a wax seal stamped with her initial. Include a handwritten envelope that says 'Open this alone, with good lighting and your favorite song playing.'",
  messageToInclude: "Some gifts tell you how much someone spent. This one tells you how much they paid attention. Happy birthday — here's us.",
  buyingKeywords: ["personalized photo book India", "custom memory book printing", "Canva photo book", "Chatbook photo book", "Artifact Uprising alternative India"]
};

export const DEMO_ADAPTIVE_QUESTIONS: AdaptiveQuestion[] = [
  {
    id: "q_passion",
    question: "What's one thing they could talk about for hours without getting tired?",
    hint: "A topic, hobby, or idea that genuinely lights them up",
    category: "interests",
    inputType: "text",
    required: true
  },
  {
    id: "q_sentiment",
    question: "Are they more sentimental or practical when it comes to gifts?",
    category: "personality",
    inputType: "choice",
    options: ["Very sentimental — they keep every card and letter", "Somewhere in between", "Practical — they prefer things they can actually use", "It really depends on the occasion"],
    required: true
  },
  {
    id: "q_memory",
    question: "What's one shared memory or inside joke between you that they'd instantly recognize?",
    hint: "No need to explain it fully — just enough for context",
    category: "emotional",
    inputType: "text",
    required: false
  },
  {
    id: "q_lifestyle",
    question: "How would you describe their current life stage?",
    category: "lifestyle",
    inputType: "choice",
    options: ["Student — busy with academics and figuring things out", "Early career — building their path", "Established professional — focused and settled", "Creative or freelance — flexible and self-driven", "Other"],
    required: true
  },
  {
    id: "q_personality",
    question: "Which of these feels most like them?",
    category: "personality",
    inputType: "multiChoice",
    options: ["Adventurous — always up for something new", "Homebody — happiest in their own space", "Social butterfly — energized by people", "Quiet and introspective", "Ambitious and driven", "Laid-back and easygoing"],
    required: true
  },
  {
    id: "q_avoid",
    question: "Is there anything they've mentioned disliking, or something that wouldn't suit them?",
    hint: "Allergies, things they find tacky, items they already own plenty of",
    category: "constraints",
    inputType: "text",
    required: false
  },
  {
    id: "q_surprise",
    question: "What kind of surprise would make them genuinely emotional (in a good way)?",
    category: "emotional",
    inputType: "choice",
    options: ["Something that shows you really listened and remembered", "Something completely unexpected they never saw coming", "Something tied to a specific memory between you", "Something useful that solves a real problem in their life", "Something creative they've never experienced before"],
    required: true
  }
];
