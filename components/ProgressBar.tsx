'use client';

interface ProgressBarProps {
  current: number;
  total: number;
  label?: string;
}

export default function ProgressBar({ current, total, label }: ProgressBarProps) {
  const percent = Math.round((current / total) * 100);

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-medium text-gray-500">{label || `Step ${current} of ${total}`}</span>
        <span className="text-xs font-semibold" style={{ color: '#c2527a' }}>{percent}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-black/8 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{
            width: `${percent}%`,
            background: 'linear-gradient(90deg, #c2527a 0%, #d9a96a 100%)',
          }}
        />
      </div>
    </div>
  );
}
