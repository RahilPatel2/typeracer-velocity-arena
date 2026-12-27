import React from 'react';
import {
  Flag,
  FileText,
  Zap,
  Crosshair,
  Sliders,
  ChevronRight,
  Check,
  Users,
  Bot,
} from 'lucide-react';
import type { UniversalRaceMode } from '../types';

interface VelocityRaceArenaProps {
  onSelectRaceMode: (mode: UniversalRaceMode) => void;
  onSelectPracticeMode: (mode: UniversalRaceMode) => void;
  onOpenPrivateRoom: (mode: UniversalRaceMode) => void;
}

export const VelocityRaceArena: React.FC<VelocityRaceArenaProps> = ({
  onSelectRaceMode,
  onSelectPracticeMode,
  onOpenPrivateRoom,
}) => {
  const categories: Array<{
    mode: UniversalRaceMode;
    code: string;
    title: string;
    tagline: string;
    bullets: string[];
    accent: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      mode: 'paragraph',
      code: 'A',
      title: 'Paragraph Racing',
      tagline: 'Full-passage stamina & rhythm battles.',
      bullets: ['2 to 10 selectable lines', 'Standard / Technical / Precision text', 'WPM-driven car acceleration'],
      accent: '#f59e0b',
      icon: FileText,
    },
    {
      mode: 'single-word',
      code: 'B',
      title: 'Single Word Racing',
      tagline: 'Zero-delay word-by-word sprint duel.',
      bullets: ['Fixed 3L–7L or Mixed lengths', 'Instant word advance on completion', 'Shared word sequence for fairness'],
      accent: '#00e5ff',
      icon: Zap,
    },
    {
      mode: 'letter-reflex',
      code: 'C',
      title: 'Letter Reflex Racing',
      tagline: 'High-speed reaction shootout on the track.',
      bullets: ['0.5s to 5s per-letter window', 'Uppercase, lowercase, or mixed', 'Custom alphabet & LPM progress'],
      accent: '#ec4899',
      icon: Crosshair,
    },
    {
      mode: 'custom',
      code: 'D',
      title: 'Custom Typing Racing',
      tagline: 'Build your own mixed multi-stage grand prix.',
      bullets: ['Mixed: Paragraph → Words → Letters', 'Or pick any single sub-format', 'Full track, bot & penalty control'],
      accent: '#a855f7',
      icon: Sliders,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Arena Header */}
      <section className="panel relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#00e5ff]/10 blur-3xl" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-3 py-1 text-[11px] font-mono-telemetry uppercase tracking-[0.18em] text-[#00e5ff]">
              <Flag className="h-3.5 w-3.5" />
              Universal Racing System
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              VELOCITY RACE ARENA
            </h1>
            <p className="text-sm text-zinc-400">
              If you can type it, you can race with it. Every typing mode launches onto the exact same unified multi-lane track with bots or real-time private rooms.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onOpenPrivateRoom('paragraph')}
              className="inline-flex items-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/12 px-4 py-2.5 text-xs font-bold text-violet-200 hover:bg-violet-500/20"
            >
              <Users className="h-4 w-4" /> Host Private Race
            </button>
          </div>
        </div>
      </section>

      {/* 4 Universal Racing Categories */}
      <section className="grid gap-4 sm:grid-cols-2">
        {categories.map((cat) => {
          const Icon = cat.icon;
          return (
            <div
              key={cat.mode}
              className="panel panel-hover flex flex-col justify-between rounded-3xl p-6 space-y-5"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08]"
                      style={{ backgroundColor: `${cat.accent}18`, color: cat.accent }}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="text-[10px] font-mono-telemetry uppercase tracking-[0.2em] text-zinc-500">
                        Category {cat.code}
                      </div>
                      <h2 className="font-display text-xl font-bold text-white">{cat.title}</h2>
                    </div>
                  </div>
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-mono-telemetry uppercase text-emerald-400">
                    Bots + Rooms
                  </span>
                </div>

                <p className="text-sm text-zinc-400">{cat.tagline}</p>

                <ul className="space-y-1.5 text-xs text-zinc-300">
                  {cat.bullets.map((b) => (
                    <li key={b} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0" style={{ color: cat.accent }} />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-white/[0.06] pt-4">
                <button
                  onClick={() => onSelectRaceMode(cat.mode)}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00e5ff] px-4 py-2.5 text-xs font-bold text-[#08090c] hover:bg-cyan-300"
                >
                  <Bot className="h-3.5 w-3.5" />
                  Configure & Race
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <div className="grid grid-cols-2 sm:grid-cols-1 gap-1.5">
                  <button
                    onClick={() => onSelectPracticeMode(cat.mode)}
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300 hover:bg-white/[0.08]"
                  >
                    Practice
                  </button>
                  <button
                    onClick={() => onOpenPrivateRoom(cat.mode)}
                    className="rounded-lg border border-violet-400/25 bg-violet-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-violet-300 hover:bg-violet-500/20"
                  >
                    Room
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Universal Parity Matrix */}
      <section className="panel rounded-2xl p-5 overflow-x-auto">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-zinc-300">
            Universal Mode Parity
          </h3>
          <span className="text-[11px] font-mono-telemetry text-zinc-500">
            Every mode supports solo practice, bots & private rooms
          </span>
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/[0.08] text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
              <th className="pb-2.5">Typing Mode</th>
              <th className="pb-2.5">Practice Mode</th>
              <th className="pb-2.5">Race vs Bots</th>
              <th className="pb-2.5">Private Rooms</th>
              <th className="pb-2.5 text-right">Speed Metric</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {[
              { name: 'Paragraph Typing', metric: 'WPM' },
              { name: 'Single-Word Typing', metric: 'WPM + Words' },
              { name: 'Letter Reflex', metric: 'LPM' },
              { name: 'Custom Typing', metric: 'WPM (Mixed)' },
            ].map((row) => (
              <tr key={row.name}>
                <td className="py-2.5 font-semibold text-zinc-100">{row.name}</td>
                <td className="py-2.5 text-emerald-400 font-semibold">Yes</td>
                <td className="py-2.5 text-emerald-400 font-semibold">Yes (1–7 Bots)</td>
                <td className="py-2.5 text-emerald-400 font-semibold">Yes (Shared)</td>
                <td className="py-2.5 text-right font-mono-telemetry text-[#00e5ff]">{row.metric}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};
