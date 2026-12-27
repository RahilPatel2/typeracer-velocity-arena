import { PARAGRAPH_CATEGORIES } from './paragraphCategories';
import { PARAGRAPH_LIBRARY, type ParagraphEntry } from './paragraphLibrary';

export interface ContentValidationReport {
  valid: boolean;
  totalEntries: number;
  totalLines: number;
  totalWords: number;
  categoriesCovered: number;
  missingCategories: string[];
  duplicateIds: string[];
  duplicateTexts: string[];
  punctuationIssues: string[];
  forbiddenSymbolIssues: string[];
}

const FORBIDDEN_TYPING_SYMBOLS = /[()\[\]{}<>*+=\\/_^~`|@#$%&;]|[^\x20-\x7E]/;

export function validateParagraphLibrary(entries: ParagraphEntry[] = PARAGRAPH_LIBRARY): ContentValidationReport {
  const seenIds = new Set<string>();
  const seenTexts = new Set<string>();
  const duplicateIds: string[] = [];
  const duplicateTexts: string[] = [];
  const punctuationIssues: string[] = [];
  const forbiddenSymbolIssues: string[] = [];
  const coveredCats = new Set<string>();

  let totalLines = 0;
  let totalWords = 0;

  for (const e of entries) {
    if (seenIds.has(e.id)) duplicateIds.push(e.id);
    seenIds.add(e.id);

    const norm = e.text.trim();
    if (seenTexts.has(norm)) duplicateTexts.push(e.id);
    seenTexts.add(norm);

    if (!/[.!?]$/.test(norm)) punctuationIssues.push(e.id);
    if (FORBIDDEN_TYPING_SYMBOLS.test(norm)) forbiddenSymbolIssues.push(e.id);
    coveredCats.add(e.category);
    totalLines += e.estimatedLines;
    totalWords += e.wordCount;
  }

  const missingCategories = PARAGRAPH_CATEGORIES
    .map((c) => c.id)
    .filter((id) => !coveredCats.has(id));

  return {
    valid:
      totalLines >= 200 &&
      missingCategories.length === 0 &&
      duplicateIds.length === 0 &&
      duplicateTexts.length === 0 &&
      punctuationIssues.length === 0 &&
      forbiddenSymbolIssues.length === 0,
    totalEntries: entries.length,
    totalLines,
    totalWords,
    categoriesCovered: coveredCats.size,
    missingCategories,
    duplicateIds,
    duplicateTexts,
    punctuationIssues,
    forbiddenSymbolIssues,
  };
}
