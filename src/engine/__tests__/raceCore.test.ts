import { describe, expect, it } from 'vitest';
import {
  RaceEventTracker,
  RaceRankingManager,
  RaceResultManager,
  createSeededRng,
  formatLiveRankMessage,
  formatOrdinal,
  formatRankBadge,
} from '../raceCore';
import type { RacerState } from '../../types';

function makeRacer(overrides: Partial<RacerState> & { id: string }): RacerState {
  return {
    name: overrides.id,
    isPlayer: false,
    isBot: true,
    car: { modelId: 'valkyrie', bodyColor: '#00e5ff', accentColor: '#ffffff' },
    progress: 0,
    wpm: 0,
    rawWpm: 0,
    accuracy: 100,
    errors: 0,
    finished: false,
    finishTimeMs: null,
    ...overrides,
  };
}

describe('raceCore', () => {
  it('formats ordinals, badges, and live rank messages accurately', () => {
    expect(formatOrdinal(1)).toBe('1ST');
    expect(formatOrdinal(2)).toBe('2ND');
    expect(formatOrdinal(3)).toBe('3RD');
    expect(formatOrdinal(4)).toBe('4TH');
    expect(formatOrdinal(11)).toBe('11TH');
    expect(formatOrdinal(21)).toBe('21ST');

    expect(formatRankBadge(3, 3)).toBe('LAST');
    expect(formatRankBadge(1, 1)).toBe('1ST');
    expect(formatLiveRankMessage(1, 1)).toBe('SOLO TIME TRIAL');
    expect(formatLiveRankMessage(1, 4)).toBe('YOU ARE IN 1ST PLACE.');
    expect(formatLiveRankMessage(4, 4)).toBe('YOU ARE CURRENTLY LAST.');
  });

  it('produces reproducible sequences from createSeededRng', () => {
    const a = createSeededRng(42);
    const b = createSeededRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('ranks finished racers by finishTimeMs ahead of unfinished racers', () => {
    const ranked = RaceRankingManager.rankRacers([
      makeRacer({ id: 'unf', progress: 99, wpm: 120, finished: false }),
      makeRacer({ id: 'fin-slow', progress: 100, wpm: 50, finished: true, finishTimeMs: 25000 }),
      makeRacer({ id: 'fin-fast', progress: 100, wpm: 80, finished: true, finishTimeMs: 20000 }),
    ]);

    expect(ranked.map((r) => r.id)).toEqual(['fin-fast', 'fin-slow', 'unf']);
    expect(ranked[0].rank).toBe(1);
    expect(ranked[1].gapFromLeaderMs).toBe(5000);
    expect(ranked[2].isLast).toBe(true);
  });

  it('evaluates won, intermediate finished, lost, and timeout outcomes correctly', () => {
    const won = RaceResultManager.evaluateOutcome([
      makeRacer({ id: 'p', isPlayer: true, isBot: false, progress: 100, finished: true, finishTimeMs: 18000 }),
      makeRacer({ id: 'b1', progress: 100, finished: true, finishTimeMs: 20000 }),
    ]);
    expect(won.kind).toBe('won');
    expect(won.headline).toBe('YOU WON!');
    expect(won.marginOfVictoryMs).toBe(2000);

    const middle = RaceResultManager.evaluateOutcome([
      makeRacer({ id: 'b1', progress: 100, finished: true, finishTimeMs: 18000 }),
      makeRacer({ id: 'p', isPlayer: true, isBot: false, progress: 100, finished: true, finishTimeMs: 19500 }),
      makeRacer({ id: 'b2', progress: 80, finished: false }),
    ]);
    expect(middle.kind).toBe('finished');
    expect(middle.headline).toBe('YOU FINISHED 2ND!');

    const lost = RaceResultManager.evaluateOutcome([
      makeRacer({ id: 'b1', progress: 100, finished: true, finishTimeMs: 18000 }),
      makeRacer({ id: 'p', isPlayer: true, isBot: false, progress: 70, finished: false }),
    ]);
    expect(lost.kind).toBe('lost');
    expect(lost.headline).toBe('YOU LOST!');

    const timeout = RaceResultManager.evaluateOutcome(
      [
        makeRacer({ id: 'b1', progress: 90, finished: false }),
        makeRacer({ id: 'p', isPlayer: true, isBot: false, progress: 65, finished: false }),
      ],
      'p',
      true
    );
    expect(timeout.kind).toBe('timeout');
    expect(timeout.headline).toBe("TIME'S UP!");
  });

  it('tracks rank transition events without duplicate spam', () => {
    const tracker = new RaceEventTracker();
    const first = RaceRankingManager.rankRacers([
      makeRacer({ id: 'b1', name: 'BotOne', progress: 60 }),
      makeRacer({ id: 'p', isPlayer: true, isBot: false, progress: 40 }),
    ]);
    expect(tracker.update(first, 'p')).toBeNull();

    const same = tracker.update(first, 'p');
    expect(same).toBeNull();

    const lead = RaceRankingManager.rankRacers([
      makeRacer({ id: 'p', isPlayer: true, isBot: false, progress: 70 }),
      makeRacer({ id: 'b1', name: 'BotOne', progress: 60 }),
    ]);
    expect(tracker.update(lead, 'p')?.kind).toBe('took-lead');

    const fin = RaceRankingManager.rankRacers([
      makeRacer({ id: 'p', isPlayer: true, isBot: false, progress: 100, finished: true, finishTimeMs: 15000 }),
      makeRacer({ id: 'b1', name: 'BotOne', progress: 85 }),
    ]);
    expect(tracker.update(fin, 'p')?.kind).toBe('finished');
  });
});
