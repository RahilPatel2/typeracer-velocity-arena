import React from 'react';
import { motion } from 'framer-motion';
import { Trophy, RotateCcw, Home, Medal, AlertCircle, Clock, Flag } from 'lucide-react';
import { CarSvg } from './CarSvg';
import { WpmChart } from './WpmChart';
import { RaceResultManager, formatOrdinal } from '../engine/raceCore';
import type { RacerState, WpmSample } from '../types';
import { formatTimeMs } from '../utils/storage';

interface RaceLeaderboardProps {
  racers: RacerState[];
  samples: WpmSample[];
  playerId?: string;
  timerExpired?: boolean;
  onRaceAgain: () => void;
  onDashboard: () => void;
  raceAgainLabel?: string;
}

export const RaceLeaderboard: React.FC<RaceLeaderboardProps> = ({
  racers,
  samples,
  playerId,
  timerExpired = false,
  onRaceAgain,
  onDashboard,
  raceAgainLabel = 'Race Again',
}) => {
  const outcome = RaceResultManager.evaluateOutcome(racers, playerId, timerExpired);
  const { ranked, kind, headline, subheadline } = outcome;
  const hasWords = ranked.some((r) => (r.completedWords ?? 0) > 0);

  const bannerTheme =
    kind === 'won'
      ? 'from-amber-500/18 via-[#0e141f] to-[#00e5ff]/10'
      : kind === 'lost'
      ? 'from-red-500/15 via-[#101219] to-zinc-900/70'
      : kind === 'timeout'
      ? 'from-amber-600/15 via-[#101219] to-zinc-900/70'
      : 'from-[#00e5ff]/12 via-[#0e141f] to-zinc-900/60';

  const iconTheme =
    kind === 'won'
      ? 'border-amber-400/50 bg-amber-400/20 text-amber-300 shadow-[0_0_24px_rgba(245,158,11,0.3)]'
      : kind === 'lost'
      ? 'border-red-500/45 bg-red-500/15 text-red-400'
      : kind === 'timeout'
      ? 'border-amber-400/45 bg-amber-400/15 text-amber-300'
      : 'border-[#00e5ff]/40 bg-[#00e5ff]/15 text-[#00e5ff]';

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
      className="panel overflow-hidden rounded-3xl"
    >
      {/* Authoritative Outcome Banner — NEVER shows victory unless truly P1 */}
      <div className={`relative overflow-hidden border-b border-white/[0.08] bg-gradient-to-r px-6 py-6 sm:px-8 ${bannerTheme}`}>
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
                  ? 'Checkered Flag · 1st Place'
                  : kind === 'lost'
                  ? 'Race Result · Last Place'
                  : kind === 'timeout'
                  ? 'Incomplete Race · Timer Expired'
                  : `Race Complete · ${formatOrdinal(outcome.rank)} of ${outcome.totalRacers}`}
              </div>
              <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-white">
                {headline}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-300">
                {subheadline}
                {outcome.kind === 'won' && outcome.marginOfVictoryMs != null && outcome.marginOfVictoryMs > 0
                  ? ` · Won by ${formatTimeMs(outcome.marginOfVictoryMs)}`
                  : outcome.kind !== 'won' && outcome.gapFromWinnerMs != null && outcome.gapFromWinnerMs > 0
                  ? ` · +${formatTimeMs(outcome.gapFromWinnerMs)} behind winner`
                  : outcome.kind !== 'won' && outcome.gapFromWinnerPct > 0
                  ? ` · ${outcome.gapFromWinnerPct}% behind winner`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={onRaceAgain}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00e5ff] px-5 py-2.5 text-sm font-bold text-[#08090c] transition hover:bg-cyan-300 active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4" />
              {raceAgainLabel}
            </button>
            <button
              onClick={onDashboard}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-zinc-200 transition hover:bg-white/[0.08]"
            >
              <Home className="h-4 w-4" />
              Dashboard
            </button>
          </div>
        </div>
      </div>

      {/* Leaderboard Table + WPM Chart */}
      <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-12">
        <div className="lg:col-span-7 overflow-x-auto">
          <h3 className="mb-3 font-display text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Final Standings ({ranked.length} Racers)
          </h3>
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                <th className="pb-2.5 pr-2">Pos</th>
                <th className="pb-2.5">Driver</th>
                <th className="pb-2.5">Status</th>
                <th className="pb-2.5">WPM</th>
                {hasWords && <th className="pb-2.5">Words</th>}
                <th className="pb-2.5">Acc</th>
                <th className="pb-2.5 text-right">Time / Prog</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {ranked.map((r) => (
                <tr
                  key={r.id}
                  className={r.isPlayer ? 'bg-[#00e5ff]/[0.08]' : 'hover:bg-white/[0.02]'}
                >
                  <td className="py-3 pr-2 font-mono-telemetry font-bold">
                    {r.rank === 1 ? (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Medal className="h-4 w-4" /> 1
                      </span>
                    ) : r.isLast ? (
                      <span className="text-red-400">P{r.rank}</span>
                    ) : (
                      <span className="text-zinc-300">P{r.rank}</span>
                    )}
                  </td>
                  <td className="py-3">
                    <div className="flex items-center gap-2.5">
                      <CarSvg
                        modelId={r.car.modelId}
                        bodyColor={r.car.bodyColor}
                        accentColor={r.car.accentColor}
                        isGhost={r.isGhost}
                        showShadow={false}
                        className="h-6 w-12 shrink-0 hidden sm:block"
                      />
                      <div className="min-w-0">
                        <div
                          className={`truncate font-semibold ${
                            r.isPlayer ? 'text-[#00e5ff]' : 'text-zinc-100'
                          }`}
                        >
                          {r.name}
                          {r.isPlayer && (
                            <span className="ml-1.5 rounded bg-[#00e5ff]/20 px-1.5 py-0.5 text-[9px] uppercase text-[#00e5ff]">
                              You
                            </span>
                          )}
                        </div>
                        {r.isBot && r.difficulty && (
                          <div className="text-[10px] capitalize text-zinc-500">
                            AI · {r.difficulty}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 text-[10px] font-mono-telemetry">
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
                  <td className="py-3 font-mono-telemetry font-bold text-white">{r.wpm}</td>
                  {hasWords && (
                    <td className="py-3 font-mono-telemetry text-violet-300">
                      {r.completedWords ?? 0}
                    </td>
                  )}
                  <td className="py-3 font-mono-telemetry text-emerald-400">{r.accuracy}%</td>
                  <td className="py-3 text-right font-mono-telemetry text-zinc-300">
                    {r.finished ? formatTimeMs(r.finishTimeMs) : `${Math.round(r.progress)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-5">
          <h3 className="mb-3 font-display text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Your Speed Telemetry
          </h3>
          <div className="rounded-2xl border border-white/[0.06] bg-[#0a0c12] p-4">
            <WpmChart samples={samples} height={190} />
          </div>
        </div>
      </div>
    </motion.div>
  );
};
