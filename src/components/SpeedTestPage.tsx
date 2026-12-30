import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Timer,
  RotateCcw,
  Home,
  Trophy,
  Gauge,
  Target,
  CheckCircle2,
  AlertCircle,
  Hash,
  FileText,
  AlignLeft,
} from 'lucide-react';
import { TypingArea } from './TypingArea';
import { GenZKeyboard } from './GenZKeyboard';
import { WpmChart } from './WpmChart';
import { ModeTogglePill } from './ModeTogglePill';
import { generateParagraphEntry, generateTestText } from '../data/texts';
import {
  fetchPrivateStoryParagraph,
  markPrivateStoryCompleted,
} from '../utils/privateStoryClient';
import { CATEGORY_MAP } from '../content/paragraphCategories';
import { paragraphHistoryManager } from '../content/paragraphHistoryManager';
import { getLibrarySummary, type ContentTypeFilter, type ParagraphDifficulty } from '../content/paragraphLibrary';
import { calculateTypingMetrics, computeConsistency } from '../utils/storage';
import { soundEngine } from '../utils/sound';
import type { GameRecord, ParagraphLineCount, TextMode, WpmSample } from '../types';

interface SpeedTestPageProps {
  bestWpm: number;
  onSaveRecord: (record: GameRecord) => void;
  onDashboard: () => void;
  onSwitchToRace?: () => void;
}

const PRESET_DURATIONS = [15, 30, 60, 120];
const PARAGRAPH_LINES: ParagraphLineCount[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const SpeedTestPage: React.FC<SpeedTestPageProps> = ({
  bestWpm,
  onSaveRecord,
  onDashboard,
  onSwitchToRace,
}) => {
  const [durationSec, setDurationSec] = useState<number>(30);
  const [customOpen, setCustomOpen] = useState(false);
  const [customInput, setCustomInput] = useState('45');
  const [textMode, setTextMode] = useState<TextMode>('paragraph');
  const [paragraphLines, setParagraphLines] = useState<ParagraphLineCount>(4);
  const [contentType, setContentType] = useState<ContentTypeFilter>('mixed');
  const [textDifficulty, setTextDifficulty] = useState<ParagraphDifficulty | 'all'>('all');
  const initialEntryRef = useRef<ReturnType<typeof generateParagraphEntry> | null>(null);
  if (!initialEntryRef.current) {
    initialEntryRef.current = generateParagraphEntry(4, 'all', 'mixed', 'all', 'practice');
  }

  const [passageMeta, setPassageMeta] = useState<{
    category: string;
    difficulty: string;
    kind: string;
    remainingUnusedLines?: number;
  }>(() => ({
    category: initialEntryRef.current?.category || 'fundamentals',
    difficulty: initialEntryRef.current?.difficulty || 'easy',
    kind: initialEntryRef.current?.kind || 'paragraph',
    remainingUnusedLines: initialEntryRef.current?.remainingUnusedLines,
  }));
  const [exhaustedMsg, setExhaustedMsg] = useState<string | null>(() =>
    initialEntryRef.current?.exhausted ? initialEntryRef.current.message || null : null
  );
  const libSummary = React.useMemo(() => getLibrarySummary(), []);

  const [text, setText] = useState<string>(() => initialEntryRef.current?.text || '');
  const [typed, setTyped] = useState<string>('');
  const [status, setStatus] = useState<'idle' | 'running' | 'finished'>('idle');
  const [timeLeftMs, setTimeLeftMs] = useState<number>(30000);
  const [samples, setSamples] = useState<WpmSample[]>([]);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const startTimeRef = useRef<number>(0);
  const keystrokesRef = useRef({ total: 0, correct: 0, errorsThisSec: 0 });
  const typedRef = useRef('');
  const textRef = useRef(text);
  const lastSampleSecRef = useRef(0);
  const savedRef = useRef(false);
  const activePrivateStoryIdRef = useRef<string | null>(null);
  const requestSeqRef = useRef(0);
  const [kbOpenSignal, setKbOpenSignal] = useState(1);

  typedRef.current = typed;
  textRef.current = text;

  // Priority check on mount: load the authorized paragraph naturally as the very first passage
  useEffect(() => {
    if (textMode !== 'paragraph') return;
    let cancelled = false;
    const reqId = ++requestSeqRef.current;
    (async () => {
      const privateEntry = await fetchPrivateStoryParagraph(paragraphLines, 'practice');
      if (cancelled || reqId !== requestSeqRef.current || !privateEntry || typedRef.current.length > 0) return;
      activePrivateStoryIdRef.current = privateEntry.id;
      setExhaustedMsg(null);
      setText(privateEntry.text);
      textRef.current = privateEntry.text;
      setPassageMeta({
        category: privateEntry.category,
        difficulty: privateEntry.difficulty,
        kind: privateEntry.kind,
      });
    })();
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetTest = useCallback(
    (
      nextDuration = durationSec,
      nextMode = textMode,
      nextLines = paragraphLines,
      nextContent = contentType,
      nextDiff = textDifficulty
    ) => {
      let newText = '';
      const reqId = ++requestSeqRef.current;
      activePrivateStoryIdRef.current = null;
      if (nextMode === 'paragraph') {
        const entry = generateParagraphEntry(nextLines, nextDiff, nextContent, 'all', 'practice');
        if (entry.exhausted) {
          setExhaustedMsg(entry.message || 'All unique unused paragraphs for this difficulty have been played.');
        } else {
          setExhaustedMsg(null);
          newText = entry.text;
          setPassageMeta({
            category: entry.category,
            difficulty: entry.difficulty,
            kind: entry.kind,
            remainingUnusedLines: entry.remainingUnusedLines,
          });
        }
        // Always check priority sequence so category/difficulty/length changes cannot bypass it
        void fetchPrivateStoryParagraph(nextLines, 'practice').then((privateEntry) => {
          if (reqId !== requestSeqRef.current || !privateEntry || typedRef.current.length > 0) return;
          activePrivateStoryIdRef.current = privateEntry.id;
          setExhaustedMsg(null);
          setText(privateEntry.text);
          textRef.current = privateEntry.text;
          setPassageMeta({
            category: privateEntry.category,
            difficulty: privateEntry.difficulty,
            kind: privateEntry.kind,
          });
        });
      } else {
        setExhaustedMsg(null);
        newText = generateTestText('words', nextDuration);
      }
      setText(newText);
      textRef.current = newText;
      setTyped('');
      typedRef.current = '';
      setStatus('idle');
      setTimeLeftMs(nextDuration * 1000);
      setSamples([]);
      setIsNewRecord(false);
      startTimeRef.current = 0;
      keystrokesRef.current = { total: 0, correct: 0, errorsThisSec: 0 };
      lastSampleSecRef.current = 0;
      savedRef.current = false;
      setKbOpenSignal((n) => n + 1);
    },
    [durationSec, textMode, paragraphLines, contentType, textDifficulty]
  );

  const finishTest = useCallback(
    (forcedElapsedMs?: number) => {
      if (savedRef.current) return;
      savedRef.current = true;
      setStatus('finished');
      setTimeLeftMs(0);

      const elapsedMs = forcedElapsedMs ?? durationSec * 1000;
      const metrics = calculateTypingMetrics(
        textRef.current,
        typedRef.current,
        elapsedMs,
        keystrokesRef.current.total,
        keystrokesRef.current.correct
      );

      const secMark = Math.max(1, Math.round(elapsedMs / 1000));
      const finalSample: WpmSample = {
        timeSec: secMark,
        wpm: metrics.wpm,
        rawWpm: metrics.rawWpm,
        errors: keystrokesRef.current.errorsThisSec,
        accuracy: metrics.accuracy,
      };

      let nextSamples = samples;
      setSamples((prev) => {
        const hasLast = prev.some((s) => s.timeSec === secMark);
        nextSamples = hasLast ? prev : [...prev, finalSample];
        return nextSamples;
      });

      const consistency = computeConsistency(nextSamples.map((s) => s.wpm));
      const beatBest = metrics.wpm > bestWpm && metrics.wpm > 0;
      setIsNewRecord(beatBest);
      soundEngine.playFinish(beatBest);

      // Advance the 3-completion personalized sequence ONLY on genuine full passage completion
      const completedFullPassage =
        textMode === 'paragraph' &&
        textRef.current.length > 0 &&
        typedRef.current.length >= textRef.current.length;
      if (completedFullPassage && activePrivateStoryIdRef.current) {
        const completedId = activePrivateStoryIdRef.current;
        activePrivateStoryIdRef.current = null;
        void markPrivateStoryCompleted(completedId);
      }

      onSaveRecord({
        id: `test-${Date.now()}`,
        mode: 'test',
        wpm: metrics.wpm,
        rawWpm: metrics.rawWpm,
        accuracy: metrics.accuracy,
        durationSec: Number((elapsedMs / 1000).toFixed(1)),
        charsCorrect: metrics.correctChars,
        charsIncorrect: metrics.incorrectChars,
        wordsTyped: metrics.wordsTyped,
        consistency,
        paragraphLines: textMode === 'paragraph' ? paragraphLines : undefined,
        timestamp: Date.now(),
        textMode,
      });
    },
    [durationSec, bestWpm, onSaveRecord, textMode, paragraphLines, samples]
  );

  useEffect(() => {
    if (status !== 'running') return;
    const interval = window.setInterval(() => {
      const elapsed = performance.now() - startTimeRef.current;
      const remaining = Math.max(0, durationSec * 1000 - elapsed);
      setTimeLeftMs(remaining);

      const secMark = Math.floor(elapsed / 1000);
      if (secMark > lastSampleSecRef.current && secMark <= durationSec) {
        lastSampleSecRef.current = secMark;
        const m = calculateTypingMetrics(
          textRef.current,
          typedRef.current,
          elapsed,
          keystrokesRef.current.total,
          keystrokesRef.current.correct
        );
        const errs = keystrokesRef.current.errorsThisSec;
        keystrokesRef.current.errorsThisSec = 0;
        setSamples((prev) => [
          ...prev,
          { timeSec: secMark, wpm: m.wpm, rawWpm: m.rawWpm, errors: errs, accuracy: m.accuracy },
        ]);
      }

      if (remaining <= 0) {
        finishTest(durationSec * 1000);
      }
    }, 70);

    return () => window.clearInterval(interval);
  }, [status, durationSec, finishTest]);

  const handleTypingChange = (next: string) => {
    if (status === 'finished') return;
    const prev = typedRef.current;

    if (status === 'idle' && next.length > 0) {
      startTimeRef.current = performance.now();
      setStatus('running');
    }

    if (next.length > prev.length) {
      const addedIdx = next.length - 1;
      const isCorrect = next[addedIdx] === textRef.current[addedIdx];
      keystrokesRef.current.total++;
      if (isCorrect) {
        keystrokesRef.current.correct++;
      } else {
        keystrokesRef.current.errorsThisSec++;
      }
      soundEngine.playKey(isCorrect);
    }

    setTyped(next);
    typedRef.current = next;

    // In Paragraph mode with exact chosen lines, complete cleanly when the paragraph finishes!
    if (textMode === 'paragraph' && next.length >= textRef.current.length) {
      const elapsed = performance.now() - startTimeRef.current;
      const m = calculateTypingMetrics(
        textRef.current,
        next,
        elapsed,
        keystrokesRef.current.total,
        keystrokesRef.current.correct
      );
      if (m.incorrectChars === 0) {
        finishTest(elapsed);
      }
    } else if (textMode === 'words' && textRef.current.length - next.length < 40) {
      setText((t) => `${t} ${generateTestText('words', 15)}`);
    }
  };

  const applyDuration = (sec: number) => {
    const clamped = Math.max(5, Math.min(600, Math.round(sec)));
    setDurationSec(clamped);
    setCustomOpen(false);
    resetTest(clamped, textMode, paragraphLines);
  };

  const applyMode = (mode: TextMode) => {
    setTextMode(mode);
    resetTest(durationSec, mode, paragraphLines);
  };

  const applyLines = (lines: ParagraphLineCount) => {
    setParagraphLines(lines);
    resetTest(durationSec, textMode, lines);
  };

  const elapsedMs =
    status === 'running'
      ? performance.now() - startTimeRef.current
      : status === 'finished'
      ? Math.max(1000, durationSec * 1000 - timeLeftMs)
      : 0;

  const metrics = calculateTypingMetrics(
    text,
    typed,
    elapsedMs,
    keystrokesRef.current.total,
    keystrokesRef.current.correct
  );

  const remainingSecDisplay =
    status === 'running' ? Math.ceil(timeLeftMs / 1000) : status === 'finished' ? 0 : durationSec;
  const progressPct = Math.min(100, Math.max(0, ((durationSec * 1000 - timeLeftMs) / (durationSec * 1000)) * 100));

  return (
    <div className="space-y-5">
      {/* Header + Mode/Duration Toolbar */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Timer className="h-6 w-6 text-amber-400" />
            Typing Speed Test
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            DSA Definition Library (1–10 lines · 1,064 unique definitions) or random words with smooth cursor.
          </p>
        </div>

        {onSwitchToRace && (
          <ModeTogglePill active="practice" onPractice={() => {}} onRace={onSwitchToRace} />
        )}

        <div className="panel flex flex-wrap items-center gap-2 rounded-2xl p-2">
          <div className="flex items-center gap-1 rounded-xl bg-white/[0.03] p-1">
            <button
              onClick={() => applyMode('paragraph')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                textMode === 'paragraph'
                  ? 'bg-[#00e5ff]/15 text-[#00e5ff]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> Paragraph
            </button>
            <button
              onClick={() => applyMode('words')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                textMode === 'words'
                  ? 'bg-[#00e5ff]/15 text-[#00e5ff]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Hash className="h-3.5 w-3.5" /> Words
            </button>
          </div>

          <div className="h-5 w-px bg-white/10 hidden sm:block" />

          <div className="flex items-center gap-1 rounded-xl bg-white/[0.03] p-1">
            {PRESET_DURATIONS.map((sec) => (
              <button
                key={sec}
                onClick={() => applyDuration(sec)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-mono-telemetry font-semibold transition ${
                  durationSec === sec && !customOpen
                    ? 'bg-amber-400/20 text-amber-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {sec}s
              </button>
            ))}
            <button
              onClick={() => setCustomOpen((o) => !o)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                customOpen || !PRESET_DURATIONS.includes(durationSec)
                  ? 'bg-amber-400/20 text-amber-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Custom
            </button>
          </div>

          {customOpen && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number(customInput);
                if (Number.isFinite(parsed)) applyDuration(parsed);
              }}
              className="flex items-center gap-1.5 px-1"
            >
              <input
                type="number"
                min={5}
                max={600}
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                className="w-16 rounded-lg border border-white/10 bg-[#0b0e14] px-2 py-1 text-xs font-mono-telemetry text-white outline-none focus:border-amber-400/50"
              />
              <button
                type="submit"
                className="rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-bold text-black hover:bg-amber-300"
              >
                Set
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Paragraph Library Controls (Lines + Content Type + Difficulty) */}
      {textMode === 'paragraph' && status !== 'finished' && (
        <div className="panel flex flex-col gap-3 rounded-2xl px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <AlignLeft className="h-4 w-4 text-[#00e5ff]" />
              <span className="font-medium">Lines:</span>
              <span className="font-mono-telemetry text-[#00e5ff] font-semibold">
                {paragraphLines}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {PARAGRAPH_LINES.map((n) => (
                <button
                  key={n}
                  onClick={() => applyLines(n)}
                  className={`h-7 min-w-[30px] rounded-lg px-2 font-mono-telemetry text-xs font-bold transition ${
                    paragraphLines === n
                      ? 'bg-[#00e5ff]/20 text-[#00e5ff] ring-1 ring-[#00e5ff]/40'
                      : 'bg-white/[0.03] text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-2.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-zinc-500 mr-1">Content:</span>
              {([
                { id: 'mixed', label: 'All DSA' },
                { id: 'paragraph', label: 'Definitions' },
              ] as const).map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setContentType(c.id);
                    resetTest(durationSec, textMode, paragraphLines, c.id, textDifficulty);
                  }}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    contentType === c.id
                      ? 'bg-[#00e5ff]/18 text-[#00e5ff] ring-1 ring-[#00e5ff]/35'
                      : 'bg-white/[0.03] text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-zinc-500 mr-1">Difficulty:</span>
              {(['all', 'easy', 'medium', 'hard'] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => {
                    setTextDifficulty(d);
                    resetTest(durationSec, textMode, paragraphLines, contentType, d);
                  }}
                  className={`rounded-lg px-2.5 py-1 font-semibold capitalize transition ${
                    textDifficulty === d
                      ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/35'
                      : 'bg-white/[0.03] text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <span className="font-mono-telemetry text-[10px] text-zinc-500">
              {(CATEGORY_MAP as Record<string, { label: string }>)[passageMeta.category]?.label || passageMeta.category} ·{' '}
              {passageMeta.difficulty}
              {passageMeta.remainingUnusedLines !== undefined
                ? ` · ${passageMeta.remainingUnusedLines} fresh passages left`
                : ` · ${libSummary.totalEntries} DSA passages`}
            </span>
          </div>
          {exhaustedMsg && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3.5 py-2 text-xs text-amber-200">
              <span>{exhaustedMsg}</span>
              <button
                onClick={() => {
                  paragraphHistoryManager.resetAll();
                  setExhaustedMsg(null);
                  resetTest(durationSec, textMode, paragraphLines, contentType, textDifficulty);
                }}
                className="rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-bold text-black hover:bg-amber-300"
              >
                Reset Content History
              </button>
            </div>
          )}
        </div>
      )}

      {/* Results View */}
      {status === 'finished' ? (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="panel overflow-hidden rounded-3xl"
        >
          <div className="border-b border-white/[0.08] bg-gradient-to-r from-[#00e5ff]/10 via-[#0e121a] to-amber-500/10 px-6 py-6 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono-telemetry uppercase tracking-[0.2em] text-zinc-400">
                    Test Complete ·{' '}
                    {textMode === 'paragraph' ? `${paragraphLines}-line paragraph` : `${durationSec}s words`}
                  </span>
                  {isNewRecord && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-300 border border-amber-400/40">
                      <Trophy className="h-3 w-3" /> New PB
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-baseline gap-4">
                  <span className="font-display text-5xl sm:text-6xl font-bold font-mono-telemetry text-[#00e5ff]">
                    {metrics.wpm}
                  </span>
                  <span className="text-lg font-medium text-zinc-400">WPM</span>
                  <span className="text-2xl font-mono-telemetry font-bold text-emerald-400">
                    {metrics.accuracy}%
                  </span>
                  <span className="text-xs uppercase text-zinc-500">Accuracy</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => resetTest()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00e5ff] px-5 py-2.5 text-sm font-bold text-[#08090c] transition hover:bg-cyan-300"
                >
                  <RotateCcw className="h-4 w-4" />
                  Try Again
                </button>
                <button
                  onClick={onDashboard}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-zinc-200 hover:bg-white/[0.08]"
                >
                  <Home className="h-4 w-4" />
                  Dashboard
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-12">
            <div className="lg:col-span-8 rounded-2xl border border-white/[0.06] bg-[#0a0c12] p-5">
              <div className="mb-3 text-xs font-mono-telemetry uppercase tracking-wider text-zinc-500">
                WPM Progression Curve
              </div>
              <WpmChart samples={samples} height={240} />
            </div>

            <div className="lg:col-span-4 grid grid-cols-2 gap-3 content-start">
              {[
                { label: 'Raw WPM', value: metrics.rawWpm, tone: 'text-white' },
                { label: 'CPM', value: metrics.cpm, tone: 'text-[#00e5ff]' },
                { label: 'Correct Chars', value: metrics.correctChars, tone: 'text-emerald-400' },
                { label: 'Incorrect Chars', value: metrics.incorrectChars, tone: 'text-red-400' },
                { label: 'Words Typed', value: metrics.wordsTyped, tone: 'text-white' },
                { label: 'Consistency', value: `${computeConsistency(samples.map((s) => s.wpm))}%`, tone: 'text-violet-300' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4"
                >
                  <div className="text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    {item.label}
                  </div>
                  <div className={`mt-1.5 font-mono-telemetry text-2xl font-bold ${item.tone}`}>
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
                <span>Time Left</span>
                <Timer className="h-3.5 w-3.5 text-amber-400" />
              </div>
              <div
                className={`mt-1 font-mono-telemetry text-2xl font-bold ${
                  remainingSecDisplay <= 5 && status === 'running' ? 'text-red-400' : 'text-amber-300'
                }`}
              >
                {remainingSecDisplay}s
              </div>
            </div>

            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
                <span>Live WPM</span>
                <Gauge className="h-3.5 w-3.5 text-[#00e5ff]" />
              </div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-[#00e5ff]">
                {metrics.wpm}
              </div>
            </div>

            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">CPM</div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-white">
                {metrics.cpm}
              </div>
            </div>

            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
                <span>Accuracy</span>
                <Target className="h-3.5 w-3.5 text-emerald-400" />
              </div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-emerald-400">
                {metrics.accuracy}%
              </div>
            </div>

            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="flex items-center justify-between text-[10px] font-mono-telemetry uppercase text-zinc-500">
                <span>Chars</span>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              </div>
              <div className="mt-1 font-mono-telemetry text-lg font-bold leading-8">
                <span className="text-emerald-400">{metrics.correctChars}</span>
                <span className="mx-1 text-zinc-600">/</span>
                <span className="text-red-400 inline-flex items-center gap-0.5">
                  {metrics.incorrectChars}
                  {metrics.incorrectChars > 0 && <AlertCircle className="h-3 w-3" />}
                </span>
              </div>
            </div>

            <div className="panel rounded-2xl p-3.5 sm:p-4">
              <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Words</div>
              <div className="mt-1 font-mono-telemetry text-2xl font-bold text-white">
                {metrics.wordsTyped}
              </div>
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00e5ff] via-sky-400 to-amber-400 transition-all duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <TypingArea
            text={text}
            typed={typed}
            onChange={handleTypingChange}
            placeholderHint="Click here or start typing to begin countdown..."
            maxLength={text.length}
          />

          <div className="flex items-center justify-between">
            <p className="text-xs text-zinc-500">
              Tip: Press{' '}
              <kbd className="rounded border border-white/15 bg-white/[0.05] px-1.5 py-0.5 font-mono-telemetry text-[10px] text-zinc-300">
                Backspace
              </kbd>{' '}
              to fix mistakes and maintain accuracy.
            </p>
            <button
              onClick={() => resetTest()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#00e5ff]/40 hover:text-[#00e5ff]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart Test
            </button>
          </div>
        </>
      )}

      <GenZKeyboard
        visible={status !== 'finished' && !customOpen}
        expectedChar={text[typed.length]}
        wpm={metrics.wpm}
        accuracy={metrics.accuracy}
        openSignal={kbOpenSignal}
        onChar={(ch) => handleTypingChange(typedRef.current + ch)}
        onBackspace={() => {
          if (typedRef.current.length > 0) handleTypingChange(typedRef.current.slice(0, -1));
        }}
        onEnter={() => {
          if (status === 'finished') resetTest();
        }}
      />
    </div>
  );
};
