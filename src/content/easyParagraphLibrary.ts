import easyData from '../data/libraries/easyDsaLibrary.json';
import type { StrictLibraryDifficulty } from './paragraphHistoryManager';

export interface LibraryLineEntry {
  id: string;
  difficulty: StrictLibraryDifficulty;
  category: string;
  text: string;
  hash: string;
  wordCount: number;
  charCount: number;
}

export interface LibraryParagraphEntry {
  id: string;
  difficulty: StrictLibraryDifficulty;
  lineCount: number;
  category: string;
  text: string;
  lines: string[];
  lineIds: string[];
  lineHashes: string[];
  contentHash: string;
  wordCount: number;
  charCount: number;
}

export interface DifficultyLibraryBundle {
  difficulty: StrictLibraryDifficulty;
  lines: LibraryLineEntry[];
  paragraphs: LibraryParagraphEntry[];
}

export const easyParagraphLibrary: DifficultyLibraryBundle =
  easyData as DifficultyLibraryBundle;
