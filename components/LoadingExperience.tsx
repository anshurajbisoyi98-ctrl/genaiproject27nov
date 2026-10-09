'use client';

import { useState, useEffect } from 'react';

const loadingMessages = [
  { text: "Reading between the lines...", emoji: "✨" },
  { text: "Understanding their personality...", emoji: "🧠" },
  { text: "Finding what makes them unique...", emoji: "🔍" },
  { text: "Connecting their interests...", emoji: "🔗" },
  { text: "Exploring what would truly move them...", emoji: "💫" },
  { text: "Combining everything we know...", emoji: "🎨" },
  { text: "Crafting ideas that feel personal...", emoji: "🎁" },
];

export default function LoadingExperience() {
  const [messageIndex, setMessageIndex] = useState(0);
  const [visible, setVisible] = useState(true);
  const [dotCount, setDotCount] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setMessageIndex(prev => (prev + 1) % loadingMessages.length);
        setVisible(true);
      }, 400);
    }, 2200);

    const dotInterval = setInterval(() => {
      setDotCount(prev => (prev + 1) % 4);
    }, 500);

    return () => {
      clearInterval(interval);
      clearInterval(dotInterval);
    };
  }, []);

  const current = loadingMessages[messageIndex];

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative overflow-hidden">
      {/* Background blobs */}
      <div className="blob blob-rose w-96 h-96 -top-20 -right-20" />
      <div className="blob blob-gold w-80 h-80 -bottom-10 -left-20" />
      <div className="blob blob-purple w-72 h-72 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />

      <div className="text-center max-w-md mx-auto relative z-10">
        {/* Animated gift icon */}
        <div className="relative mb-12 flex justify-center">
          <div className="w-28 h-28 rounded-3xl flex items-center justify-center relative"
            style={{
              background: 'linear-gradient(135deg, rgba(194,82,122,0.12) 0%, rgba(165,107,42,0.12) 100%)',
              border: '1.5px solid rgba(194,82,122,0.2)'
            }}>
            {/* Orbiting dots */}
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="absolute w-2.5 h-2.5 rounded-full"
                style={{
                  background: i === 0 ? '#c2527a' : i === 1 ? '#d9a96a' : '#8b87e8',
                  animation: `orbit${i + 1} ${2 + i * 0.5}s linear infinite`,
                }}
              />
            ))}
            <span className="text-5xl relative z-10" style={{
              animation: 'pulse 2s ease-in-out infinite',
            }}>🎁</span>
          </div>
        </div>

        {/* Message */}
        <div className="mb-6 h-12 flex items-center justify-center">
          <p
            className="font-display text-2xl font-light text-center transition-all duration-400"
            style={{
              opacity: visible ? 1 : 0,
              transform: visible ? 'translateY(0)' : 'translateY(8px)',
              color: '#1a1a2e',
            }}
          >
            <span className="mr-2">{current.emoji}</span>
            {current.text}
          </p>
        </div>

        {/* Dot indicator */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {loadingMessages.map((_, i) => (
            <div
              key={i}
              className="rounded-full transition-all duration-400"
              style={{
                width: i === messageIndex ? '20px' : '6px',
                height: '6px',
                background: i === messageIndex
                  ? 'linear-gradient(90deg, #c2527a, #d9a96a)'
                  : 'rgba(0,0,0,0.15)',
              }}
            />
          ))}
        </div>

        {/* Progress bar */}
        <div className="w-48 mx-auto h-1 rounded-full bg-black/10 overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{
              background: 'linear-gradient(90deg, #c2527a, #d9a96a)',
              animation: 'loadProgress 14s ease-in-out forwards',
            }}
          />
        </div>

        <p className="mt-4 text-sm text-gray-400 font-medium">
          Crafting something personal{'.'.repeat(dotCount)}
        </p>
      </div>

      <style jsx>{`
        @keyframes orbit1 {
          from { transform: rotate(0deg) translateX(52px) rotate(0deg); }
          to { transform: rotate(360deg) translateX(52px) rotate(-360deg); }
        }
        @keyframes orbit2 {
          from { transform: rotate(120deg) translateX(52px) rotate(-120deg); }
          to { transform: rotate(480deg) translateX(52px) rotate(-480deg); }
        }
        @keyframes orbit3 {
          from { transform: rotate(240deg) translateX(52px) rotate(-240deg); }
          to { transform: rotate(600deg) translateX(52px) rotate(-600deg); }
        }
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.08); }
        }
        @keyframes loadProgress {
          0% { width: 0%; }
          20% { width: 25%; }
          50% { width: 55%; }
          80% { width: 78%; }
          100% { width: 90%; }
        }
      `}</style>
    </div>
  );
}
