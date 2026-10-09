'use client';

import { useState } from 'react';
import { RecipientInfo } from '@/lib/types';

interface PersonaFormProps {
  onComplete: (info: RecipientInfo) => void;
}

const RELATIONSHIPS = [
  { label: 'Girlfriend', emoji: '💑' },
  { label: 'Boyfriend', emoji: '💑' },
  { label: 'Mother', emoji: '🤱' },
  { label: 'Father', emoji: '👨‍👧' },
  { label: 'Sister', emoji: '👧' },
  { label: 'Brother', emoji: '👦' },
  { label: 'Best Friend', emoji: '🤝' },
  { label: 'Friend', emoji: '😊' },
  { label: 'Partner', emoji: '💍' },
  { label: 'Colleague', emoji: '💼' },
  { label: 'Teacher', emoji: '📚' },
  { label: 'Other', emoji: '💛' },
];

const AGE_RANGES = ['Under 13', '13–17', '18–22', '23–30', '31–40', '41–55', '56–70', '70+'];

const OCCASIONS = [
  'Birthday', 'Anniversary', 'Graduation', 'Wedding', 'Farewell',
  "Valentine's Day", 'Friendship Day', 'Festival / Diwali / Eid',
  'Achievement', 'Thank You', 'Just Because', 'Other'
];

const BUDGETS = [
  'Under ₹500', '₹500–₹1,000', '₹1,000–₹2,500',
  '₹2,500–₹5,000', '₹5,000–₹10,000', '₹10,000+'
];

const GIFT_TYPES = [
  'Any type', 'Physical product', 'Handmade / DIY',
  'Experience', 'Digital gift', 'Personalized item',
  'Subscription or membership', 'Luxury item'
];

const FAMILIARITY = [
  "Very well — I know them deeply",
  "Pretty well — I know the highlights",
  "Somewhat — I know the basics",
  "Not very well — I need help"
];

export default function PersonaForm({ onComplete }: PersonaFormProps) {
  const [step, setStep] = useState(0); // 0: relationship, 1: details, 2: occasion & budget
  const [form, setForm] = useState<Partial<RecipientInfo>>({});
  const [customRelationship, setCustomRelationship] = useState('');
  const [customBudget, setCustomBudget] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

  const selected = (field: keyof RecipientInfo, value: string) =>
    form[field] === value;

  const setField = (field: keyof RecipientInfo, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
    setErrors([]);
  };

  const handleRelationshipSelect = (label: string) => {
    if (label === 'Other') {
      setField('relationship', customRelationship || 'Other');
    } else {
      setField('relationship', label);
      setCustomRelationship('');
    }
  };

  const isOtherSelected = form.relationship === 'Other' || 
    (form.relationship && !RELATIONSHIPS.find(r => r.label === form.relationship));

  const validateStep = () => {
    const errs: string[] = [];
    if (step === 0 && !form.relationship) errs.push('Please select or enter a relationship');
    if (step === 1) {
      if (!form.ageRange) errs.push('Please select an age range');
    }
    if (step === 2) {
      if (!form.occasion) errs.push('Please select an occasion');
      if (!form.budget) errs.push('Please select a budget');
      if (!form.familiarity) errs.push('Please select how well you know them');
    }
    setErrors(errs);
    return errs.length === 0;
  };

  const handleNext = () => {
    if (!validateStep()) return;
    if (step < 2) {
      setStep(s => s + 1);
    } else {
      const finalBudget = customBudget || form.budget || '';
      onComplete({
        relationship: form.relationship || 'Friend',
        gender: form.gender,
        ageRange: form.ageRange || '',
        occasion: form.occasion || '',
        budget: finalBudget,
        location: form.location,
        giftType: form.giftType,
        familiarity: form.familiarity || '',
      });
    }
  };

  const chipClass = (active: boolean) =>
    `cursor-pointer select-none px-4 py-2.5 rounded-xl text-sm font-medium border transition-all duration-200 ${
      active
        ? 'bg-rose-50 border-rose-300 text-rose-700 shadow-sm scale-[1.02]'
        : 'bg-white/60 border-transparent text-gray-600 hover:border-rose-200 hover:bg-white/80'
    }`;

  return (
    <div className="animate-fade-up">
      {/* Step header */}
      <div className="mb-8">
        <div className="flex gap-2 mb-6">
          {[0, 1, 2].map(i => (
            <div
              key={i}
              className="h-1 flex-1 rounded-full transition-all duration-500"
              style={{
                background: i <= step
                  ? 'linear-gradient(90deg, #c2527a, #d9a96a)'
                  : 'rgba(0,0,0,0.1)',
              }}
            />
          ))}
        </div>

        {step === 0 && (
          <div>
            <h2 className="font-display text-3xl font-semibold text-gray-900 mb-2">
              Who are you buying a gift for?
            </h2>
            <p className="text-gray-500">
              Tell us the relationship — it helps us understand the emotional context.
            </p>
          </div>
        )}
        {step === 1 && (
          <div>
            <h2 className="font-display text-3xl font-semibold text-gray-900 mb-2">
              Tell us a little about them
            </h2>
            <p className="text-gray-500">
              The more we know, the more personal the recommendations.
            </p>
          </div>
        )}
        {step === 2 && (
          <div>
            <h2 className="font-display text-3xl font-semibold text-gray-900 mb-2">
              The occasion and your budget
            </h2>
            <p className="text-gray-500">
              Almost there — just a few more details.
            </p>
          </div>
        )}
      </div>

      {/* ── Step 0: Relationship ── */}
      {step === 0 && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {RELATIONSHIPS.map(({ label, emoji }) => {
              const isSelected = label === 'Other'
                ? isOtherSelected
                : form.relationship === label;
              return (
                <button
                  key={label}
                  onClick={() => handleRelationshipSelect(label)}
                  className={`flex items-center gap-3 p-4 rounded-2xl border-2 text-left transition-all duration-200 ${
                    isSelected
                      ? 'border-rose-400 bg-rose-50 shadow-sm'
                      : 'border-transparent bg-white/60 hover:bg-white/80 hover:border-rose-200'
                  }`}
                >
                  <span className="text-2xl">{emoji}</span>
                  <span className={`font-medium text-sm ${isSelected ? 'text-rose-700' : 'text-gray-700'}`}>
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

          {isOtherSelected && (
            <div className="animate-fade-in">
              <input
                type="text"
                placeholder="Describe the relationship (e.g. Mentor, Grandma, Cousin...)"
                value={customRelationship}
                onChange={e => {
                  setCustomRelationship(e.target.value);
                  setField('relationship', e.target.value || 'Other');
                }}
                className="input"
                autoFocus
              />
            </div>
          )}
        </div>
      )}

      {/* ── Step 1: Basic details ── */}
      {step === 1 && (
        <div className="space-y-7">
          {/* Age range */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Approximate age range
            </label>
            <div className="flex flex-wrap gap-2">
              {AGE_RANGES.map(age => (
                <button
                  key={age}
                  onClick={() => setField('ageRange', age)}
                  className={chipClass(selected('ageRange', age))}
                >
                  {age}
                </button>
              ))}
            </div>
          </div>

          {/* Gender (optional) */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Gender / persona <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <p className="text-xs text-gray-400 mb-3">
              Only if it&apos;s useful for personalization — never required.
            </p>
            <div className="flex flex-wrap gap-2">
              {['She / Her', 'He / Him', 'They / Them', 'Prefer not to say'].map(g => (
                <button
                  key={g}
                  onClick={() => setField('gender', form.gender === g ? '' : g)}
                  className={chipClass(selected('gender', g))}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Location (optional) */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Their location <span className="text-gray-400 font-normal">(optional — helps with availability)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Mumbai, Delhi, Bangalore, London..."
              value={form.location || ''}
              onChange={e => setField('location', e.target.value)}
              className="input"
            />
          </div>

          {/* Gift type preference */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Any preference for the type of gift?
            </label>
            <div className="flex flex-wrap gap-2">
              {GIFT_TYPES.map(type => (
                <button
                  key={type}
                  onClick={() => setField('giftType', form.giftType === type ? '' : type)}
                  className={chipClass(selected('giftType', type))}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Step 2: Occasion & Budget ── */}
      {step === 2 && (
        <div className="space-y-7">
          {/* Occasion */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              What&apos;s the occasion?
            </label>
            <div className="flex flex-wrap gap-2">
              {OCCASIONS.map(occ => (
                <button
                  key={occ}
                  onClick={() => setField('occasion', occ)}
                  className={chipClass(selected('occasion', occ))}
                >
                  {occ}
                </button>
              ))}
            </div>
          </div>

          {/* Budget */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Budget range
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {BUDGETS.map(b => (
                <button
                  key={b}
                  onClick={() => {
                    setField('budget', b);
                    setCustomBudget('');
                  }}
                  className={chipClass(selected('budget', b))}
                >
                  {b}
                </button>
              ))}
            </div>
            <div className="mt-3">
              <input
                type="text"
                placeholder="Or enter a custom budget (e.g. ₹3,500)"
                value={customBudget}
                onChange={e => {
                  setCustomBudget(e.target.value);
                  if (e.target.value) setField('budget', e.target.value);
                }}
                className="input text-sm"
              />
            </div>
          </div>

          {/* Familiarity */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              How well do you know them?
            </label>
            <div className="space-y-2">
              {FAMILIARITY.map(f => (
                <button
                  key={f}
                  onClick={() => setField('familiarity', f)}
                  className={`w-full text-left px-4 py-3 rounded-xl border-2 transition-all duration-200 ${
                    selected('familiarity', f)
                      ? 'border-rose-400 bg-rose-50 text-rose-700'
                      : 'border-transparent bg-white/60 text-gray-600 hover:bg-white/80 hover:border-rose-200'
                  }`}
                >
                  <span className="font-medium text-sm">{f}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Errors */}
      {errors.length > 0 && (
        <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 animate-fade-in">
          {errors.map((e, i) => (
            <p key={i} className="text-red-600 text-sm">{e}</p>
          ))}
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between mt-10 pt-6 border-t border-black/5">
        {step > 0 ? (
          <button
            onClick={() => setStep(s => s - 1)}
            className="btn-ghost flex items-center gap-2 text-gray-500"
          >
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
        ) : <div />}

        <button onClick={handleNext} className="btn-primary">
          {step < 2 ? (
            <>
              Continue
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </>
          ) : (
            <>
              Find Their Gift
              <span>✨</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
