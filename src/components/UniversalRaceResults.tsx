import React from 'react';
import { motion } from 'framer-motion';
import {
  Trophy,
  RotateCcw,
  SlidersHorizontal,
  Flag,
  Home,
  Medal,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { CarSvg } from './CarSvg';
import { getRaceMetricLabel } from '../utils/racingEngine';
import { RaceResultManager, formatOrdinal } from '../engine/raceCore';
import { formatTimeMs } from '../utils/storage';
import type { RacerState, UniversalRaceMode } from '../types';

interface UniversalRaceResultsProps {
  mode: UniversalRaceMode;
  racers: RacerState[];
  totalRaceTimeMs: number;
  incorrectAttempts: number;
  missedLetters: number;
  timerExpired?: boolean;
  playerId?: string;
  onRaceAgain: () => void;
  onChangeSettings: () => void;
  onRaceArena: () => void;
  onDashboard: () => void;
}

export const UniversalRaceResults: React.FC<UniversalRaceResultsProps> = ({
  mode,
  racers,
  totalRaceTimeMs,
  incorrectAttempts,
  missedLetters,
  timerExpired = false,
  playerId,
  onRaceAgain,
  onChangeSettings,
  onRaceArena,
  onDashboard,
}) => {
  const outcome = RaceResultManager.evaluateOutcome(racers, playerId, timerExpired);
  const { ranked, kind, headline, subheadline, player: me } = outcome;
  const metricLabel = getRaceMetricLabel(mode);
  const playerMetricVal = me ? (metricLabel === 'LPM' ? (me.lpm ?? me.wpm) : me.wpm) : 0;
  const maxMetric = Math.max(20, ...ranked.map((r) => (metricLabel === 'LPM' ? (r.lpm ?? r.wpm) : r.wpm)));

  const bannerTheme =
    kind === 'won'
      ? 'from-amber-500/18 via-[#0e121a] to-[#00e5ff]/10'
      : kind === 'lost'
      ? 'from-red-500/15 via-[#101219] to-zinc-900/70'
      : kind === 'timeout'
      ? 'from-amber-600/15 via-[#101219] to-zinc-900/70'
      : 'from-[#00e5ff]/12 via-[#0e121a] to-zinc-900/60';

  const iconTheme =
    kind === 'won'
      ? 'border-amber-400/50 bg-amber-400/20 text-amber-300'
      : kind === 'lost'
      ? 'border-red-500/45 bg-red-500/15 text-red-400'
      : kind === 'timeout'
      ? 'border-amber-400/45 bg-amber-400/15 text-amber-300'
      : 'border-[#00e5ff]/40 bg-[#00e5ff]/15 text-[#00e5ff]';

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="panel overflow-hidden rounded-3xl"
    >
      {/* Authoritative Winner / Loss / Timeout Banner */}
      <div className={`border-b border-white/[0.08] bg-gradient-to-r px-6 py-6 sm:px-8 ${bannerTheme}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className={`flex h-14 w-14 items-center justify-center rounded-2xl border ${iconTheme}`}>
              {kind === 'won' ? (
                <Trophy className="h-7 w-7" />
              ) : kind === 'lost' ? (
                <AlertCircle className="h-7 w-7" />
              ) : kind === 'timeout' ? (
                <Clock className="h-7 w-7" />
              ) : (
                <Flag className="h-7 w-7" />
              )}
            </div>
            <div>
              <div className="text-[11px] font-mono-telemetry uppercase tracking-[0.2em] text-zinc-400">
                {kind === 'won'
                  ? 'Victory · 1st Place'
                  : kind === 'lost'
                  ? 'Defeat · Last Place'
                  : kind === 'timeout'
                  ? 'Incomplete · Timer Expired'
                  : `Finished · ${formatOrdinal(outcome.rank)} of ${outcome.totalRacers}`} · {mode.replace('-', ' ')}
              </div>
              <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-white">
                {headline}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-300">
                {subheadline}
                {kind === 'won' && outcome.marginOfVictoryMs != null && outcome.marginOfVictoryMs > 0
                  ? ` · Margin: ${formatTimeMs(outcome.marginOfVictoryMs)}`
                  : kind !== 'won' && outcome.gapFromWinnerMs != null && outcome.gapFromWinnerMs > 0
                  ? ` · +${formatTimeMs(outcome.gapFromWinnerMs)} behind winner`
                  : kind !== 'won' && outcome.gapFromWinnerPct > 0
                  ? ` · ${outcome.gapFromWinnerPct}% behind winner`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={onRaceAgain}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00e5ff] px-4 py-2.5 text-xs font-bold text-[#08090c] hover:bg-cyan-300"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Race Again
            </button>
            <button
              onClick={onChangeSettings}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.08]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> Settings
            </button>
            <button
              onClick={onRaceArena}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00e5ff]/30 bg-[#00e5ff]/10 px-3.5 py-2.5 text-xs font-semibold text-[#00e5ff] hover:bg-[#00e5ff]/20"
            >
              <Flag className="h-3.5 w-3.5" /> Race Arena
            </button>
            <button
              onClick={onDashboard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.08]"
            >
              <Home className="h-3.5 w-3.5" /> Dashboard
            </button>
          </div>
        </div>
      </div>

      {/* Player summary strip */}
      <div className="grid grid-cols-2 gap-3 border-b border-white/[0.06] bg-[#0a0c12]/60 px-6 py-4 sm:grid-cols-6">
        <div>
          <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Race Time</div>
          <div className="font-mono-telemetry text-lg font-bold text-white">{formatTimeMs(totalRaceTimeMs)}</div>
        </div>
        <div>
          <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Final {metricLabel}</div>
          <div className="font-mono-telemetry text-lg font-bold text-[#00e5ff]">{playerMetricVal}</div>
        </div>
        <div>
          <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Accuracy</div>
          <div className="font-mono-telemetry text-lg font-bold text-emerald-400">{me?.accuracy ?? 100}%</div>
        </div>
        <div>
          <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">
            {mode === 'letter-reflex' ? 'Correct Letters' : 'Words Completed'}
          </div>
          <div className="font-mono-telemetry text-lg font-bold text-violet-300">
            {mode === 'letter-reflex' ? (me?.correctLetters ?? 0) : (me?.completedWords ?? 0)}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Incorrect</div>
          <div className="font-mono-telemetry text-lg font-bold text-red-400">{incorrectAttempts}</div>
        </div>
        <div>
          <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">
            {mode === 'letter-reflex' ? 'Missed' : 'Completion'}
          </div>
          <div className="font-mono-telemetry text-lg font-bold text-amber-300">
            {mode === 'letter-reflex' ? `${missedLetters}` : `${Math.round(me?.progress ?? 0)}%`}
          </div>
        </div>
      </div>

      {/* Rankings + Visual Speed Comparison */}
      <div className="grid gap-6 p-6 lg:grid-cols-12">
        <div className="lg:col-span-7 overflow-x-auto">
          <h3 className="mb-3 font-display text-sm font-bold uppercase tracking-wider text-zinc-400">
            Final Rankings ({ranked.length} Racers)
          </h3>
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                <th className="pb-2.5">Pos</th>
                <th className="pb-2.5">Driver</th>
                <th className="pb-2.5">Status</th>
                <th className="pb-2.5">{metricLabel}</th>
                <th className="pb-2.5">Acc</th>
                <th className="pb-2.5 text-right">Time / Prog</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {ranked.map((r) => (
                <tr key={r.id} className={r.isPlayer ? 'bg-[#00e5ff]/[0.08]' : ''}>
                  <td className="py-2.5 font-mono-telemetry font-bold">
                    {r.rank === 1 ? (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Medal className="h-4 w-4" /> 1
                      </span>
                    ) : r.isLast ? (
                      <span className="text-red-400">P{r.rank}</span>
                    ) : (
                      <span className="text-zinc-400">P{r.rank}</span>
                    )}
                  </td>
                  <td className="py-2.5">
                    <div className="flex items-center gap-2.5">
                      <CarSvg
                        modelId={r.car.modelId}
                        bodyColor={r.car.bodyColor}
                        accentColor={r.car.accentColor}
                        showShadow={false}
                        className="hidden sm:block h-6 w-12 shrink-0"
                      />
                      <span className={`font-semibold ${r.isPlayer ? 'text-[#00e5ff]' : 'text-zinc-200'}`}>
                        {r.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 text-[10px] font-mono-telemetry">
                    {r.finished ? (
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-400 font-bold">
                        FINISHED
                      </span>
                    ) : (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300 font-bold">
                        DNF
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 font-mono-telemetry font-bold text-white">
                    {metricLabel === 'LPM' ? (r.lpm ?? r.wpm) : r.wpm}
                  </td>
                  <td className="py-2.5 font-mono-telemetry text-emerald-400">{r.accuracy}%</td>
                  <td className="py-2.5 text-right font-mono-telemetry text-zinc-400">
                    {r.finished ? formatTimeMs(r.finishTimeMs) : `${Math.round(r.progress)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-5 space-y-3">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-zinc-400">
            Performance Comparison ({metricLabel})
          </h3>
          <div className="space-y-2.5 rounded-2xl border border-white/[0.06] bg-[#0a0c12] p-4">
            {ranked.map((r) => {
              const val = metricLabel === 'LPM' ? (r.lpm ?? r.wpm) : r.wpm;
              const pct = Math.max(6, Math.round((val / maxMetric) * 100));
              return (
                <div key={r.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={r.isPlayer ? 'font-bold text-[#00e5ff]' : 'text-zinc-300'}>
                      #{r.rank} {r.name}
                    </span>
                    <span className="font-mono-telemetry text-zinc-300">
                      {val} {metricLabel}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: r.isPlayer ? '#00e5ff' : r.car.bodyColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
