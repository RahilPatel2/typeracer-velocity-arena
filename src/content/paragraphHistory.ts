import { getScopedKey } from '../utils/storageScope';

const HISTORY_KEY_BASE = 'typeracer_dsa_paragraph_history_v3';
const DEFAULT_WINDOW = 22;
const CATEGORY_WINDOW = 4;

interface StoredHistory {
  ids: string[];
  categories: string[];
}

function readStored(): StoredHistory {
  const key = getScopedKey(HISTORY_KEY_BASE);
  if (!key || typeof window === 'undefined' || !window.localStorage) {
    return { ids: [], categories: [] };
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { ids: [], categories: [] };
    const parsed = JSON.parse(raw) as Partial<StoredHistory>;
    return {
      ids: Array.isArray(parsed.ids) ? parsed.ids : [],
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
    };
  } catch {
    return { ids: [], categories: [] };
  }
}

function writeStored(data: StoredHistory) {
  const key = getScopedKey(HISTORY_KEY_BASE);
  if (!key || typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues
  }
}

export const paragraphHistory = {
  getRecentIds(windowSize = DEFAULT_WINDOW): string[] {
    return readStored().ids.slice(0, windowSize);
  },

  getRecentCategories(windowSize = CATEGORY_WINDOW): string[] {
    return readStored().categories.slice(0, windowSize);
  },

  record(ids: string[], category: string) {
    const curr = readStored();
    const nextIds = [...ids, ...curr.ids.filter((id) => !ids.includes(id))].slice(0, 40);
    const nextCats = [category, ...curr.categories.filter((c) => c !== category)].slice(0, 12);
    writeStored({ ids: nextIds, categories: nextCats });
  },

  clear() {
    writeStored({ ids: [], categories: [] });
  },
};
