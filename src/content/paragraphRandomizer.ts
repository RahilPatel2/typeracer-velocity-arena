import { PARAGRAPH_LIBRARY, type ContentTypeFilter, type ParagraphDifficulty, type ParagraphEntry } from './paragraphLibrary';
import type { ParagraphCategoryId } from './paragraphCategories';
import { paragraphHistory } from './paragraphHistory';
import { createSeededRng } from '../engine/raceCore';

export interface ParagraphSelectionOptions {
  targetLines?: number; // 2..10 visual lines (~68 chars per line)
  difficulty?: ParagraphDifficulty | 'all';
  contentType?: ContentTypeFilter;
  category?: ParagraphCategoryId | 'all';
  seed?: number;
  avoidRecent?: boolean;
}

export interface SelectedParagraphResult {
  id: string;
  ids: string[];
  category: ParagraphCategoryId;
  difficulty: ParagraphDifficulty;
  kind: 'paragraph' | 'quote' | 'mixed';
  text: string;
  author?: string;
  wordCount: number;
  estimatedLines: number;
}

function splitSentences(text: string): string[] {
  const parts = text.match(/[^.!?]+[.!?]+(?:\s+|$)/g);
  if (!parts) return [text.trim()];
  return parts.map((s) => s.trim()).filter(Boolean);
}

function filterPool(opts: ParagraphSelectionOptions): ParagraphEntry[] {
  let pool = PARAGRAPH_LIBRARY;

  if (opts.contentType === 'paragraph') {
    pool = pool.filter((e) => e.kind === 'paragraph');
  } else if (opts.contentType === 'quote') {
    pool = pool.filter((e) => e.kind === 'quote');
  }

  if (opts.category && opts.category !== 'all') {
    const byCat = pool.filter((e) => e.category === opts.category);
    if (byCat.length > 0) pool = byCat;
  }

  if (opts.difficulty && opts.difficulty !== 'all') {
    const byDiff = pool.filter((e) => e.difficulty === opts.difficulty);
    if (byDiff.length > 0) pool = byDiff;
  }

  return pool.length > 0 ? pool : PARAGRAPH_LIBRARY;
}

function pickWeightedEntry(
  pool: ParagraphEntry[],
  rng: () => number,
  recentIds: Set<string>,
  recentCats: Set<string>,
  excludeIds: Set<string>
): ParagraphEntry {
  const fresh = pool.filter((e) => !excludeIds.has(e.id) && !recentIds.has(e.id));
  const candidates =
    fresh.length > 0
      ? fresh
      : pool.filter((e) => !excludeIds.has(e.id));
  const finalList = candidates.length > 0 ? candidates : pool;

  // Slightly prefer categories not seen in the last few sessions
  const nonRecentCat = finalList.filter((e) => !recentCats.has(e.category));
  const source = nonRecentCat.length > 0 && rng() < 0.82 ? nonRecentCat : finalList;

  return source[Math.floor(rng() * source.length)];
}

/**
 * Intelligent randomized passage selector:
 * - Zero immediate repeats via persistent paragraphHistory
 * - Avoids overusing the same category across consecutive sessions
 * - Preserves whole sentences (never cuts mid-word!)
 * - Combines compatible same-category passages cleanly for longer (6–10 line) tests
 */
export function selectParagraph(opts: ParagraphSelectionOptions = {}): SelectedParagraphResult {
  const targetLines = Math.max(1, Math.min(10, Math.round(opts.targetLines ?? 4)));
  const targetChars = targetLines * 68;
  const rng = opts.seed !== undefined ? createSeededRng(opts.seed) : Math.random;
  const avoidRecent = opts.avoidRecent !== false && opts.seed === undefined;

  const recentIds = new Set(avoidRecent ? paragraphHistory.getRecentIds() : []);
  const recentCats = new Set(avoidRecent ? paragraphHistory.getRecentCategories() : []);
  const pool = filterPool(opts);

  // Quotes mode: clean single quote (or stitched quotes if player explicitly chose long lines)
  if (opts.contentType === 'quote') {
    const usedIds = new Set<string>();
    const first = pickWeightedEntry(pool, rng, recentIds, recentCats, usedIds);
    usedIds.add(first.id);

    if (targetLines <= 2) {
      const formatted = first.author ? `${first.text} — ${first.author}` : first.text;
      if (avoidRecent) paragraphHistory.record([first.id], first.category);
      return {
        id: first.id,
        ids: [first.id],
        category: first.category,
        difficulty: first.difficulty,
        kind: 'quote',
        text: formatted,
        author: first.author,
        wordCount: formatted.split(/\s+/).length,
        estimatedLines: Math.max(1, Math.ceil(formatted.length / 68)),
      };
    }

    const parts: string[] = [first.text];
    const ids: string[] = [first.id];
    let len = first.text.length;
    let safety = 0;
    while (len < targetChars - 35 && safety < 10) {
      safety++;
      const next = pickWeightedEntry(pool, rng, recentIds, recentCats, usedIds);
      usedIds.add(next.id);
      parts.push(next.text);
      ids.push(next.id);
      len += next.text.length + 1;
    }
    const text = parts.join(' ');
    if (avoidRecent) paragraphHistory.record(ids, 'fundamentals');
    return {
      id: ids.join('+'),
      ids,
      category: 'fundamentals',
      difficulty: first.difficulty,
      kind: 'quote',
      text,
      wordCount: text.split(/\s+/).length,
      estimatedLines: Math.max(1, Math.ceil(text.length / 68)),
    };
  }

  // Standard Paragraph / Mixed mode
  const usedIds = new Set<string>();
  const primary = pickWeightedEntry(pool, rng, recentIds, recentCats, usedIds);
  usedIds.add(primary.id);

  // If the primary passage is longer than needed for 2–3 lines, trim gracefully at whole sentence boundaries
  if (primary.text.length > targetChars + 55) {
    const sentences = splitSentences(primary.text);
    const chosen: string[] = [];
    let total = 0;
    for (const s of sentences) {
      if (chosen.length === 0 || total + s.length <= targetChars + 28) {
        chosen.push(s);
        total += s.length + 1;
      } else {
        break;
      }
    }
    const text = chosen.join(' ');
    if (avoidRecent) paragraphHistory.record([primary.id], primary.category);
    return {
      id: primary.id,
      ids: [primary.id],
      category: primary.category,
      difficulty: primary.difficulty,
      kind: primary.kind,
      text,
      wordCount: text.split(/\s+/).length,
      estimatedLines: Math.max(1, Math.ceil(text.length / 68)),
    };
  }

  // Combine compatible same-category passages first (falls back to matching pool) when more lines are needed
  const chosenIds: string[] = [primary.id];
  const segments: string[] = [primary.text];
  let totalLen = primary.text.length;
  let safety = 0;

  while (totalLen < targetChars - 36 && safety < 6) {
    safety++;
    const sameCat = pool.filter((e) => e.category === primary.category && !usedIds.has(e.id));
    const nextPool = sameCat.length > 0 ? sameCat : pool;
    const next = pickWeightedEntry(nextPool, rng, recentIds, recentCats, usedIds);
    usedIds.add(next.id);

    const remaining = targetChars - totalLen;
    if (next.text.length > remaining + 60) {
      // Append complete sentences from next passage to land accurately near targetLines
      const sents = splitSentences(next.text);
      let addedAny = false;
      for (const s of sents) {
        if (!addedAny || totalLen + s.length <= targetChars + 32) {
          segments.push(s);
          totalLen += s.length + 1;
          addedAny = true;
        } else {
          break;
        }
      }
      chosenIds.push(next.id);
      break;
    } else {
      segments.push(next.text);
      chosenIds.push(next.id);
      totalLen += next.text.length + 1;
    }
  }

  const combinedText = segments.join(' ');
  if (avoidRecent) paragraphHistory.record(chosenIds, primary.category);

  return {
    id: chosenIds.join('+'),
    ids: chosenIds,
    category: primary.category,
    difficulty: primary.difficulty,
    kind: chosenIds.length > 1 ? 'mixed' : primary.kind,
    text: combinedText,
    wordCount: combinedText.split(/\s+/).length,
    estimatedLines: Math.max(1, Math.ceil(combinedText.length / 68)),
  };
}
