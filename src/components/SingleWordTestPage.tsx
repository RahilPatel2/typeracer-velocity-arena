import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Zap,
  Timer,
  Gauge,
  Target,
  RotateCcw,
  Home,
  SlidersHorizontal,
  Trophy,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Activity,
} from 'lucide-react';
import { SingleWordStage } from './SingleWordStage';
import { GenZKeyboard } from './GenZKeyboard';
import { WpmChart } from './WpmChart';
import { ModeTogglePill } from './ModeTogglePill';
import { useSingleWordEngine } from '../hooks/useSingleWordEngine';
import { generateWordSequence } from '../data/texts';
import { soundEngine } from '../utils/sound';
import type { GameRecord, WordLengthOption, WpmSample } from '../types';

interface SingleWordTestPageProps {
  bestSingleWordWpm: number;
  onSaveRecord: (record: GameRecord) => void;
  onDashboard: () => void;
  onSwitchToRace?: () => void;
}

const LENGTH_OPTIONS: Array<{ value: WordLengthOption; label: string; sub: string }> = [
  { value: 3, label: '3 Letters', sub: 'cat · run · sky' },
  { value: 4, label: '4 Letters', sub: 'fast · game · jump' },
  { value: 5, label: '5 Letters', sub: 'speed · track · pulse' },
  { value: 6, label: '6 Letters', sub: 'carbon · sprint · signal' },
  { value: 7, label: '7 Letters', sub: 'cockpit · turbine · victory' },
  { value: 'all', label: 'All Lengths', sub: 'Mixed 3–7 letters' },
];

const TIMER_OPTIONS = [
  { sec: 30, label: '30s' },
  { sec: 60, label: '1 min' },
  { sec: 120, label: '2 min' },
  { sec: 180, label: '3 min' },
  { sec: 300, label: '5 min' },
];

export const SingleWordTestPage: React.FC<SingleWordTestPageProps> = ({
  bestSingleWordWpm,
  onSaveRecord,
  onDashboard,
  onSwitchToRace,
}) => {
  const [wordLength, setWordLength] = useState<WordLengthOption>(4);
  const [durationSec, setDurationSec] = useState<number>(60);
  const [customOpen, setCustomOpen] = useState(false);
  const [customInput, setCustomInput] = useState('90');

  const [phase, setPhase] = useState<'setup' | 'ready' | 'running' | 'finished'>('setup');
  const [sequence, setSequence] = useState<string[]>(() => generateWordSequence(4, 420));
  const [timeLeftMs, setTimeLeftMs] = useState<number>(60000);
  const [samples, setSamples] = useState<WpmSample[]>([]);
  const [finalReport, setFinalReport] = useState<{
    completedWords: number;
    correctWords: number;
    incorrectAttempts: number;
    wpm: number;
    rawWpm: number;
    actualWordsPerMin: number;
    cpm: number;
    accuracy: number;
    avgTimePerWordMs: number;
    fastestWordMs: number | null;
    avgTimePerCharMs: number;
    correctChars: number;
    incorrectChars: number;
    consistency: number;
    isNewPb: boolean;
  } | null>(null);

  const startTimeRef = useRef<number>(0);
  const lastSampleSecRef = useRef<number>(0);
  const savedRef = useRef<boolean>(false);
  const [kbOpenSignal, setKbOpenSignal] = useState(0);

  const handleFirstKey = useCallback(() => {
    if (phase === 'ready') {
      startTimeRef.current = performance.now();
      setPhase('running');
    }
  }, [phase]);

  const engine = useSingleWordEngine({
    sequence,
    active: phase === 'ready' || phase === 'running',
    onFirstKey: handleFirstKey,
  });

  const startSession = useCallback(
    (nextLength = wordLength, nextDuration = durationSec) => {
      setSequence(generateWordSequence(nextLength, Math.max(400, nextDuration * 4)));
      engine.reset();
      setTimeLeftMs(nextDuration * 1000);
      setSamples([]);
      setFinalReport(null);
      startTimeRef.current = 0;
      lastSampleSecRef.current = 0;
      savedRef.current = false;
      setPhase('ready');
      setKbOpenSignal((n) => n + 1);
    },
    [wordLength, durationSec, engine]
  );

  const finishSession = useCallback(() => {
    if (savedRef.current) return;
    savedRef.current = true;
    setPhase('finished');
    setTimeLeftMs(0);

    const snap = engine.getLiveSnapshot(durationSec * 1000);
    const errs = engine.consumeErrorsThisSec();
    setSamples((prev) => {
      if (prev.some((s) => s.timeSec === durationSec)) return prev;
      return [
        ...prev,
        {
          timeSec: durationSec,
          wpm: snap.wpm,
          rawWpm: snap.rawWpm,
          errors: errs,
          accuracy: snap.accuracy,
        },
      ];
    });

    const isNewPb = snap.wpm > bestSingleWordWpm && snap.wpm > 0;
    soundEngine.playFinish(isNewPb);

    setFinalReport({
      completedWords: snap.completedWords,
      correctWords: snap.correctWords,
      incorrectAttempts: snap.incorrectAttempts,
      wpm: snap.wpm,
      rawWpm: snap.rawWpm,
      actualWordsPerMin: snap.actualWordsPerMin,
      cpm: snap.cpm,
      accuracy: snap.accuracy,
      avgTimePerWordMs: snap.avgTimePerWordMs,
      fastestWordMs: snap.fastestWordMs,
      avgTimePerCharMs: snap.avgTimePerCharMs,
      correctChars: snap.correctChars,
      incorrectChars: snap.incorrectChars,
      consistency: snap.consistency,
      isNewPb,
    });

    onSaveRecord({
      id: `sw-${Date.now()}`,
      mode: 'single-word',
      wpm: snap.wpm,
      rawWpm: snap.rawWpm,
      accuracy: snap.accuracy,
      durationSec,
      charsCorrect: snap.correctChars,
      charsIncorrect: snap.incorrectChars,
      wordsTyped: snap.completedWords,
      actualWordsPerMin: snap.actualWordsPerMin,
      incorrectAttempts: snap.incorrectAttempts,
      avgTimePerWordMs: snap.avgTimePerWordMs,
      fastestWordMs: snap.fastestWordMs ?? undefined,
      avgTimePerCharMs: snap.avgTimePerCharMs,
      consistency: snap.consistency,
      wordLength,
      textMode: 'single-word',
      timestamp: Date.now(),
    });
  }, [durationSec, bestSingleWordWpm, wordLength, engine, onSaveRecord]);

  // Countdown + 1-second telemetry sampling
  useEffect(() => {
    if (phase !== 'running') return;
    const interval = window.setInterval(() => {
      const elapsed = performance.now() - startTimeRef.current;
      const remaining = Math.max(0, durationSec * 1000 - elapsed);
      setTimeLeftMs(remaining);

      const secMark = Math.floor(elapsed / 1000);
      if (secMark > lastSampleSecRef.current && secMark <= durationSec) {
        lastSampleSecRef.current = secMark;
        const snap = engine.getLiveSnapshot(elapsed);
        const errs = engine.consumeErrorsThisSec();
        setSamples((prev) => [
          ...prev,
          {
            timeSec: secMark,
            wpm: snap.wpm,
            rawWpm: snap.rawWpm,
            errors: errs,
            accuracy: snap.accuracy,
          },
        ]);
      }

      if (remaining <= 0) {
        finishSession();
      }
    }, 60);

    return () => window.clearInterval(interval);
  }, [phase, durationSec, engine, finishSession]);

  const elapsedMs =
    phase === 'running'
      ? Math.max(0, performance.now() - startTimeRef.current)
      : phase === 'finished'
      ? durationSec * 1000
      : 0;
  const live = engine.getLiveSnapshot(elapsedMs);
  const remainingSecDisplay =
    phase === 'running' ? Math.ceil(timeLeftMs / 1000) : phase === 'finished' ? 0 : durationSec;
  const progressPct = Math.min(100, Math.max(0, ((durationSec * 1000 - timeLeftMs) / (durationSec * 1000)) * 100));

  const formatTimer = (sec: number) => {
    if (sec < 60) return `${sec}s`;
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Zap className="h-6 w-6 text-[#00e5ff]" />
            Single Word Typing
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            One active word at a time. Instant advance on completion. Pure reflex speed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSwitchToRace && phase === 'setup' && (
            <ModeTogglePill active="practice" onPractice={() => {}} onRace={onSwitchToRace} />
          )}
          {(phase === 'ready' || phase === 'running') && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPhase('setup')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/[0.08]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> Settings
            </button>
            <button
              onClick={() => startSession()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-3.5 py-2 text-xs font-semibold text-[#00e5ff] hover:bg-[#00e5ff]/20"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Restart
            </button>
          </div>
          )}
        </div>
      </div>

      {/* Setup Screen */}
      {phase === 'setup' && (
        <div className="panel mx-auto max-w-3xl rounded-3xl p-6 sm:p-8 space-y-7">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-mono-telemetry uppercase tracking-[0.18em] text-zinc-400">
                1. Choose Word Length
              </span>
              <span className="text-xs font-mono-telemetry text-[#00e5ff]">
                {wordLength === 'all' ? 'Mixed 3–7 letters' : `Strict ${wordLength}-letter words`}
              </span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {LENGTH_OPTIONS.map((opt) => {
                const active = wordLength === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    onClick={() => setWordLength(opt.value)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? 'border-[#00e5ff]/60 bg-[#00e5ff]/12 shadow-[0_0_24px_-8px_rgba(0,229,255,0.4)]'
                        : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className={`font-display text-base font-bold ${active ? 'text-[#00e5ff]' : 'text-white'}`}>
                      {opt.label}
                    </div>
                    <div className="mt-1 font-mono-telemetry text-[11px] text-zinc-500">
                      {opt.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-mono-telemetry uppercase tracking-[0.18em] text-zinc-400">
                2. Select Timer Duration
              </span>
              <span className="text-xs font-mono-telemetry text-amber-300">
                Starts on first keystroke
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {TIMER_OPTIONS.map((opt) => {
                const active = durationSec === opt.sec && !customOpen;
                return (
                  <button
                    key={opt.sec}
                    onClick={() => {
                      setDurationSec(opt.sec);
                      setCustomOpen(false);
                    }}
                    className={`rounded-xl border px-4 py-2.5 font-mono-telemetry text-sm font-bold transition ${
                      active
                        ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                        : 'border-white/10 bg-white/[0.02] text-zinc-300 hover:border-white/20'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}

              <button
                onClick={() => setCustomOpen((o) => !o)}
                className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                  customOpen || !TIMER_OPTIONS.some((t) => t.sec === durationSec)
                    ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                    : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-zinc-200'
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
                      setDurationSec(Math.max(5, Math.min(600, Math.round(v))));
                      setCustomOpen(false);
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="number"
                    min={5}
                    max={600}
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    className="w-20 rounded-xl border border-white/15 bg-[#0a0d13] px-3 py-2 text-xs font-mono-telemetry text-white outline-none focus:border-amber-400/60"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-black hover:bg-amber-300"
                  >
                    Set sec
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => startSession()}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#00e5ff] py-4 text-sm font-bold text-[#08090c] shadow-[0_0_28px_rgba(0,229,255,0.3)] transition hover:bg-cyan-300 active:scale-[0.99]"
            >
              <Zap className="h-4 w-4 fill-current" />
              Start Single Word Session
            </button>
            <button
              onClick={onDashboard}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 text-sm font-semibold text-zinc-200 hover:bg-white/[0.08]"
            >
              <Home className="h-4 w-4" />
              Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Active Gameplay */}
      {(phase === 'ready' || phase === 'running') && (
        <div className="space-y-5">
          {/* Top KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
                <span>Timer</span>
                <Timer className="h-3.5 w-3.5 text-amber-400" />
              </div>
              <div
                className={`mt-1 font-mono-telemetry text-2xl font-bold ${
                  remainingSecDisplay <= 5 && phase === 'running' ? 'text-red-400' : 'text-amber-300'
                }`}
              >
                {formatTimer(remainingSecDisplay)}
              </div>
            </div>

            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
                <span>WPM (Eq.)</span>
                <Gauge className="h-3.5 w-3.5 text-[#00e5ff]" />
              </div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-[#00e5ff]">
                {live.wpm}
              </div>
            </div>

            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Words Done</div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-white">
                {engine.completedWords}
              </div>
            </div>

            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Words / Min</div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-violet-300">
                {live.actualWordsPerMin}
              </div>
            </div>

            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
                <span>Accuracy</span>
                <Target className="h-3.5 w-3.5 text-emerald-400" />
              </div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-emerald-400">
                {live.accuracy}%
              </div>
            </div>

            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">CPM</div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-zinc-200">
                {live.cpm}
              </div>
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] via-emerald-400 to-amber-400 transition-all duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <SingleWordStage
            word={engine.currentWord}
            wordIndex={engine.wordIndex}
            typed={engine.typed}
            onChange={engine.handleInput}
            errorPulse={engine.errorPulse}
            hint="Type the word above — timer starts on your first letter"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <span>
              Mode:{' '}
              <strong className="text-zinc-300">
                {wordLength === 'all' ? 'All Lengths (3–7)' : `${wordLength}-Letter Words`}
              </strong>{' '}
              · Next word appears immediately with zero spacebar needed.
            </span>
            <span className="font-mono-telemetry">
              Errors: <span className="text-red-400">{engine.incorrectAttempts}</span>
            </span>
          </div>
        </div>
      )}

      {/* Results Report */}
      {phase === 'finished' && finalReport && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="panel overflow-hidden rounded-3xl"
        >
          <div className="border-b border-white/[0.08] bg-gradient-to-r from-[#00e5ff]/12 via-[#0d121a] to-emerald-500/10 px-6 py-6 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono-telemetry uppercase tracking-[0.2em] text-zinc-400">
                    Single Word Report · {wordLength === 'all' ? 'Mixed 3–7' : `${wordLength}-Letter`} · {formatTimer(durationSec)}
                  </span>
                  {finalReport.isNewPb && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                      <Trophy className="h-3 w-3" /> New PB
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="font-display text-5xl sm:text-6xl font-bold font-mono-telemetry text-[#00e5ff]">
                    {finalReport.wpm}
                  </span>
                  <span className="text-sm font-medium text-zinc-400">WPM (chars/5)</span>
                  <span className="text-2xl font-mono-telemetry font-bold text-violet-300">
                    {finalReport.actualWordsPerMin}
                  </span>
                  <span className="text-xs uppercase text-zinc-500">actual words/min</span>
                  <span className="text-2xl font-mono-telemetry font-bold text-emerald-400">
                    {finalReport.accuracy}%
                  </span>
                  <span className="text-xs uppercase text-zinc-500">accuracy</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => startSession()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00e5ff] px-5 py-2.5 text-sm font-bold text-[#08090c] hover:bg-cyan-300"
                >
                  <RotateCcw className="h-4 w-4" /> Try Again
                </button>
                <button
                  onClick={() => setPhase('setup')}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-white/[0.08]"
                >
                  <SlidersHorizontal className="h-4 w-4" /> Change Settings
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

          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-2xl border border-white/[0.06] bg-[#0a0c12] p-5">
              <div className="mb-3 text-xs font-mono-telemetry uppercase tracking-wider text-zinc-500">
                Speed Over Time (WPM)
              </div>
              <WpmChart samples={samples} height={240} />
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-3 content-start">
              {[
                { label: 'Completed Words', value: finalReport.completedWords, icon: CheckCircle2, tone: 'text-white' },
                { label: 'Correct Words', value: finalReport.correctWords, icon: CheckCircle2, tone: 'text-emerald-400' },
                { label: 'Incorrect Attempts', value: finalReport.incorrectAttempts, icon: AlertTriangle, tone: 'text-red-400' },
                { label: 'CPM', value: finalReport.cpm, icon: Gauge, tone: 'text-[#00e5ff]' },
                { label: 'Avg Time / Word', value: finalReport.avgTimePerWordMs ? `${(finalReport.avgTimePerWordMs / 1000).toFixed(2)}s` : '--', icon: Clock, tone: 'text-amber-300' },
                { label: 'Fastest Word', value: finalReport.fastestWordMs ? `${(finalReport.fastestWordMs / 1000).toFixed(2)}s` : '--', icon: Zap, tone: 'text-[#00e5ff]' },
                { label: 'Avg Time / Char', value: finalReport.avgTimePerCharMs ? `${finalReport.avgTimePerCharMs}ms` : '--', icon: Clock, tone: 'text-zinc-200' },
                { label: 'Consistency', value: `${finalReport.consistency}%`, icon: Activity, tone: 'text-violet-300' },
                { label: 'Correct Chars', value: finalReport.correctChars, icon: CheckCircle2, tone: 'text-emerald-400' },
                { label: 'Incorrect Chars', value: finalReport.incorrectChars, icon: AlertTriangle, tone: 'text-red-400' },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                    <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                      <span>{stat.label}</span>
                      <Icon className="h-3 w-3 text-zinc-600" />
                    </div>
                    <div className={`mt-1 font-mono-telemetry text-xl font-bold ${stat.tone}`}>
                      {stat.value}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}

      <GenZKeyboard
        visible={phase === 'ready' || phase === 'running'}
        expectedChar={engine.currentWord[engine.typed.length]}
        wpm={live.wpm}
        accuracy={live.accuracy}
        openSignal={kbOpenSignal}
        onChar={engine.appendChar}
        onBackspace={engine.backspaceChar}
      />
    </div>
  );
};
