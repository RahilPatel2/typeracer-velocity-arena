import type { DifficultyLibraryBundle, LibraryLineEntry } from './easyParagraphLibrary';

export const SUPPORTED_LINE_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export function clampLineCount(lines: number): number {
  return Math.max(1, Math.min(10, Math.round(lines || 4)));
}

/**
 * Selects EXACTLY `targetLines` strictly unused individual lines from the
 * same topic inside `library` (never returns 3 lines when 2 were requested!).
 * Falls back across unused topics inside the SAME difficulty library ONLY if
 * no single topic holds `targetLines` remaining unused lines.
 */
export function buildExactLineSelection(
  library: DifficultyLibraryBundle,
  targetLines: number,
  usedLineHashes: Set<string>,
  rng: () => number = Math.random
): { lines: LibraryLineEntry[]; category: string } | null {
  const exactCount = clampLineCount(targetLines);
  const unused = library.lines.filter((l) => !usedLineHashes.has(l.hash));

  if (unused.length < exactCount) {
    return null; // Exhausted — never silently recycle old lines!
  }

  // Group unused lines by topic to keep paragraphs cohesive & natural
  const byTopic: Record<string, LibraryLineEntry[]> = {};
  for (const line of unused) {
    if (!byTopic[line.category]) byTopic[line.category] = [];
    byTopic[line.category].push(line);
  }

  const eligibleTopics = Object.keys(byTopic).filter(
    (t) => byTopic[t].length >= exactCount
  );

  if (eligibleTopics.length > 0) {
    const chosenTopic = eligibleTopics[Math.floor(rng() * eligibleTopics.length)];
    const pool = [...byTopic[chosenTopic]];
    const picked: LibraryLineEntry[] = [];
    for (let i = 0; i < exactCount; i++) {
      const idx = Math.floor(rng() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    return { lines: picked, category: chosenTopic };
  }

  // Fallback: combine remaining unused lines from the SAME difficulty library
  const pool = [...unused];
  const picked: LibraryLineEntry[] = [];
  for (let i = 0; i < exactCount; i++) {
    const idx = Math.floor(rng() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return { lines: picked, category: picked[0].category };
}
