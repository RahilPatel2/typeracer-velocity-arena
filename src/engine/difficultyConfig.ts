import type { BotDifficulty } from '../types';

export interface DifficultyConfig {
  id: BotDifficulty;
  label: string;
  description: string;
  color: string;
  /** Official target WPM band for Paragraph, Single Word, and Custom modes */
  minWpm: number;
  maxWpm: number;
  /** Official target equivalent LPM band (WPM * 5) for Letter Reflex mode */
  minLpm: number;
  maxLpm: number;
  /** Target accuracy percentage range */
  minAcc: number;
  maxAcc: number;
  /** Realistic mistake & pause scaling */
  mistakeScale: number;
  pauseScale: number;
  /** Expected throughput drag caused by pauses/mistakes so baseWpm calibrates measured WPM cleanly */
  throughputCompensation: number;
  /** Allowed personality curve variance cap within this difficulty */
  personalitySpreadCap: number;
  /** Individual letter reaction time window (ms) derived from 60000 / LPM */
  reactionMinMs: number;
  reactionMaxMs: number;
}

/**
 * SINGLE CENTRALIZED SOURCE OF TRUTH for all difficulty levels across EVERY game mode:
 * - Beginner: 10–12 WPM  (50–60 LPM)
 * - Easy:     25 WPM     (125 LPM)
 * - Medium:   35–40 WPM  (175–200 LPM)
 * - Hard:     50–70 WPM  (250–350 LPM)
 * - Expert:   80–100 WPM (400–500 LPM)
 */
export const DIFFICULTY_CONFIG: Record<BotDifficulty, DifficultyConfig> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    description: '10–12 WPM · Very easy pace & frequent pauses',
    color: '#22c55e',
    minWpm: 10,
    maxWpm: 12,
    minLpm: 50,
    maxLpm: 60,
    minAcc: 85,
    maxAcc: 92,
    mistakeScale: 1.15,
    pauseScale: 1.25,
    throughputCompensation: 1.03,
    personalitySpreadCap: 0.08,
    reactionMinMs: 1000,
    reactionMaxMs: 1200,
  },
  easy: {
    id: 'easy',
    label: 'Easy',
    description: '25 WPM · Easy, relaxed competition',
    color: '#38bdf8',
    minWpm: 23,
    maxWpm: 27,
    minLpm: 118,
    maxLpm: 132,
    minAcc: 90,
    maxAcc: 95,
    mistakeScale: 0.9,
    pauseScale: 0.9,
    throughputCompensation: 1.01,
    personalitySpreadCap: 0.1,
    reactionMinMs: 455,
    reactionMaxMs: 510,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    description: '35–40 WPM · Moderate, fair challenge',
    color: '#00e5ff',
    minWpm: 35,
    maxWpm: 40,
    minLpm: 175,
    maxLpm: 200,
    minAcc: 93,
    maxAcc: 97,
    mistakeScale: 0.65,
    pauseScale: 0.65,
    throughputCompensation: 1.01,
    personalitySpreadCap: 0.12,
    reactionMinMs: 300,
    reactionMaxMs: 343,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    description: '50–70 WPM · Fast, disciplined competitors',
    color: '#f59e0b',
    minWpm: 50,
    maxWpm: 70,
    minLpm: 250,
    maxLpm: 350,
    minAcc: 95,
    maxAcc: 98,
    mistakeScale: 0.42,
    pauseScale: 0.38,
    throughputCompensation: 1.0,
    personalitySpreadCap: 0.14,
    reactionMinMs: 171,
    reactionMaxMs: 240,
  },
  expert: {
    id: 'expert',
    label: 'Expert',
    description: '80–100 WPM · Elite, consistent human speed',
    color: '#ef4444',
    minWpm: 80,
    maxWpm: 100,
    minLpm: 400,
    maxLpm: 500,
    minAcc: 97,
    maxAcc: 99,
    mistakeScale: 0.22,
    pauseScale: 0.2,
    throughputCompensation: 1.0,
    personalitySpreadCap: 0.14,
    reactionMinMs: 120,
    reactionMaxMs: 150,
  },
};

export const DIFFICULTY_LIST: BotDifficulty[] = [
  'beginner',
  'easy',
  'medium',
  'hard',
  'expert',
];

export function isLetterWindowTightForDifficulty(
  difficulty: BotDifficulty,
  letterDurationSec: number
): boolean {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  return letterDurationSec * 1000 < cfg.reactionMaxMs;
}
