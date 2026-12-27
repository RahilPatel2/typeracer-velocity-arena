import { describe, expect, it } from 'vitest';
import {
  calculateTypingMetrics,
  computeConsistency,
  computeStats,
  formatTimeMs,
} from '../storage';
import type { GameRecord } from '../../types';

describe('storage utilities', () => {
  it('calculates gross WPM, net WPM, accuracy, errors, and completion', () => {
    const target = 'hello world test data';
    const typed = 'hello world test data';
    const metrics = calculateTypingMetrics(target, typed, 30000, typed.length, typed.length);

    expect(metrics.correctChars).toBe(target.length);
    expect(metrics.incorrectChars).toBe(0);
    expect(metrics.accuracy).toBe(100);
    expect(metrics.wordsTyped).toBe(4);
    expect(metrics.isComplete).toBe(true);
    expect(metrics.raceProgress).toBe(100);
    expect(metrics.wpm).toBe(Math.round((target.length / 5) / 0.5));
  });

  it('penalizes mistakes and avoids marking incomplete text complete', () => {
    const metrics = calculateTypingMetrics('abcdef', 'abcxef', 60000, 6, 5);
    expect(metrics.correctChars).toBe(5);
    expect(metrics.incorrectChars).toBe(1);
    expect(metrics.isComplete).toBe(false);
    expect(metrics.raceProgress).toBeLessThan(100);
    expect(metrics.accuracy).toBeCloseTo(83.3, 1);
  });

  it('returns zero WPM during initial 300ms warm-up window', () => {
    const metrics = calculateTypingMetrics('hello', 'h', 100, 1, 1);
    expect(metrics.wpm).toBe(0);
    expect(metrics.rawWpm).toBe(0);
    expect(metrics.cpm).toBe(0);
  });

  it('computes consistency and aggregate stats accurately', () => {
    expect(computeConsistency([])).toBe(0);
    expect(computeConsistency([60])).toBe(100);
    expect(computeConsistency([60, 60, 60])).toBe(100);
    expect(computeConsistency([20, 100])).toBeLessThan(computeConsistency([58, 62]));

    const records: GameRecord[] = [
      {
        id: '1',
        mode: 'test',
        textMode: 'paragraph',
        timestamp: 1,
        durationSec: 60,
        wpm: 72,
        rawWpm: 75,
        accuracy: 96,
        charsCorrect: 360,
        charsIncorrect: 15,
        wordsTyped: 72,
      },
      {
        id: '2',
        mode: 'race',
        textMode: 'paragraph',
        timestamp: 2,
        durationSec: 45,
        wpm: 80,
        rawWpm: 82,
        accuracy: 98,
        charsCorrect: 300,
        charsIncorrect: 6,
        wordsTyped: 60,
        won: true,
        placement: 1,
      },
    ];

    const stats = computeStats(records);
    expect(stats.bestWpm).toBe(80);
    expect(stats.avgWpm).toBe(76);
    expect(stats.totalTests).toBe(1);
    expect(stats.totalRaces).toBe(1);
    expect(stats.totalWins).toBe(1);
    expect(stats.bestTestByDuration[60]).toBe(72);
  });

  it('formats elapsed milliseconds cleanly', () => {
    expect(formatTimeMs(null)).toBe('--');
    expect(formatTimeMs(12340)).toBe('12.34s');
    expect(formatTimeMs(65200)).toBe('1:05.2');
  });
});
