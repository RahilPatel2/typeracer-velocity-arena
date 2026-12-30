export interface PrivateStoryParagraph {
  id: string;
  category: string;
  difficulty: string;
  kind: string;
  text: string;
  lines: string[];
  lineCount: number;
}

/**
 * Requests an optional private personalized paragraph from the server.
 * Silently returns null for unauthorized users, unauthenticated sessions,
 * cooldown intervals, or network errors.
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
    const res = await fetch(`/api/private/story?${params.toString()}`, {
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
