import { useCallback, useRef, useState } from 'react';
import { computeConsistency } from '../utils/storage';
import { soundEngine } from '../utils/sound';

export interface SingleWordTelemetry {
  currentWord: string;
  wordIndex: number;
  typed: string;
  completedWords: number;
  correctWords: number;
  incorrectAttempts: number;
  correctChars: number;
  incorrectChars: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
  avgTimePerWordMs: number;
  fastestWordMs: number | null;
  avgTimePerCharMs: number;
  consistency: number;
  errorPulse: number;
  wordDurationsMs: number[];
}

export interface UseSingleWordEngineOptions {
  sequence: string[];
  active: boolean;
  onFirstKey?: () => void;
  onWordComplete?: (stats: {
    completedWords: number;
    correctChars: number;
    incorrectChars: number;
    totalKeystrokes: number;
    correctKeystrokes: number;
    wordDurationMs: number;
    wordIndex: number;
  }) => void;
}

/**
 * High-speed, reusable single-word typing engine shared across:
 * Single Word Typing, Single Word Racing, Bot Races, and Private Rooms.
 * Guarantees instant word replacement with zero double-registration.
 */
export function useSingleWordEngine({
  sequence,
  active,
  onFirstKey,
  onWordComplete,
}: UseSingleWordEngineOptions) {
  const [wordIndex, setWordIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [completedWords, setCompletedWords] = useState(0);
  const [incorrectAttempts, setIncorrectAttempts] = useState(0);
  const [correctChars, setCorrectChars] = useState(0);
  const [incorrectChars, setIncorrectChars] = useState(0);
  const [errorPulse, setErrorPulse] = useState(0);

  // Ref mirrors eliminate stale-closure bugs during 150+ WPM bursts
  const wordIndexRef = useRef(0);
  const typedRef = useRef('');
  const startedRef = useRef(false);
  const wordStartMsRef = useRef<number>(0);
  const completingLockRef = useRef(false);
  const countersRef = useRef({
    completedWords: 0,
    incorrectAttempts: 0,
    correctChars: 0,
    incorrectChars: 0,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    wordDurationsMs: [] as number[],
    wordWpms: [] as number[],
    errorsThisSec: 0,
  });

  const currentWord = sequence[wordIndex] ?? sequence[wordIndex % Math.max(1, sequence.length)] ?? 'speed';

  const reset = useCallback(() => {
    wordIndexRef.current = 0;
    typedRef.current = '';
    startedRef.current = false;
    wordStartMsRef.current = 0;
    completingLockRef.current = false;
    countersRef.current = {
      completedWords: 0,
      incorrectAttempts: 0,
      correctChars: 0,
      incorrectChars: 0,
      totalKeystrokes: 0,
      correctKeystrokes: 0,
      wordDurationsMs: [],
      wordWpms: [],
      errorsThisSec: 0,
    };
    setWordIndex(0);
    setTyped('');
    setCompletedWords(0);
    setIncorrectAttempts(0);
    setCorrectChars(0);
    setIncorrectChars(0);
    setErrorPulse(0);
  }, []);

  const handleInput = useCallback(
    (nextRaw: string) => {
      if (!active || completingLockRef.current || sequence.length === 0) return;

      // Strip accidental leading/trailing spaces since words advance automatically
      const next = nextRaw.replace(/\s+/g, '');
      const prev = typedRef.current;
      const idx = wordIndexRef.current;
      const target = sequence[idx] ?? sequence[idx % sequence.length];
      if (!target) return;

      if (next.length > target.length) return;

      const now = performance.now();
      if (!startedRef.current && next.length > 0) {
        startedRef.current = true;
        wordStartMsRef.current = now;
        onFirstKey?.();
      } else if (wordStartMsRef.current === 0 && next.length > 0) {
        wordStartMsRef.current = now;
      }

      // Check new character added
      if (next.length > prev.length) {
        const addedPos = next.length - 1;
        const isCorrect = next[addedPos] === target[addedPos];
        countersRef.current.totalKeystrokes++;

        if (isCorrect) {
          countersRef.current.correctKeystrokes++;
        } else {
          countersRef.current.incorrectAttempts++;
          countersRef.current.errorsThisSec++;
          setIncorrectAttempts(countersRef.current.incorrectAttempts);
          setErrorPulse((p) => p + 1);
        }
        soundEngine.playKey(isCorrect);
      }

      // Compute current word live correct/incorrect chars (recalculated on backspace too)
      let wordCorrectNow = 0;
      let wordIncorrectNow = 0;
      for (let i = 0; i < next.length; i++) {
        if (next[i] === target[i]) wordCorrectNow++;
        else wordIncorrectNow++;
      }

      // Instant completion when the entire word matches EXACTLY
      if (next === target) {
        completingLockRef.current = true;
        const wordDur = Math.max(80, now - (wordStartMsRef.current || now));
        const wordWpm = (target.length / 5) / (wordDur / 60000);

        countersRef.current.completedWords++;
        countersRef.current.correctChars += target.length;
        countersRef.current.wordDurationsMs.push(wordDur);
        countersRef.current.wordWpms.push(Math.min(320, wordWpm));

        const nextIdx = idx + 1;
        wordIndexRef.current = nextIdx;
        typedRef.current = '';
        wordStartMsRef.current = now;

        setCompletedWords(countersRef.current.completedWords);
        setCorrectChars(countersRef.current.correctChars);
        setIncorrectChars(countersRef.current.incorrectChars);
        setWordIndex(nextIdx);
        setTyped('');

        onWordComplete?.({
          completedWords: countersRef.current.completedWords,
          correctChars: countersRef.current.correctChars,
          incorrectChars: countersRef.current.incorrectChars,
          totalKeystrokes: countersRef.current.totalKeystrokes,
          correctKeystrokes: countersRef.current.correctKeystrokes,
          wordDurationMs: wordDur,
          wordIndex: nextIdx,
        });

        // Release double-registration guard synchronously in next microtask
        queueMicrotask(() => {
          completingLockRef.current = false;
        });
        return;
      }

      typedRef.current = next;
      setTyped(next);
      // Display running totals including the active partial word
      setCorrectChars(countersRef.current.correctChars + wordCorrectNow);
      setIncorrectChars(countersRef.current.incorrectChars + wordIncorrectNow);
    },
    [active, sequence, onFirstKey, onWordComplete]
  );

  const getLiveSnapshot = useCallback(
    (elapsedMs: number) => {
      const c = countersRef.current;
      const idx = wordIndexRef.current;
      const target = sequence[idx] ?? '';
      const activeTyped = typedRef.current;

      let activeCorrect = 0;
      let activeIncorrect = 0;
      for (let i = 0; i < Math.min(activeTyped.length, target.length); i++) {
        if (activeTyped[i] === target[i]) activeCorrect++;
        else activeIncorrect++;
      }

      const totalCorrectChars = c.correctChars + activeCorrect;
      const totalIncorrectChars = c.incorrectChars + activeIncorrect;
      const elapsedMin = Math.max(elapsedMs / 60000, 0.5 / 60);

      const wpm = elapsedMs < 250 ? 0 : Math.round((totalCorrectChars / 5) / elapsedMin);
      const rawWpm =
        elapsedMs < 250
          ? 0
          : Math.round(((totalCorrectChars + totalIncorrectChars) / 5) / elapsedMin);
      const cpm = elapsedMs < 250 ? 0 : Math.round(totalCorrectChars / elapsedMin);
      const actualWordsPerMin =
        elapsedMs < 250 ? 0 : Number((c.completedWords / elapsedMin).toFixed(1));
      const accuracy =
        c.totalKeystrokes === 0
          ? 100
          : Number(Math.min(100, (c.correctKeystrokes / c.totalKeystrokes) * 100).toFixed(1));

      const durations = c.wordDurationsMs;
      const avgTimePerWordMs =
        durations.length > 0
          ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
          : 0;
      const fastestWordMs = durations.length > 0 ? Math.round(Math.min(...durations)) : null;
      const avgTimePerCharMs =
        totalCorrectChars > 0 && elapsedMs > 0 ? Math.round(elapsedMs / totalCorrectChars) : 0;
      const consistency = computeConsistency(c.wordWpms);

      return {
        completedWords: c.completedWords,
        correctWords: c.completedWords,
        incorrectAttempts: c.incorrectAttempts,
        correctChars: totalCorrectChars,
        incorrectChars: totalIncorrectChars,
        totalKeystrokes: c.totalKeystrokes,
        correctKeystrokes: c.correctKeystrokes,
        wpm: Math.max(0, Math.min(320, wpm)),
        rawWpm: Math.max(0, Math.min(360, rawWpm)),
        cpm: Math.max(0, Math.min(1800, cpm)),
        actualWordsPerMin,
        accuracy,
        avgTimePerWordMs,
        fastestWordMs,
        avgTimePerCharMs,
        consistency,
        wordDurationsMs: durations,
      };
    },
    [sequence]
  );

  const consumeErrorsThisSec = useCallback(() => {
    const errs = countersRef.current.errorsThisSec;
    countersRef.current.errorsThisSec = 0;
    return errs;
  }, []);

  /** Ref-backed helpers prevent dropped keystrokes during multi-thumb bursts */
  const appendChar = useCallback(
    (ch: string) => {
      if (!ch || ch === ' ' || ch === '\n') return;
      handleInput(typedRef.current + ch);
    },
    [handleInput]
  );

  const backspaceChar = useCallback(() => {
    const curr = typedRef.current;
    if (curr.length === 0) return;
    handleInput(curr.slice(0, -1));
  }, [handleInput]);

  return {
    currentWord,
    wordIndex,
    typed,
    completedWords,
    incorrectAttempts,
    correctChars,
    incorrectChars,
    errorPulse,
    handleInput,
    appendChar,
    backspaceChar,
    reset,
    getLiveSnapshot,
    consumeErrorsThisSec,
  };
}
