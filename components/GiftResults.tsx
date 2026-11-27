'use client';

import { useState } from 'react';
import { GiftRecommendations, RecipientInfo } from '@/lib/types';
import GiftCard from './GiftCard';
import GiftChat from './GiftChat';

interface GiftResultsProps {
  recommendations: GiftRecommendations;
  recipient: RecipientInfo;
  onRefinement: (instruction: string) => void;
  onStartOver: () => void;
  isLoading?: boolean;
  isDemo?: boolean;
}

const REFINE_BUTTONS = [
  { label: '💸 Make cheaper', instruction: 'Give me more budget-friendly alternatives' },
  { label: '✨ More premium', instruction: 'Give me more luxurious premium alternatives' },
  { label: '❤️ More emotional', instruction: 'Focus on more sentimental and emotional gifts' },
  { label: '😂 Make it funny', instruction: 'Give me funnier and more playful gift ideas' },
  { label: '🛠️ DIY options', instruction: 'Give me handmade or DIY gift ideas only' },
  { label: '🌍 Long distance', instruction: 'Make all ideas suitable for long-distance gifting' },
  { label: '🎲 Surprise me', instruction: 'Give me completely unexpected and unusual gift ideas' },
  { label: '💌 More personal', instruction: 'Make everything more deeply personalized and meaningful' },
];

export default function GiftResults({
  recommendations,
  recipient,
  onRefinement,
  onStartOver,
  isLoading,
  isDemo,
}: GiftResultsProps) {
  const [showChat, setShowChat] = useState(false);
  const [resultsView, setResultsView] = useState<'grid' | 'list' | 'matrix'>('grid');

  const { recipientProfile, summary, giftIdeas, bestMatch, presentationIdea, messageToInclude, buyingKeywords } = recommendations;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Demo notice */}
      {isDemo && (
        <div className="mb-6 p-4 rounded-2xl text-sm flex items-start gap-3 animate-fade-in"
          style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)' }}>
          <span className="text-yellow-500 mt-0.5">⚠️</span>
          <div>
            <p className="font-semibold text-yellow-700">Demo Mode Active</p>
            <p className="text-yellow-600">These are sample recommendations. Add your <code className="bg-yellow-100 px-1 rounded">GEMINI_API_KEY</code> to <code className="bg-yellow-100 px-1 rounded">.env</code> for real AI-powered personalization.</p>
          </div>
        </div>
      )}

      {/* Hero section */}
      <div className="text-center mb-12 animate-fade-up">
        <p className="text-sm font-semibold uppercase tracking-widest mb-3" style={{ color: '#c2527a' }}>
          Gift Discovery Complete ✦
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-gray-900 mb-4">
          Your Gift Personality
        </h1>
        <p className="text-lg text-gray-500 max-w-2xl mx-auto leading-relaxed">
          {summary}
        </p>
      </div>

      {/* Recipient profile card */}
      <div className="glass rounded-3xl p-6 sm:p-8 mb-10 animate-fade-up delay-100">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-gray-900 mb-1">
              {recipient.relationship}
            </h2>
            <p className="text-gray-500 text-sm max-w-lg">{recipientProfile.persona}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-400 mb-1">Occasion</p>
            <p className="font-semibold text-gray-700">{recipient.occasion}</p>
            <p className="text-sm text-gray-400">{recipient.budget}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Interests */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Interests</p>
            <div className="flex flex-wrap gap-1.5">
              {recipientProfile.interests.map(interest => (
                <span key={interest} className="chip text-xs">{interest}</span>
              ))}
            </div>
          </div>

          {/* Personality */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Personality</p>
            <div className="flex flex-wrap gap-1.5">
              {recipientProfile.personality.map(trait => (
                <span key={trait} className="chip chip-purple text-xs">{trait}</span>
              ))}
            </div>
          </div>

          {/* Emotional style */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Gift Style</p>
            <p className="text-sm text-gray-600 leading-relaxed">{recipientProfile.emotionalStyle}</p>
          </div>
        </div>
      </div>

      {/* Best match spotlight */}
      <div className="mb-10 p-6 rounded-3xl animate-fade-up delay-200"
        style={{
          background: 'linear-gradient(135deg, rgba(194,82,122,0.08) 0%, rgba(217,169,106,0.08) 100%)',
          border: '1.5px solid rgba(194,82,122,0.2)',
        }}>
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #c2527a, #d9a96a)' }}>
            <span className="text-2xl">🏆</span>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-rose-500 mb-1">Best Match</p>
            <h3 className="font-display text-xl font-semibold text-gray-900 mb-1">{bestMatch.title}</h3>
            <p className="text-gray-600 text-sm leading-relaxed">{bestMatch.reason}</p>
          </div>
        </div>
      </div>

      {/* Refine buttons */}
      <div className="mb-8 animate-fade-up delay-200">
        <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Refine All Suggestions</p>
        <div className="flex flex-wrap gap-2">
          {REFINE_BUTTONS.map(({ label, instruction }) => (
            <button
              key={label}
              onClick={() => onRefinement(instruction)}
              disabled={isLoading}
              className="px-4 py-2 rounded-full text-sm font-medium border transition-all duration-200 hover:scale-105 disabled:opacity-50"
              style={{
                border: '1.5px solid rgba(194,82,122,0.25)',
                color: '#c2527a',
                background: 'rgba(255,255,255,0.7)',
                backdropFilter: 'blur(10px)',
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main content: gift cards + chat */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Gift cards (2/3 width) */}
        <div className="xl:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-2xl font-semibold text-gray-900">
              {giftIdeas.length} Gift Ideas
            </h2>
            <div className="flex gap-1.5" role="group" aria-label="Gift results view">
              {(['grid', 'list', 'matrix'] as const).map(view => (
                <button
                  key={view}
                  onClick={() => setResultsView(view)}
                  aria-pressed={resultsView === view}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200"
                  style={{
                    background: resultsView === view ? 'rgba(194,82,122,0.1)' : 'transparent',
                    color: resultsView === view ? '#c2527a' : '#9ca3af',
                  }}
                >
                  {view === 'grid' ? '⊞ Grid' : view === 'list' ? '☰ List' : '▦ Matrix'}
                </button>
              ))}
            </div>
          </div>

          {resultsView === 'matrix' ? (
            <div className="card overflow-hidden !p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <caption className="sr-only">
                    Side-by-side comparison of gift ideas by uniqueness, emotional impact, practicality, and occasion fit.
                  </caption>
                  <thead>
                    <tr className="border-b border-black/6 bg-white/50">
                      <th scope="col" className="px-5 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">
                        Gift idea
                      </th>
                      <th scope="col" className="px-4 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">
                        Budget
                      </th>
                      {['Uniqueness', 'Emotional impact', 'Practicality', 'Occasion fit'].map(label => (
                        <th key={label} scope="col" className="px-4 py-4 text-center text-xs font-bold uppercase tracking-wider text-gray-400">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {giftIdeas.map((idea, i) => (
                      <tr
                        key={`${idea.title}-${i}`}
                        className={`border-b border-black/5 last:border-0 ${idea.title === bestMatch.title ? 'bg-rose-50/60' : ''}`}
                      >
                        <th scope="row" className="px-5 py-4 text-sm font-semibold text-gray-800">
                          <div className="flex items-center gap-2">
                            {idea.title}
                            {idea.title === bestMatch.title && (
                              <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-700">
                                Best match
                              </span>
                            )}
                          </div>
                          <span className="mt-1 block text-xs font-normal text-gray-400">{idea.category}</span>
                        </th>
                        <td className="px-4 py-4 text-sm text-gray-600">{idea.budget}</td>
                        {[idea.uniquenessScore, idea.emotionalImpact, idea.practicality, idea.occasionFit].map((score, scoreIndex) => (
                          <td key={scoreIndex} className="px-4 py-4 text-center">
                            <span
                              className="inline-flex min-w-10 items-center justify-center rounded-full bg-white px-2.5 py-1 text-sm font-semibold text-gray-700 shadow-sm"
                              aria-label={`${score} out of 10`}
                            >
                              {score}/10
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-5 py-3 text-xs text-gray-400">
                Compare each idea across the four gift-fit scores. Scroll horizontally to see every score on smaller screens.
              </p>
            </div>
          ) : (
            <div className={resultsView === 'grid' ? 'grid grid-cols-1 gap-4 md:grid-cols-2' : 'space-y-4'}>
              {giftIdeas.map((idea, i) => (
                <GiftCard
                  key={`${idea.title}-${i}`}
                  idea={idea}
                  isBestMatch={idea.title === bestMatch.title}
                  index={i}
                  onRefine={onRefinement}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right panel: Chat + extras */}
        <div className="space-y-6">
          {/* AI Chat */}
          <div className="card sticky top-6">
            <button
              onClick={() => setShowChat(s => !s)}
              className="w-full flex items-center justify-between mb-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full flex items-center justify-center"
                  style={{ background: 'linear-gradient(135deg, #c2527a, #d9a96a)' }}>
                  <span className="text-white text-sm">✦</span>
                </div>
                <div className="text-left">
                  <p className="font-semibold text-sm text-gray-900">Refine with AI</p>
                  <p className="text-xs text-gray-400">Chat to adjust ideas</p>
                </div>
              </div>
              <svg
                width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                className="transition-transform duration-300"
                style={{ transform: showChat ? 'rotate(180deg)' : 'rotate(0deg)', color: '#9ca3af' }}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showChat && (
              <div className="animate-fade-in">
                <GiftChat
                  recommendations={recommendations}
                  onRefinement={onRefinement}
                  isLoading={isLoading}
                />
              </div>
            )}

            {!showChat && (
              <p className="text-sm text-gray-500">
                &quot;{recommendations.summary.slice(0, 80)}...&quot;
              </p>
            )}
          </div>

          {/* Presentation idea */}
          {presentationIdea && (
            <div className="card animate-fade-up delay-400">
              <h3 className="font-semibold text-sm text-gray-700 mb-2 flex items-center gap-2">
                <span>🎀</span> How to Present It
              </h3>
              <p className="text-sm text-gray-500 leading-relaxed">{presentationIdea}</p>
            </div>
          )}

          {/* Message to include */}
          {messageToInclude && (
            <div className="card animate-fade-up delay-500">
              <h3 className="font-semibold text-sm text-gray-700 mb-2 flex items-center gap-2">
                <span>💌</span> Message to Include
              </h3>
              <p className="text-sm text-gray-500 italic leading-relaxed">&quot;{messageToInclude}&quot;</p>
            </div>
          )}

          {/* Buying keywords */}
          {buyingKeywords.length > 0 && (
            <div className="card animate-fade-up delay-600">
              <h3 className="font-semibold text-sm text-gray-700 mb-3 flex items-center gap-2">
                <span>🔍</span> Search Terms
              </h3>
              <div className="flex flex-wrap gap-2">
                {buyingKeywords.map(kw => (
                  <a
                    key={kw}
                    href={`https://www.google.com/search?q=${encodeURIComponent(kw)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="chip chip-rose text-xs hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    {kw} ↗
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Start over */}
          <button
            onClick={onStartOver}
            className="btn-ghost w-full justify-center text-gray-400 border border-black/8"
          >
            ← Start Over
          </button>
        </div>
      </div>
    </div>
  );
}
