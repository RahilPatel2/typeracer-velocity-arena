import React from 'react';
import { Timer, Flag } from 'lucide-react';

interface ModeTogglePillProps {
  active: 'practice' | 'race';
  onPractice: () => void;
  onRace: () => void;
}

export const ModeTogglePill: React.FC<ModeTogglePillProps> = ({
  active,
  onPractice,
  onRace,
}) => {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0d1016] p-1">
      <button
        onClick={onPractice}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
          active === 'practice'
            ? 'bg-white/[0.1] text-white shadow-sm'
            : 'text-zinc-400 hover:text-zinc-200'
        }`}
      >
        <Timer className="h-3.5 w-3.5" />
        Practice Mode
      </button>
      <button
        onClick={onRace}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
          active === 'race'
            ? 'bg-[#00e5ff]/18 text-[#00e5ff] ring-1 ring-[#00e5ff]/35'
            : 'text-zinc-400 hover:text-[#00e5ff]'
        }`}
      >
        <Flag className="h-3.5 w-3.5" />
        Race Mode
      </button>
    </div>
  );
};
