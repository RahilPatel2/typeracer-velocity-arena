import React from 'react';
import { motion } from 'framer-motion';
import {
  Trophy,
  RotateCcw,
  SlidersHorizontal,
  Home,
  Zap,
  Target,
  Clock,
  Flame,
  AlertTriangle,
  EyeOff,
  CheckCircle2,
  Medal,
} from 'lucide-react';
import type {
  LetterReflexAttempt,
  LetterReflexPersonalRecords,
  ReflexBotState,
} from '../utils/letterReflex';

interface LetterReflexResultsProps {
  attempt: LetterReflexAttempt;
  records: LetterReflexPersonalRecords;
  recentAttempts: LetterReflexAttempt[];
  playerName: string;
  bots?: ReflexBotState[];
  onRetry: () => void;
  onSettings: () => void;
  onDashboard: () => void;
}

export const LetterReflexResults: React.FC<LetterReflexResultsProps> = ({
  attempt,
  records,
  recentAttempts,
  playerName,
  bots = [],
  onRetry,
  onSettings,
  onDashboard,
}) => {
  const maxInterval = Math.max(4, ...attempt.intervalBuckets.map((b) => b.correct));
  const letterEntries = Object.values(attempt.letterStats).sort(
    (a, b) => (b.incorrect + b.missed) - (a.incorrect + a.missed) || b.presented - a.presented
  );

  // Build crisp SVG line chart helper
  const renderLineChart = (values: number[], color: string, unit = '', maxOverride?: number) => {
    if (values.length < 2) {
      return (
        <div className="flex h-36 items-center justify-center text-xs text-zinc-500">
          Need more samples for trend curve.
        </div>
      );
    }
    const w = 520;
    const h = 148;
    const padL = 40;
    const padR = 12;
    const padT = 14;
    const padB = 20;
    const cw = w - padL - padR;
    const ch = h - padT - padB;
    const maxV = maxOverride ?? Math.max(10, Math.ceil(Math.max(...values) * 1.15));
    const minV = 0;
    const span = Math.max(1, maxV - minV);

    const pts = values.map((v, i) => ({
      x: padL + (i / (values.length - 1)) * cw,
      y: padT + ch - ((v - minV) / span) * ch,
      v,
    }));
    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const area = `${d} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + ch).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + ch).toFixed(1)} Z`;

    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
        <defs>
          <linearGradient id={`rfx-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[minV, Math.round(maxV / 2), maxV].map((tick) => {
          const y = padT + ch - ((tick - minV) / span) * ch;
          return (
            <g key={tick}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
              <text x={padL - 6} y={y + 4} textAnchor="end" className="fill-zinc-500 text-[10px] font-mono-telemetry">
                {tick}{unit}
              </text>
            </g>
          );
        })}
        <path d={area} fill={`url(#rfx-${color.replace('#', '')})`} />
        <path d={d} fill="none" stroke={color} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    );
  };

  // Optional bot leaderboard
  const leaderboard =
    bots.length > 0
      ? [
          {
            id: 'player-me',
            name: `${playerName} (You)`,
            isPlayer: true,
            correct: attempt.correct,
            lpm: attempt.correctLpm,
            accuracy: attempt.accuracy,
            missed: attempt.missed,
          },
          ...bots.map((b) => ({
            id: b.id,
            name: b.name,
            isPlayer: false,
            correct: b.correct,
            lpm: b.lpm,
            accuracy: b.accuracy,
            missed: b.missed,
          })),
        ].sort((a, b) => b.correct - a.correct || b.accuracy - a.accuracy)
      : [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      {/* Hero Summary Card */}
      <div className="panel overflow-hidden rounded-3xl">
        <div className="border-b border-white/[0.08] bg-gradient-to-r from-[#00e5ff]/12 via-[#0d121a] to-amber-500/10 px-6 py-6 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-mono-telemetry uppercase tracking-[0.2em] text-zinc-400">
                Letter Reflex Report · {attempt.totalDurationSec}s Total · {attempt.letterDurationSec}s / letter · {attempt.caseMode}
              </div>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
                <span className="font-display text-5xl sm:text-6xl font-bold font-mono-telemetry text-[#00e5ff]">
                  {attempt.correctLpm}
                </span>
                <span className="text-sm font-medium text-zinc-400">Correct LPM</span>
                <span className="text-2xl font-mono-telemetry font-bold text-emerald-400">
                  {attempt.accuracy}%
                </span>
                <span className="text-xs uppercase text-zinc-500">Accuracy</span>
                <span className="text-2xl font-mono-telemetry font-bold text-amber-300">
                  {attempt.score}
                </span>
                <span className="text-xs uppercase text-zinc-500">Score</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={onRetry}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00e5ff] px-5 py-2.5 text-sm font-bold text-[#08090c] hover:bg-cyan-300"
              >
                <RotateCcw className="h-4 w-4" /> Play Again
              </button>
              <button
                onClick={onSettings}
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-white/[0.08]"
              >
                <SlidersHorizontal className="h-4 w-4" /> Settings
              </button>
              <button
                onClick={onDashboard}
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-white/[0.08]"
              >
                <Home className="h-4 w-4" /> Dashboard
              </button>
            </div>
          </div>
        </div>

        {/* Stat breakdown grid */}
        <div className="grid grid-cols-2 gap-3 p-6 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Presented', value: attempt.presented, icon: Zap, tone: 'text-white' },
            { label: 'Correct', value: attempt.correct, icon: CheckCircle2, tone: 'text-emerald-400' },
            { label: 'Incorrect Keys', value: attempt.incorrect, icon: AlertTriangle, tone: 'text-red-400' },
            { label: 'Missed Letters', value: attempt.missed, icon: EyeOff, tone: 'text-amber-300' },
            { label: 'Total LPM', value: attempt.lpm, icon: Zap, tone: 'text-sky-300' },
            { label: 'Avg Response', value: attempt.avgResponseMs ? `${attempt.avgResponseMs}ms` : '--', icon: Clock, tone: 'text-[#00e5ff]' },
            { label: 'Fastest Hit', value: attempt.fastestResponseMs != null ? `${attempt.fastestResponseMs}ms` : '--', icon: Zap, tone: 'text-emerald-300' },
            { label: 'Slowest Hit', value: attempt.slowestResponseMs != null ? `${attempt.slowestResponseMs}ms` : '--', icon: Clock, tone: 'text-zinc-300' },
            { label: 'Longest Streak', value: attempt.longestStreak, icon: Flame, tone: 'text-amber-400' },
            { label: 'Total Streaks', value: attempt.totalStreaks, icon: Flame, tone: 'text-violet-300' },
            { label: 'Alphabet Size', value: attempt.alphabetSize, icon: Target, tone: 'text-zinc-200' },
            { label: 'Best LPM (PB)', value: records.highestLpm, icon: Trophy, tone: 'text-amber-300' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                  <span>{item.label}</span>
                  <Icon className="h-3 w-3 text-zinc-600" />
                </div>
                <div className={`mt-1 font-mono-telemetry text-xl font-bold ${item.tone}`}>
                  {item.value}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bot Standings (if played vs bots) */}
      {leaderboard.length > 0 && (
        <div className="panel rounded-2xl p-5 overflow-x-auto">
          <h3 className="mb-3 font-display text-sm font-bold uppercase tracking-wider text-zinc-300">
            Bot Reflex Standings
          </h3>
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                <th className="pb-2">Pos</th>
                <th className="pb-2">Player</th>
                <th className="pb-2">Correct</th>
                <th className="pb-2">LPM</th>
                <th className="pb-2">Accuracy</th>
                <th className="pb-2 text-right">Missed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {leaderboard.map((row, idx) => (
                <tr key={row.id} className={row.isPlayer ? 'bg-[#00e5ff]/[0.07]' : ''}>
                  <td className="py-2.5 font-mono-telemetry font-bold">
                    {idx === 0 ? (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Medal className="h-4 w-4" /> 1
                      </span>
                    ) : (
                      <span className="text-zinc-400">P{idx + 1}</span>
                    )}
                  </td>
                  <td className={`py-2.5 font-semibold ${row.isPlayer ? 'text-[#00e5ff]' : 'text-zinc-200'}`}>
                    {row.name}
                  </td>
                  <td className="py-2.5 font-mono-telemetry font-bold text-emerald-400">{row.correct}</td>
                  <td className="py-2.5 font-mono-telemetry text-white">{row.lpm}</td>
                  <td className="py-2.5 font-mono-telemetry text-zinc-300">{row.accuracy}%</td>
                  <td className="py-2.5 text-right font-mono-telemetry text-amber-300">{row.missed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Performance Graphs */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Correct Letters per 10s Interval */}
        <div className="panel rounded-2xl p-5">
          <h3 className="mb-3 font-display text-sm font-bold text-white">
            Correct Letters / 10s Interval
          </h3>
          {attempt.intervalBuckets.length === 0 ? (
            <div className="flex h-36 items-center justify-center text-xs text-zinc-500">No data</div>
          ) : (
            <div className="flex h-36 items-end gap-2 rounded-xl border border-white/[0.05] bg-[#0a0c12] p-3">
              {attempt.intervalBuckets.map((b) => {
                const pct = Math.max(6, Math.round((b.correct / maxInterval) * 100));
                return (
                  <div key={b.startSec} className="flex flex-1 flex-col items-center gap-1 h-full justify-end">
                    <span className="font-mono-telemetry text-[10px] text-zinc-400">{b.correct}</span>
                    <div
                      title={`${b.label}: ${b.correct} correct, ${b.incorrect} wrong, ${b.missed} missed`}
                      className="w-full rounded-t-sm bg-gradient-to-t from-[#00e5ff]/60 to-emerald-400/90"
                      style={{ height: `${pct}%` }}
                    />
                    <span className="font-mono-telemetry text-[9px] text-zinc-500">{b.startSec}s</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="panel rounded-2xl p-5">
          <h3 className="mb-3 font-display text-sm font-bold text-white">
            Response Time Over Test (ms)
          </h3>
          {renderLineChart(attempt.responseSamplesMs, '#f59e0b', 'ms')}
        </div>

        <div className="panel rounded-2xl p-5">
          <h3 className="mb-3 font-display text-sm font-bold text-white">
            Accuracy Over Time (%)
          </h3>
          {renderLineChart(attempt.accuracySamples, '#22c55e', '%', 100)}
        </div>
      </div>

      {/* Letter-by-Letter Difficulty Breakdown */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="panel rounded-2xl p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-white">Letter-by-Letter Breakdown</h3>
            <span className="text-[10px] font-mono-telemetry text-zinc-500">
              Sorted by difficulty (wrong + missed)
            </span>
          </div>
          {letterEntries.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-500">No letters recorded.</div>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
              {letterEntries.map((st) => {
                const struggles = st.incorrect + st.missed;
                const avgMs = st.correct > 0 ? Math.round(st.totalResponseMs / st.correct) : null;
                const tone =
                  struggles === 0
                    ? 'border-emerald-500/30 bg-emerald-500/[0.07]'
                    : struggles >= 2
                    ? 'border-red-500/35 bg-red-500/[0.08]'
                    : 'border-amber-500/30 bg-amber-500/[0.07]';
                return (
                  <div key={st.letter} className={`rounded-xl border p-2.5 text-center ${tone}`}>
                    <div className="font-mono-telemetry text-xl font-bold text-white">{st.letter}</div>
                    <div className="mt-0.5 text-[10px] font-mono-telemetry text-emerald-400">
                      {st.correct}/{st.presented}
                    </div>
                    <div className="text-[9px] font-mono-telemetry text-zinc-400">
                      {avgMs != null ? `${avgMs}ms` : 'missed'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Personal Records & Recent Comparison */}
        <div className="panel rounded-2xl p-5 lg:col-span-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" />
            Letter Reflex Records
          </h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[10px] text-zinc-500 uppercase font-mono-telemetry">Highest LPM</div>
              <div className="font-mono-telemetry text-lg font-bold text-[#00e5ff]">{records.highestLpm}</div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[10px] text-zinc-500 uppercase font-mono-telemetry">Best Accuracy</div>
              <div className="font-mono-telemetry text-lg font-bold text-emerald-400">{records.bestAccuracy}%</div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[10px] text-zinc-500 uppercase font-mono-telemetry">Fastest Hit</div>
              <div className="font-mono-telemetry text-lg font-bold text-amber-300">
                {records.fastestResponseMs != null ? `${records.fastestResponseMs}ms` : '--'}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="text-[10px] text-zinc-500 uppercase font-mono-telemetry">Total Correct</div>
              <div className="font-mono-telemetry text-lg font-bold text-white">
                {records.totalCorrectLetters} <span className="text-[10px] font-normal text-zinc-500">({records.totalTests} runs)</span>
              </div>
            </div>
          </div>

          <div className="border-t border-white/[0.06] pt-3">
            <div className="mb-2 text-[10px] font-mono-telemetry uppercase text-zinc-500">
              Previous Attempts Comparison
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {recentAttempts.slice(0, 6).map((a) => (
                <div
                  key={a.id}
                  className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-[11px] font-mono-telemetry ${
                    a.id === attempt.id
                      ? 'bg-[#00e5ff]/12 text-[#00e5ff]'
                      : 'bg-white/[0.02] text-zinc-400'
                  }`}
                >
                  <span>{a.letterDurationSec}s/L · {a.totalDurationSec}s</span>
                  <span className="font-bold">{a.correctLpm} LPM</span>
                  <span className="text-emerald-400">{a.accuracy}%</span>
                  <span className="text-amber-300">{a.missed}m</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
