'use client';

import { useState, useRef, useEffect } from 'react';
import { GiftRecommendations } from '@/lib/types';

interface Message {
  id: string;
  role: 'ai' | 'user';
  text: string;
  timestamp: Date;
}

interface GiftChatProps {
  recommendations: GiftRecommendations;
  onRefinement: (instruction: string) => void | Promise<void>;
  isLoading?: boolean;
}

const QUICK_PROMPTS = [
  "Make it more budget-friendly",
  "Give me something I can make myself",
  "Something more sentimental",
  "Something completely unexpected",
  "Nothing digital — something physical",
  "More suitable for long distance",
];

export default function GiftChat({ recommendations, onRefinement, isLoading }: GiftChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'intro',
      role: 'ai',
      text: `I've got a pretty good sense of them now. ${recommendations.summary} \n\nWant me to refine any of these ideas? You can type naturally — "make it cheaper," "something I can DIY," or "nothing too romantic."`,
      timestamp: new Date(),
    }
  ]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const messageIdRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (text: string) => {
    if (!text.trim() || isThinking || isLoading) return;

    const userMsg: Message = {
      id: `user_${++messageIdRef.current}`,
      role: 'user',
      text: text.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);
    void Promise.resolve(onRefinement(text.trim())).then(() => {
      setIsThinking(false);
      setMessages(prev => [...prev, {
        id: `ai_${++messageIdRef.current}`,
        role: 'ai',
        text: "Here are your refined gift ideas above! Want me to keep adjusting?",
        timestamp: new Date(),
      }]);
    });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Chat header */}
      <div className="pb-4 mb-4 border-b border-black/6">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #c2527a, #d9a96a)' }}
          >
            <span className="text-white text-base">✦</span>
          </div>
          <div>
            <p className="font-semibold text-sm text-gray-900">GiftMuse AI</p>
            <p className="text-xs text-gray-400">Your personal gift consultant</p>
          </div>
          <div className="ml-auto w-2 h-2 rounded-full bg-green-400" title="Active" />
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 mb-4 max-h-72 pr-1">
        {messages.map(msg => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.role === 'ai' && (
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mr-2 mt-0.5"
                style={{ background: 'linear-gradient(135deg, #c2527a, #d9a96a)' }}
              >
                <span className="text-white text-xs">✦</span>
              </div>
            )}
            <div
              className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'text-white rounded-br-sm'
                  : 'text-gray-700 rounded-bl-sm'
              }`}
              style={{
                background: msg.role === 'user'
                  ? 'linear-gradient(135deg, #c2527a, #a56b2a)'
                  : 'rgba(255,255,255,0.8)',
                border: msg.role === 'ai' ? '1px solid rgba(0,0,0,0.08)' : 'none',
                whiteSpace: 'pre-line',
              }}
            >
              {msg.text}
            </div>
          </div>
        ))}

        {/* Thinking indicator */}
        {isThinking && (
          <div className="flex justify-start">
            <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mr-2 mt-0.5"
              style={{ background: 'linear-gradient(135deg, #c2527a, #d9a96a)' }}>
              <span className="text-white text-xs">✦</span>
            </div>
            <div
              className="px-4 py-3 rounded-2xl rounded-bl-sm"
              style={{ background: 'rgba(255,255,255,0.8)', border: '1px solid rgba(0,0,0,0.08)' }}
            >
              <div className="flex gap-1.5 items-center">
                {[0, 1, 2].map(i => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full"
                    style={{
                      background: '#c2527a',
                      animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Quick prompts */}
      {!isThinking && (
        <div className="mb-3">
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.slice(0, 4).map(prompt => (
              <button
                key={prompt}
                onClick={() => sendMessage(prompt)}
                className="text-xs px-3 py-1.5 rounded-full border transition-all duration-200"
                style={{
                  border: '1px solid rgba(194,82,122,0.25)',
                  color: '#c2527a',
                  background: 'rgba(194,82,122,0.05)',
                }}
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="flex gap-2 items-end">
        <textarea
          ref={inputRef}
          rows={1}
          placeholder="Refine ideas naturally..."
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              sendMessage(input);
            }
          }}
          disabled={isThinking || isLoading}
          className="input flex-1 resize-none text-sm py-2.5 disabled:opacity-50"
          style={{ minHeight: '42px' }}
        />
        <button
          onClick={() => sendMessage(input)}
          disabled={!input.trim() || isThinking || isLoading}
          className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 disabled:opacity-40"
          style={{ background: 'linear-gradient(135deg, #c2527a, #d9a96a)' }}
        >
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </div>

      <style jsx>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-6px); }
        }
      `}</style>
    </div>
  );
}
