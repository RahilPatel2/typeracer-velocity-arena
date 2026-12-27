import type {
  RacerState,
  TrackThemeId,
  UniversalRaceMode,
} from '../types';

export interface TrackThemeMeta {
  id: TrackThemeId;
  name: string;
  subtitle: string;
  laneBg: string;
  accent: string;
  startColor: string;
}

export const TRACK_THEMES: Record<TrackThemeId, TrackThemeMeta> = {
  'midnight-circuit': {
    id: 'midnight-circuit',
    name: 'Midnight Circuit',
    subtitle: 'Graphite tarmac · cyan floodlights',
    laneBg: 'linear-gradient(180deg, rgba(22,25,33,0.96) 0%, rgba(14,17,24,0.99) 50%, rgba(20,23,30,0.96) 100%)',
    accent: '#00e5ff',
    startColor: '#00e5ff',
  },
  'neon-highway': {
    id: 'neon-highway',
    name: 'Neon Expressway',
    subtitle: 'Deep violet slate · pulse rails',
    laneBg: 'linear-gradient(180deg, rgba(24,20,38,0.96) 0%, rgba(14,12,26,0.99) 50%, rgba(22,18,36,0.96) 100%)',
    accent: '#a855f7',
    startColor: '#ec4899',
  },
  'carbon-strip': {
    id: 'carbon-strip',
    name: 'Carbon Drag Strip',
    subtitle: 'Matte obsidian · amber staging',
    laneBg: 'linear-gradient(180deg, rgba(18,18,20,0.98) 0%, rgba(10,10,12,0.99) 50%, rgba(18,18,20,0.98) 100%)',
    accent: '#f59e0b',
    startColor: '#f59e0b',
  },
  'apex-rain': {
    id: 'apex-rain',
    name: 'Wet Apex Run',
    subtitle: 'Storm steel · emerald telemetry',
    laneBg: 'linear-gradient(180deg, rgba(15,24,28,0.96) 0%, rgba(10,18,22,0.99) 50%, rgba(14,23,27,0.96) 100%)',
    accent: '#22c55e',
    startColor: '#22c55e',
  },
};

export const TRACK_THEME_LIST: TrackThemeMeta[] = Object.values(TRACK_THEMES);

export interface UniversalProgressInput {
  mode: UniversalRaceMode;
  accuracy: number;
  accuracyPenalty: boolean;
  // Paragraph inputs
  correctChars?: number;
  targetChars?: number;
  incorrectChars?: number;
  // Single word inputs
  completedWords?: number;
  activeWordFraction?: number;
  targetWords?: number;
  // Letter reflex inputs
  correctLetters?: number;
  targetLetters?: number;
  // Custom multi-stage inputs
  customStageProgresses?: number[]; // each 0..100
}

/**
 * Unified, modular progress formula shared across Paragraph, Single Word,
 * Letter Reflex, and Custom Typing Racing (0..100%).
 */
export function calculateUniversalProgress(input: UniversalProgressInput): number {
  const penaltyFactor =
    input.accuracyPenalty && input.accuracy < 94
      ? Math.max(0.76, 1 - ((94 - input.accuracy) / 100) * 1.1)
      : 1;

  let rawPct = 0;
  let isComplete = false;

  switch (input.mode) {
    case 'paragraph': {
      const target = Math.max(1, input.targetChars || 1);
      const correct = Math.max(0, input.correctChars || 0);
      const incorrect = Math.max(0, input.incorrectChars || 0);
      rawPct = (correct / target) * 100 - (input.accuracyPenalty ? Math.min(7, incorrect * 0.7) : 0);
      isComplete = correct >= target && incorrect === 0;
      break;
    }

    case 'single-word': {
      const goal = Math.max(1, input.targetWords || 1);
      const done = Math.max(0, input.completedWords || 0);
      const frac = Math.max(0, Math.min(0.95, input.activeWordFraction || 0));
      rawPct = ((done + frac) / goal) * 100;
      isComplete = done >= goal;
      break;
    }

    case 'letter-reflex': {
      const goal = Math.max(1, input.targetLetters || 1);
      const hit = Math.max(0, input.correctLetters || 0);
      rawPct = (hit / goal) * 100;
      isComplete = hit >= goal;
      break;
    }

    case 'custom': {
      const stages = input.customStageProgresses || [];
      if (stages.length === 0) {
        rawPct = 0;
      } else {
        rawPct = stages.reduce((a, b) => a + Math.max(0, Math.min(100, b)), 0) / stages.length;
        isComplete = stages.every((p) => p >= 100);
      }
      break;
    }
  }

  if (isComplete) return 100;
  return Math.max(0, Math.min(99.5, rawPct * penaltyFactor));
}

export function getLetterRaceGoal(durationSec: number, letterDurationSec: number): number {
  // Achievable, exciting sprint goal scaled to the letter display speed & duration
  const ratePerSec = letterDurationSec <= 0.5 ? 1.5 : letterDurationSec <= 1 ? 1.15 : 0.85;
  return Math.max(15, Math.round(durationSec * ratePerSec));
}

export function getRaceMetricLabel(mode: UniversalRaceMode): 'WPM' | 'LPM' {
  return mode === 'letter-reflex' ? 'LPM' : 'WPM';
}

export function sortRaceStandings(racers: RacerState[], mode: UniversalRaceMode): RacerState[] {
  return [...racers].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (mode === 'letter-reflex') {
      return (b.correctLetters ?? 0) - (a.correctLetters ?? 0) || b.progress - a.progress;
    }
    return b.progress - a.progress || b.wpm - a.wpm;
  });
}
