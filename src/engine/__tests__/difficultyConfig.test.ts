import { describe, expect, it } from 'vitest';
import {
  DIFFICULTY_CONFIG,
  DIFFICULTY_LIST,
  isLetterWindowTightForDifficulty,
} from '../difficultyConfig';

describe('difficultyConfig', () => {
  it('defines all five official difficulty tiers in ascending order', () => {
    expect(DIFFICULTY_LIST).toEqual(['beginner', 'easy', 'medium', 'hard', 'expert']);
    for (let i = 1; i < DIFFICULTY_LIST.length; i++) {
      const prev = DIFFICULTY_CONFIG[DIFFICULTY_LIST[i - 1]];
      const curr = DIFFICULTY_CONFIG[DIFFICULTY_LIST[i]];
      expect(curr.minWpm).toBeGreaterThan(prev.maxWpm);
      expect(curr.minLpm).toBeGreaterThan(prev.maxLpm);
      expect(curr.reactionMaxMs).toBeLessThan(prev.reactionMinMs);
    }
  });

  it('matches calibrated WPM bands for each difficulty', () => {
    expect(DIFFICULTY_CONFIG.beginner.minWpm).toBe(10);
    expect(DIFFICULTY_CONFIG.beginner.maxWpm).toBe(12);
    expect(DIFFICULTY_CONFIG.easy.minWpm).toBeLessThanOrEqual(25);
    expect(DIFFICULTY_CONFIG.easy.maxWpm).toBeGreaterThanOrEqual(25);
    expect(DIFFICULTY_CONFIG.medium.minWpm).toBe(35);
    expect(DIFFICULTY_CONFIG.medium.maxWpm).toBe(40);
    expect(DIFFICULTY_CONFIG.hard.minWpm).toBe(50);
    expect(DIFFICULTY_CONFIG.hard.maxWpm).toBe(70);
    expect(DIFFICULTY_CONFIG.expert.minWpm).toBe(80);
    expect(DIFFICULTY_CONFIG.expert.maxWpm).toBe(100);
  });

  it('detects when a letter display window is tighter than reaction max', () => {
    expect(isLetterWindowTightForDifficulty('beginner', 0.5)).toBe(true);
    expect(isLetterWindowTightForDifficulty('beginner', 2)).toBe(false);
    expect(isLetterWindowTightForDifficulty('expert', 0.5)).toBe(false);
  });
});
