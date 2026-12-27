import { describe, expect, it } from 'vitest';
import {
  checkCandidateUniqueness,
  hashText,
  normalizeText,
} from '../paragraphDuplicateValidator';

describe('paragraphDuplicateValidator', () => {
  it('normalizes casing, punctuation, and extra whitespace identically', () => {
    expect(normalizeText('Hello,   WORLD!!')).toBe('hello world');
    expect(hashText('Hello,   WORLD!!')).toBe(hashText('hello world'));
  });

  it('rejects duplicate ids, duplicate paragraph hashes, and duplicate line hashes', () => {
    const lines = ['Binary search cuts a sorted array in half.', 'Graphs model pairwise relationships.'];
    const pHash = hashText(lines.join(' '));
    const lHash = hashText(lines[0]);

    expect(
      checkCandidateUniqueness('ok', lines, new Set(), new Set(), new Set()).isUnique
    ).toBe(true);

    expect(
      checkCandidateUniqueness('dup', lines, new Set(['dup']), new Set(), new Set()).isUnique
    ).toBe(false);

    expect(
      checkCandidateUniqueness('ok', lines, new Set(), new Set([pHash]), new Set()).isUnique
    ).toBe(false);

    expect(
      checkCandidateUniqueness('ok', lines, new Set(), new Set(), new Set([lHash])).isUnique
    ).toBe(false);
  });
});
