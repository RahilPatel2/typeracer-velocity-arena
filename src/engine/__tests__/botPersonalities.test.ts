import { describe, expect, it } from 'vitest';
import { BOT_PERSONALITIES, DIFFICULTY_BANDS, getPersonalityById } from '../botPersonalities';
import { DIFFICULTY_CONFIG } from '../difficultyConfig';

describe('botPersonalities', () => {
  it('defines 7 unique bot personalities with valid positive pacing values', () => {
    expect(BOT_PERSONALITIES).toHaveLength(7);
    const ids = new Set(BOT_PERSONALITIES.map((p) => p.id));
    const names = new Set(BOT_PERSONALITIES.map((p) => p.racerName));
    expect(ids.size).toBe(7);
    expect(names.size).toBe(7);

    for (const p of BOT_PERSONALITIES) {
      expect(p.speedBias).toBeGreaterThan(0);
      expect(p.recoveryMs).toBeGreaterThan(0);
      expect(p.paceCurve(0, 0, 0)).toBeGreaterThan(0);
      expect(p.paceCurve(0.5, 10, 1)).toBeGreaterThan(0);
      expect(p.paceCurve(1, 30, 2)).toBeGreaterThan(0);
    }
  });

  it('re-exports centralized difficulty config directly', () => {
    expect(DIFFICULTY_BANDS).toBe(DIFFICULTY_CONFIG);
  });

  it('returns the requested personality by id', () => {
    const p = getPersonalityById('accuracy-specialist');
    expect(p.racerName).toBe('PrecisionMaya');
    expect(p.mistakeChance).toBeLessThan(getPersonalityById('unpredictable').mistakeChance);
  });
});
