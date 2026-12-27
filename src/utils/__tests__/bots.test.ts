import { describe, expect, it } from 'vitest';
import { DIFFICULTY_CONFIG, DIFFICULTY_LIST } from '../../engine/difficultyConfig';
import { createBots, stepBots, stepSingleWordBots } from '../bots';

describe('bot simulation engine', () => {
  it('generates bots strictly inside each difficulty tier WPM band', () => {
    for (const diff of DIFFICULTY_LIST) {
      const cfg = DIFFICULTY_CONFIG[diff];
      const bots = createBots(5, diff, 12345);
      expect(bots).toHaveLength(5);
      for (const bot of bots) {
        expect(bot.baseWpm).toBeGreaterThanOrEqual(cfg.minWpm);
        expect(bot.baseWpm).toBeLessThanOrEqual(cfg.maxWpm);
        expect(bot.baseAccuracy).toBeGreaterThanOrEqual(cfg.minAcc);
        expect(bot.baseAccuracy).toBeLessThanOrEqual(cfg.maxAcc);
      }
    }
  });

  it('produces deterministic initial profiles and stepped progress for the same seed', () => {
    const a = stepBots(createBots(3, 'medium', 99), 50, 10000, 300);
    const b = stepBots(createBots(3, 'medium', 99), 50, 10000, 300);
    expect(a.map((x) => x.racer.progress)).toEqual(b.map((x) => x.racer.progress));
    expect(a.map((x) => x.racer.wpm)).toEqual(b.map((x) => x.racer.wpm));
  });

  it('clamps bot count between 1 and 7', () => {
    expect(createBots(0, 'easy', 1)).toHaveLength(1);
    expect(createBots(20, 'easy', 1)).toHaveLength(7);
  });

  it('advances single-word bots and marks completion at targetWords', () => {
    const words = Array.from({ length: 40 }, () => 'code');
    const bots = stepSingleWordBots(createBots(2, 'expert', 7), 50, 30000, words, 10);
    expect(bots.every((b) => b.racer.finished)).toBe(true);
    expect(bots.every((b) => b.racer.progress === 100)).toBe(true);
    expect(bots.every((b) => (b.racer.finishTimeMs ?? 0) >= 500)).toBe(true);
  });
});
