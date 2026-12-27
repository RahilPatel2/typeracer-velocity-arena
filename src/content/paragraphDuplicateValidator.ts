export function normalizeText(str: string): string {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deterministic 64-bit FNV-1a style hex hash on normalized text so changing
 * capitalization, spacing, or punctuation cannot bypass duplicate detection.
 */
export function hashText(str: string): string {
  const norm = normalizeText(str);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < norm.length; i++) {
    const ch = norm.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export interface DuplicateCheckResult {
  isUnique: boolean;
  paragraphHash: string;
  lineHashes: string[];
  reason?: string;
}

export function checkCandidateUniqueness(
  id: string,
  lines: string[],
  usedIds: Set<string>,
  usedParagraphHashes: Set<string>,
  usedLineHashes: Set<string>
): DuplicateCheckResult {
  const text = lines.join(' ');
  const paragraphHash = hashText(text);
  const lineHashes = lines.map((l) => hashText(l));

  if (usedIds.has(id)) {
    return { isUnique: false, paragraphHash, lineHashes, reason: `Paragraph ID "${id}" already used.` };
  }
  if (usedParagraphHashes.has(paragraphHash)) {
    return { isUnique: false, paragraphHash, lineHashes, reason: 'Paragraph hash already used.' };
  }
  for (const lh of lineHashes) {
    if (usedLineHashes.has(lh)) {
      return { isUnique: false, paragraphHash, lineHashes, reason: 'One or more individual lines already used.' };
    }
  }
  return { isUnique: true, paragraphHash, lineHashes };
}
