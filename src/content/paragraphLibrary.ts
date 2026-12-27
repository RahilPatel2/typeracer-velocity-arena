import poolData from '../data/dsaParagraphPool.json';
import type { ParagraphCategoryId } from './paragraphCategories';

export type ParagraphDifficulty = 'easy' | 'medium' | 'hard';
export type ContentKind = 'paragraph' | 'quote';
export type ContentTypeFilter = 'mixed' | 'paragraph' | 'quote';

export interface ParagraphEntry {
  id: string;
  category: ParagraphCategoryId;
  difficulty: ParagraphDifficulty;
  kind: ContentKind;
  text: string;
  author?: string;
  wordCount: number;
  estimatedLines: number;
}

export const PARAGRAPH_LIBRARY: ParagraphEntry[] = poolData as ParagraphEntry[];

export const PARAGRAPH_ONLY: ParagraphEntry[] = PARAGRAPH_LIBRARY.filter(
  (e) => e.kind === 'paragraph'
);

export const QUOTES_ONLY: ParagraphEntry[] = PARAGRAPH_LIBRARY.filter(
  (e) => e.kind === 'quote'
);

export function getLibrarySummary() {
  const categories = new Set(PARAGRAPH_LIBRARY.map((e) => e.category));
  const totalLines = PARAGRAPH_LIBRARY.reduce((acc, e) => acc + e.estimatedLines, 0);
  const totalWords = PARAGRAPH_LIBRARY.reduce((acc, e) => acc + e.wordCount, 0);
  return {
    totalEntries: PARAGRAPH_LIBRARY.length,
    paragraphCount: PARAGRAPH_ONLY.length,
    quoteCount: QUOTES_ONLY.length,
    categoryCount: categories.size,
    totalLines,
    totalWords,
  };
}
