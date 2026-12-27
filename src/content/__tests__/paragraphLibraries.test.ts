import { describe, expect, it } from 'vitest';
import { easyParagraphLibrary } from '../easyParagraphLibrary';
import { mediumParagraphLibrary } from '../mediumParagraphLibrary';
import { hardParagraphLibrary } from '../hardParagraphLibrary';
import dsaParagraphPool from '../../data/dsaParagraphPool.json';

const libraries = [
  { name: 'easy', bundle: easyParagraphLibrary },
  { name: 'medium', bundle: mediumParagraphLibrary },
  { name: 'hard', bundle: hardParagraphLibrary },
];

const FORBIDDEN_SYMBOL_RE = /[()\[\]{}<>*+=\\/_^~`|@#$%&;]|[^\x20-\x7E]/;

describe('DSA paragraph libraries', () => {
  it('contain valid unique IDs, content hashes, and matching line counts across all tiers', () => {
    for (const { name, bundle } of libraries) {
      expect(bundle.difficulty).toBe(name);
      expect(bundle.paragraphs.length).toBeGreaterThan(0);
      expect(bundle.lines.length).toBeGreaterThan(0);

      const ids = new Set<string>();
      const hashes = new Set<string>();
      for (const p of bundle.paragraphs) {
        expect(ids.has(p.id)).toBe(false);
        expect(hashes.has(p.contentHash)).toBe(false);
        ids.add(p.id);
        hashes.add(p.contentHash);
        expect(p.lines.length).toBe(p.lineCount);
        expect(p.text.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('contain no brackets, mathematical notation symbols, or non-ASCII characters', () => {
    for (const { name, bundle } of libraries) {
      for (const line of bundle.lines) {
        expect(line.text, `${name} line ${line.id}`).not.toMatch(FORBIDDEN_SYMBOL_RE);
      }
      for (const p of bundle.paragraphs) {
        expect(p.text, `${name} paragraph ${p.id}`).not.toMatch(FORBIDDEN_SYMBOL_RE);
      }
    }
    for (const entry of dsaParagraphPool) {
      expect(entry.text, `pool entry ${entry.id}`).not.toMatch(FORBIDDEN_SYMBOL_RE);
    }
  });
});
