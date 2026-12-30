import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  AlertTriangle,
  EyeOff,
  Gauge,
  Target,
  Timer,
  Medal,
  RotateCcw,
  Home,
} from 'lucide-react';
import { isIgnoredReflexKey } from '../utils/letterReflex';
import { RaceResultManager } from '../engine/raceCore';
import { GenZKeyboard } from './GenZKeyboard';
import { soundEngine } from '../utils/sound';
import type { RoomSnapshot } from '../types';

interface LetterReflexRoomArenaProps {
  room: RoomSnapshot;
  socketId: string;
  isHost: boolean;
  onEmitProgress: (payload: {
    progress: number;
    wpm: number;
    rawWpm: number;
    accuracy: number;
    errors: number;
    correctLetters: number;
    missedLetters: number;
    lpm: number;
    finished: boolean;
  }) => void;
  onReturnLobby: () => void;
  onDashboard: () => void;
}

const RING_RADIUS = 96;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const LetterReflexRoomArena: React.FC<LetterReflexRoomArenaProps> = ({
  room,
  socketId,
  isHost,
  onEmitProgress,
  onReturnLobby,
  onDashboard,
}) => {
  const letterDurSec = room.settings.letterDurationSec || 2;
  const letterDurMs = letterDurSec * 1000;
  const totalDurMs = room.settings.durationSec * 1000;
  const sequence = room.letterSequence || [];

  const [activeLetter, setActiveLetter] = useState(sequence[0] || 'A');
  const [letterToken, setLetterToken] = useState(0);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'incorrect' | 'missed'>('idle');
  const [correct, setCorrect] = useState(0);
  const [incorrect, setIncorrect] = useState(0);
  const [missed, setMissed] = useState(0);
  const [remainingSec, setRemainingSec] = useState(room.settings.durationSec);
  const [lpm, setLpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);

  const ringRef = useRef<SVGCircleElement>(null);
  const seqIdxRef = useRef(0);
  const startMsRef = useRef(0);
  const deadlineRef = useRef(0);
  const guardRef = useRef(-1);
  const lastEmitRef = useRef(0);
  const countsRef = useRef({ correct: 0, incorrect: 0, missed: 0 });
  const prevStatusRef = useRef<RoomSnapshot['status']>(room.status);
  const [kbOpenSignal, setKbOpenSignal] = useState(0);

  const pushProgress = useCallback(
    (force = false) => {
      const now = performance.now();
      if (!force && now - lastEmitRef.current < 120) return;
      lastEmitRef.current = now;
      const elapsed = Math.max(100, now - startMsRef.current);
      const elapsedMin = Math.max(elapsed / 60000, 0.5 / 60);
      const c = countsRef.current;
      const att = c.correct + c.incorrect;
      const acc = att === 0 ? 100 : Number(((c.correct / att) * 100).toFixed(1));
      const curLpm = Math.round(c.correct / elapsedMin);
      const pct = Math.min(100, (elapsed / totalDurMs) * 100);

      onEmitProgress({
        progress: pct,
        wpm: Math.round(curLpm / 5),
        rawWpm: Math.round(att / elapsedMin / 5),
        accuracy: acc,
        errors: c.incorrect,
        correctLetters: c.correct,
        missedLetters: c.missed,
        lpm: curLpm,
        finished: force && elapsed >= totalDurMs,
      });
    },
    [onEmitProgress, totalDurMs]
  );

  const nextLetter = useCallback(
    (now: number, reason: 'start' | 'correct' | 'missed') => {
      const ch = sequence[seqIdxRef.current % Math.max(1, sequence.length)] || 'A';
      seqIdxRef.current += 1;
      deadlineRef.current = now + letterDurMs;
      guardRef.current = -1;
      setActiveLetter(ch);
      setLetterToken((t) => t + 1);
      setFeedback(reason === 'start' ? 'idle' : reason);
    },
    [sequence, letterDurMs]
  );

  // Initialize when transitioning into racing
  useEffect(() => {
    if (room.status === 'racing' && prevStatusRef.current !== 'racing') {
      const now = performance.now();
      startMsRef.current = now;
      seqIdxRef.current = 0;
      countsRef.current = { correct: 0, incorrect: 0, missed: 0 };
      setCorrect(0);
      setIncorrect(0);
      setMissed(0);
      setLpm(0);
      setAccuracy(100);
      setRemainingSec(room.settings.durationSec);
      setKbOpenSignal((n) => n + 1);
      nextLetter(now, 'start');
    }
    prevStatusRef.current = room.status;
  }, [room.status, room.settings.durationSec, nextLetter]);

  const processReflexKey = useCallback(
    (pressed: string) => {
      if (room.status !== 'racing') return;
      const now = performance.now();
      if (now - startMsRef.current >= totalDurMs) return;
      if (now >= deadlineRef.current) return;
      if (guardRef.current === seqIdxRef.current) return;

      const expected = sequence[(seqIdxRef.current - 1) % Math.max(1, sequence.length)];
      if (!expected) return;

      const c = countsRef.current;
      if (pressed === expected) {
        guardRef.current = seqIdxRef.current;
        c.correct++;
        soundEngine.playKey(true);
        setCorrect(c.correct);
        const att = c.correct + c.incorrect;
        setAccuracy(Number(((c.correct / att) * 100).toFixed(1)));
        setLpm(Math.round(c.correct / Math.max((now - startMsRef.current) / 60000, 0.5 / 60)));
        nextLetter(now, 'correct');
        pushProgress(false);
      } else {
        c.incorrect++;
        soundEngine.playKey(false);
        setIncorrect(c.incorrect);
        const att = c.correct + c.incorrect;
        setAccuracy(Number(((c.correct / att) * 100).toFixed(1)));
        setFeedback('incorrect');
        pushProgress(false);
      }
    },
    [room.status, sequence, totalDurMs, nextLetter, pushProgress]
  );

  // Physical key listener during racing
  useEffect(() => {
    if (room.status !== 'racing') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isIgnoredReflexKey(e)) return;
      e.preventDefault();
      processReflexKey(e.key);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [room.status, processReflexKey]);

  // Monotonic clock rAF loop for countdown ring & letter misses
  useEffect(() => {
    if (room.status !== 'racing') return;
    let rafId = 0;
    let lastHud = 0;

    const tick = (now: number) => {
      const elapsed = now - startMsRef.current;
      const remMs = totalDurMs - elapsed;
      if (remMs <= 0) {
        setRemainingSec(0);
        pushProgress(true);
        return;
      }

      if (deadlineRef.current > 0 && now >= deadlineRef.current) {
        countsRef.current.missed++;
        setMissed(countsRef.current.missed);
        nextLetter(now, 'missed');
        pushProgress(false);
      }

      const frac = Math.max(0, Math.min(1, (deadlineRef.current - now) / letterDurMs));
      if (ringRef.current) {
        ringRef.current.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - frac)}`;
        ringRef.current.style.stroke = frac < 0.28 ? '#ef4444' : frac < 0.52 ? '#f59e0b' : '#00e5ff';
      }

      if (now - lastHud >= 150) {
        lastHud = now;
        setRemainingSec(Math.ceil(remMs / 1000));
        setLpm(Math.round(countsRef.current.correct / Math.max(elapsed / 60000, 0.5 / 60)));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [room.status, totalDurMs, letterDurMs, nextLetter, pushProgress]);

  const sortedPlayers = [...room.players].sort(
    (a, b) => (b.correctLetters ?? 0) - (a.correctLetters ?? 0) || b.accuracy - a.accuracy
  );

  // Finished leaderboard
  if (room.status === 'finished') {
    const outcome = RaceResultManager.evaluateOutcome(
      room.players.map((p) => ({ ...p, isPlayer: p.id === socketId })),
      socketId,
      false
    );
    return (
      <div className="panel overflow-hidden rounded-3xl">
        <div className="border-b border-white/[0.08] bg-gradient-to-r from-[#00e5ff]/12 via-[#0e121a] to-amber-500/10 px-6 py-6 sm:px-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono-telemetry uppercase tracking-[0.2em] text-zinc-400">
              Letter Reflex Complete · Room {room.code}
            </div>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
              {outcome.headline}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-300">{outcome.subheadline}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={onReturnLobby}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00e5ff] px-5 py-2.5 text-sm font-bold text-[#08090c] hover:bg-cyan-300"
            >
              <RotateCcw className="h-4 w-4" />
              {isHost ? 'Back to Lobby' : 'Leave Room'}
            </button>
            <button
              onClick={onDashboard}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-white/[0.08]"
            >
              <Home className="h-4 w-4" /> Dashboard
            </button>
          </div>
        </div>

        <div className="p-6 overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                <th className="pb-2.5">Pos</th>
                <th className="pb-2.5">Player</th>
                <th className="pb-2.5">Correct Letters</th>
                <th className="pb-2.5">LPM</th>
                <th className="pb-2.5">Accuracy</th>
                <th className="pb-2.5 text-right">Missed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {sortedPlayers.map((p, idx) => (
                <tr key={p.id} className={p.id === socketId ? 'bg-[#00e5ff]/[0.07]' : ''}>
                  <td className="py-3 font-mono-telemetry font-bold">
                    {idx === 0 ? (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Medal className="h-4 w-4" /> 1
                      </span>
                    ) : (
                      <span className="text-zinc-400">P{idx + 1}</span>
                    )}
                  </td>
                  <td className={`py-3 font-semibold ${p.id === socketId ? 'text-[#00e5ff]' : 'text-zinc-100'}`}>
                    {p.name}
                    {p.id === socketId && (
                      <span className="ml-1.5 rounded bg-[#00e5ff]/20 px-1.5 py-0.5 text-[9px] uppercase text-[#00e5ff]">
                        You
                      </span>
                    )}
                  </td>
                  <td className="py-3 font-mono-telemetry font-bold text-emerald-400">
                    {p.correctLetters ?? 0}
                  </td>
                  <td className="py-3 font-mono-telemetry text-white">{p.lpm ?? 0}</td>
                  <td className="py-3 font-mono-telemetry text-zinc-300">{p.accuracy}%</td>
                  <td className="py-3 text-right font-mono-telemetry text-amber-300">
                    {p.missedLetters ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Countdown or Active Gameplay
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
        <div className="panel rounded-2xl p-3">
          <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
            <span>Timer</span>
            <Timer className="h-3 w-3 text-amber-400" />
          </div>
          <div className="font-mono-telemetry text-xl font-bold text-amber-300">{remainingSec}s</div>
        </div>
        <div className="panel rounded-2xl p-3">
          <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
            <span>Correct</span>
            <CheckCircle2 className="h-3 w-3 text-emerald-400" />
          </div>
          <div className="font-mono-telemetry text-xl font-bold text-emerald-400">{correct}</div>
        </div>
        <div className="panel rounded-2xl p-3">
          <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
            <span>Wrong</span>
            <AlertTriangle className="h-3 w-3 text-red-400" />
          </div>
          <div className="font-mono-telemetry text-xl font-bold text-red-400">{incorrect}</div>
        </div>
        <div className="panel rounded-2xl p-3">
          <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
            <span>Missed</span>
            <EyeOff className="h-3 w-3 text-amber-400" />
          </div>
          <div className="font-mono-telemetry text-xl font-bold text-amber-300">{missed}</div>
        </div>
        <div className="panel rounded-2xl p-3">
          <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
            <span>LPM</span>
            <Gauge className="h-3 w-3 text-[#00e5ff]" />
          </div>
          <div className="font-mono-telemetry text-xl font-bold text-[#00e5ff]">{lpm}</div>
        </div>
        <div className="panel rounded-2xl p-3">
          <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
            <span>Accuracy</span>
            <Target className="h-3 w-3 text-emerald-400" />
          </div>
          <div className="font-mono-telemetry text-xl font-bold text-emerald-400">{accuracy}%</div>
        </div>
      </div>

      {/* Centered letter arena */}
      <div
        className={`panel relative flex min-h-[300px] items-center justify-center rounded-3xl ${
          feedback === 'incorrect'
            ? 'border-red-500/70 bg-red-500/[0.08]'
            : feedback === 'missed'
            ? 'border-amber-500/60 bg-amber-500/[0.07]'
            : ''
        }`}
      >
        {room.status === 'countdown' ? (
          <div className="text-center">
            <div className="font-display text-7xl font-bold text-[#00e5ff]">
              {room.countdownValue === 0 ? 'GO!' : room.countdownValue}
            </div>
            <div className="mt-2 text-xs font-mono-telemetry uppercase tracking-widest text-zinc-400">
              Synchronizing shared letter sequence
            </div>
          </div>
        ) : (
          <div className="relative flex h-56 w-56 items-center justify-center">
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 220 220">
              <circle cx="110" cy="110" r={RING_RADIUS} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
              <circle
                ref={ringRef}
                cx="110"
                cy="110"
                r={RING_RADIUS}
                fill="none"
                stroke="#00e5ff"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset="0"
              />
            </svg>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={letterToken}
                initial={{ opacity: 0, scale: 0.72 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.15 }}
                transition={{ duration: 0.08 }}
                className="font-mono-telemetry text-[104px] font-bold leading-none text-white"
              >
                {activeLetter}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Live multiplayer strip */}
      <div className="panel rounded-2xl p-4">
        <div className="mb-2 text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
          Live Room Leaderboard · Shared Sequence
        </div>
        <div className="flex flex-wrap gap-2">
          {sortedPlayers.map((p, i) => (
            <div
              key={p.id}
              className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-mono-telemetry ${
                p.id === socketId
                  ? 'border-[#00e5ff]/45 bg-[#00e5ff]/12 text-[#00e5ff]'
                  : 'border-white/[0.07] bg-white/[0.02] text-zinc-300'
              }`}
            >
              <span className="text-zinc-500">P{i + 1}</span>
              <span className="font-semibold">{p.name}</span>
              <span className="font-bold text-emerald-400">{p.correctLetters ?? 0}</span>
              <span className="text-zinc-500">{p.lpm ?? 0} LPM</span>
              <span className="text-amber-300">{p.missedLetters ?? 0}m</span>
            </div>
          ))}
        </div>
      </div>

      <GenZKeyboard
        visible={room.status === 'countdown' || room.status === 'racing'}
        disabled={room.status === 'countdown'}
        allowMinimize={room.status !== 'countdown'}
        expectedChar={activeLetter}
        wpm={lpm}
        accuracy={accuracy}
        metricLabel="LPM"
        autoCapsLock={room.settings.letterCaseMode === 'upper' || !room.settings.letterCaseMode}
        allowBackspace={false}
        openSignal={kbOpenSignal}
        onChar={processReflexKey}
        onBackspace={() => {}}
      />
    </div>
  );
};
