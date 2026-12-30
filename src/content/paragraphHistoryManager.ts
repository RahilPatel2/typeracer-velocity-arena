import { getActiveStorageUser, getScopedKey } from '../utils/storageScope';

export type StrictLibraryDifficulty = 'easy' | 'medium' | 'hard';

export interface CompetitionHistoryEntry {
  id: string;
  contentHash: string;
  difficulty: StrictLibraryDifficulty;
  lineCount: number;
  category: string;
  mode: 'practice' | 'race' | 'private';
  timestamp: number;
}

export interface PersistedContentHistory {
  usedParagraphIds: string[];
  usedParagraphHashes: string[];
  usedLineHashes: string[];
  byDifficulty: Record<StrictLibraryDifficulty, { paragraphs: number; lines: number }>;
  competitionHistory: CompetitionHistoryEntry[];
}

// Versioned base key & DB name (never reads legacy shared un-scoped v2 data)
const STORAGE_KEY_BASE = 'typeracer_strict_dsa_history_v3';
const IDB_NAME = 'typeracer_dsa_content_db_v3';
const IDB_STORE = 'history';

function emptyHistory(): PersistedContentHistory {
  return {
    usedParagraphIds: [],
    usedParagraphHashes: [],
    usedLineHashes: [],
    byDifficulty: {
      easy: { paragraphs: 0, lines: 0 },
      medium: { paragraphs: 0, lines: 0 },
      hard: { paragraphs: 0, lines: 0 },
    },
    competitionHistory: [],
  };
}

let memoryState: PersistedContentHistory | null = null;
let memoryUserId: string | null = null;

function readLocalFallback(): PersistedContentHistory {
  const key = getScopedKey(STORAGE_KEY_BASE);
  if (!key || typeof window === 'undefined' || !window.localStorage) return emptyHistory();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return emptyHistory();
    const parsed = JSON.parse(raw) as Partial<PersistedContentHistory>;
    return {
      usedParagraphIds: Array.isArray(parsed.usedParagraphIds) ? parsed.usedParagraphIds : [],
      usedParagraphHashes: Array.isArray(parsed.usedParagraphHashes) ? parsed.usedParagraphHashes : [],
      usedLineHashes: Array.isArray(parsed.usedLineHashes) ? parsed.usedLineHashes : [],
      byDifficulty: parsed.byDifficulty || emptyHistory().byDifficulty,
      competitionHistory: Array.isArray(parsed.competitionHistory) ? parsed.competitionHistory : [],
    };
  } catch {
    return emptyHistory();
  }
}

function writeLocalFallback(state: PersistedContentHistory) {
  const key = getScopedKey(STORAGE_KEY_BASE);
  if (!key || typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function getScopedIdbKey(): string | null {
  const uid = getActiveStorageUser();
  return uid ? `user_${uid}` : null;
}

function writeIndexedDB(state: PersistedContentHistory) {
  const idbKey = getScopedIdbKey();
  if (!idbKey || typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => {
      try {
        const db = req.result;
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(state, idbKey);
      } catch {
        // Ignore IDB write failures
      }
    };
  } catch {
    // Ignore IDB unavailability
  }
}

function hydrateActiveUserFromIdb() {
  const expectedUid = getActiveStorageUser();
  const idbKey = getScopedIdbKey();
  if (!expectedUid || !idbKey || typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => {
      try {
        const db = req.result;
        const tx = db.transaction(IDB_STORE, 'readonly');
        const getReq = tx.objectStore(IDB_STORE).get(idbKey);
        getReq.onsuccess = () => {
          // Abort if user switched accounts before async IDB read finished
          if (getActiveStorageUser() !== expectedUid) return;
          const val = getReq.result as PersistedContentHistory | undefined;
          if (val && Array.isArray(val.usedLineHashes)) {
            const curr = getState();
            memoryState = {
              usedParagraphIds: Array.from(new Set([...val.usedParagraphIds, ...curr.usedParagraphIds])),
              usedParagraphHashes: Array.from(new Set([...val.usedParagraphHashes, ...curr.usedParagraphHashes])),
              usedLineHashes: Array.from(new Set([...val.usedLineHashes, ...curr.usedLineHashes])),
              byDifficulty: {
                easy: {
                  paragraphs: Math.max(val.byDifficulty?.easy?.paragraphs || 0, curr.byDifficulty.easy.paragraphs),
                  lines: Math.max(val.byDifficulty?.easy?.lines || 0, curr.byDifficulty.easy.lines),
                },
                medium: {
                  paragraphs: Math.max(val.byDifficulty?.medium?.paragraphs || 0, curr.byDifficulty.medium.paragraphs),
                  lines: Math.max(val.byDifficulty?.medium?.lines || 0, curr.byDifficulty.medium.lines),
                },
                hard: {
                  paragraphs: Math.max(val.byDifficulty?.hard?.paragraphs || 0, curr.byDifficulty.hard.paragraphs),
                  lines: Math.max(val.byDifficulty?.hard?.lines || 0, curr.byDifficulty.hard.lines),
                },
              },
              competitionHistory:
                curr.competitionHistory.length >= (val.competitionHistory?.length || 0)
                  ? curr.competitionHistory
                  : val.competitionHistory,
            };
            writeLocalFallback(memoryState);
          }
        };
      } catch {
        // Ignore
      }
    };
  } catch {
    // Ignore
  }
}

function getState(): PersistedContentHistory {
  const uid = getActiveStorageUser();
  if (!uid) {
    memoryState = null;
    memoryUserId = null;
    return emptyHistory();
  }
  if (!memoryState || memoryUserId !== uid) {
    memoryUserId = uid;
    memoryState = readLocalFallback();
  }
  return memoryState;
}

export const paragraphHistoryManager = {
  /** Resets in-memory history cache on login/logout and hydrates only the new user's IDB slot. */
  switchUser() {
    memoryState = null;
    memoryUserId = getActiveStorageUser();
    if (memoryUserId) {
      memoryState = readLocalFallback();
      hydrateActiveUserFromIdb();
    }
  },

  getSets() {
    const s = getState();
    return {
      usedParagraphIds: new Set(s.usedParagraphIds),
      usedParagraphHashes: new Set(s.usedParagraphHashes),
      usedLineHashes: new Set(s.usedLineHashes),
    };
  },

  recordUsage(entry: {
    id: string;
    contentHash: string;
    lineHashes: string[];
    difficulty: StrictLibraryDifficulty;
    lineCount: number;
    category: string;
    mode: 'practice' | 'race' | 'private';
  }) {
    if (!getActiveStorageUser()) return;
    const s = getState();
    if (!s.usedParagraphIds.includes(entry.id)) {
      s.usedParagraphIds.push(entry.id);
    }
    if (!s.usedParagraphHashes.includes(entry.contentHash)) {
      s.usedParagraphHashes.push(entry.contentHash);
    }
    const lineSet = new Set(s.usedLineHashes);
    let newLines = 0;
    for (const lh of entry.lineHashes) {
      if (!lineSet.has(lh)) {
        lineSet.add(lh);
        s.usedLineHashes.push(lh);
        newLines++;
      }
    }
    s.byDifficulty[entry.difficulty].paragraphs += 1;
    s.byDifficulty[entry.difficulty].lines += newLines;
    s.competitionHistory = [
      {
        id: entry.id,
        contentHash: entry.contentHash,
        difficulty: entry.difficulty,
        lineCount: entry.lineCount,
        category: entry.category,
        mode: entry.mode,
        timestamp: Date.now(),
      },
      ...s.competitionHistory,
    ].slice(0, 300);

    memoryState = s;
    writeLocalFallback(s);
    writeIndexedDB(s);
  },

  getStats() {
    const s = getState();
    return {
      usedParagraphs: s.usedParagraphIds.length,
      usedLines: s.usedLineHashes.length,
      byDifficulty: s.byDifficulty,
      recentCompetitions: s.competitionHistory.slice(0, 20),
    };
  },

  resetAll() {
    if (!getActiveStorageUser()) {
      memoryState = emptyHistory();
      return;
    }
    memoryState = emptyHistory();
    writeLocalFallback(memoryState);
    writeIndexedDB(memoryState);
  },
};
