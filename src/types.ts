export type PageView =
  | 'home'
  | 'race-arena'
  | 'test'
  | 'single-word'
  | 'letter-reflex'
  | 'custom-typing'
  | 'race'
  | 'single-word-race'
  | 'bots'
  | 'private'
  | 'analytics'
  | 'garage';

export type TextMode = 'words' | 'paragraph';

export type RoomGameMode = 'paragraph' | 'single-word' | 'letter-reflex' | 'custom';

export type UniversalRaceMode = 'paragraph' | 'single-word' | 'letter-reflex' | 'custom';

export type TrackThemeId = 'midnight-circuit' | 'neon-highway' | 'carbon-strip' | 'apex-rain';

export type TextDifficulty = 'standard' | 'technical' | 'precision';

export type CustomChallengeType = 'mixed' | 'paragraph' | 'single-word' | 'letter-reflex';

export type LetterCaseMode = 'upper' | 'lower' | 'mixed';

export type LetterDurationSec = 0.5 | 1 | 2 | 3 | 4 | 5;

export type WordLengthOption = 3 | 4 | 5 | 6 | 7 | 'all';

export type ParagraphLineCount = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type TextLength = 'short' | 'medium' | 'long';

export type BotDifficulty = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';

export type CarModelId =
  | 'valkyrie'
  | 'apex-f1'
  | 'phantom'
  | 'volt-lmp'
  | 'cobalt-muscle'
  | 'stratos'
  | 'nebula'
  | 'titan-v12';

export interface CarCustomization {
  modelId: CarModelId;
  bodyColor: string;
  accentColor: string;
}

export interface CarSpec {
  id: CarModelId;
  name: string;
  category: string;
  tagline: string;
  topSpeedLabel: string;
  accel: number;
  handling: number;
  aero: number;
  defaultBody: string;
  defaultAccent: string;
}

export interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  isBot?: boolean;
  isGhost?: boolean;
  car: CarCustomization;
  progress: number; // 0 to 100
  wpm: number;
  rawWpm: number;
  accuracy: number;
  errors: number;
  completedWords?: number;
  correctWords?: number;
  correctLetters?: number;
  missedLetters?: number;
  lpm?: number;
  finished: boolean;
  finishTimeMs: number | null;
  position?: number;
  ready?: boolean;
  isHost?: boolean;
  connected?: boolean;
  difficulty?: BotDifficulty;
}

export interface WpmSample {
  timeSec: number;
  wpm: number;
  rawWpm: number;
  errors: number;
  accuracy?: number;
}

export type GameRecordMode =
  | 'test'
  | 'single-word'
  | 'letter-reflex'
  | 'custom'
  | 'race'
  | 'single-word-race'
  | 'bots'
  | 'private';

export interface GameRecord {
  id: string;
  mode: GameRecordMode;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  durationSec: number;
  charsCorrect: number;
  charsIncorrect: number;
  wordsTyped: number;
  timestamp: number;
  textMode: TextMode | 'single-word';
  paragraphLines?: ParagraphLineCount;
  wordLength?: WordLengthOption;
  actualWordsPerMin?: number;
  incorrectAttempts?: number;
  avgTimePerWordMs?: number;
  fastestWordMs?: number;
  avgTimePerCharMs?: number;
  consistency?: number;
  placement?: number;
  totalRacers?: number;
  difficulty?: BotDifficulty;
  won?: boolean;
}

export interface PlayerSettings {
  playerName: string;
  car: CarCustomization;
  soundEnabled: boolean;
  typingSoundEnabled: boolean;
}

export interface RoomSettings {
  gameMode: RoomGameMode;
  maxPlayers: number;
  textMode: TextMode;
  textLength: TextLength;
  paragraphLines: ParagraphLineCount;
  paragraphDifficulty?: 'all' | 'easy' | 'medium' | 'hard';
  wordLength: WordLengthOption;
  durationSec: number;
  letterDurationSec?: LetterDurationSec;
  letterCaseMode?: LetterCaseMode;
  excludeConfusing?: boolean;
  customAlphabet?: string[];
  customChallengeType?: CustomChallengeType;
}

export interface RoomSnapshot {
  code: string;
  hostId: string;
  status: 'lobby' | 'countdown' | 'racing' | 'finished';
  settings: RoomSettings;
  text: string;
  wordSequence: string[];
  letterSequence?: string[];
  targetWords: number;
  countdownValue: number;
  startTimeMs: number | null;
  players: RacerState[];
}

export interface WordLengthStat {
  length: WordLengthOption;
  bestWpm: number;
  avgWpm: number;
  avgAccuracy: number;
  sessions: number;
  wordsTyped: number;
}

export interface AggregateStats {
  bestWpm: number;
  avgWpm: number;
  avgAccuracy: number;
  bestAccuracy: number;
  totalRaces: number;
  totalWins: number;
  totalTests: number;
  totalSingleWordTests: number;
  totalWordsTyped: number;
  totalCharsTyped: number;
  bestTestByDuration: Record<number, number>;
  bestSingleWordByDuration: Record<number, number>;
  bestParagraphWpm: number;
  avgParagraphWpm: number;
  bestSingleWordWpm: number;
  avgSingleWordWpm: number;
  bestRaceWpm: number;
  avgRaceWpm: number;
  recentAvgWpm: number;
  improvementDelta: number;
  byWordLength: WordLengthStat[];
}
