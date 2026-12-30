import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Crosshair,
  Play,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  Bot,
  Flame,
  Gauge,
  Target,
  Timer,
  AlertTriangle,
  EyeOff,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { LetterReflexResults } from './LetterReflexResults';
import { GenZKeyboard } from './GenZKeyboard';
import { ModeTogglePill } from './ModeTogglePill';
import {
  FULL_ALPHABET,
  HOME_ROW_PRESET,
  LETTER_DURATION_OPTIONS,
  type LetterReflexAttempt,
  type LetterStatBucket,
  type ReflexBotState,
  type ReflexIntervalBucket,
  buildActiveAlphabet,
  computeReflexRecords,
  createReflexBots,
  generateLetterSequence,
  getReflexDifficultySummary,
  isIgnoredReflexKey,
  loadReflexHistory,
  saveReflexAttempt,
  stepReflexBots,
} from '../utils/letterReflex';
import { BOT_DIFFICULTIES } from '../utils/bots';
import { isLetterWindowTightForDifficulty } from '../engine/difficultyConfig';
import { soundEngine } from '../utils/sound';
import type {
  BotDifficulty,
  GameRecord,
  LetterCaseMode,
  LetterDurationSec,
} from '../types';

interface LetterReflexPageProps {
  playerName: string;
  onSaveRecord: (record: GameRecord) => void;
  onDashboard: () => void;
  onSwitchToRace?: () => void;
}

const TOTAL_DURATIONS = [
  { sec: 30, label: '30s' },
  { sec: 60, label: '1 min' },
  { sec: 120, label: '2 min' },
  { sec: 180, label: '3 min' },
  { sec: 240, label: '4 min' },
  { sec: 300, label: '5 min' },
];

const DIFFICULTIES: BotDifficulty[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];
const RING_RADIUS = 112;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const LetterReflexPage: React.FC<LetterReflexPageProps> = ({
  playerName,
  onSaveRecord,
  onDashboard,
  onSwitchToRace,
}) => {
  // Independent Settings
  const [letterDurationSec, setLetterDurationSec] = useState<LetterDurationSec>(2);
  const [totalDurationSec, setTotalDurationSec] = useState<number>(60);
  const [customOpen, setCustomOpen] = useState(false);
  const [customInput, setCustomInput] = useState('90');
  const [caseMode, setCaseMode] = useState<LetterCaseMode>('upper');
  const [excludeConfusing, setExcludeConfusing] = useState(false);
  const [customAlphabet, setCustomAlphabet] = useState<string[]>([]);
  const [withBots, setWithBots] = useState(false);
  const [botCount, setBotCount] = useState(3);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('medium');

  // Lifecycle state
  const [phase, setPhase] = useState<'setup' | 'playing' | 'paused' | 'finished'>('setup');
  const [activeLetter, setActiveLetter] = useState('A');
  const [letterToken, setLetterToken] = useState(0); // monotonically increments per letter transition
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'incorrect' | 'missed'>('idle');

  // Live HUD counters
  const [remainingSec, setRemainingSec] = useState(60);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [missedCount, setMissedCount] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [liveLpm, setLiveLpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [bots, setBots] = useState<ReflexBotState[]>([]);

  // History & results
  const [history, setHistory] = useState<LetterReflexAttempt[]>(() => loadReflexHistory());
  const [lastAttempt, setLastAttempt] = useState<LetterReflexAttempt | null>(null);
  const records = useMemo(() => computeReflexRecords(history), [history]);

  // High-precision monotonic clock & state refs (prevents stale closures / timer drift)
  const [kbOpenSignal, setKbOpenSignal] = useState(0);
  const sequenceRef = useRef<string[]>([]);
  const seqIdxRef = useRef(0);
  const phaseRef = useRef(phase);
  const letterStartRef = useRef(0);
  const letterDeadlineRef = useRef(0);
  const pausedRemainingLetterMsRef = useRef(0);
  const elapsedAccumMsRef = useRef(0);
  const segmentStartMsRef = useRef(0);
  const botsRef = useRef<ReflexBotState[]>([]);
  const ringCircleRef = useRef<SVGCircleElement>(null);
  const letterTimerBarRef = useRef<HTMLDivElement>(null);
  const keyGuardTokenRef = useRef(-1);
  const finishedRef = useRef(false);

  const statsRef = useRef({
    presented: 0,
    correct: 0,
    incorrect: 0,
    missed: 0,
    score: 0,
    streak: 0,
    longestStreak: 0,
    totalStreaks: 0,
    inStreak: false,
    responseTimesMs: [] as number[],
    accuracySamples: [] as number[],
    letterStats: {} as Record<string, LetterStatBucket>,
    intervalMap: {} as Record<number, ReflexIntervalBucket>,
  });

  phaseRef.current = phase;

  const ensureLetterStat = (letter: string) => {
    const map = statsRef.current.letterStats;
    if (!map[letter]) {
      map[letter] = {
        letter,
        presented: 0,
        correct: 0,
        incorrect: 0,
        missed: 0,
        totalResponseMs: 0,
      };
    }
    return map[letter];
  };

  const getIntervalBucket = (elapsedMs: number) => {
    const startSec = Math.floor(elapsedMs / 10000) * 10;
    const map = statsRef.current.intervalMap;
    if (!map[startSec]) {
      map[startSec] = {
        label: `${startSec}–${startSec + 10}s`,
        startSec,
        correct: 0,
        incorrect: 0,
        missed: 0,
        accuracy: 100,
      };
    }
    return map[startSec];
  };

  const getTotalElapsedMs = useCallback(() => {
    if (phaseRef.current === 'playing') {
      return elapsedAccumMsRef.current + Math.max(0, performance.now() - segmentStartMsRef.current);
    }
    return elapsedAccumMsRef.current;
  }, []);

  const presentNextLetter = useCallback(
    (now: number, reason: 'start' | 'correct' | 'missed') => {
      const idx = seqIdxRef.current;
      const seq = sequenceRef.current;
      const nextChar = seq[idx % seq.length];
      seqIdxRef.current = idx + 1;

      statsRef.current.presented++;
      ensureLetterStat(nextChar).presented++;

      letterStartRef.current = now;
      letterDeadlineRef.current = now + letterDurationSec * 1000;
      keyGuardTokenRef.current = -1;

      setActiveLetter(nextChar);
      setLetterToken((t) => t + 1);
      if (reason !== 'start') {
        setFeedback(reason);
      } else {
        setFeedback('idle');
      }
    },
    [letterDurationSec]
  );

  const finalizeGame = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const actualElapsedMs = Math.max(1000, Math.min(totalDurationSec * 1000, getTotalElapsedMs()));
    elapsedAccumMsRef.current = actualElapsedMs;
    setPhase('finished');
    phaseRef.current = 'finished';
    setRemainingSec(0);

    const s = statsRef.current;
    const elapsedMin = Math.max(actualElapsedMs / 60000, 1 / 60);
    const totalAttempts = s.correct + s.incorrect;
    const correctLpm = Math.round(s.correct / elapsedMin);
    const totalLpm = Math.round(totalAttempts / elapsedMin);
    const accuracy = totalAttempts === 0 ? 100 : Number(((s.correct / totalAttempts) * 100).toFixed(1));

    const rTimes = s.responseTimesMs;
    const avgResponseMs =
      rTimes.length > 0 ? Math.round(rTimes.reduce((a, b) => a + b, 0) / rTimes.length) : 0;
    const fastestResponseMs = rTimes.length > 0 ? Math.round(Math.min(...rTimes)) : null;
    const slowestResponseMs = rTimes.length > 0 ? Math.round(Math.max(...rTimes)) : null;

    const intervalBuckets = Object.values(s.intervalMap)
      .sort((a, b) => a.startSec - b.startSec)
      .map((b) => {
        const att = b.correct + b.incorrect;
        return { ...b, accuracy: att === 0 ? 100 : Math.round((b.correct / att) * 100) };
      });

    const activePool = buildActiveAlphabet(caseMode, excludeConfusing, customAlphabet);
    const attempt: LetterReflexAttempt = {
      id: `reflex-${Date.now()}`,
      timestamp: Date.now(),
      totalDurationSec,
      letterDurationSec,
      caseMode,
      alphabetSize: activePool.length,
      presented: s.presented,
      correct: s.correct,
      incorrect: s.incorrect,
      missed: s.missed,
      score: s.score,
      lpm: totalLpm,
      correctLpm,
      accuracy,
      avgResponseMs,
      fastestResponseMs,
      slowestResponseMs,
      longestStreak: s.longestStreak,
      totalStreaks: s.totalStreaks,
      intervalBuckets,
      responseSamplesMs: rTimes.slice(-60),
      accuracySamples: s.accuracySamples.slice(-60),
      letterStats: { ...s.letterStats },
    };

    const updatedHistory = saveReflexAttempt(attempt);
    setHistory(updatedHistory);
    setLastAttempt(attempt);

    soundEngine.playFinish(correctLpm >= records.highestLpm && correctLpm > 0);

    // Log summary into global analytics history cleanly (equivalent WPM = correctLpm / 5)
    onSaveRecord({
      id: attempt.id,
      mode: 'letter-reflex',
      wpm: Math.round(correctLpm / 5),
      rawWpm: Math.round(totalLpm / 5),
      accuracy,
      durationSec: Number((actualElapsedMs / 1000).toFixed(1)),
      charsCorrect: s.correct,
      charsIncorrect: s.incorrect,
      wordsTyped: s.correct,
      timestamp: attempt.timestamp,
      textMode: 'words',
    });
  }, [
    totalDurationSec,
    letterDurationSec,
    caseMode,
    excludeConfusing,
    customAlphabet,
    getTotalElapsedMs,
    records.highestLpm,
    onSaveRecord,
  ]);

  const startGame = useCallback(() => {
    const activePool = buildActiveAlphabet(caseMode, excludeConfusing, customAlphabet);
    const maxExpected = Math.ceil((totalDurationSec / Math.max(0.25, Math.min(letterDurationSec, 0.5))) + 120);
    sequenceRef.current = generateLetterSequence(activePool, Math.max(500, maxExpected));
    seqIdxRef.current = 0;
    finishedRef.current = false;

    statsRef.current = {
      presented: 0,
      correct: 0,
      incorrect: 0,
      missed: 0,
      score: 0,
      streak: 0,
      longestStreak: 0,
      totalStreaks: 0,
      inStreak: false,
      responseTimesMs: [],
      accuracySamples: [],
      letterStats: {},
      intervalMap: {},
    };

    elapsedAccumMsRef.current = 0;
    const now = performance.now();
    segmentStartMsRef.current = now;

    setRemainingSec(totalDurationSec);
    setCorrectCount(0);
    setIncorrectCount(0);
    setMissedCount(0);
    setScore(0);
    setStreak(0);
    setLiveLpm(0);
    setLiveAccuracy(100);
    setLastAttempt(null);

    if (withBots) {
      const created = createReflexBots(botCount, botDifficulty);
      botsRef.current = created;
      setBots(created);
    } else {
      botsRef.current = [];
      setBots([]);
    }

    setPhase('playing');
    phaseRef.current = 'playing';
    setKbOpenSignal((n) => n + 1);
    presentNextLetter(now, 'start');
  }, [
    caseMode,
    excludeConfusing,
    customAlphabet,
    totalDurationSec,
    letterDurationSec,
    withBots,
    botCount,
    botDifficulty,
    presentNextLetter,
  ]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'playing') {
      const now = performance.now();
      elapsedAccumMsRef.current += Math.max(0, now - segmentStartMsRef.current);
      pausedRemainingLetterMsRef.current = Math.max(50, letterDeadlineRef.current - now);
      setPhase('paused');
      phaseRef.current = 'paused';
    } else if (phaseRef.current === 'paused') {
      const now = performance.now();
      segmentStartMsRef.current = now;
      letterDeadlineRef.current = now + pausedRemainingLetterMsRef.current;
      letterStartRef.current = now - (letterDurationSec * 1000 - pausedRemainingLetterMsRef.current);
      setPhase('playing');
      phaseRef.current = 'playing';
    }
  }, [letterDurationSec]);

  const processReflexKey = useCallback(
    (pressed: string) => {
      if (phaseRef.current !== 'playing' || finishedRef.current) return;
      const now = performance.now();
      const elapsed = elapsedAccumMsRef.current + Math.max(0, now - segmentStartMsRef.current);

      // Ignore late key after overall timer expired or letter deadline passed
      if (elapsed >= totalDurationSec * 1000) {
        finalizeGame();
        return;
      }
      if (now >= letterDeadlineRef.current) {
        return;
      }
      // Guard against double-counting on the exact same letter slot
      if (keyGuardTokenRef.current === seqIdxRef.current) {
        return;
      }

      const expected = sequenceRef.current[(seqIdxRef.current - 1) % sequenceRef.current.length];
      if (!expected) return;

      const s = statsRef.current;
      const bucket = getIntervalBucket(elapsed);
      const lStat = ensureLetterStat(expected);

      if (pressed === expected) {
        keyGuardTokenRef.current = seqIdxRef.current;
        const respMs = Math.max(10, Math.round(now - letterStartRef.current));
        s.correct++;
        s.streak++;
        if (s.streak === 2 && !s.inStreak) {
          s.inStreak = true;
          s.totalStreaks++;
        }
        if (s.streak > s.longestStreak) s.longestStreak = s.streak;
        s.score += 100 + Math.min(100, s.streak * 10) + Math.max(0, Math.round((letterDurationSec * 1000 - respMs) / 25));
        s.responseTimesMs.push(respMs);
        bucket.correct++;
        lStat.correct++;
        lStat.totalResponseMs += respMs;

        const att = s.correct + s.incorrect;
        const acc = Number(((s.correct / att) * 100).toFixed(1));
        s.accuracySamples.push(acc);

        soundEngine.playKey(true);
        setCorrectCount(s.correct);
        setStreak(s.streak);
        setScore(s.score);
        setLiveAccuracy(acc);
        setLiveLpm(Math.round(s.correct / Math.max(elapsed / 60000, 0.5 / 60)));

        presentNextLetter(now, 'correct');
      } else {
        s.incorrect++;
        s.streak = 0;
        s.inStreak = false;
        bucket.incorrect++;
        lStat.incorrect++;

        const att = s.correct + s.incorrect;
        const acc = Number(((s.correct / att) * 100).toFixed(1));
        s.accuracySamples.push(acc);

        soundEngine.playKey(false);
        setIncorrectCount(s.incorrect);
        setStreak(0);
        setLiveAccuracy(acc);
        setFeedback('incorrect');
        window.setTimeout(() => {
          setFeedback((f) => (f === 'incorrect' ? 'idle' : f));
        }, 160);
      }
    },
    [totalDurationSec, letterDurationSec, presentNextLetter, finalizeGame]
  );

  // Global physical keyboard handler — instant registration, zero click needed
  useEffect(() => {
    if (phase !== 'playing') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing' || finishedRef.current) return;
      if (isIgnoredReflexKey(e)) return;

      e.preventDefault();
      processReflexKey(e.key);
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase, processReflexKey]);

  // Monotonic rAF loop for smooth countdown ring, letter expiry, overall timer & bots
  useEffect(() => {
    if (phase !== 'playing') return;

    let rafId = 0;
    let lastHudUpdate = 0;

    const tick = (now: number) => {
      if (phaseRef.current !== 'playing' || finishedRef.current) return;

      const totalElapsed = elapsedAccumMsRef.current + Math.max(0, now - segmentStartMsRef.current);
      const remainingMs = totalDurationSec * 1000 - totalElapsed;

      if (remainingMs <= 0) {
        finalizeGame();
        return;
      }

      // Check individual letter timeout (monotonic clock, never visual-driven)
      const letterDurMs = letterDurationSec * 1000;
      const letterRemainingMs = letterDeadlineRef.current - now;
      if (letterRemainingMs <= 0) {
        const expected = sequenceRef.current[(seqIdxRef.current - 1) % sequenceRef.current.length];
        if (expected) {
          const s = statsRef.current;
          s.missed++;
          s.streak = 0;
          s.inStreak = false;
          getIntervalBucket(totalElapsed).missed++;
          ensureLetterStat(expected).missed++;
          setMissedCount(s.missed);
          setStreak(0);
        }
        presentNextLetter(now, 'missed');
      }

      // Direct DOM update for SVG ring & progress bar (60fps, zero React re-renders!)
      const frac = Math.max(0, Math.min(1, (letterDeadlineRef.current - now) / letterDurMs));
      if (ringCircleRef.current) {
        ringCircleRef.current.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - frac)}`;
        ringCircleRef.current.style.stroke =
          frac < 0.28 ? '#ef4444' : frac < 0.52 ? '#f59e0b' : '#00e5ff';
      }
      if (letterTimerBarRef.current) {
        letterTimerBarRef.current.style.transform = `scaleX(${frac})`;
      }

      // Throttled HUD updates (~10Hz) for zero flicker and ultra-low overhead
      if (now - lastHudUpdate >= 100) {
        lastHudUpdate = now;
        setRemainingSec(Math.ceil(remainingMs / 1000));
        setLiveLpm(Math.round(statsRef.current.correct / Math.max(totalElapsed / 60000, 0.5 / 60)));

        if (withBots && botsRef.current.length > 0) {
          botsRef.current = stepReflexBots(botsRef.current, totalElapsed, letterDurMs);
          setBots(botsRef.current);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase, totalDurationSec, letterDurationSec, withBots, presentNextLetter, finalizeGame]);

  const toggleCustomLetter = (letter: string) => {
    setCustomAlphabet((prev) =>
      prev.includes(letter) ? prev.filter((l) => l !== letter) : [...prev, letter].sort()
    );
  };

  const activePoolSize = buildActiveAlphabet(caseMode, excludeConfusing, customAlphabet).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Crosshair className="h-6 w-6 text-[#00e5ff]" />
            Letter Reflex
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Hit each random letter on your physical keyboard before its visibility timer expires.
          </p>
        </div>

        {onSwitchToRace && phase === 'setup' && (
          <ModeTogglePill active="practice" onPractice={() => {}} onRace={onSwitchToRace} />
        )}

        {(phase === 'playing' || phase === 'paused') && (
          <div className="flex items-center gap-2">
            <button
              onClick={togglePause}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/[0.08]"
            >
              {phase === 'paused' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {phase === 'paused' ? 'Resume' : 'Pause'}
            </button>
            <button
              onClick={() => setPhase('setup')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/[0.08]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> Settings
            </button>
            <button
              onClick={startGame}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-3.5 py-2 text-xs font-semibold text-[#00e5ff] hover:bg-[#00e5ff]/20"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Restart
            </button>
          </div>
        )}
      </div>

      {/* SETUP */}
      {phase === 'setup' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="panel rounded-3xl p-6 sm:p-7 lg:col-span-8 space-y-6">
            {/* Independent Letter Duration */}
            <div>
              <div className="mb-2 flex items-center justify-between text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                <span>1. Individual Letter Display Duration</span>
                <span className="text-[#00e5ff] font-bold">{letterDurationSec}s per letter</span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {LETTER_DURATION_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    onClick={() => setLetterDurationSec(sec)}
                    className={`rounded-xl border py-3 font-mono-telemetry text-sm font-bold transition ${
                      letterDurationSec === sec
                        ? 'border-[#00e5ff]/60 bg-[#00e5ff]/15 text-[#00e5ff] shadow-[0_0_20px_-8px_rgba(0,229,255,0.5)]'
                        : 'border-white/10 bg-white/[0.02] text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            {/* Independent Overall Test Duration */}
            <div>
              <div className="mb-2 flex items-center justify-between text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                <span>2. Overall Test Duration</span>
                <span className="text-amber-300 font-bold">{totalDurationSec}s total</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {TOTAL_DURATIONS.map((d) => (
                  <button
                    key={d.sec}
                    onClick={() => {
                      setTotalDurationSec(d.sec);
                      setCustomOpen(false);
                    }}
                    className={`rounded-xl border px-4 py-2.5 font-mono-telemetry text-xs font-bold transition ${
                      totalDurationSec === d.sec && !customOpen
                        ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                        : 'border-white/10 bg-white/[0.02] text-zinc-300 hover:border-white/20'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
                <button
                  onClick={() => setCustomOpen((o) => !o)}
                  className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                    customOpen || !TOTAL_DURATIONS.some((d) => d.sec === totalDurationSec)
                      ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                      : 'border-white/10 bg-white/[0.02] text-zinc-400'
                  }`}
                >
                  Custom
                </button>
                {customOpen && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const v = Number(customInput);
                      if (Number.isFinite(v)) {
                        setTotalDurationSec(Math.max(10, Math.min(600, Math.round(v))));
                        setCustomOpen(false);
                      }
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="number"
                      min={10}
                      max={600}
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      className="w-20 rounded-xl border border-white/15 bg-[#0a0d13] px-3 py-2 text-xs font-mono-telemetry text-white outline-none focus:border-amber-400/60"
                    />
                    <button type="submit" className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-black">
                      Set
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Letter Case + Confusing toggle */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                  3. Letter Case
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'upper', label: 'A–Z' },
                    { id: 'lower', label: 'a–z' },
                    { id: 'mixed', label: 'Mixed' },
                  ] as const).map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setCaseMode(c.id)}
                      className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                        caseMode === c.id
                          ? 'border-violet-400/60 bg-violet-400/15 text-violet-300'
                          : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                  Clarity Filter
                </div>
                <button
                  onClick={() => setExcludeConfusing((v) => !v)}
                  className={`flex w-full items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                    excludeConfusing
                      ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-300'
                      : 'border-white/10 bg-white/[0.02] text-zinc-400'
                  }`}
                >
                  <span>Exclude confusing (I, l, O)</span>
                  <span className="font-mono-telemetry text-[10px] uppercase">
                    {excludeConfusing ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            </div>

            {/* Custom Alphabet Selection */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                <span>4. Custom Alphabet (Optional · {activePoolSize} active)</span>
                <div className="flex gap-1.5 normal-case">
                  <button
                    onClick={() => setCustomAlphabet(HOME_ROW_PRESET)}
                    className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-[#00e5ff] hover:bg-white/[0.08]"
                  >
                    Home Row (ASDFJKL)
                  </button>
                  <button
                    onClick={() => setCustomAlphabet([])}
                    className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-zinc-400 hover:text-white"
                  >
                    All Letters
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-9 gap-1.5 sm:grid-cols-13">
                {FULL_ALPHABET.map((l) => {
                  const selected = customAlphabet.includes(l);
                  return (
                    <button
                      key={l}
                      onClick={() => toggleCustomLetter(l)}
                      className={`h-8 rounded-lg font-mono-telemetry text-xs font-bold transition ${
                        selected
                          ? 'bg-[#00e5ff]/25 text-[#00e5ff] ring-1 ring-[#00e5ff]/50'
                          : 'bg-white/[0.03] text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-200'
                      }`}
                    >
                      {caseMode === 'lower' ? l.toLowerCase() : l}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              onClick={startGame}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00e5ff] py-4 text-sm font-bold text-[#08090c] shadow-[0_0_28px_rgba(0,229,255,0.3)] transition hover:bg-cyan-300"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Letter Reflex ({totalDurationSec}s · {letterDurationSec}s/letter)
            </button>
          </div>

          {/* Right column: Bots toggle & Personal records */}
          <div className="lg:col-span-4 space-y-4">
            <div className="panel rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-white flex items-center gap-2">
                  <Bot className="h-4 w-4 text-emerald-400" />
                  Practice vs AI Bots
                </span>
                <button
                  onClick={() => setWithBots((b) => !b)}
                  className={`rounded-full px-3 py-1 text-[10px] font-mono-telemetry font-bold transition ${
                    withBots
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'bg-white/[0.05] text-zinc-400'
                  }`}
                >
                  {withBots ? 'ON' : 'SOLO'}
                </button>
              </div>

              {withBots && (
                <div className="space-y-3">
                  <div>
                    <div className="mb-1.5 text-[10px] font-mono-telemetry uppercase text-zinc-500">
                      Bot Count ({botCount})
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                        <button
                          key={n}
                          onClick={() => setBotCount(n)}
                          className={`rounded-lg py-1.5 font-mono-telemetry text-xs font-bold ${
                            botCount === n
                              ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40'
                              : 'bg-white/[0.03] text-zinc-400'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 text-[10px] font-mono-telemetry uppercase text-zinc-500">
                      Difficulty
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {DIFFICULTIES.map((d) => (
                        <button
                          key={d}
                          onClick={() => setBotDifficulty(d)}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold capitalize ${
                            botDifficulty === d
                              ? 'bg-white/[0.06] text-white'
                              : 'border-white/[0.06] bg-white/[0.02] text-zinc-400'
                          }`}
                          style={botDifficulty === d ? { borderColor: BOT_DIFFICULTIES[d].color } : undefined}
                        >
                          {BOT_DIFFICULTIES[d].label}
                        </button>
                      ))}
                    </div>
                    <div className="mt-1.5 text-[11px] text-zinc-500">
                      {getReflexDifficultySummary(botDifficulty)}
                    </div>
                    {isLetterWindowTightForDifficulty(botDifficulty, letterDurationSec) && (
                      <div className="mt-1.5 rounded-lg border border-amber-400/35 bg-amber-400/10 px-2.5 py-1.5 text-[10px] text-amber-200">
                        Note: {letterDurationSec}s window is tighter than {BOT_DIFFICULTIES[botDifficulty].label} reaction speed — bots will naturally miss some letters.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="panel rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  Personal Records
                </span>
                <span className="font-mono-telemetry text-[10px] text-zinc-500">{records.totalTests} runs</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <div className="text-[10px] font-mono-telemetry text-zinc-500 uppercase">Best LPM</div>
                  <div className="font-mono-telemetry text-xl font-bold text-[#00e5ff]">{records.highestLpm || '--'}</div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <div className="text-[10px] font-mono-telemetry text-zinc-500 uppercase">Accuracy</div>
                  <div className="font-mono-telemetry text-xl font-bold text-emerald-400">
                    {records.totalTests ? `${records.bestAccuracy}%` : '--'}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <div className="text-[10px] font-mono-telemetry text-zinc-500 uppercase">Fastest</div>
                  <div className="font-mono-telemetry text-xl font-bold text-amber-300">
                    {records.fastestResponseMs != null ? `${records.fastestResponseMs}ms` : '--'}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <div className="text-[10px] font-mono-telemetry text-zinc-500 uppercase">Best Streak</div>
                  <div className="font-mono-telemetry text-xl font-bold text-violet-300">{records.bestStreak || '--'}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE GAMEPLAY */}
      {(phase === 'playing' || phase === 'paused') && (
        <div className="space-y-5">
          {/* TOP SECTION */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="panel rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
                <span>Time Left</span>
                <Timer className="h-3.5 w-3.5 text-amber-400" />
              </div>
              <div className={`mt-1 font-mono-telemetry text-2xl font-bold ${remainingSec <= 5 ? 'text-red-400' : 'text-amber-300'}`}>
                {remainingSec}s
              </div>
            </div>

            <div className="panel rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
                <span>Correct</span>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              </div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-emerald-400">{correctCount}</div>
            </div>

            <div className="panel rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
                <span>Incorrect</span>
                <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
              </div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-red-400">{incorrectCount}</div>
            </div>

            <div className="panel rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
                <span>Missed</span>
                <EyeOff className="h-3.5 w-3.5 text-amber-400" />
              </div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-amber-300">{missedCount}</div>
            </div>

            <div className="panel rounded-2xl p-3.5 col-span-2 sm:col-span-1">
              <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Score</div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-[#00e5ff]">{score}</div>
            </div>
          </div>

          {/* CENTER STAGE: Enormous Single Active Letter + Visual Countdown Ring */}
          <div
            className={`panel relative flex min-h-[215px] sm:min-h-[390px] flex-col items-center justify-center overflow-hidden rounded-3xl transition-colors duration-150 ${
              feedback === 'incorrect'
                ? 'border-red-500/70 bg-red-500/[0.08]'
                : feedback === 'missed'
                ? 'border-amber-500/60 bg-amber-500/[0.07]'
                : 'bg-[radial-gradient(ellipse_at_center,rgba(0,229,255,0.08),transparent_65%)]'
            }`}
          >
            {/* Slim top countdown bar */}
            <div className="absolute inset-x-0 top-0 h-1 bg-white/[0.05]">
              <div
                ref={letterTimerBarRef}
                className="h-full origin-left bg-gradient-to-r from-[#00e5ff] to-emerald-400 will-change-transform"
                style={{ transform: 'scaleX(1)' }}
              />
            </div>

            {/* Subtle feedback pill */}
            <div className="absolute top-4 text-[11px] font-mono-telemetry uppercase tracking-[0.2em]">
              {phase === 'paused' ? (
                <span className="text-amber-300">Paused</span>
              ) : feedback === 'incorrect' ? (
                <span className="text-red-400">Wrong Key — Keep Trying!</span>
              ) : feedback === 'missed' ? (
                <span className="text-amber-300">Missed! Next Letter</span>
              ) : (
                <span className="text-zinc-500">Press the physical key</span>
              )}
            </div>

            {/* SVG Radial Countdown Ring */}
            <div className="relative flex h-44 w-44 sm:h-64 sm:w-64 items-center justify-center">
              <svg className="absolute inset-0 -rotate-90" viewBox="0 0 260 260">
                <circle
                  cx="130"
                  cy="130"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="6"
                />
                <circle
                  ref={ringCircleRef}
                  cx="130"
                  cy="130"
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
                  exit={{ opacity: 0, scale: 1.18 }}
                  transition={{ duration: 0.085, ease: [0.22, 1, 0.36, 1] }}
                  className={`font-mono-telemetry text-[76px] sm:text-[132px] font-bold leading-none select-none ${
                    feedback === 'incorrect'
                      ? 'text-red-400'
                      : 'text-white drop-shadow-[0_0_32px_rgba(0,229,255,0.35)]'
                  }`}
                >
                  {activeLetter}
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="absolute bottom-4 text-[11px] font-mono-telemetry text-zinc-500">
              {letterDurationSec}s window · {caseMode === 'mixed' ? 'Case-sensitive (Mixed)' : caseMode === 'lower' ? 'Lowercase' : 'Uppercase'}
            </div>

            {phase === 'paused' && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/65 backdrop-blur-sm">
                <button
                  onClick={togglePause}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#00e5ff] px-7 py-3.5 text-sm font-bold text-[#08090c] shadow-[0_0_24px_rgba(0,229,255,0.4)] hover:bg-cyan-300"
                >
                  <Play className="h-4 w-4 fill-current" /> Resume Game
                </button>
              </div>
            )}
          </div>

          {/* BOTTOM SECTION */}
          <div className="grid grid-cols-3 gap-3">
            <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Streak</div>
                <div className="font-mono-telemetry text-2xl font-bold text-amber-400">{streak}</div>
              </div>
              <Flame className={`h-5 w-5 ${streak >= 5 ? 'text-amber-400' : 'text-zinc-600'}`} />
            </div>

            <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">LPM</div>
                <div className="font-mono-telemetry text-2xl font-bold text-[#00e5ff]">{liveLpm}</div>
              </div>
              <Gauge className="h-5 w-5 text-[#00e5ff]/60" />
            </div>

            <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Accuracy</div>
                <div className="font-mono-telemetry text-2xl font-bold text-emerald-400">{liveAccuracy}%</div>
              </div>
              <Target className="h-5 w-5 text-emerald-400/60" />
            </div>
          </div>

          {/* Live compact bot scoreboard */}
          {withBots && bots.length > 0 && (
            <div className="panel rounded-2xl p-4">
              <div className="mb-2 text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                Live Bot Standings (Same Letter Sequence)
              </div>
              <div className="flex flex-wrap gap-2">
                {[{ id: 'me', name: `${playerName} (You)`, correct: correctCount, lpm: liveLpm, isMe: true }, ...bots.map((b) => ({ id: b.id, name: b.name, correct: b.correct, lpm: b.lpm, isMe: false }))]
                  .sort((a, b) => b.correct - a.correct)
                  .map((p, i) => (
                    <div
                      key={p.id}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-mono-telemetry ${
                        p.isMe
                          ? 'border-[#00e5ff]/45 bg-[#00e5ff]/12 text-[#00e5ff]'
                          : 'border-white/[0.07] bg-white/[0.02] text-zinc-300'
                      }`}
                    >
                      <span className="text-zinc-500">P{i + 1}</span>
                      <span className="font-semibold">{p.name}</span>
                      <span className="text-emerald-400 font-bold">{p.correct}</span>
                      <span className="text-zinc-500">{p.lpm} LPM</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* RESULTS */}
      {phase === 'finished' && lastAttempt && (
        <LetterReflexResults
          attempt={lastAttempt}
          records={records}
          recentAttempts={history}
          playerName={playerName}
          bots={bots}
          onRetry={startGame}
          onSettings={() => setPhase('setup')}
          onDashboard={onDashboard}
        />
      )}

      <GenZKeyboard
        visible={phase === 'playing' || phase === 'paused'}
        disabled={phase === 'paused'}
        expectedChar={activeLetter}
        wpm={liveLpm}
        accuracy={liveAccuracy}
        streak={streak}
        metricLabel="LPM"
        autoCapsLock={caseMode === 'upper'}
        allowBackspace={false}
        openSignal={kbOpenSignal}
        onChar={processReflexKey}
        onBackspace={() => {}}
      />
    </div>
  );
};
