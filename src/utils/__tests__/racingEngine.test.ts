import { describe, expect, it } from 'vitest';
import {
  TRACK_THEME_LIST,
  calculateUniversalProgress,
  getLetterRaceGoal,
  getRaceMetricLabel,
  sortRaceStandings,
} from '../racingEngine';
import type { RacerState } from '../../types';

describe('racingEngine', () => {
  it('calculates progress for paragraph, single-word, letter-reflex, and custom modes', () => {
    expect(
      calculateUniversalProgress({
        mode: 'paragraph',
        accuracy: 100,
        accuracyPenalty: true,
        correctChars: 100,
        targetChars: 100,
        incorrectChars: 0,
      })
    ).toBe(100);

    expect(
      calculateUniversalProgress({
        mode: 'single-word',
        accuracy: 100,
        accuracyPenalty: false,
        completedWords: 5,
        activeWordFraction: 0.5,
        targetWords: 10,
      })
    ).toBeCloseTo(55, 5);

    expect(
      calculateUniversalProgress({
        mode: 'letter-reflex',
        accuracy: 100,
        accuracyPenalty: false,
        correctLetters: 20,
        targetLetters: 20,
      })
    ).toBe(100);

    expect(
      calculateUniversalProgress({
        mode: 'custom',
        accuracy: 100,
        accuracyPenalty: false,
        customStageProgresses: [100, 50],
      })
    ).toBe(75);
  });

  it('applies accuracy penalty when accuracy drops below 94%', () => {
    const clean = calculateUniversalProgress({
      mode: 'single-word',
      accuracy: 98,
      accuracyPenalty: true,
      completedWords: 5,
      targetWords: 10,
    });
    const sloppy = calculateUniversalProgress({
      mode: 'single-word',
      accuracy: 80,
      accuracyPenalty: true,
      completedWords: 5,
      targetWords: 10,
    });
    expect(sloppy).toBeLessThan(clean);
  });

  it('exposes themes, metric labels, letter goals, and standings sort', () => {
    expect(TRACK_THEME_LIST.length).toBeGreaterThanOrEqual(4);
    expect(getRaceMetricLabel('letter-reflex')).toBe('LPM');
    expect(getRaceMetricLabel('paragraph')).toBe('WPM');
    expect(getLetterRaceGoal(60, 0.5)).toBeGreaterThan(getLetterRaceGoal(60, 2));

    const racers: RacerState[] = [
      {
        id: 'a',
        name: 'A',
        isPlayer: false,
        isBot: true,
        car: { modelId: 'valkyrie', bodyColor: '#000', accentColor: '#fff' },
        progress: 50,
        wpm: 40,
        rawWpm: 40,
        accuracy: 95,
        errors: 1,
        correctLetters: 12,
        finished: false,
        finishTimeMs: null,
      },
      {
        id: 'b',
        name: 'B',
        isPlayer: true,
        isBot: false,
        car: { modelId: 'valkyrie', bodyColor: '#000', accentColor: '#fff' },
        progress: 45,
        wpm: 38,
        rawWpm: 38,
        accuracy: 97,
        errors: 0,
        correctLetters: 18,
        finished: false,
        finishTimeMs: null,
      },
    ];
    expect(sortRaceStandings(racers, 'letter-reflex')[0].id).toBe('b');
    expect(sortRaceStandings(racers, 'paragraph')[0].id).toBe('a');
  });
});
