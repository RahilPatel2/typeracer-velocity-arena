import { BOT_PERSONALITIES, type BotPersonalityId } from '../engine/botPersonalities';
import { DIFFICULTY_CONFIG } from '../engine/difficultyConfig';
import { createSeededRng } from '../engine/raceCore';
import { getScopedKey } from './storageScope';
import type { BotDifficulty, CarCustomization, LetterCaseMode, LetterDurationSec } from '../types';

export const FULL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
export const CONFUSING_LETTERS = new Set(['I', 'L', 'O']);
export const HOME_ROW_PRESET = ['A', 'S', 'D', 'F', 'J', 'K', 'L'];
export const LETTER_DURATION_OPTIONS: LetterDurationSec[] = [0.5, 1, 2, 3, 4, 5];

export interface LetterStatBucket {
  letter: string;
  presented: number;
  correct: number;
  incorrect: number;
  missed: number;
  totalResponseMs: number;
}

export interface ReflexIntervalBucket {
  label: string;
  startSec: number;
  correct: number;
  incorrect: number;
  missed: number;
  accuracy: number;
}

export interface LetterReflexAttempt {
  id: string;
  timestamp: number;
  totalDurationSec: number;
  letterDurationSec: LetterDurationSec;
  caseMode: LetterCaseMode;
  alphabetSize: number;
  presented: number;
  correct: number;
  incorrect: number;
  missed: number;
  score: number;
  lpm: number;
  correctLpm: number;
  accuracy: number;
  avgResponseMs: number;
  fastestResponseMs: number | null;
  slowestResponseMs: number | null;
  longestStreak: number;
  totalStreaks: number;
  intervalBuckets: ReflexIntervalBucket[];
  responseSamplesMs: number[];
  accuracySamples: number[];
  letterStats: Record<string, LetterStatBucket>;
}

export interface LetterReflexPersonalRecords {
  highestLpm: number;
  bestAccuracy: number;
  fastestResponseMs: number | null;
  bestStreak: number;
  totalCorrectLetters: number;
  totalTests: number;
}

const REFLEX_HISTORY_KEY_BASE = 'typeracer_letter_reflex_v2';

export function buildActiveAlphabet(
  caseMode: LetterCaseMode,
  excludeConfusing: boolean,
  customAlphabet: string[]
): string[] {
  const baseSource =
    customAlphabet.length > 0
      ? Array.from(new Set(customAlphabet.map((c) => c.toUpperCase()).filter((c) => /^[A-Z]$/.test(c))))
      : FULL_ALPHABET;

  let filtered = excludeConfusing
    ? baseSource.filter((c) => !CONFUSING_LETTERS.has(c))
    : baseSource;

  if (filtered.length === 0) {
    filtered = excludeConfusing
      ? FULL_ALPHABET.filter((c) => !CONFUSING_LETTERS.has(c))
      : FULL_ALPHABET;
  }

  if (caseMode === 'lower') {
    return filtered.map((c) => c.toLowerCase());
  }
  if (caseMode === 'mixed') {
    return [...filtered, ...filtered.map((c) => c.toLowerCase())];
  }
  return filtered;
}

export function generateLetterSequence(alphabet: string[], count = 600): string[] {
  const pool = alphabet.length > 0 ? alphabet : FULL_ALPHABET;
  const seq: string[] = [];
  let prev = '';
  for (let i = 0; i < count; i++) {
    const candidates = pool.length > 1 ? pool.filter((ch) => ch !== prev) : pool;
    const next = candidates[Math.floor(Math.random() * candidates.length)];
    seq.push(next);
    prev = next;
  }
  return seq;
}

export function isIgnoredReflexKey(e: KeyboardEvent): boolean {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return true;
  const k = e.key;
  if (k.length !== 1) return true; // ignores Shift, Tab, Enter, Escape, Arrows, F1-F12, Backspace, CapsLock
  if (!/^[a-zA-Z]$/.test(k)) return true;
  return false;
}

export function loadReflexHistory(): LetterReflexAttempt[] {
  const key = getScopedKey(REFLEX_HISTORY_KEY_BASE);
  if (!key) return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LetterReflexAttempt[]) : [];
  } catch {
    return [];
  }
}

export function saveReflexAttempt(attempt: LetterReflexAttempt): LetterReflexAttempt[] {
  const key = getScopedKey(REFLEX_HISTORY_KEY_BASE);
  if (!key) return [];
  const existing = loadReflexHistory();
  const updated = [attempt, ...existing].slice(0, 80);
  try {
    localStorage.setItem(key, JSON.stringify(updated));
  } catch {
    // Ignore storage quota issues
  }
  return updated;
}

export function clearReflexHistory(): LetterReflexAttempt[] {
  const key = getScopedKey(REFLEX_HISTORY_KEY_BASE);
  if (!key) return [];
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore
  }
  return [];
}

export function computeReflexRecords(history: LetterReflexAttempt[]): LetterReflexPersonalRecords {
  if (history.length === 0) {
    return {
      highestLpm: 0,
      bestAccuracy: 0,
      fastestResponseMs: null,
      bestStreak: 0,
      totalCorrectLetters: 0,
      totalTests: 0,
    };
  }
  let highestLpm = 0;
  let bestAccuracy = 0;
  let fastestResponseMs: number | null = null;
  let bestStreak = 0;
  let totalCorrectLetters = 0;

  for (const a of history) {
    if (a.correctLpm > highestLpm) highestLpm = a.correctLpm;
    if (a.accuracy > bestAccuracy) bestAccuracy = a.accuracy;
    if (a.longestStreak > bestStreak) bestStreak = a.longestStreak;
    if (a.fastestResponseMs != null) {
      fastestResponseMs =
        fastestResponseMs === null ? a.fastestResponseMs : Math.min(fastestResponseMs, a.fastestResponseMs);
    }
    totalCorrectLetters += a.correct;
  }

  return {
    highestLpm: Math.round(highestLpm),
    bestAccuracy: Number(bestAccuracy.toFixed(1)),
    fastestResponseMs,
    bestStreak,
    totalCorrectLetters,
    totalTests: history.length,
  };
}

// ---------------------------------------------------------------------------
// Realistic Bots for Letter Reflex Mode (reacting to the SAME letter sequence)
// ---------------------------------------------------------------------------

export interface ReflexBotState {
  id: string;
  name: string;
  personalityId: BotPersonalityId;
  personalityLabel: string;
  difficulty: BotDifficulty;
  car: CarCustomization;
  baseReactionMs: number;
  baseAccuracy: number; // 0..1
  consistency: number; // 0..1
  letterIndex: number;
  correct: number;
  incorrect: number;
  missed: number;
  nextActionMs: number;
  lpm: number;
  accuracy: number;
  finishTimeMs?: number | null;
  phaseOffset: number;
  rng: () => number;
}

export function createReflexBots(count: number, difficulty: BotDifficulty, seed?: number): ReflexBotState[] {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const clamped = Math.max(1, Math.min(7, count));
  const masterRng = createSeededRng(seed ?? Date.now() ^ (count * 1597334677));

  const pool = [...BOT_PERSONALITIES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(masterRng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, clamped).map((p, i) => {
    const rng = createSeededRng(Math.floor(masterRng() * 0xffffffff) + i * 4099);
    // Distribute cleanly INSIDE official LPM band [minLpm, maxLpm] -> exact ms/letter
    const frac = clamped === 1 ? 0.5 : i / (clamped - 1);
    const lpmSpan = cfg.maxLpm - cfg.minLpm;
    const targetLpm = Math.max(
      cfg.minLpm,
      Math.min(cfg.maxLpm, cfg.minLpm + frac * lpmSpan + (p.speedBias - 1) * lpmSpan * 0.22)
    );
    // Subtle compensation for realistic mistake pauses so actual measured LPM hits targetLpm
    const rawReactionMs = Math.max(95, Math.round(60000 / (targetLpm * cfg.throughputCompensation)));

    const accSpan = cfg.maxAcc - cfg.minAcc;
    const accFrac = Math.max(0, Math.min(1, 0.5 + p.accBias * 0.08 + (rng() - 0.5) * 0.5));
    const accPct = Number((cfg.minAcc + accFrac * accSpan).toFixed(1));

    return {
      id: `reflex-bot-${p.id}-${i}`,
      name: p.racerName,
      personalityId: p.id,
      personalityLabel: p.label,
      difficulty,
      car: { modelId: p.modelId, bodyColor: p.bodyColor, accentColor: p.accentColor },
      baseReactionMs: rawReactionMs,
      baseAccuracy: accPct / 100,
      consistency: Math.max(0.7, Math.min(0.96, 1 - cfg.personalitySpreadCap)),
      letterIndex: 0,
      correct: 0,
      incorrect: 0,
      missed: 0,
      nextActionMs: Math.max(90, Math.round(rawReactionMs * (0.85 + rng() * 0.25))),
      lpm: 0,
      accuracy: accPct,
      finishTimeMs: null,
      phaseOffset: rng() * Math.PI * 2,
      rng,
    };
  });
}

export function stepReflexBots(
  bots: ReflexBotState[],
  elapsedMs: number,
  letterDurationMs: number
): ReflexBotState[] {
  const elapsedMin = Math.max(elapsedMs / 60000, 0.5 / 60);

  return bots.map((bot) => {
    let { letterIndex, correct, incorrect, missed, nextActionMs } = bot;
    const p = BOT_PERSONALITIES.find((x) => x.id === bot.personalityId) || BOT_PERSONALITIES[0];
    const cfg = DIFFICULTY_CONFIG[bot.difficulty];
    let safety = 0;

    while (elapsedMs >= nextActionMs && safety < 12) {
      safety++;
      const cap = cfg.personalitySpreadCap;
      const rawCurve = p.paceCurve(Math.min(1, elapsedMs / 45000), elapsedMs / 1000, bot.phaseOffset);
      const boundedCurve = Math.max(1 - cap, Math.min(1 + cap, rawCurve));
      const jitter = (bot.rng() - 0.5) * bot.baseReactionMs * 0.14;
      const reaction = Math.max(85, Math.round((bot.baseReactionMs / boundedCurve) + jitter));

      if (reaction > letterDurationMs) {
        missed++;
        letterIndex++;
        nextActionMs += letterDurationMs;
      } else if (bot.rng() > bot.baseAccuracy) {
        incorrect++;
        const recovery = reaction + Math.round(p.recoveryMs * 0.35 * (0.7 + bot.rng() * 0.4));
        if (recovery > letterDurationMs) {
          missed++;
          letterIndex++;
          nextActionMs += letterDurationMs;
        } else {
          correct++;
          letterIndex++;
          nextActionMs += recovery;
        }
      } else {
        correct++;
        letterIndex++;
        nextActionMs += reaction;
      }
    }

    const attempts = correct + incorrect;
    return {
      ...bot,
      letterIndex,
      correct,
      incorrect,
      missed,
      nextActionMs,
      lpm: Math.round(correct / elapsedMin),
      accuracy: attempts === 0 ? 100 : Number(((correct / attempts) * 100).toFixed(1)),
    };
  });
}

export function getReflexDifficultySummary(difficulty: BotDifficulty): string {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  return `${cfg.label} · ${cfg.minLpm}–${cfg.maxLpm} LPM (${cfg.reactionMinMs}–${cfg.reactionMaxMs}ms/letter)`;
}
