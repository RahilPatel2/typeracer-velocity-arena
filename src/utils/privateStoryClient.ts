export interface PrivateStoryParagraph {
  id: string;
  category: string;
  difficulty: string;
  kind: string;
  text: string;
  lines: string[];
  lineCount: number;
}

export interface PrivateStoryStatus {
  available: boolean;
  id: string;
  label: string;
  seenCount: number;
}

/**
 * Checks whether the current authenticated session is authorized for a private
 * featured passage. Silently returns null for unauthorized/unauthenticated users.
 */
export async function checkPrivateStoryAvailable(): Promise<PrivateStoryStatus | null> {
  try {
    const res = await fetch('/api/private/story/status', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.available) return null;
    return data as PrivateStoryStatus;
  } catch {
    return null;
  }
}

/**
 * Requests an optional private personalized paragraph from the server.
 * Silently returns null for unauthorized users, unauthenticated sessions,
 * cooldown intervals, or network errors.
 * No private text or credentials are ever stored in frontend code.
 */
export async function fetchPrivateStoryParagraph(
  lines: number,
  mode: 'practice' | 'race',
  options?: { select?: boolean }
): Promise<PrivateStoryParagraph | null> {
  try {
    const params = new URLSearchParams({
      lines: String(Math.max(1, Math.min(10, Math.round(lines || 4)))),
      mode,
    });
    if (options?.select) {
      params.set('select', '1');
    }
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
