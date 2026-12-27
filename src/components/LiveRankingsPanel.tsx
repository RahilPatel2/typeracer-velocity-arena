import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flag, Trophy, TrendingUp, TrendingDown } from 'lucide-react';
import {
  formatLiveRankMessage,
  formatRankBadge,
  type RaceEventNotification,
  type RankedRacer,
} from '../engine/raceCore';

interface LiveRankingsPanelProps {
  ranked: RankedRacer[];
  metricLabel?: 'WPM' | 'LPM';
  event?: RaceEventNotification | null;
}

export const LiveRankingsPanel: React.FC<LiveRankingsPanelProps> = ({
  ranked,
  metricLabel = 'WPM',
  event = null,
}) => {
  const me = ranked.find((r) => r.isPlayer);
  const total = ranked.length;

  return (
    <div className="panel flex flex-col gap-3 rounded-2xl p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-zinc-200">
          <Flag className="h-3.5 w-3.5 text-[#00e5ff]" />
          Live Rankings
        </span>
        {me && (
          <span
            className={`rounded-md px-2 py-0.5 font-mono-telemetry text-[10px] font-bold ${
              me.rank === 1
                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                : me.isLast
                ? 'bg-red-500/20 text-red-300 border border-red-500/35'
                : 'bg-[#00e5ff]/15 text-[#00e5ff] border border-[#00e5ff]/30'
            }`}
          >
            {formatRankBadge(me.rank, total)}
          </span>
        )}
      </div>

      {/* Prominent live player position message */}
      {me && total > 1 && (
        <div
          className={`rounded-xl px-3 py-2 text-center font-mono-telemetry text-[11px] font-bold tracking-wider ${
            me.rank === 1
              ? 'bg-amber-400/12 text-amber-300 border border-amber-400/30'
              : me.isLast
              ? 'bg-red-500/10 text-red-300 border border-red-500/25'
              : 'bg-white/[0.04] text-zinc-200 border border-white/[0.07]'
          }`}
        >
          {me.finished
            ? `FINISHED · ${formatRankBadge(me.rank, total)}`
            : formatLiveRankMessage(me.rank, total)}
        </div>
      )}

      {/* Overtake / event toast */}
      <AnimatePresence mode="wait">
        {event && (
          <motion.div
            key={event.id}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.18 }}
            className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
              event.kind === 'took-lead' || event.kind === 'overtake' || event.kind === 'finished'
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-200 border border-amber-500/30'
            }`}
          >
            {event.kind === 'took-lead' ? (
              <Trophy className="h-3.5 w-3.5 shrink-0" />
            ) : event.kind === 'overtake' || event.kind === 'finished' ? (
              <TrendingUp className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">{event.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Standings rows */}
      <div className="space-y-1.5 max-h-[265px] overflow-y-auto pr-0.5">
        {ranked.map((r) => {
          const speedVal = metricLabel === 'LPM' ? (r.lpm ?? r.wpm) : r.wpm;
          return (
            <div
              key={r.id}
              className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[11px] transition-colors ${
                r.isPlayer
                  ? 'bg-[#00e5ff]/14 border border-[#00e5ff]/35 text-white'
                  : 'bg-white/[0.025] border border-transparent text-zinc-300'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded font-mono-telemetry text-[10px] font-bold ${
                    r.rank === 1
                      ? 'bg-amber-400/20 text-amber-300'
                      : r.isLast
                      ? 'bg-red-500/15 text-red-400'
                      : 'bg-white/[0.06] text-zinc-400'
                  }`}
                >
                  {r.rank}
                </span>
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: r.car.bodyColor }}
                />
                <div className="min-w-0">
                  <div className={`truncate font-semibold ${r.isPlayer ? 'text-[#00e5ff]' : ''}`}>
                    {r.isPlayer ? 'YOU' : r.name}
                  </div>
                  <div className="font-mono-telemetry text-[9px] text-zinc-500">
                    {speedVal} {metricLabel} · {r.accuracy}%
                    {r.rank > 1 && !r.finished && r.gapFromLeaderPct > 0
                      ? ` · -${r.gapFromLeaderPct}%`
                      : ''}
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right font-mono-telemetry font-bold">
                {r.finished ? (
                  <span className="text-[10px] text-emerald-400">DONE</span>
                ) : (
                  <span className={r.isPlayer ? 'text-[#00e5ff]' : 'text-zinc-300'}>
                    {Math.round(r.progress)}%
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
