import React, { useState, useEffect } from 'react';

interface PhaseTimerProps {
  phaseEndTime: number | null;
  className?: string;
}

export default function PhaseTimer({ phaseEndTime, className = '' }: PhaseTimerProps) {
  const [remaining, setRemaining] = useState<number>(0);
  const [total, setTotal] = useState<number>(0);

  useEffect(() => {
    if (!phaseEndTime) {
      setRemaining(0);
      return;
    }

    const now = Date.now();
    const initialRemaining = Math.max(0, phaseEndTime - now);
    setTotal(initialRemaining);
    setRemaining(initialRemaining);

    const interval = setInterval(() => {
      const rem = Math.max(0, phaseEndTime - Date.now());
      setRemaining(rem);
      if (rem === 0) clearInterval(interval);
    }, 250);

    return () => clearInterval(interval);
  }, [phaseEndTime]);

  if (!phaseEndTime) return null;

  const seconds = Math.ceil(remaining / 1000);
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const formatted = `${minutes}:${secs.toString().padStart(2, '0')}`;

  const fraction = total > 0 ? remaining / total : 0;
  const percent = Math.round(fraction * 100);

  const barColor =
    fraction > 0.5
      ? 'bg-green-500'
      : fraction > 0.25
      ? 'bg-yellow-500'
      : 'bg-red-500';

  const textColor =
    fraction > 0.5
      ? 'text-green-400'
      : fraction > 0.25
      ? 'text-yellow-400'
      : 'text-red-400';

  return (
    <div className={`${className}`}>
      <div className={`text-center text-2xl font-mono font-bold ${textColor} mb-2`}>
        {formatted}
      </div>
      <div className="w-full bg-slate-700 rounded-full h-2 overflow-hidden">
        <div
          className={`h-full ${barColor} transition-all duration-1000 ease-linear rounded-full`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
