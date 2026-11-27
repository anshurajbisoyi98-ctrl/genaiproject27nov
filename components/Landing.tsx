'use client';

import { useRef } from 'react';
import Link from 'next/link';

interface LandingProps {
  onStart: () => void;
}

function FloatingEmoji({ emoji, style }: { emoji: string; style: React.CSSProperties }) {
  return (
    <div
      className="absolute select-none pointer-events-none text-4xl opacity-20"
      style={style}
    >
      {emoji}
    </div>
  );
}

export default function Landing({ onStart }: LandingProps) {
  const heroRef = useRef<HTMLDivElement>(null);

  const floatingItems = [
    { emoji: '🎁', style: { top: '12%', left: '8%', animation: 'float 7s ease-in-out infinite' } },
    { emoji: '💌', style: { top: '25%', right: '10%', animation: 'float 5s ease-in-out infinite', animationDelay: '-2s' } },
    { emoji: '✨', style: { bottom: '30%', left: '5%', animation: 'float 8s ease-in-out infinite', animationDelay: '-4s' } },
    { emoji: '🎀', style: { bottom: '20%', right: '8%', animation: 'float 6s ease-in-out infinite', animationDelay: '-1s' } },
    { emoji: '🌸', style: { top: '60%', left: '14%', animation: 'float 9s ease-in-out infinite', animationDelay: '-3s' } },
    { emoji: '🌟', style: { top: '40%', right: '5%', animation: 'float 7.5s ease-in-out infinite', animationDelay: '-5s' } },
  ];

  return (
    <div className="min-h-screen flex flex-col overflow-hidden relative">
      {/* Background blobs */}
      <div className="blob blob-rose w-[500px] h-[500px] -top-40 -right-40" />
      <div className="blob blob-gold w-96 h-96 top-1/2 -left-32" />
      <div className="blob blob-purple w-80 h-80 bottom-20 right-20" />

      {/* Floating emojis */}
      {floatingItems.map((item, i) => (
        <FloatingEmoji key={i} emoji={item.emoji} style={item.style} />
      ))}

      {/* Navigation */}
      <nav className="relative z-10 flex items-center justify-between px-6 sm:px-12 py-6">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🎁</span>
          <span className="font-display text-xl font-semibold text-gray-900">AIBot</span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/rag" className="text-sm font-medium text-rose-600 transition hover:text-rose-700">
            Ask your PDFs
          </Link>
          <span className="hidden sm:block text-sm text-gray-500">Powered by Gemini AI</span>
          <button
            onClick={onStart}
            className="btn-primary text-sm px-5 py-2.5"
          >
            Start Free
          </button>
        </div>
      </nav>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center relative z-10 py-16">
        <div ref={heroRef} className="max-w-4xl mx-auto">
          {/* Eyebrow */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-8 animate-fade-up"
            style={{
              background: 'rgba(194,82,122,0.08)',
              border: '1px solid rgba(194,82,122,0.2)',
            }}>
            <span className="text-sm">✨</span>
            <span className="text-sm font-medium" style={{ color: '#c2527a' }}>AI-Powered Gift Intelligence</span>
            <span className="text-sm">✨</span>
          </div>

          {/* Headline */}
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-semibold text-gray-900 leading-tight mb-6 animate-fade-up delay-100">
            Don&apos;t just give a gift.
            <br />
            <span className="gradient-text">Give them something</span>
            <br />
            that feels made for them.
          </h1>

          {/* Subtitle */}
          <p className="text-lg sm:text-xl text-gray-500 max-w-2xl mx-auto leading-relaxed mb-10 animate-fade-up delay-200">
            Tell us about the person you&apos;re buying for. Our AI will uncover what makes them unique
            — and turn it into a gift idea they&apos;ll actually remember.
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-up delay-300">
            <button onClick={onStart} className="btn-primary text-base px-8 py-4 w-full sm:w-auto">
              Find Their Perfect Gift
              <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <button
              onClick={onStart}
              className="btn-secondary text-base w-full sm:w-auto"
            >
              <span>🎲</span> Surprise Me
            </button>
          </div>

          {/* Social proof row */}
          <div className="flex flex-wrap items-center justify-center gap-6 mt-14 animate-fade-up delay-400">
            {[
              { label: 'Uniqueness-first', icon: '🎯' },
              { label: 'No generic suggestions', icon: '✦' },
              { label: 'Budget-aware', icon: '💰' },
              { label: 'Deeply personalized', icon: '💌' },
            ].map(({ label, icon }) => (
              <div key={label} className="flex items-center gap-2 text-sm text-gray-500">
                <span>{icon}</span>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* How it works */}
      <section className="relative z-10 px-6 py-20 max-w-5xl mx-auto w-full">
        <p className="text-center text-xs font-bold uppercase tracking-widest text-gray-400 mb-12">
          How it works
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          {[
            {
              step: '01',
              title: 'Tell us about them',
              desc: 'Share who they are — their relationship, age, the occasion, and what you already know about them.',
              emoji: '👤',
            },
            {
              step: '02',
              title: 'Answer smart questions',
              desc: 'Our AI asks only the questions that matter — adapting to what you\'ve already told us to build a deep understanding.',
              emoji: '🧠',
            },
            {
              step: '03',
              title: 'Receive personal gift ideas',
              desc: 'Get creative, specific gift concepts with reasons, personalization tips, and refinement options.',
              emoji: '🎁',
            },
          ].map(({ step, title, desc, emoji }) => (
            <div key={step} className="card text-center group">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl flex items-center justify-center text-2xl transition-transform duration-300 group-hover:scale-110"
                style={{ background: 'linear-gradient(135deg, rgba(194,82,122,0.1), rgba(217,169,106,0.1))' }}>
                {emoji}
              </div>
              <p className="text-xs font-bold tracking-widest text-rose-400 mb-2">{step}</p>
              <h3 className="font-display text-lg font-semibold text-gray-900 mb-2">{title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <div className="relative z-10 text-center pb-20 px-6">
        <div className="inline-block glass rounded-3xl px-10 py-8">
          <h2 className="font-display text-3xl font-semibold text-gray-900 mb-3">
            Ready to find the perfect gift?
          </h2>
          <p className="text-gray-500 mb-6 max-w-md mx-auto">
            No sign-up required. Just tell us about them and let the AI do the rest.
          </p>
          <button onClick={onStart} className="btn-primary">
            Start Gift Discovery ✨
          </button>
        </div>
      </div>
    </div>
  );
}
