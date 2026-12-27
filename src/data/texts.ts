import textPool from './textPool.json';
import wordLengths from './wordLengths.json';
import {
  selectParagraph,
  type ParagraphSelectionOptions,
} from '../content/paragraphRandomizer';
import {
  selectStrictParagraph,
  type ParagraphSelectionResult,
} from '../content/paragraphContentSelector';
import type { ContentTypeFilter, ParagraphDifficulty } from '../content/paragraphLibrary';
import type { ParagraphCategoryId } from '../content/paragraphCategories';
import type { ParagraphLineCount, TextLength, TextMode, WordLengthOption } from '../types';

const uniqueWords = Array.from(new Set(textPool.words));

const WORD_POOLS: Record<3 | 4 | 5 | 6 | 7, string[]> = {
  3: wordLengths['3'],
  4: wordLengths['4'],
  5: wordLengths['5'],
  6: wordLengths['6'],
  7: wordLengths['7'],
};

const ALL_LENGTH_WORDS: string[] = [
  ...WORD_POOLS[3],
  ...WORD_POOLS[4],
  ...WORD_POOLS[5],
  ...WORD_POOLS[6],
  ...WORD_POOLS[7],
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function getWordPool(length: WordLengthOption): string[] {
  if (length === 'all') return ALL_LENGTH_WORDS;
  return WORD_POOLS[length] || ALL_LENGTH_WORDS;
}

export function generateWordSequence(length: WordLengthOption, count = 350): string[] {
  const pool = getWordPool(length);
  const seq: string[] = [];
  let prev = '';
  for (let i = 0; i < count; i++) {
    let next = pickRandom(pool);
    let safety = 0;
    while (next === prev && safety < 6) {
      next = pickRandom(pool);
      safety++;
    }
    seq.push(next);
    prev = next;
  }
  return seq;
}

export function generateWordsText(wordCount: number): string {
  const result: string[] = [];
  let prev = '';
  for (let i = 0; i < wordCount; i++) {
    let next = pickRandom(uniqueWords);
    let safety = 0;
    while (next === prev && safety < 5) {
      next = pickRandom(uniqueWords);
      safety++;
    }
    result.push(next);
    prev = next;
  }
  return result.join(' ');
}

export function generateParagraphByLines(
  lines: ParagraphLineCount,
  opts?: Omit<ParagraphSelectionOptions, 'targetLines'>
): string {
  const rawDiff = opts?.difficulty ?? 'all';
  const targetDiff: 'easy' | 'medium' | 'hard' =
    rawDiff === 'easy' || rawDiff === 'medium' || rawDiff === 'hard'
      ? rawDiff
      : pickRandom(['easy', 'medium', 'hard']);
  const strict = selectStrictParagraph({
    difficulty: targetDiff,
    lineCount: lines,
    mode: 'race',
    seed: opts?.seed,
    recordHistory: opts?.avoidRecent !== false,
  });
  if (!strict.exhausted) return strict.text;
  return selectParagraph({
    targetLines: lines,
    difficulty: rawDiff,
    contentType: 'paragraph',
    category: opts?.category ?? 'all',
    seed: opts?.seed,
    avoidRecent: opts?.avoidRecent,
  }).text;
}

export function generateParagraphEntry(
  lines: ParagraphLineCount,
  difficulty: ParagraphDifficulty | 'all' = 'all',
  _contentType: ContentTypeFilter = 'mixed',
  _category: ParagraphCategoryId | 'all' = 'all',
  mode: 'practice' | 'race' | 'private' = 'practice'
): {
  id: string;
  category: string;
  difficulty: string;
  kind: string;
  text: string;
  lines?: string[];
  exhausted?: boolean;
  message?: string;
  remainingUnusedLines?: number;
} {
  const targetDiff: 'easy' | 'medium' | 'hard' =
    difficulty === 'easy' || difficulty === 'medium' || difficulty === 'hard'
      ? difficulty
      : pickRandom(['easy', 'medium', 'hard']);
  const strict: ParagraphSelectionResult = selectStrictParagraph({
    difficulty: targetDiff,
    lineCount: lines,
    mode,
  });
  if (strict.exhausted) {
    return {
      id: 'exhausted',
      category: 'exhausted',
      difficulty: targetDiff,
      kind: 'paragraph',
      text: '',
      exhausted: true,
      message: strict.message,
      remainingUnusedLines: strict.remainingUnusedLines,
    };
  }
  return {
    id: strict.id,
    category: strict.category,
    difficulty: strict.difficulty,
    kind: 'paragraph',
    text: strict.text,
    lines: strict.lines,
    exhausted: false,
    remainingUnusedLines: strict.remainingUnusedLines,
  };
}

export function generateRaceText(
  mode: TextMode,
  length: TextLength,
  paragraphLines?: ParagraphLineCount,
  difficulty: ParagraphDifficulty | 'all' = 'all',
  _contentType: ContentTypeFilter = 'mixed'
): string {
  if (mode === 'words') {
    const counts: Record<TextLength, number> = {
      short: 24,
      medium: 40,
      long: 62,
    };
    return generateWordsText(counts[length]);
  }
  const lines: ParagraphLineCount =
    paragraphLines ?? (length === 'short' ? 3 : length === 'long' ? 8 : 5);
  const targetDiff: 'easy' | 'medium' | 'hard' =
    difficulty === 'easy' || difficulty === 'medium' || difficulty === 'hard'
      ? difficulty
      : pickRandom(['easy', 'medium', 'hard']);
  const strict = selectStrictParagraph({
    difficulty: targetDiff,
    lineCount: lines,
    mode: 'race',
  });
  if (!strict.exhausted) return strict.text;
  return selectParagraph({
    targetLines: lines,
    difficulty,
    contentType: 'paragraph',
  }).text;
}

export function generateTestText(
  mode: TextMode,
  durationSec: number,
  paragraphLines?: ParagraphLineCount,
  difficulty: ParagraphDifficulty | 'all' = 'all',
  _contentType: ContentTypeFilter = 'mixed'
): string {
  if (mode === 'words') {
    const estimated = Math.max(55, Math.ceil(durationSec * 3.5));
    return generateWordsText(estimated);
  }
  const lines: ParagraphLineCount = paragraphLines ?? 4;
  return generateParagraphByLines(lines, { difficulty });
}

export function getSingleWordTargetCount(durationSec: number): number {
  return Math.max(12, Math.round(durationSec * 0.72));
}
