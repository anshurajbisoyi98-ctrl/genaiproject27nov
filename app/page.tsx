'use client';

import { useState, useCallback } from 'react';
import Landing from '@/components/Landing';
import PersonaForm from '@/components/PersonaForm';
import AdaptiveQuestionFlow from '@/components/AdaptiveQuestion';
import LoadingExperience from '@/components/LoadingExperience';
import GiftResults from '@/components/GiftResults';
import { RecipientInfo, QAEntry, AdaptiveQuestion, GiftRecommendations } from '@/lib/types';

type Step = 'landing' | 'persona' | 'questions' | 'loading' | 'results';

export default function Home() {
  const [step, setStep] = useState<Step>('landing');
  const [recipient, setRecipient] = useState<RecipientInfo | null>(null);
  const [answers, setAnswers] = useState<QAEntry[]>([]);
  const [adaptiveQuestions, setAdaptiveQuestions] = useState<AdaptiveQuestion[]>([]);
  const [recommendations, setRecommendations] = useState<GiftRecommendations | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateGifts = useCallback(async (info: RecipientInfo, completedAnswers: QAEntry[]) => {
    setAnswers(completedAnswers);
    setError(null);
    setStep('loading');

    try {
      const res = await fetch('/api/gift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: info, answers: completedAnswers }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed with status ${res.status}`);
      }

      const data = await res.json();
      if (data.isDemo) setIsDemo(true);
      setRecommendations(data);
      setStep('results');
    } catch (err) {
      console.error('Gift generation error:', err);
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setStep('questions');
    }
  }, []);

  // ── Step 1: Persona form complete → fetch adaptive questions ─────────────
  const handlePersonaComplete = useCallback(async (info: RecipientInfo) => {
    setRecipient(info);
    setError(null);

    // Show loading while fetching questions
    setStep('loading');

    try {
      const res = await fetch('/api/adaptive-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: info, existingAnswers: [] }),
      });

      if (!res.ok) throw new Error('Failed to fetch questions');

      const data = await res.json();
      setAdaptiveQuestions(data.questions || []);
      if (data.isDemo) setIsDemo(true);
      setStep('questions');
    } catch (err) {
      console.error('Questions fetch error:', err);
      // Fallback — go straight to generation
      setAdaptiveQuestions([]);
      void generateGifts(info, []);
    }
  }, [generateGifts]);

  // ── Step 2: Adaptive questions complete → generate gifts ──────────────────
  const handleQuestionsComplete = useCallback(async (completedAnswers: QAEntry[]) => {
    if (!recipient) return;
    await generateGifts(recipient, completedAnswers);
  }, [recipient, generateGifts]);

  // ── Refinement: send a new instruction to Gemini ─────────────────────────
  const handleRefinement = useCallback(async (instruction: string) => {
    if (!recipient || !recommendations) return;
    setIsRefining(true);
    setError(null);

    try {
      const res = await fetch('/api/gift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient,
          answers,
          refinement: instruction,
          previousRecommendations: recommendations,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Refinement failed');
      }

      const data = await res.json();
      if (data.isDemo) setIsDemo(true);
      setRecommendations(data);
    } catch (err) {
      console.error('Refinement error:', err);
      setError(
        err instanceof Error
          ? err.message
          : 'Refinement failed. Please try again.'
      );
    } finally {
      setIsRefining(false);
    }
  }, [recipient, answers, recommendations]);

  const handleStartOver = useCallback(() => {
    setStep('landing');
    setRecipient(null);
    setAnswers([]);
    setAdaptiveQuestions([]);
    setRecommendations(null);
    setIsDemo(false);
    setError(null);
    setIsRefining(false);
  }, []);

  // ── Discover wrapper (shows persona form inside a nice shell) ─────────────
  const renderDiscoveryShell = (children: React.ReactNode) => (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Background blobs */}
      <div className="blob blob-rose w-80 h-80 -top-20 -right-10 opacity-20" />
      <div className="blob blob-gold w-64 h-64 -bottom-10 -left-16 opacity-20" />

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-6 sm:px-10 py-5 border-b border-black/5">
        <button
          onClick={handleStartOver}
          className="flex items-center gap-2 font-display text-lg font-semibold text-gray-900 hover:opacity-70 transition-opacity"
        >
          <span className="text-xl">🎁</span>
          GiftMuse
        </button>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse-soft" />
          <span className="text-xs text-gray-400 font-medium">AI Active</span>
        </div>
      </nav>

      {/* Main panel */}
      <div className="flex-1 flex items-center justify-center px-4 py-12 relative z-10">
        <div className="glass-strong rounded-3xl shadow-2xl w-full max-w-2xl p-8 sm:p-10">
          {/* Error banner */}
          {error && (
            <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-3 animate-fade-in">
              <span className="text-red-400 flex-shrink-0 mt-0.5">⚠️</span>
              <div>
                <p className="text-sm font-semibold text-red-700">Something went wrong</p>
                <p className="text-sm text-red-600">{error}</p>
              </div>
              <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600">✕</button>
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );

  // ── Render based on step ──────────────────────────────────────────────────
  if (step === 'landing') {
    return <Landing onStart={() => setStep('persona')} />;
  }

  if (step === 'persona') {
    return renderDiscoveryShell(
      <div>
        <div className="text-center mb-8">
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#c2527a' }}>
            Step 1 of 3 — About Them
          </p>
          <h1 className="font-display text-3xl font-semibold text-gray-900">
            Let&apos;s start with the basics
          </h1>
        </div>
        <PersonaForm onComplete={handlePersonaComplete} />
      </div>
    );
  }

  if (step === 'loading') {
    return <LoadingExperience />;
  }

  if (step === 'questions' && adaptiveQuestions.length > 0) {
    return renderDiscoveryShell(
      <div>
        <div className="text-center mb-8">
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#c2527a' }}>
            Step 2 of 3 — Deep Dive
          </p>
          <h1 className="font-display text-2xl font-semibold text-gray-900">
            A few more questions
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Each one helps us build a more personal recommendation.
          </p>
        </div>
        <AdaptiveQuestionFlow
          questions={adaptiveQuestions}
          onComplete={handleQuestionsComplete}
          onBack={() => setStep('persona')}
        />
      </div>
    );
  }

  // If questions loaded as empty (rare fallback), go straight to generation.
  // The effect above performs the transition after render.
  if (step === 'questions' && adaptiveQuestions.length === 0 && recipient) {
    return <LoadingExperience />;
  }

  if (step === 'results' && recommendations) {
    return (
      <div className="min-h-screen relative overflow-hidden">
        {/* Background */}
        <div className="blob blob-rose w-96 h-96 -top-20 -right-20" />
        <div className="blob blob-gold w-80 h-80 bottom-0 -left-16" />

        {/* Nav */}
        <nav className="relative z-10 flex items-center justify-between px-6 sm:px-10 py-5 border-b border-black/5">
          <button
            onClick={handleStartOver}
            className="flex items-center gap-2 font-display text-lg font-semibold text-gray-900 hover:opacity-70 transition-opacity"
          >
            <span className="text-xl">🎁</span>
            GiftMuse
          </button>
          <div className="flex items-center gap-3">
            {isRefining && (
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <div className="w-4 h-4 border-2 border-rose-300 border-t-rose-500 rounded-full animate-spin" />
                Refining...
              </div>
            )}
            <button
              onClick={handleStartOver}
              className="btn-ghost text-sm text-gray-500"
            >
              Start Over
            </button>
          </div>
        </nav>

        {/* Error banner in results */}
        {error && (
          <div className="mx-auto max-w-6xl px-4 mt-4">
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center gap-3 animate-fade-in">
              <span className="text-red-400">⚠️</span>
              <p className="text-sm text-red-600">{error}</p>
              <button onClick={() => setError(null)} className="ml-auto text-red-400 text-xs">Dismiss</button>
            </div>
          </div>
        )}

        <div className="relative z-10">
          <GiftResults
            recommendations={recommendations}
            recipient={recipient!}
            onRefinement={handleRefinement}
            onStartOver={handleStartOver}
            isLoading={isRefining}
            isDemo={isDemo}
          />
        </div>
      </div>
    );
  }

  // Fallback
  return <Landing onStart={() => setStep('persona')} />;
}
