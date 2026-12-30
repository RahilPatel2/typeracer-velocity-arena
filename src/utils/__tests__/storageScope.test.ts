import { beforeEach, describe, expect, it } from 'vitest';
import { setActiveStorageUser } from '../storageScope';
import {
  computeStats,
  getCleanDefaultSettings,
  loadHistory,
  loadSettings,
  saveGameRecord,
  saveSettings,
} from '../storage';
import { loadReflexHistory, saveReflexAttempt } from '../letterReflex';
import { paragraphHistory } from '../../content/paragraphHistory';
import type { GameRecord } from '../../types';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('per-account local storage isolation', () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
    setActiveStorageUser(null);
  });

  it('ignores legacy un-scoped global storage keys and isolates Account A vs Account B', () => {
    // Seed legacy global keys to prove they are NEVER read or migrated
    localStorage.setItem(
      'typeracer_history_v1',
      JSON.stringify([{ id: 'legacy', mode: 'race', wpm: 120, accuracy: 99, wordsTyped: 999 }])
    );
    localStorage.setItem(
      'typeracer_settings_v1',
      JSON.stringify({ playerName: 'OldUser', car: { modelId: 'apex-f1', bodyColor: '#ff0000', accentColor: '#000' } })
    );

    // Unauthenticated state returns clean empty stats & defaults
    expect(loadHistory()).toEqual([]);
    expect(loadSettings().car.modelId).toBe('valkyrie');

    // Account A registers, saves race stats, custom car, reflex attempt, and paragraph history
    setActiveStorageUser('user-a');
    expect(loadHistory()).toEqual([]);
    const recordA: GameRecord = {
      id: 'rec-a',
      mode: 'race',
      textMode: 'paragraph',
      timestamp: 1000,
      durationSec: 30,
      wpm: 88,
      rawWpm: 92,
      accuracy: 97.5,
      charsCorrect: 220,
      charsIncorrect: 5,
      wordsTyped: 50,
      won: true,
      placement: 1,
    };
    saveGameRecord(recordA);
    saveSettings({
      ...getCleanDefaultSettings('Maitri One'),
      car: { modelId: 'phantom', bodyColor: '#a855f7', accentColor: '#ffffff' },
    });
    saveReflexAttempt({
      id: 'rfx-a',
      timestamp: 1000,
      totalDurationSec: 60,
      letterDurationSec: 2,
      caseMode: 'upper',
      alphabetSize: 26,
      presented: 40,
      correct: 38,
      incorrect: 1,
      missed: 1,
      score: 38,
      lpm: 40,
      correctLpm: 38,
      accuracy: 97.4,
      avgResponseMs: 420,
      fastestResponseMs: 250,
      slowestResponseMs: 700,
      longestStreak: 15,
      totalStreaks: 3,
      intervalBuckets: [],
      responseSamplesMs: [],
      accuracySamples: [],
      letterStats: {},
    });
    paragraphHistory.record(['easy-1'], 'arrays');

    const statsA = computeStats(loadHistory());
    expect(statsA.bestWpm).toBe(88);
    expect(statsA.totalRaces).toBe(1);
    expect(statsA.totalWins).toBe(1);
    expect(statsA.totalWordsTyped).toBe(50);
    expect(loadSettings().car.modelId).toBe('phantom');
    expect(loadReflexHistory()).toHaveLength(1);
    expect(paragraphHistory.getRecentIds()).toEqual(['easy-1']);

    // Logout clears active scope so nothing lingers
    setActiveStorageUser(null);
    expect(loadHistory()).toEqual([]);
    expect(loadSettings().car.modelId).toBe('valkyrie');
    expect(loadReflexHistory()).toEqual([]);
    expect(paragraphHistory.getRecentIds()).toEqual([]);

    // Account B (brand-new account) starts completely fresh at 0
    setActiveStorageUser('user-b');
    const statsB = computeStats(loadHistory());
    expect(statsB.bestWpm).toBe(0);
    expect(statsB.avgWpm).toBe(0);
    expect(statsB.avgAccuracy).toBe(0);
    expect(statsB.totalWordsTyped).toBe(0);
    expect(statsB.totalRaces).toBe(0);
    expect(statsB.totalWins).toBe(0);
    expect(loadSettings().car.modelId).toBe('valkyrie');
    expect(loadReflexHistory()).toEqual([]);
    expect(paragraphHistory.getRecentIds()).toEqual([]);

    // Returning to Account A preserves only Account A's own stats
    setActiveStorageUser('user-a');
    expect(computeStats(loadHistory()).bestWpm).toBe(88);
    expect(loadSettings().car.modelId).toBe('phantom');
  });
});
