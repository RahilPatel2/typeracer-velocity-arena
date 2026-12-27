import {
  selectStrictParagraph,
  type SelectedStrictParagraph,
  type ExhaustedLibraryResult,
} from './paragraphContentSelector';
import type { StrictLibraryDifficulty } from './paragraphHistoryManager';

export interface SynchronizedRaceContent {
  id: string;
  contentHash: string;
  difficulty: StrictLibraryDifficulty;
  lineCount: number;
  category: string;
  lines: string[];
  text: string;
  wordCount: number;
  charCount: number;
}

/**
 * Assigns ONE authoritative paragraph object shared identically by every
 * participant (human + all AI bots) in the same race. Content stays locked
 * until a brand-new competition starts.
 */
export const raceContentSynchronizer = {
  createForRace(options: {
    difficulty: StrictLibraryDifficulty;
    lineCount: number;
    mode: 'race' | 'private';
    seed?: number;
  }): SynchronizedRaceContent | ExhaustedLibraryResult {
    const picked = selectStrictParagraph({
      difficulty: options.difficulty,
      lineCount: options.lineCount,
      mode: options.mode,
      seed: options.seed,
      recordHistory: true,
    });
    if (picked.exhausted) return picked;

    const p: SelectedStrictParagraph = picked;
    return {
      id: p.id,
      contentHash: p.contentHash,
      difficulty: p.difficulty,
      lineCount: p.lineCount,
      category: p.category,
      lines: [...p.lines],
      text: p.text,
      wordCount: p.wordCount,
      charCount: p.charCount,
    };
  },
};
