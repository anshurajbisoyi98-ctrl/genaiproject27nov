'use client';

import { useState } from 'react';
import { GiftIdea } from '@/lib/types';

interface GiftCardProps {
  idea: GiftIdea;
  isBestMatch?: boolean;
  index: number;
  onRefine?: (instruction: string) => void;
}

const EFFORT_CONFIG = {
  Low: { color: '#22c55e', label: 'Easy to get' },
  Medium: { color: '#f59e0b', label: 'Moderate effort' },
  High: { color: '#ef4444', label: 'More involved' },
};

const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  Sentimental: { bg: 'rgba(194,82,122,0.1)', text: '#c2527a' },
  Practical: { bg: 'rgba(34,197,94,0.1)', text: '#16a34a' },
  Creative: { bg: 'rgba(139,135,232,0.1)', text: '#5b57c4' },
  Experience: { bg: 'rgba(245,158,11,0.1)', text: '#d97706' },
  Unusual: { bg: 'rgba(168,85,247,0.1)', text: '#7c3aed' },
  'Budget-Friendly': { bg: 'rgba(20,184,166,0.1)', text: '#0d9488' },
  Premium: { bg: 'rgba(217,119,6,0.1)', text: '#b45309' },
  General: { bg: 'rgba(107,114,128,0.1)', text: '#6b7280' },
};

const ScoreBar = ({ label, value, color }: { label: string; value: number; color: string }) => (
  <div>
    <div className="flex justify-between mb-1">
      <span className="text-xs text-gray-500">{label}</span>
      <span className="text-xs font-semibold" style={{ color }}>{value}/10</span>
    </div>
    <div className="h-1.5 rounded-full bg-black/6 overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-700 ease-out"
        style={{ width: `${value * 10}%`, background: color }}
      />
    </div>
  </div>
);

export default function GiftCard({ idea, isBestMatch, index, onRefine }: GiftCardProps) {
  const [expanded, setExpanded] = useState(isBestMatch || false);
  const [showPersonalization, setShowPersonalization] = useState(false);

  const categoryColors = CATEGORY_COLORS[idea.category] || CATEGORY_COLORS.General;
  const effortConfig = EFFORT_CONFIG[idea.effort] || EFFORT_CONFIG.Medium;

  const delay = `${index * 100}ms`;

  return (
    <div
      className={`card animate-fade-up cursor-default ${isBestMatch ? 'ring-2 ring-rose-300 ring-offset-2' : ''}`}
      style={{ animationDelay: delay }}
    >
      {/* Best match badge */}
      {isBestMatch && (
        <div className="flex items-center gap-2 mb-4 -mt-1">
          <span className="text-xs font-bold tracking-wider uppercase px-3 py-1 rounded-full text-white"
            style={{ background: 'linear-gradient(135deg, #c2527a, #d9a96a)' }}>
            ✦ Best Match
          </span>
        </div>
      )}

      {/* Header row */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span
              className="text-xs font-semibold px-2.5 py-1 rounded-full"
              style={{ background: categoryColors.bg, color: categoryColors.text }}
            >
              {idea.category}
            </span>
            <span
              className="text-xs font-medium"
              style={{ color: effortConfig.color }}
            >
              ● {effortConfig.label}
            </span>
          </div>
          <h3 className="font-display text-xl font-semibold text-gray-900 leading-tight">
            {idea.title}
          </h3>
        </div>
        <button
          onClick={() => setExpanded(e => !e)}
          className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 hover:bg-black/5"
          aria-label={expanded ? 'Collapse' : 'Expand'}
        >
          <svg
            width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
            className="transition-transform duration-300"
            style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {/* Budget */}
      <div className="flex items-center gap-2 mb-4">
        <span className="text-sm font-semibold" style={{ color: '#a56b2a' }}>💰 {idea.budget}</span>
      </div>

      {/* Concept (always visible) */}
      <p className="text-sm text-gray-600 leading-relaxed mb-4">
        {idea.concept}
      </p>

      {/* Expanded content */}
      {expanded && (
        <div className="animate-fade-in space-y-5 mt-2 pt-4 border-t border-black/6">
          {/* Why it fits */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
              💡 Why this fits them
            </h4>
            <p className="text-sm text-gray-700 leading-relaxed">{idea.whyItFits}</p>
          </div>

          {/* Scores */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
              Gift Profile
            </h4>
            <div className="space-y-2.5">
              <ScoreBar label="Uniqueness" value={idea.uniquenessScore} color="#c2527a" />
              <ScoreBar label="Emotional Impact" value={idea.emotionalImpact} color="#d9a96a" />
              <ScoreBar label="Practicality" value={idea.practicality} color="#8b87e8" />
              <ScoreBar label="Occasion Fit" value={idea.occasionFit} color="#22c55e" />
            </div>
          </div>

          {/* Personalization tips */}
          {idea.personalization.length > 0 && (
            <div>
              <button
                onClick={() => setShowPersonalization(s => !s)}
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-2 transition-colors duration-200"
                style={{ color: showPersonalization ? '#c2527a' : '#9ca3af' }}
              >
                🎨 {showPersonalization ? 'Hide' : 'Show'} Personalization Tips
              </button>
              {showPersonalization && (
                <div className="space-y-2 animate-fade-in">
                  {idea.personalization.map((tip, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="text-rose-400 mt-0.5 flex-shrink-0">→</span>
                      <p className="text-sm text-gray-600">{tip}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quick refine buttons */}
          {onRefine && (
            <div className="pt-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                Refine this idea
              </h4>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Make cheaper', instruction: 'Make this gift idea more affordable' },
                  { label: 'More personal', instruction: 'Make this more sentimental and personal' },
                  { label: 'DIY version', instruction: 'Give me a handmade DIY version of this' },
                  { label: 'More premium', instruction: 'Give me a more luxurious version of this' },
                ].map(({ label, instruction }) => (
                  <button
                    key={label}
                    onClick={() => onRefine(instruction)}
                    className="px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-200"
                    style={{
                      border: '1px solid rgba(194,82,122,0.3)',
                      color: '#c2527a',
                      background: 'rgba(194,82,122,0.05)',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
