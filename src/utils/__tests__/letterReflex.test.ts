import { describe, expect, it } from 'vitest';
import {
  buildActiveAlphabet,
  computeReflexRecords,
  createReflexBots,
  generateLetterSequence,
  getReflexDifficultySummary,
  stepReflexBots,
  type LetterReflexAttempt,
} from '../letterReflex';

describe('letterReflex utilities', () => {
  it('builds alphabets for upper, lower, mixed, custom, and excludeConfusing modes', () => {
    expect(buildActiveAlphabet('upper', false, [])).toHaveLength(26);
    expect(buildActiveAlphabet('upper', true, [])).toHaveLength(23);
    expect(buildActiveAlphabet('lower', false, ['A', 'B'])).toEqual(['a', 'b']);
    expect(buildActiveAlphabet('mixed', false, ['A', 'B'])).toEqual(['A', 'B', 'a', 'b']);
  });

  it('generates letter sequences without immediate duplicates when pool size > 1', () => {
    const seq = generateLetterSequence(['A', 'B', 'C'], 100);
    expect(seq).toHaveLength(100);
    for (let i = 1; i < seq.length; i++) {
      expect(seq[i]).not.toBe(seq[i - 1]);
    }
  });

  it('computes personal records from history', () => {
    const base: LetterReflexAttempt = {
      id: '1',
      timestamp: 1,
      totalDurationSec: 60,
      letterDurationSec: 2,
      caseMode: 'upper',
      alphabetSize: 26,
      presented: 40,
      correct: 36,
      incorrect: 2,
      missed: 2,
      score: 36,
      lpm: 40,
      correctLpm: 36,
      accuracy: 94.7,
      avgResponseMs: 520,
      fastestResponseMs: 310,
      slowestResponseMs: 900,
      longestStreak: 12,
      totalStreaks: 4,
      intervalBuckets: [],
      responseSamplesMs: [],
      accuracySamples: [],
      letterStats: {},
    };
    const records = computeReflexRecords([
      base,
      { ...base, id: '2', correctLpm: 52, accuracy: 98.1, fastestResponseMs: 260, longestStreak: 19, correct: 52 },
    ]);
    expect(records.highestLpm).toBe(52);
    expect(records.bestAccuracy).toBe(98.1);
    expect(records.fastestResponseMs).toBe(260);
    expect(records.bestStreak).toBe(19);
    expect(records.totalCorrectLetters).toBe(88);
    expect(records.totalTests).toBe(2);
  });

  it('creates and steps reflex bots deterministically with difficulty summary', () => {
    const a = stepReflexBots(createReflexBots(3, 'medium', 77), 10000, 2000);
    const b = stepReflexBots(createReflexBots(3, 'medium', 77), 10000, 2000);
    expect(a.map((x) => x.correct)).toEqual(b.map((x) => x.correct));
    expect(a.every((x) => x.lpm >= 0)).toBe(true);
    expect(getReflexDifficultySummary('medium')).toContain('175–200 LPM');
  });
});
