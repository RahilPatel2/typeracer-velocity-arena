import { apiUrl } from './api';

export interface PrivateStoryParagraph {
  id: string;
  category: string;
  difficulty: string;
  kind: string;
  text: string;
  lines: string[];
  lineCount: number;
}

export interface PrivateStoryCompletionResult {
  ok: boolean;
  completedCount: number;
  requiredCompletions: number;
  sequenceComplete: boolean;
}

/**
 * Requests the authorized personalized paragraph from the server.
 * Silently returns null for unauthorized users, unauthenticated sessions,
 * after the 3-completion practice sequence finishes, or on network errors.
 * No private text or credentials are ever stored in frontend code.
 */
export async function fetchPrivateStoryParagraph(
  lines: number,
  mode: 'practice' | 'race'
): Promise<PrivateStoryParagraph | null> {
  try {
    const params = new URLSearchParams({
      lines: String(Math.max(1, Math.min(10, Math.round(lines || 4)))),
      mode,
    });
    const res = await fetch(apiUrl(`/api/private/story?${params.toString()}`), {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.available || !data?.entry?.text) return null;
    return data.entry as PrivateStoryParagraph;
  } catch {
    return null;
  }
}

/**
 * Reports genuine passage completion so the server advances the 3-consecutive-passage
 * practice sequence atomically. Browser refreshes and incomplete attempts never call this.
 */
export async function markPrivateStoryCompleted(
  id: string
): Promise<PrivateStoryCompletionResult | null> {
  try {
    const res = await fetch(apiUrl('/api/private/story/complete'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      cache: 'no-store',
      body: JSON.stringify({ id }),
    });
    if (!res.ok) return null;
    return (await res.json()) as PrivateStoryCompletionResult;
  } catch {
    return null;
  }
}
