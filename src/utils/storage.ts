import { getScopedKey } from './storageScope';
import type {
  AggregateStats,
  GameRecord,
  PlayerSettings,
  WordLengthOption,
  WordLengthStat,
} from '../types';

// Versioned base keys (intentionally separate from old global v1 keys so no legacy shared data leaks)
const SETTINGS_KEY_BASE = 'typeracer_settings_v2';
const HISTORY_KEY_BASE = 'typeracer_history_v2';

const DEFAULT_NAMES = [
  'NitroDriver',
  'ApexPilot',
  'SpeedRacer',
  'TurboRunner',
  'CyberDrift',
  'VelocityX',
];

export function getCleanDefaultSettings(playerName = 'Driver'): PlayerSettings {
  return {
    playerName,
    car: {
      modelId: 'valkyrie',
      bodyColor: '#00e5ff',
      accentColor: '#ffffff',
    },
    soundEnabled: true,
    typingSoundEnabled: true,
  };
}

export function getDefaultSettings(): PlayerSettings {
  const randomTag = Math.floor(10 + Math.random() * 89);
  return getCleanDefaultSettings(
    `${DEFAULT_NAMES[Math.floor(Math.random() * DEFAULT_NAMES.length)]}${randomTag}`
  );
}

export function loadSettings(): PlayerSettings {
  const key = getScopedKey(SETTINGS_KEY_BASE);
  if (!key) return getCleanDefaultSettings('Driver');
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return getCleanDefaultSettings('Driver');
    }
    const parsed = JSON.parse(raw) as Partial<PlayerSettings>;
    const defaults = getCleanDefaultSettings('Driver');
    const safeCar =
      parsed.car &&
      typeof parsed.car.modelId === 'string' &&
      typeof parsed.car.bodyColor === 'string' &&
      typeof parsed.car.accentColor === 'string'
        ? parsed.car
        : defaults.car;
    return {
      playerName: parsed.playerName?.trim().slice(0, 80) || defaults.playerName,
      car: safeCar,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      typingSoundEnabled:
        typeof parsed.typingSoundEnabled === 'boolean' ? parsed.typingSoundEnabled : true,
    };
  } catch {
    return getCleanDefaultSettings('Driver');
  }
}

export function saveSettings(settings: PlayerSettings) {
  const key = getScopedKey(SETTINGS_KEY_BASE);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadHistory(): GameRecord[] {
  const key = getScopedKey(HISTORY_KEY_BASE);
  if (!key) return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GameRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveGameRecord(record: GameRecord): GameRecord[] {
  const key = getScopedKey(HISTORY_KEY_BASE);
  if (!key) return [];
  const sanitized: GameRecord = {
    ...record,
    wpm: Number.isFinite(record.wpm) ? Math.max(0, record.wpm) : 0,
    accuracy: Number.isFinite(record.accuracy) ? Math.max(0, Math.min(100, record.accuracy)) : 0,
  };
  const existing = loadHistory();
  const updated = [sanitized, ...existing].slice(0, 150);
  try {
    localStorage.setItem(key, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function clearHistory(): GameRecord[] {
  const key = getScopedKey(HISTORY_KEY_BASE);
  if (!key) return [];
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore
  }
  return [];
}

export function computeConsistency(values: number[]): number {
  const clean = values.filter((v) => Number.isFinite(v) && v > 0);
  if (clean.length < 2) return clean.length === 1 ? 100 : 0;
  const mean = clean.reduce((a, b) => a + b, 0) / clean.length;
  if (mean <= 0) return 0;
  const variance = clean.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / clean.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean; // coefficient of variation
  return Math.max(0, Math.min(100, Math.round((1 - Math.min(1, cv * 0.9)) * 100)));
}

export function computeStats(history: GameRecord[]): AggregateStats {
  const allWordLengths: WordLengthOption[] = [3, 4, 5, 6, 7, 'all'];
  const emptyLengthStats: WordLengthStat[] = allWordLengths.map((length) => ({
    length,
    bestWpm: 0,
    avgWpm: 0,
    avgAccuracy: 0,
    sessions: 0,
    wordsTyped: 0,
  }));

  if (history.length === 0) {
    return {
      bestWpm: 0,
      avgWpm: 0,
      avgAccuracy: 0,
      bestAccuracy: 0,
      totalRaces: 0,
      totalWins: 0,
      totalTests: 0,
      totalSingleWordTests: 0,
      totalWordsTyped: 0,
      totalCharsTyped: 0,
      bestTestByDuration: {},
      bestSingleWordByDuration: {},
      bestParagraphWpm: 0,
      avgParagraphWpm: 0,
      bestSingleWordWpm: 0,
      avgSingleWordWpm: 0,
      bestRaceWpm: 0,
      avgRaceWpm: 0,
      recentAvgWpm: 0,
      improvementDelta: 0,
      byWordLength: emptyLengthStats,
    };
  }

  let bestWpm = 0;
  let wpmSum = 0;
  let accSum = 0;
  let bestAccuracy = 0;
  let totalRaces = 0;
  let totalWins = 0;
  let totalTests = 0;
  let totalSingleWordTests = 0;
  let totalWordsTyped = 0;
  let totalCharsTyped = 0;

  let pBest = 0;
  let pSum = 0;
  let pCount = 0;
  let swBest = 0;
  let swSum = 0;
  let swCount = 0;
  let raceBest = 0;
  let raceSum = 0;
  let raceCount = 0;

  const bestTestByDuration: Record<number, number> = {};
  const bestSingleWordByDuration: Record<number, number> = {};
  const wlAgg: Record<string, { best: number; wpmSum: number; accSum: number; count: number; words: number }> = {};

  for (const r of history) {
    if (r.wpm > bestWpm) bestWpm = r.wpm;
    if (r.accuracy > bestAccuracy) bestAccuracy = r.accuracy;
    wpmSum += r.wpm;
    accSum += r.accuracy;
    totalWordsTyped += r.wordsTyped || 0;
    totalCharsTyped += (r.charsCorrect || 0) + (r.charsIncorrect || 0);

    if (r.mode === 'test') {
      totalTests++;
      const d = Math.round(r.durationSec);
      if (!bestTestByDuration[d] || r.wpm > bestTestByDuration[d]) {
        bestTestByDuration[d] = r.wpm;
      }
      pCount++;
      pSum += r.wpm;
      if (r.wpm > pBest) pBest = r.wpm;
    } else if (r.mode === 'single-word') {
      totalSingleWordTests++;
      const d = Math.round(r.durationSec);
      if (!bestSingleWordByDuration[d] || r.wpm > bestSingleWordByDuration[d]) {
        bestSingleWordByDuration[d] = r.wpm;
      }
      swCount++;
      swSum += r.wpm;
      if (r.wpm > swBest) swBest = r.wpm;
    } else {
      totalRaces++;
      if (r.won || r.placement === 1) totalWins++;
      raceCount++;
      raceSum += r.wpm;
      if (r.wpm > raceBest) raceBest = r.wpm;
      if (r.textMode === 'single-word') {
        swCount++;
        swSum += r.wpm;
        if (r.wpm > swBest) swBest = r.wpm;
      } else {
        pCount++;
        pSum += r.wpm;
        if (r.wpm > pBest) pBest = r.wpm;
      }
    }

    if (r.wordLength !== undefined) {
      const k = String(r.wordLength);
      if (!wlAgg[k]) wlAgg[k] = { best: 0, wpmSum: 0, accSum: 0, count: 0, words: 0 };
      wlAgg[k].count++;
      wlAgg[k].wpmSum += r.wpm;
      wlAgg[k].accSum += r.accuracy;
      wlAgg[k].words += r.wordsTyped || 0;
      if (r.wpm > wlAgg[k].best) wlAgg[k].best = r.wpm;
    }
  }

  const recent = history.slice(0, 10);
  const recentAvgWpm = Math.round(recent.reduce((acc, r) => acc + r.wpm, 0) / recent.length);
  const prev = history.slice(10, 20);
  const improvementDelta =
    prev.length > 0
      ? recentAvgWpm - Math.round(prev.reduce((acc, r) => acc + r.wpm, 0) / prev.length)
      : 0;

  const byWordLength: WordLengthStat[] = allWordLengths.map((len) => {
    const a = wlAgg[String(len)];
    if (!a || a.count === 0) {
      return { length: len, bestWpm: 0, avgWpm: 0, avgAccuracy: 0, sessions: 0, wordsTyped: 0 };
    }
    return {
      length: len,
      bestWpm: Math.round(a.best),
      avgWpm: Math.round(a.wpmSum / a.count),
      avgAccuracy: Number((a.accSum / a.count).toFixed(1)),
      sessions: a.count,
      wordsTyped: a.words,
    };
  });

  return {
    bestWpm: Math.round(bestWpm),
    avgWpm: Math.round(wpmSum / history.length),
    avgAccuracy: Number((accSum / history.length).toFixed(1)),
    bestAccuracy: Number(bestAccuracy.toFixed(1)),
    totalRaces,
    totalWins,
    totalTests,
    totalSingleWordTests,
    totalWordsTyped,
    totalCharsTyped,
    bestTestByDuration,
    bestSingleWordByDuration,
    bestParagraphWpm: Math.round(pBest),
    avgParagraphWpm: pCount > 0 ? Math.round(pSum / pCount) : 0,
    bestSingleWordWpm: Math.round(swBest),
    avgSingleWordWpm: swCount > 0 ? Math.round(swSum / swCount) : 0,
    bestRaceWpm: Math.round(raceBest),
    avgRaceWpm: raceCount > 0 ? Math.round(raceSum / raceCount) : 0,
    recentAvgWpm,
    improvementDelta,
    byWordLength,
  };
}

export function formatTimeMs(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return '--';
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(2)}s`;
  const m = Math.floor(totalSec / 60);
  const s = (totalSec % 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

export function calculateTypingMetrics(
  target: string,
  typed: string,
  elapsedMs: number,
  totalKeystrokes: number,
  correctKeystrokes: number
) {
  let correctChars = 0;
  let incorrectChars = 0;
  const len = Math.min(typed.length, target.length);

  for (let i = 0; i < len; i++) {
    if (typed[i] === target[i]) {
      correctChars++;
    } else {
      incorrectChars++;
    }
  }
  if (typed.length > target.length) {
    incorrectChars += typed.length - target.length;
  }

  const elapsedMin = Math.max(elapsedMs / 60000, 0.5 / 60);
  const wpm = elapsedMs < 300 ? 0 : Math.round((correctChars / 5) / elapsedMin);
  const rawWpm = elapsedMs < 300 ? 0 : Math.round((typed.length / 5) / elapsedMin);
  const cpm = elapsedMs < 300 ? 0 : Math.round(correctChars / elapsedMin);

  const accuracy =
    totalKeystrokes === 0
      ? 100
      : Number(Math.min(100, (correctKeystrokes / totalKeystrokes) * 100).toFixed(1));

  const targetWords = target.split(' ');
  const typedWords = typed.split(' ');
  let wordsTyped = 0;
  for (let i = 0; i < typedWords.length; i++) {
    if (i < targetWords.length && typedWords[i] === targetWords[i]) {
      wordsTyped++;
    }
  }

  const rawProgress = target.length > 0 ? (correctChars / target.length) * 100 : 0;
  const errorPenalty = Math.min(6, incorrectChars * 0.65);
  const isComplete = typed.length >= target.length && incorrectChars === 0;
  const raceProgress = isComplete ? 100 : Math.max(0, Math.min(99.5, rawProgress - errorPenalty));

  return {
    correctChars,
    incorrectChars,
    wpm: Math.max(0, Math.min(300, wpm)),
    rawWpm: Math.max(0, Math.min(340, rawWpm)),
    cpm: Math.max(0, Math.min(1500, cpm)),
    accuracy,
    wordsTyped,
    raceProgress,
    isComplete,
  };
}
