import React, { useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Flag, Gauge } from 'lucide-react';
import { CarSvg } from './CarSvg';
import { TRACK_THEMES } from '../utils/racingEngine';
import { RaceRankingManager, formatRankBadge } from '../engine/raceCore';
import type { RacerState, TrackThemeId } from '../types';
import { formatTimeMs } from '../utils/storage';

interface RaceTrackProps {
  racers: RacerState[];
  status: 'ready' | 'countdown' | 'racing' | 'finished';
  countdownValue?: number;
  title?: string;
  trackTheme?: TrackThemeId;
  metricLabel?: 'WPM' | 'LPM';
  remainingSec?: number | null;
}

const RaceTrackComponent: React.FC<RaceTrackProps> = ({
  racers,
  status,
  countdownValue = 0,
  title = 'Grand Circuit · Straight Sprint',
  trackTheme = 'midnight-circuit',
  metricLabel = 'WPM',
  remainingSec = null,
}) => {
  const theme = TRACK_THEMES[trackTheme] || TRACK_THEMES['midnight-circuit'];
  // Drive car horizontal motion directly via DOM refs + translate3d (zero 60Hz React re-renders!)
  const carNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const trailNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pctTextRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const targetsRef = useRef<Record<string, number>>({});
  const currentRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const nextTargets: Record<string, number> = {};
    for (const r of racers) {
      const clamped = Math.max(0, Math.min(100, r.progress));
      nextTargets[r.id] = clamped;
      if (currentRef.current[r.id] === undefined) {
        currentRef.current[r.id] = clamped;
      }
    }
    targetsRef.current = nextTargets;
  }, [racers]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.06, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const lerpFactor = 1 - Math.exp(-dt * 12);

      for (const id of Object.keys(targetsRef.current)) {
        const target = targetsRef.current[id];
        const curr = currentRef.current[id] ?? 0;
        const diff = target - curr;
        const val = Math.abs(diff) > 0.02 ? curr + diff * lerpFactor : target;
        currentRef.current[id] = val;

        const carEl = carNodeRefs.current[id];
        if (carEl) {
          // GPU-composited translate3d keeps car aligned with finish strip without layout reflow
          carEl.style.transform = `translate3d(-${val.toFixed(2)}%, -50%, 0)`;
          carEl.style.left = `${val.toFixed(2)}%`;
        }
        const trailEl = trailNodeRefs.current[id];
        if (trailEl) {
          trailEl.style.transform = `scaleX(${Math.min(1, val / 100).toFixed(4)})`;
        }
        const pctEl = pctTextRefs.current[id];
        if (pctEl) {
          pctEl.textContent = `${Math.round(val)}%`;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Authoritative live ranking via single RaceRankingManager
  const { rankedMap } = useMemo(() => {
    const rankedList = RaceRankingManager.rankRacers(racers);
    const map = rankedList.reduce<Record<string, { rank: number; isLast: boolean }>>((acc, r) => {
      acc[r.id] = { rank: r.rank, isLast: r.isLast };
      return acc;
    }, {});
    return { rankedMap: map };
  }, [racers]);

  const isCompactLanes = racers.length >= 6;
  const laneHeight = isCompactLanes ? 'h-[36px] sm:h-[56px]' : 'h-[42px] sm:h-[70px]';

  return (
    <div className="panel relative overflow-hidden rounded-2xl">
      {/* Track header bar */}
      <div className="kb-compact-track flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0c0e14]/80 px-3 py-1.5 sm:px-5 sm:py-2.5">
        <div className="flex items-center gap-2.5">
          <span
            className={`h-2 w-2 rounded-full ${
              status === 'racing'
                ? 'bg-emerald-400 shadow-[0_0_8px_#22c55e] animate-pulse'
                : status === 'countdown'
                ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b]'
                : status === 'finished'
                ? 'bg-[#00e5ff]'
                : 'bg-zinc-500'
            }`}
          />
          <span className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-zinc-300">
            {title}
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono-telemetry text-zinc-400">
          {remainingSec !== null && status === 'racing' && (
            <span className={`rounded-md border px-2 py-0.5 font-bold ${remainingSec <= 5 ? 'border-red-500/40 bg-red-500/15 text-red-300' : 'border-amber-400/35 bg-amber-400/10 text-amber-300'}`}>
              {remainingSec}s
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <span className="font-semibold" style={{ color: theme.startColor }}>POS A</span> Start
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <Flag className="h-3 w-3 text-emerald-400" />
            <span className="text-emerald-400 font-semibold">POS B</span> Finish
          </span>
          <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-zinc-300">
            {racers.length} {racers.length === 1 ? 'Lane' : 'Lanes'}
          </span>
        </div>
      </div>

      {/* Main racing surface */}
      <div className="relative">
        {/* Distance markers bar */}
        <div className="relative flex items-center border-b border-white/[0.05] bg-[#0b0d12] pl-[104px] sm:pl-[168px] pr-[26px] sm:pr-[52px] h-5 sm:h-6 text-[9px] sm:text-[10px] font-mono-telemetry text-zinc-500">
          <div className="relative w-full h-full flex items-center">
            {[
              { pct: 0, label: 'A' },
              { pct: 25, label: '25%' },
              { pct: 50, label: '50%' },
              { pct: 75, label: '75%' },
              { pct: 100, label: 'B' },
            ].map((m) => (
              <span
                key={m.pct}
                className={`absolute -translate-x-1/2 ${
                  m.pct === 0
                    ? 'text-[#00e5ff] font-bold'
                    : m.pct === 100
                    ? 'text-emerald-400 font-bold'
                    : ''
                }`}
                style={{ left: `${m.pct}%` }}
              >
                {m.label}
              </span>
            ))}
          </div>
        </div>

        {/* Racing lanes */}
        <div className="relative divide-y divide-white/[0.07]">
          {racers.map((racer) => {
            const initialProgress = Math.max(0, Math.min(100, currentRef.current[racer.id] ?? racer.progress));
            const speedRatio =
              status === 'racing' && !racer.finished
                ? Math.min(1, racer.wpm / 110)
                : racer.finished
                ? 0.25
                : 0;
            const rankMeta = rankedMap[racer.id] || { rank: racer.position ?? 1, isLast: false };
            const rank = rankMeta.rank;
            const badgeText =
              status === 'racing' || status === 'finished'
                ? formatRankBadge(rank, racers.length)
                : String(rank);

            return (
              <div
                key={racer.id}
                className={`asphalt-lane relative flex items-center ${laneHeight} ${
                  racer.isPlayer ? 'ring-1 ring-inset ring-[#00e5ff]/25' : ''
                }`}
                style={{ background: theme.laneBg }}
              >
                {/* Left driver telemetry bay */}
                <div
                  className={`relative z-20 flex h-full w-[104px] sm:w-[168px] shrink-0 flex-col justify-center border-r border-white/[0.08] px-2 sm:px-3.5 ${
                    racer.isPlayer
                      ? 'bg-[#0c1a24]/95'
                      : racer.isGhost
                      ? 'bg-[#12141c]/90'
                      : 'bg-[#0e1016]/95'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`inline-flex h-4 min-w-[24px] shrink-0 items-center justify-center rounded px-1 text-[9px] font-bold font-mono-telemetry ${
                          rank === 1 && (status === 'racing' || status === 'finished')
                            ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                            : rankMeta.isLast && (status === 'racing' || status === 'finished')
                            ? 'bg-red-500/20 text-red-300 border border-red-500/35'
                            : racer.isPlayer
                            ? 'bg-[#00e5ff]/15 text-[#00e5ff]'
                            : 'bg-white/[0.06] text-zinc-400'
                        }`}
                      >
                        {badgeText}
                      </span>
                      <span
                        className={`truncate text-xs font-semibold ${
                          racer.isPlayer
                            ? 'text-[#00e5ff]'
                            : racer.isGhost
                            ? 'text-zinc-400 italic'
                            : 'text-zinc-200'
                        }`}
                      >
                        {racer.name}
                      </span>
                    </div>
                  </div>

                  <div className="mt-1 flex items-center justify-between text-[10px] font-mono-telemetry">
                    <span className="inline-flex items-center gap-1 text-zinc-300 font-semibold">
                      <Gauge className="h-2.5 w-2.5 text-zinc-500" />
                      {metricLabel === 'LPM' ? (racer.lpm ?? racer.wpm) : racer.wpm}{' '}
                      <span className="text-zinc-500 font-normal">{metricLabel}</span>
                    </span>
                    {racer.finished ? (
                      <span className="text-emerald-400 font-semibold">
                        {formatTimeMs(racer.finishTimeMs)}
                      </span>
                    ) : (
                      <span
                        ref={(el) => {
                          pctTextRefs.current[racer.id] = el;
                        }}
                        className="text-zinc-500"
                      >
                        {Math.round(initialProgress)}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Running lane area */}
                <div className="relative flex-1 h-full pr-[26px] sm:pr-[52px]">
                  {/* Start line */}
                  <div
                    className="pointer-events-none absolute left-0 top-0 bottom-0 w-[3px]"
                    style={{ backgroundColor: `${theme.startColor}aa`, boxShadow: `0 0 10px ${theme.startColor}66` }}
                  />

                  {/* Vertical distance grid lines */}
                  <div className="pointer-events-none absolute inset-y-0 left-0 right-[26px] sm:right-[52px]">
                    {[25, 50, 75].map((pct) => (
                      <div
                        key={pct}
                        className="absolute top-0 bottom-0 w-px border-l border-dashed border-white/[0.07]"
                        style={{ left: `${pct}%` }}
                      />
                    ))}
                  </div>

                  {/* Center dashed road stripe */}
                  <div
                    className={`pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[2px] ${
                      status === 'racing' ? 'road-dash-anim' : 'opacity-40'
                    }`}
                    style={
                      status !== 'racing'
                        ? {
                            backgroundImage:
                              'repeating-linear-gradient(90deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 18px, transparent 18px, transparent 40px)',
                          }
                        : undefined
                    }
                  />

                  {/* GPU-scaled progress glow trail (no width reflow!) */}
                  <div
                    ref={(el) => {
                      trailNodeRefs.current[racer.id] = el;
                    }}
                    className="pointer-events-none absolute inset-0 origin-left will-change-transform"
                    style={{
                      transform: `scaleX(${Math.min(1, initialProgress / 100).toFixed(4)})`,
                      background: racer.isPlayer
                        ? `linear-gradient(90deg, transparent 0%, ${racer.car.bodyColor}18 85%, ${racer.car.bodyColor}38 100%)`
                        : `linear-gradient(90deg, transparent 0%, ${racer.car.bodyColor}10 90%, ${racer.car.bodyColor}22 100%)`,
                    }}
                  />

                  {/* Car positioning track (car nose aligns accurately with finish line at 100%) */}
                  <div className="relative h-full w-full">
                    <div
                      ref={(el) => {
                        carNodeRefs.current[racer.id] = el;
                      }}
                      className="absolute top-1/2 z-10 will-change-transform"
                      style={{
                        left: `${initialProgress.toFixed(2)}%`,
                        transform: `translate3d(-${initialProgress.toFixed(2)}%, -50%, 0)`,
                      }}
                    >
                      {speedRatio > 0.45 && !racer.isGhost && (
                        <div className="pointer-events-none absolute -left-5 top-1/2 -translate-y-1/2 flex flex-col gap-2">
                          <span
                            className="speed-streak block h-[1.5px] w-6 rounded-full"
                            style={{ backgroundColor: racer.car.bodyColor }}
                          />
                          <span
                            className="speed-streak block h-[1.5px] w-4 rounded-full"
                            style={{ backgroundColor: '#ffffff', animationDelay: '0.16s' }}
                          />
                        </div>
                      )}

                      <CarSvg
                        modelId={racer.car.modelId}
                        bodyColor={racer.car.bodyColor}
                        accentColor={racer.car.accentColor}
                        speedRatio={speedRatio}
                        isGhost={racer.isGhost}
                        className={isCompactLanes ? 'w-[62px] h-[28px] sm:w-[76px] sm:h-[34px]' : 'w-[70px] h-[32px] sm:w-[88px] sm:h-[40px]'}
                      />

                      {racer.finished && rank === 1 && (
                        <motion.span
                          initial={{ scale: 0, y: 4 }}
                          animate={{ scale: 1, y: 0 }}
                          className="absolute -top-3.5 right-0 inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-bold text-black shadow-lg"
                        >
                          <Trophy className="h-2.5 w-2.5" /> WIN
                        </motion.span>
                      )}
                    </div>
                  </div>

                  {/* Finish checkered strip */}
                  <div className="finish-checkers pointer-events-none absolute right-0 top-0 bottom-0 w-[22px] sm:w-[28px] border-l-2 border-white/50 shadow-[-6px_0_16px_rgba(0,0,0,0.4)]" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Countdown Overlay */}
        <AnimatePresence>
          {status === 'countdown' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-[2px]"
            >
              <motion.div
                key={countdownValue}
                initial={{ scale: 0.45, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 1.5, opacity: 0 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
                className="flex flex-col items-center"
              >
                <div
                  className={`font-display text-7xl sm:text-8xl font-bold tracking-tight drop-shadow-[0_0_32px_rgba(0,229,255,0.65)] ${
                    countdownValue === 0 ? 'text-emerald-400' : 'text-[#00e5ff]'
                  }`}
                >
                  {countdownValue === 0 ? 'GO!' : countdownValue}
                </div>
                <span className="mt-1 text-xs font-mono-telemetry uppercase tracking-[0.25em] text-zinc-300">
                  {countdownValue === 0 ? 'Full throttle' : 'Lights out in'}
                </span>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export const RaceTrack = React.memo(RaceTrackComponent);
