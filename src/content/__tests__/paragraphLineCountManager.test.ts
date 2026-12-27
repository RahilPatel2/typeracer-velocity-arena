import { describe, expect, it } from 'vitest';
import {
  SUPPORTED_LINE_COUNTS,
  buildExactLineSelection,
  clampLineCount,
} from '../paragraphLineCountManager';
import type { DifficultyLibraryBundle } from '../easyParagraphLibrary';
import { createSeededRng } from '../../engine/raceCore';

const mockLibrary: DifficultyLibraryBundle = {
  difficulty: 'easy',
  lines: [
    { id: '1', difficulty: 'easy', category: 'arrays', text: 'Line one.', hash: 'h1', wordCount: 2, charCount: 9 },
    { id: '2', difficulty: 'easy', category: 'arrays', text: 'Line two.', hash: 'h2', wordCount: 2, charCount: 9 },
    { id: '3', difficulty: 'easy', category: 'trees', text: 'Line three.', hash: 'h3', wordCount: 2, charCount: 11 },
    { id: '4', difficulty: 'easy', category: 'trees', text: 'Line four.', hash: 'h4', wordCount: 2, charCount: 10 },
  ],
  paragraphs: [],
};

describe('paragraphLineCountManager', () => {
  it('supports line counts 1..10 and clamps out-of-range inputs', () => {
    expect(SUPPORTED_LINE_COUNTS).toHaveLength(10);
    expect(clampLineCount(0)).toBe(4);
    expect(clampLineCount(-5)).toBe(1);
    expect(clampLineCount(25)).toBe(10);
    expect(clampLineCount(4.6)).toBe(5);
  });

  it('selects exact unused line counts and returns null when exhausted', () => {
    const result = buildExactLineSelection(mockLibrary, 2, new Set(), createSeededRng(10));
    expect(result).not.toBeNull();
    expect(result?.lines).toHaveLength(2);

    const exhausted = buildExactLineSelection(
      mockLibrary,
      2,
      new Set(['h1', 'h2', 'h3']),
      createSeededRng(10)
    );
    expect(exhausted).toBeNull();
  });
});
