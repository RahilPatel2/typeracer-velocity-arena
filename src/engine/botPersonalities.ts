import { DIFFICULTY_CONFIG, type DifficultyConfig } from './difficultyConfig';
import type { BotDifficulty } from '../types';

export type BotPersonalityId =
  | 'consistent'
  | 'speed-demon'
  | 'slow-starter'
  | 'aggressive'
  | 'unpredictable'
  | 'accuracy-specialist'
  | 'comeback';

export interface BotPersonalityConfig {
  id: BotPersonalityId;
  label: string;
  racerName: string;
  modelId: 'valkyrie' | 'apex-f1' | 'phantom' | 'volt-lmp' | 'cobalt-muscle' | 'stratos' | 'nebula' | 'titan-v12';
  bodyColor: string;
  accentColor: string;
  /** Relative speed multiplier within the selected difficulty tier */
  speedBias: number;
  /** Accuracy adjustment in percentage points */
  accBias: number;
  /** Volatility amplitude */
  volatility: number;
  /** Probability of making a typo & entering a brief correction slowdown */
  mistakeChance: number;
  /** Recovery delay after a mistake (ms) */
  recoveryMs: number;
  /** Probability of brief micro-pause */
  pauseChance: number;
  /** Distinct acceleration/pacing curve based on race progress (0..1) and elapsed time */
  paceCurve: (progressFrac: number, elapsedSec: number, seedPhase: number) => number;
}

export const BOT_PERSONALITIES: BotPersonalityConfig[] = [
  {
    id: 'consistent',
    label: 'Consistent Racer',
    racerName: 'SteadyKai',
    modelId: 'valkyrie',
    bodyColor: '#00e5ff',
    accentColor: '#e0f2fe',
    speedBias: 0.94,
    accBias: 2.2,
    volatility: 0.05,
    mistakeChance: 0.012,
    recoveryMs: 140,
    pauseChance: 0.01,
    paceCurve: (_p, t) => Math.min(1, 0.72 + t * 0.14),
  },
  {
    id: 'speed-demon',
    label: 'Speed Demon',
    racerName: 'SpeedDemon',
    modelId: 'apex-f1',
    bodyColor: '#ef4444',
    accentColor: '#fef08a',
    speedBias: 1.24,
    accBias: -3.8,
    volatility: 0.16,
    mistakeChance: 0.068,
    recoveryMs: 320,
    pauseChance: 0.025,
    paceCurve: (_p, t, ph) => Math.min(1.08, 0.85 + t * 0.18) + Math.sin(t * 2.1 + ph) * 0.09,
  },
  {
    id: 'slow-starter',
    label: 'Slow Starter',
    racerName: 'LateSurge',
    modelId: 'titan-v12',
    bodyColor: '#f97316',
    accentColor: '#fde68a',
    speedBias: 0.96,
    accBias: 0.8,
    volatility: 0.09,
    mistakeChance: 0.024,
    recoveryMs: 210,
    pauseChance: 0.032,
    // Starts sluggish (~0.58x), climbs steadily to 1.22x late in race
    paceCurve: (p, t) => {
      const ramp = Math.min(1, t / 3.5);
      return (0.58 + p * 0.64) * (0.78 + 0.22 * ramp);
    },
  },
  {
    id: 'aggressive',
    label: 'Aggressive Racer',
    racerName: 'BlazeJax',
    modelId: 'cobalt-muscle',
    bodyColor: '#3b82f6',
    accentColor: '#f8fafc',
    speedBias: 1.09,
    accBias: -4.2,
    volatility: 0.21,
    mistakeChance: 0.075,
    recoveryMs: 350,
    pauseChance: 0.035,
    // Explodes off the line (1.28x), fatigues slightly toward finish (0.86x)
    paceCurve: (p, t, ph) => {
      const burst = 1.26 - p * 0.36;
      return burst + Math.sin(t * 1.45 + ph) * 0.08;
    },
  },
  {
    id: 'unpredictable',
    label: 'Unpredictable Racer',
    racerName: 'WildNova',
    modelId: 'phantom',
    bodyColor: '#a855f7',
    accentColor: '#38bdf8',
    speedBias: 0.98,
    accBias: -5.5,
    volatility: 0.32,
    mistakeChance: 0.09,
    recoveryMs: 390,
    pauseChance: 0.068,
    // Wild oscillating rhythm
    paceCurve: (_p, t, ph) => 0.96 + Math.sin(t * 1.7 + ph) * 0.26 + Math.cos(t * 0.73 + ph * 2) * 0.14,
  },
  {
    id: 'accuracy-specialist',
    label: 'Accuracy Specialist',
    racerName: 'PrecisionMaya',
    modelId: 'volt-lmp',
    bodyColor: '#22c55e',
    accentColor: '#d9f99d',
    speedBias: 0.87,
    accBias: 3.4,
    volatility: 0.035,
    mistakeChance: 0.005,
    recoveryMs: 110,
    pauseChance: 0.008,
    // Calm metronome pacing
    paceCurve: (_p, t) => Math.min(1.02, 0.78 + t * 0.12),
  },
  {
    id: 'comeback',
    label: 'Comeback Racer',
    racerName: 'AeroComeback',
    modelId: 'stratos',
    bodyColor: '#f59e0b',
    accentColor: '#111827',
    speedBias: 1.04,
    accBias: 0.4,
    volatility: 0.12,
    mistakeChance: 0.03,
    recoveryMs: 220,
    pauseChance: 0.025,
    // Moderate opening, big overdrive surge after 55% progress
    paceCurve: (p, t) => {
      const launch = Math.min(1, 0.65 + t * 0.2);
      const kick = p > 0.55 ? 1 + (p - 0.55) * 0.95 : 0.82 + p * 0.28;
      return launch * kick;
    },
  },
];

export type DifficultyBand = DifficultyConfig;

/** Re-exported directly from centralized difficultyConfig.ts (single source of truth) */
export const DIFFICULTY_BANDS: Record<BotDifficulty, DifficultyConfig> = DIFFICULTY_CONFIG;

export function getPersonalityById(id: BotPersonalityId): BotPersonalityConfig {
  return BOT_PERSONALITIES.find((p) => p.id === id) || BOT_PERSONALITIES[0];
}
