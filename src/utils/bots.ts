import {
  BOT_PERSONALITIES,
  type BotPersonalityId,
  getPersonalityById,
} from '../engine/botPersonalities';
import { DIFFICULTY_CONFIG } from '../engine/difficultyConfig';
import { createSeededRng } from '../engine/raceCore';
import type { BotDifficulty, RacerState } from '../types';

export interface BotDifficultyConfig {
  label: string;
  description: string;
  minWpm: number;
  maxWpm: number;
  minAcc: number;
  maxAcc: number;
  volatility: number;
  pauseChance: number;
  color: string;
}

export const BOT_DIFFICULTIES: Record<BotDifficulty, BotDifficultyConfig> = Object.fromEntries(
  (Object.keys(DIFFICULTY_CONFIG) as BotDifficulty[]).map((key) => {
    const b = DIFFICULTY_CONFIG[key];
    return [
      key,
      {
        label: b.label,
        description: b.description,
        minWpm: b.minWpm,
        maxWpm: b.maxWpm,
        minAcc: b.minAcc,
        maxAcc: b.maxAcc,
        volatility: b.personalitySpreadCap,
        pauseChance: 0.025 * b.pauseScale,
        color: b.color,
      },
    ];
  })
) as Record<BotDifficulty, BotDifficultyConfig>;

export interface BotSimProfile {
  racer: RacerState;
  personalityId: BotPersonalityId;
  personalityLabel: string;
  /** Target measured WPM shown on grid preview (strictly inside difficulty band) */
  baseWpm: number;
  /** Internal compensated speed before pauses/mistakes so actual measured WPM matches baseWpm */
  rawTargetWpm: number;
  baseAccuracy: number;
  phaseOffset: number;
  freq: number;
  charsTyped: number;
  wordIndex: number;
  wordCharProgress: number;
  errorsCount: number;
  correctCount: number;
  pauseUntilMs: number;
  recoveringUntilMs: number;
  lastSimMs: number;
  rng: () => number;
}

/**
 * Generates distinct AI competitors strictly calibrated to official global targets:
 * Beginner: 10–12 WPM | Easy: 25 WPM | Medium: 35–40 WPM | Hard: 50–70 WPM | Expert: 80–100 WPM.
 * Personalities vary rhythm, mistakes, pauses, and pacing curves WITHIN the selected tier.
 */
export function createBots(
  count: number,
  difficulty: BotDifficulty,
  seed?: number,
  _unusedTextDifficulty?: string
): BotSimProfile[] {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const clampedCount = Math.max(1, Math.min(7, count));
  const masterRng = createSeededRng(seed ?? Date.now() ^ (count * 2654435761));

  const pool = [...BOT_PERSONALITIES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(masterRng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, clampedCount).map((p, idx) => {
    const botRng = createSeededRng(Math.floor(masterRng() * 0xffffffff) + idx * 7919);

    // Distribute cleanly INSIDE [minWpm, maxWpm] without spilling into adjacent difficulty tiers
    const slotFrac = clampedCount === 1 ? 0.5 : idx / (clampedCount - 1);
    const tierSpan = cfg.maxWpm - cfg.minWpm;
    const personalityShift = (p.speedBias - 1.0) * (tierSpan * 0.28);
    const rawDisplayWpm = cfg.minWpm + slotFrac * tierSpan + personalityShift + (botRng() - 0.5) * Math.min(1.5, tierSpan * 0.12);
    const targetWpm = Math.max(cfg.minWpm, Math.min(cfg.maxWpm, Math.round(rawDisplayWpm * 10) / 10));

    // Compensate slightly for realistic pauses & error recoveries so ACTUAL measured WPM lands right on targetWpm
    const rawTargetWpm = targetWpm * cfg.throughputCompensation;

    // Accuracy strictly calibrated to official tier range [minAcc, maxAcc]
    const accSpan = cfg.maxAcc - cfg.minAcc;
    const accFrac = Math.max(0, Math.min(1, 0.5 + p.accBias * 0.08 + (botRng() - 0.5) * 0.5));
    const baseAccuracy = Number((cfg.minAcc + accFrac * accSpan).toFixed(1));

    return {
      racer: {
        id: `bot-${p.id}-${idx}`,
        name: p.racerName,
        isPlayer: false,
        isBot: true,
        car: {
          modelId: p.modelId,
          bodyColor: p.bodyColor,
          accentColor: p.accentColor,
        },
        progress: 0,
        wpm: 0,
        rawWpm: 0,
        accuracy: baseAccuracy,
        errors: 0,
        completedWords: 0,
        correctWords: 0,
        finished: false,
        finishTimeMs: null,
        difficulty,
      },
      personalityId: p.id,
      personalityLabel: p.label,
      baseWpm: Math.round(targetWpm),
      rawTargetWpm,
      baseAccuracy,
      phaseOffset: botRng() * Math.PI * 2,
      freq: 0.45 + botRng() * 0.95,
      charsTyped: 0,
      wordIndex: 0,
      wordCharProgress: 0,
      errorsCount: 0,
      correctCount: 0,
      pauseUntilMs: 0,
      recoveringUntilMs: 0,
      lastSimMs: 0,
      rng: botRng,
    };
  });
}

function computeInstantBotWpm(
  bot: BotSimProfile,
  elapsedMs: number,
  progressFrac: number,
  stepDtMs: number
): { instantWpm: number; madeMistake: boolean } {
  const p = getPersonalityById(bot.personalityId);
  const cfg = DIFFICULTY_CONFIG[bot.racer.difficulty || 'medium'];
  const elapsedSec = elapsedMs / 1000;
  let madeMistake = false;

  if (elapsedMs > bot.pauseUntilMs && elapsedMs > bot.recoveringUntilMs) {
    if (bot.rng() < p.pauseChance * cfg.pauseScale * (stepDtMs / 350)) {
      bot.pauseUntilMs = elapsedMs + 90 + bot.rng() * 190;
    } else if (bot.rng() < p.mistakeChance * cfg.mistakeScale * (stepDtMs / 420)) {
      bot.recoveringUntilMs = elapsedMs + Math.round(p.recoveryMs * (0.55 + bot.rng() * 0.35));
      bot.errorsCount++;
      madeMistake = true;
    }
  }

  if (elapsedMs < bot.recoveringUntilMs) {
    return { instantWpm: bot.rawTargetWpm * 0.42, madeMistake };
  }
  if (elapsedMs < bot.pauseUntilMs) {
    return { instantWpm: bot.rawTargetWpm * 0.25, madeMistake };
  }

  // Personality curve constrained gently inside difficulty cap so Expert SlowStarter stays Expert!
  const rawCurve = p.paceCurve(progressFrac, elapsedSec, bot.phaseOffset);
  const cap = cfg.personalitySpreadCap;
  const boundedCurve = Math.max(1 - cap, Math.min(1 + cap, rawCurve));
  const jitter = (bot.rng() - 0.5) * Math.min(cap * 0.9, p.volatility * 0.45);
  const instantWpm = Math.max(4, bot.rawTargetWpm * (boundedCurve + jitter));

  return { instantWpm, madeMistake };
}

export function stepBots(
  bots: BotSimProfile[],
  _ignoredDtMs: number,
  elapsedMs: number,
  textLength: number
): BotSimProfile[] {
  if (elapsedMs <= 0 || textLength <= 0) return bots;
  const elapsedMin = Math.max(elapsedMs / 60000, 1 / 600);

  return bots.map((bot) => {
    if (bot.racer.finished) return bot;

    let simMs = bot.lastSimMs;
    let chars = bot.charsTyped;
    let finished = false;
    let exactFinishMs: number | null = null;

    const maxStep = 50;
    while (simMs < elapsedMs && !finished) {
      const stepDt = Math.min(maxStep, elapsedMs - simMs);
      simMs += stepDt;

      const progressFrac = Math.min(1, chars / textLength);
      const { instantWpm } = computeInstantBotWpm(bot, simMs, progressFrac, stepDt);
      const cps = (instantWpm * 5) / 60;
      const prevChars = chars;
      const nextChars = Math.min(textLength, prevChars + cps * (stepDt / 1000));

      if (nextChars >= textLength) {
        finished = true;
        exactFinishMs = cps > 0 ? simMs - stepDt + ((textLength - prevChars) / cps) * 1000 : simMs;
        chars = textLength;
      } else {
        chars = nextChars;
      }
    }

    const progress = finished ? 100 : (chars / textLength) * 100;
    const calcMin = finished && exactFinishMs ? Math.max(exactFinishMs / 60000, 1 / 600) : elapsedMin;
    const effectiveWpm = Math.round((chars / 5) / calcMin);

    return {
      ...bot,
      lastSimMs: simMs,
      charsTyped: chars,
      racer: {
        ...bot.racer,
        progress,
        wpm: Math.max(0, Math.min(200, effectiveWpm)),
        rawWpm: Math.max(0, Math.min(220, Math.round(effectiveWpm / Math.max(0.8, bot.baseAccuracy / 100)))),
        accuracy: bot.baseAccuracy,
        errors: bot.errorsCount,
        completedWords: Math.floor(chars / 5.2),
        correctWords: Math.floor(chars / 5.2),
        finished,
        finishTimeMs: finished ? Math.max(500, exactFinishMs ?? simMs) : null,
      },
    };
  });
}

export function stepSingleWordBots(
  bots: BotSimProfile[],
  _ignoredDtMs: number,
  elapsedMs: number,
  wordSequence: string[],
  targetWords: number
): BotSimProfile[] {
  if (elapsedMs <= 0 || wordSequence.length === 0) return bots;
  const elapsedMin = Math.max(elapsedMs / 60000, 1 / 600);
  const goal = Math.max(1, targetWords);

  return bots.map((bot) => {
    if (bot.racer.finished) return bot;

    let simMs = bot.lastSimMs;
    let idx = bot.wordIndex;
    let wChar = bot.wordCharProgress;
    let totalChars = bot.charsTyped;
    let finished = false;
    let exactFinishMs: number | null = null;

    const maxStep = 50;
    while (simMs < elapsedMs && !finished) {
      const stepDt = Math.min(maxStep, elapsedMs - simMs);
      simMs += stepDt;

      const progressFrac = Math.min(1, idx / goal);
      const { instantWpm } = computeInstantBotWpm(bot, simMs, progressFrac, stepDt);
      const cps = (instantWpm * 5) / 60;
      let deltaChars = cps * (stepDt / 1000);

      while (deltaChars > 0 && idx < goal && idx < wordSequence.length) {
        const currentWordLen = wordSequence[idx].length;
        const needed = currentWordLen - wChar;
        if (deltaChars >= needed) {
          const usedSec = cps > 0 ? needed / cps : 0;
          deltaChars -= needed;
          totalChars += needed;
          idx++;
          wChar = 0;
          if (idx >= goal) {
            finished = true;
            exactFinishMs = simMs - stepDt + usedSec * 1000;
            break;
          } else {
            // Subtle between-word pause scaled fairly by difficulty
            const pauseScale = DIFFICULTY_CONFIG[bot.racer.difficulty || 'medium'].pauseScale;
            bot.pauseUntilMs = Math.max(
              bot.pauseUntilMs,
              simMs + Math.min(140, 18 + bot.rng() * 45 * pauseScale)
            );
          }
        } else {
          wChar += deltaChars;
          totalChars += deltaChars;
          deltaChars = 0;
        }
      }
    }

    const currentWordLen = idx < wordSequence.length ? Math.max(1, wordSequence[idx].length) : 1;
    const fractionalProgress = idx + wChar / currentWordLen;
    const progress = finished ? 100 : Math.min(99.5, (fractionalProgress / goal) * 100);
    const calcMin = finished && exactFinishMs ? Math.max(exactFinishMs / 60000, 1 / 600) : elapsedMin;
    const effectiveWpm = Math.round((totalChars / 5) / calcMin);

    return {
      ...bot,
      lastSimMs: simMs,
      charsTyped: totalChars,
      wordIndex: idx,
      wordCharProgress: wChar,
      racer: {
        ...bot.racer,
        progress,
        wpm: Math.max(0, Math.min(200, effectiveWpm)),
        rawWpm: Math.max(0, Math.min(220, Math.round(effectiveWpm / Math.max(0.8, bot.baseAccuracy / 100)))),
        accuracy: bot.baseAccuracy,
        errors: bot.errorsCount,
        completedWords: idx,
        correctWords: idx,
        finished,
        finishTimeMs: finished ? Math.max(500, exactFinishMs ?? simMs) : null,
      },
    };
  });
}
