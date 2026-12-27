import {
  easyParagraphLibrary,
  type DifficultyLibraryBundle,
} from './easyParagraphLibrary';
import { mediumParagraphLibrary } from './mediumParagraphLibrary';
import { hardParagraphLibrary } from './hardParagraphLibrary';
import {
  paragraphHistoryManager,
  type StrictLibraryDifficulty,
} from './paragraphHistoryManager';
import { checkCandidateUniqueness } from './paragraphDuplicateValidator';
import { buildExactLineSelection, clampLineCount } from './paragraphLineCountManager';
import { createSeededRng } from '../engine/raceCore';

export interface SelectedStrictParagraph {
  exhausted: false;
  id: string;
  difficulty: StrictLibraryDifficulty;
  lineCount: number;
  category: string;
  text: string;
  lines: string[];
  contentHash: string;
  lineHashes: string[];
  wordCount: number;
  charCount: number;
  remainingUnusedLines: number;
}

export interface ExhaustedLibraryResult {
  exhausted: true;
  difficulty: StrictLibraryDifficulty;
  lineCount: number;
  remainingUnusedLines: number;
  message: string;
}

export type ParagraphSelectionResult =
  | SelectedStrictParagraph
  | ExhaustedLibraryResult;

export function getLibraryForDifficulty(
  difficulty: StrictLibraryDifficulty
): DifficultyLibraryBundle {
  if (difficulty === 'easy') return easyParagraphLibrary;
  if (difficulty === 'hard') return hardParagraphLibrary;
  return mediumParagraphLibrary;
}

export function getStrictLibraryOverview() {
  const { usedLineHashes } = paragraphHistoryManager.getSets();
  return (['easy', 'medium', 'hard'] as StrictLibraryDifficulty[]).map((diff) => {
    const lib = getLibraryForDifficulty(diff);
    const unusedLines = lib.lines.filter((l) => !usedLineHashes.has(l.hash)).length;
    return {
      difficulty: diff,
      uniqueLines: lib.lines.length,
      disjointParagraphs: lib.paragraphs.length,
      unusedLines,
      totalWords: lib.lines.reduce((a, b) => a + b.wordCount, 0),
    };
  });
}

/**
 * Selects a strictly UNIQUE, NEVER-PREVIOUSLY-SEEN paragraph with EXACTLY
 * `requestedLineCount` logical lines from the exclusive difficulty library.
 * Records its paragraph ID, paragraph hash, and every individual line hash
 * permanently in IndexedDB + localStorage unless `recordHistory: false`.
 * Never silently recycles old text on exhaustion!
 */
export function selectStrictParagraph(options: {
  difficulty: StrictLibraryDifficulty;
  lineCount: number;
  mode?: 'practice' | 'race' | 'private';
  seed?: number;
  recordHistory?: boolean;
}): ParagraphSelectionResult {
  const difficulty = options.difficulty;
  const lineCount = clampLineCount(options.lineCount);
  const library = getLibraryForDifficulty(difficulty);
  const rng = options.seed !== undefined ? createSeededRng(options.seed) : Math.random;
  const shouldRecord = options.recordHistory !== false;

  const { usedParagraphIds, usedParagraphHashes, usedLineHashes } =
    paragraphHistoryManager.getSets();

  const remainingUnusedLines = library.lines.filter((l) => !usedLineHashes.has(l.hash)).length;

  // 1. Prefer a pre-built DSA passage matching EXACT requested lineCount (1..10) that has NEVER been seen
  // First tier: strictly unseen passage AND zero overlapping line hashes
  const completelyFresh = library.paragraphs.filter((p) => {
    if (p.lineCount !== lineCount) return false;
    return checkCandidateUniqueness(
      p.id,
      p.lines,
      usedParagraphIds,
      usedParagraphHashes,
      usedLineHashes
    ).isUnique;
  });

  // Second tier: strictly unseen passage ID & content hash (unlocks all 220 unique passages per difficulty!)
  const unseenPassage =
    completelyFresh.length > 0
      ? completelyFresh
      : library.paragraphs.filter(
          (p) =>
            p.lineCount === lineCount &&
            !usedParagraphIds.has(p.id) &&
            !usedParagraphHashes.has(p.contentHash)
        );

  const remainingUnusedPassages = library.paragraphs.filter(
    (p) => p.lineCount === lineCount && !usedParagraphIds.has(p.id) && !usedParagraphHashes.has(p.contentHash)
  ).length;

  if (unseenPassage.length > 0) {
    const chosen = unseenPassage[Math.floor(rng() * unseenPassage.length)];
    if (shouldRecord) {
      paragraphHistoryManager.recordUsage({
        id: chosen.id,
        contentHash: chosen.contentHash,
        lineHashes: chosen.lineHashes,
        difficulty,
        lineCount: chosen.lineCount,
        category: chosen.category,
        mode: options.mode || 'practice',
      });
    }
    return {
      exhausted: false,
      id: chosen.id,
      difficulty,
      lineCount: chosen.lineCount,
      category: chosen.category,
      text: chosen.text,
      lines: chosen.lines,
      contentHash: chosen.contentHash,
      lineHashes: chosen.lineHashes,
      wordCount: chosen.wordCount,
      charCount: chosen.charCount,
      remainingUnusedLines: Math.max(0, remainingUnusedPassages - 1),
    };
  }

  // 2. If all prebuilt passages for this exact lineCount are exhausted, report exhaustion cleanly (no silent repeat!)
  const built = buildExactLineSelection(library, lineCount, usedLineHashes, rng);
  if (!built) {
    return {
      exhausted: true,
      difficulty,
      lineCount,
      remainingUnusedLines: 0,
      message: `All ${library.paragraphs.filter((p) => p.lineCount === lineCount).length} unique ${difficulty.toUpperCase()} ${lineCount}-line DSA passages have been completed. Reset content history to practise them again.`,
    };
  }

  const lines = built.lines.map((l) => l.text);
  const id = `${difficulty.slice(0, 3)}-dyn-${lineCount}l-${built.lines.map((l) => l.id).join('_')}`;
  const check = checkCandidateUniqueness(
    id,
    lines,
    usedParagraphIds,
    usedParagraphHashes,
    usedLineHashes
  );

  if (!check.isUnique) {
    return {
      exhausted: true,
      difficulty,
      lineCount,
      remainingUnusedLines,
      message: check.reason || 'Content exhaustion reached; no unique paragraph available.',
    };
  }

  const text = lines.join(' ');
  if (shouldRecord) {
    paragraphHistoryManager.recordUsage({
      id,
      contentHash: check.paragraphHash,
      lineHashes: check.lineHashes,
      difficulty,
      lineCount: lines.length,
      category: built.category,
      mode: options.mode || 'practice',
    });
  }

  return {
    exhausted: false,
    id,
    difficulty,
    lineCount: lines.length,
    category: built.category,
    text,
    lines,
    contentHash: check.paragraphHash,
    lineHashes: check.lineHashes,
    wordCount: text.split(/\s+/).length,
    charCount: text.length,
    remainingUnusedLines: Math.max(0, remainingUnusedLines - lines.length),
  };
}
