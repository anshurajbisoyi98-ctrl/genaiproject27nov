'use client';

import { useState } from 'react';
import { AdaptiveQuestion, QAEntry } from '@/lib/types';
import ProgressBar from './ProgressBar';

interface AdaptiveQuestionProps {
  questions: AdaptiveQuestion[];
  onComplete: (answers: QAEntry[]) => void;
  onBack: () => void;
}

export default function AdaptiveQuestionFlow({ questions, onComplete, onBack }: AdaptiveQuestionProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [textInput, setTextInput] = useState('');
  const [multiSelected, setMultiSelected] = useState<string[]>([]);

  const current = questions[currentIndex];
  const totalRequired = questions.filter(q => q.required).length;
  const answeredRequired = questions
    .filter(q => q.required)
    .filter(q => answers[q.id] && (Array.isArray(answers[q.id]) ? (answers[q.id] as string[]).length > 0 : answers[q.id]))
    .length;

  const currentAnswer = answers[current?.id];
  const hasAnswer = currentAnswer &&
    (Array.isArray(currentAnswer) ? currentAnswer.length > 0 : currentAnswer.trim().length > 0);

  const handleChoiceSelect = (option: string) => {
    setAnswers(prev => ({ ...prev, [current.id]: option }));
  };

  const handleMultiToggle = (option: string) => {
    const next = multiSelected.includes(option)
      ? multiSelected.filter(s => s !== option)
      : [...multiSelected, option];
    setMultiSelected(next);
    setAnswers(prev => ({ ...prev, [current.id]: next }));
  };

  const navigate = (dir: 'next' | 'back') => {
    if (dir === 'next') {
      // Save text input
      if (current.inputType === 'text' && textInput.trim()) {
        setAnswers(prev => ({ ...prev, [current.id]: textInput.trim() }));
      }
      if (currentIndex < questions.length - 1) {
        setCurrentIndex(i => i + 1);
        // Pre-fill text input for next question
        const next = questions[currentIndex + 1];
        const nextAnswer = answers[next?.id];
        setTextInput(typeof nextAnswer === 'string' ? nextAnswer : '');
        setMultiSelected(Array.isArray(answers[next?.id]) ? answers[next?.id] as string[] : []);
      } else {
        // Complete
        const finalAnswers: QAEntry[] = questions
          .filter(q => {
            const a = q.id === current.id && current.inputType === 'text'
              ? textInput.trim()
              : answers[q.id];
            return a && (Array.isArray(a) ? a.length > 0 : a.trim?.().length > 0);
          })
          .map(q => {
            const rawAnswer = q.id === current.id && current.inputType === 'text'
              ? textInput.trim()
              : answers[q.id];
            const answer = Array.isArray(rawAnswer) ? rawAnswer.join(', ') : rawAnswer || '';
            return {
              questionId: q.id,
              question: q.question,
              answer,
              category: q.category,
            };
          });
        onComplete(finalAnswers);
      }
    } else {
      if (currentIndex > 0) {
        setCurrentIndex(i => i - 1);
        const prev = questions[currentIndex - 1];
        setTextInput(typeof answers[prev?.id] === 'string' ? answers[prev.id] as string : '');
        setMultiSelected(Array.isArray(answers[prev?.id]) ? answers[prev.id] as string[] : []);
      } else {
        onBack();
      }
    }
  };

  const canSkip = current && !current.required;
  const isLast = currentIndex === questions.length - 1;

  if (!current) return null;

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <ProgressBar
          current={currentIndex + 1}
          total={questions.length}
          label={`Question ${currentIndex + 1} of ${questions.length}`}
        />
      </div>

      {/* Category badge */}
      <div className="mb-6">
        <span className="chip chip-rose text-xs uppercase tracking-wide">
          {current.category}
        </span>
        {!current.required && (
          <span className="ml-2 text-xs text-gray-400">Optional</span>
        )}
      </div>

      {/* Question */}
      <div
        key={current.id}
        className="animate-fade-up mb-8"
      >
        <h2 className="font-display text-2xl sm:text-3xl font-medium text-gray-900 mb-2 leading-snug">
          {current.question}
        </h2>
        {current.hint && (
          <p className="text-sm text-gray-400 mt-2 italic">{current.hint}</p>
        )}
      </div>

      {/* Input area */}
      <div className="animate-fade-up delay-100">
        {/* Text input */}
        {current.inputType === 'text' && (
          <textarea
            rows={3}
            placeholder="Type your answer here..."
            value={textInput}
            onChange={e => setTextInput(e.target.value)}
            className="input resize-none"
            autoFocus
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && (textInput.trim() || canSkip)) {
                e.preventDefault();
                navigate('next');
              }
            }}
          />
        )}

        {/* Single choice */}
        {current.inputType === 'choice' && current.options && (
          <div className="space-y-2">
            {current.options.map(option => (
              <button
                key={option}
                onClick={() => handleChoiceSelect(option)}
                className={`w-full text-left px-5 py-3.5 rounded-xl border-2 transition-all duration-200 font-medium text-sm ${
                  currentAnswer === option
                    ? 'border-rose-400 bg-rose-50 text-rose-700 shadow-sm'
                    : 'border-transparent bg-white/60 text-gray-600 hover:bg-white/80 hover:border-rose-200'
                }`}
              >
                <span className="mr-3">
                  {currentAnswer === option ? '●' : '○'}
                </span>
                {option}
              </button>
            ))}
          </div>
        )}

        {/* Multi choice */}
        {current.inputType === 'multiChoice' && current.options && (
          <div>
            <p className="text-xs text-gray-400 mb-3">Select all that apply</p>
            <div className="flex flex-wrap gap-2">
              {current.options.map(option => {
                const isSelected = multiSelected.includes(option);
                return (
                  <button
                    key={option}
                    onClick={() => handleMultiToggle(option)}
                    className={`px-4 py-2.5 rounded-xl border-2 text-sm font-medium transition-all duration-200 ${
                      isSelected
                        ? 'border-rose-400 bg-rose-50 text-rose-700'
                        : 'border-transparent bg-white/60 text-gray-600 hover:bg-white/80 hover:border-rose-200'
                    }`}
                  >
                    {isSelected ? '✓ ' : ''}{option}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-10 pt-6 border-t border-black/5">
        <button
          onClick={() => navigate('back')}
          className="btn-ghost text-gray-500 flex items-center gap-2"
        >
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Back
        </button>

        <div className="flex items-center gap-3">
          {canSkip && (
            <button
              onClick={() => navigate('next')}
              className="btn-ghost text-gray-400"
            >
              Skip
            </button>
          )}
          <button
            onClick={() => navigate('next')}
            disabled={current.required && !hasAnswer && current.inputType === 'text' && !textInput.trim()}
            className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLast ? (
              <>Generate Gift Ideas ✨</>
            ) : (
              <>
                Next
                <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mini progress insight */}
      <p className="text-center text-xs text-gray-400 mt-4">
        {answeredRequired} of {totalRequired} required questions answered
      </p>
    </div>
  );
}
