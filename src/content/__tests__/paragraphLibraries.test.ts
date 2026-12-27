import { describe, expect, it } from 'vitest';
import { easyParagraphLibrary } from '../easyParagraphLibrary';
import { mediumParagraphLibrary } from '../mediumParagraphLibrary';
import { hardParagraphLibrary } from '../hardParagraphLibrary';

const libraries = [
  { name: 'easy', bundle: easyParagraphLibrary },
  { name: 'medium', bundle: mediumParagraphLibrary },
  { name: 'hard', bundle: hardParagraphLibrary },
];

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
});
