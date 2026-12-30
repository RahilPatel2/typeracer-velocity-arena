import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Flag,
  Sliders,
  Volume2,
  VolumeX,
  Gauge,
  Target,
  CheckCircle2,
  Timer,
  Crosshair,
  Zap,
  FileText,
} from 'lucide-react';
import { RaceTrack } from './RaceTrack';
import { TypingArea } from './TypingArea';
import { SingleWordStage } from './SingleWordStage';
import { GenZKeyboard } from './GenZKeyboard';
import { UniversalRaceResults } from './UniversalRaceResults';
import { LiveRankingsPanel } from './LiveRankingsPanel';
import { ModeTogglePill } from './ModeTogglePill';
import { useSingleWordEngine } from '../hooks/useSingleWordEngine';
import { generateParagraphByLines, generateWordSequence, getSingleWordTargetCount } from '../data/texts';
import { fetchPrivateStoryParagraph } from '../utils/privateStoryClient';
import type { ContentTypeFilter, ParagraphDifficulty } from '../content/paragraphLibrary';
import {
  BOT_DIFFICULTIES,
  type BotSimProfile,
  createBots,
  stepBots,
  stepSingleWordBots,
} from '../utils/bots';
import {
  FULL_ALPHABET,
  HOME_ROW_PRESET,
  LETTER_DURATION_OPTIONS,
  type ReflexBotState,
  buildActiveAlphabet,
  createReflexBots,
  generateLetterSequence,
  isIgnoredReflexKey,
  stepReflexBots,
} from '../utils/letterReflex';
import {
  TRACK_THEME_LIST,
  calculateUniversalProgress,
  getLetterRaceGoal,
  getRaceMetricLabel,
} from '../utils/racingEngine';
import { isLetterWindowTightForDifficulty } from '../engine/difficultyConfig';
import {
  RaceEventTracker,
  RaceRankingManager,
  RaceResultManager,
  type RaceEventNotification,
} from '../engine/raceCore';
import { calculateTypingMetrics } from '../utils/storage';
import { soundEngine } from '../utils/sound';
import type {
  BotDifficulty,
  CustomChallengeType,
  GameRecord,
  LetterCaseMode,
  LetterDurationSec,
  ParagraphLineCount,
  PlayerSettings,
  RacerState,
  TrackThemeId,
  UniversalRaceMode,
  WordLengthOption,
} from '../types';

interface UniversalRacePageProps {
  initialMode: UniversalRaceMode;
  initialViewType?: 'practice' | 'race';
  settings: PlayerSettings;
  onUpdateSettings: (partial: Partial<PlayerSettings>) => void;
  onSaveRecord: (record: GameRecord) => void;
  onNavigateArena: () => void;
  onDashboard: () => void;
}

const PARAGRAPH_LINES: ParagraphLineCount[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const WORD_LENGTHS: Array<{ value: WordLengthOption; label: string }> = [
  { value: 3, label: '3L' },
  { value: 4, label: '4L' },
  { value: 5, label: '5L' },
  { value: 6, label: '6L' },
  { value: 7, label: '7L' },
  { value: 'all', label: 'Mixed' },
];
const DIFFICULTIES: BotDifficulty[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];
const RING_R = 72;
const RING_C = 2 * Math.PI * RING_R;

export const UniversalRacePage: React.FC<UniversalRacePageProps> = ({
  initialMode,
  initialViewType = 'race',
  settings,
  onUpdateSettings,
  onSaveRecord,
  onNavigateArena,
  onDashboard,
}) => {
  const [raceMode, setRaceMode] = useState<UniversalRaceMode>(initialMode);
  const [isPractice, setIsPractice] = useState<boolean>(initialViewType === 'practice');

  // Common Race Configuration
  const [botCount, setBotCount] = useState<number>(3);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [durationSec, setDurationSec] = useState<number>(60);
  const [trackTheme, setTrackTheme] = useState<TrackThemeId>('midnight-circuit');
  const [accuracyPenalty, setAccuracyPenalty] = useState<boolean>(true);
  const [countdownSec, setCountdownSec] = useState<number>(3);

  // Mode-specific settings
  const [paragraphLines, setParagraphLines] = useState<ParagraphLineCount>(4);
  const [contentType, setContentType] = useState<ContentTypeFilter>('mixed');
  const [textDifficulty, setTextDifficulty] = useState<ParagraphDifficulty | 'all'>('all');
  const [wordLength, setWordLength] = useState<WordLengthOption>(4);
  const [letterDurationSec, setLetterDurationSec] = useState<LetterDurationSec>(2);
  const [letterCaseMode, setLetterCaseMode] = useState<LetterCaseMode>('upper');
  const [excludeConfusing, setExcludeConfusing] = useState(false);
  const [customAlphabet, setCustomAlphabet] = useState<string[]>([]);
  const [customChallengeType, setCustomChallengeType] = useState<CustomChallengeType>('mixed');

  // Runtime state
  const [phase, setPhase] = useState<'setup' | 'countdown' | 'racing' | 'finished'>('setup');
  const [countdownVal, setCountdownVal] = useState(3);
  const [remainingSec, setRemainingSec] = useState(60);
  const [racers, setRacers] = useState<RacerState[]>([]);
  const [totalRaceTimeMs, setTotalRaceTimeMs] = useState(0);
  const [raceEvent, setRaceEvent] = useState<RaceEventNotification | null>(null);
  const [playerFinishedState, setPlayerFinishedState] = useState(false);
  const [timerExpiredState, setTimerExpiredState] = useState(false);
  const [kbOpenSignal, setKbOpenSignal] = useState(0);
  const eventTrackerRef = useRef(new RaceEventTracker());

  // Stage tracking for Custom Mixed mode (0 = paragraph, 1 = words, 2 = letters)
  const [customStage, setCustomStage] = useState<0 | 1 | 2>(0);
  const [paragraphText, setParagraphText] = useState(() => generateParagraphByLines(4));
  const [paragraphTyped, setParagraphTyped] = useState('');
  const [wordSeq, setWordSeq] = useState<string[]>(() => generateWordSequence(4, 240));
  const [letterSeq, setLetterSeq] = useState<string[]>(() => generateLetterSequence(FULL_ALPHABET, 450));
  const [activeLetter, setActiveLetter] = useState('A');
  const [letterToken, setLetterToken] = useState(0);
  const [letterFeedback, setLetterFeedback] = useState<'idle' | 'incorrect' | 'missed'>('idle');
  const [letterCorrect, setLetterCorrect] = useState(0);
  const [letterIncorrect, setLetterIncorrect] = useState(0);
  const [letterMissed, setLetterMissed] = useState(0);
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAcc, setLiveAcc] = useState(100);
  const [liveProg, setLiveProg] = useState(0);

  // Refs for monotonic timing & zero stale closures
  const startMsRef = useRef(0);
  const lastTickRef = useRef(0);
  const letterDeadlineRef = useRef(0);
  const letterIdxRef = useRef(0);
  const letterGuardRef = useRef(-1);
  const letterCountsRef = useRef({ correct: 0, incorrect: 0, missed: 0 });
  const ringRef = useRef<SVGCircleElement>(null);
  const pTypedRef = useRef('');
  const pTextRef = useRef(paragraphText);
  const pKeysRef = useRef({ total: 0, correct: 0 });
  const botsRef = useRef<BotSimProfile[]>([]);
  const reflexBotsRef = useRef<ReflexBotState[]>([]);
  const customStageRef = useRef<0 | 1 | 2>(0);
  const savedRef = useRef(false);
  const finishedRef = useRef(false);
  const finishTimeRef = useRef(0);

  const effectiveMode: UniversalRaceMode =
    raceMode === 'custom' && customChallengeType !== 'mixed'
      ? customChallengeType
      : raceMode;

  const isCustomMixed = raceMode === 'custom' && customChallengeType === 'mixed';
  const metricLabel = getRaceMetricLabel(effectiveMode);
  const wordGoal = isCustomMixed ? 12 : getSingleWordTargetCount(durationSec);
  const letterGoal = isCustomMixed ? 18 : getLetterRaceGoal(durationSec, letterDurationSec);

  pTypedRef.current = paragraphTyped;
  pTextRef.current = paragraphText;
  customStageRef.current = customStage;

  const swEngine = useSingleWordEngine({
    sequence: wordSeq,
    active:
      phase === 'racing' &&
      !finishedRef.current &&
      (effectiveMode === 'single-word' || (isCustomMixed && customStage === 1)),
    onWordComplete: (st) => {
      if (isCustomMixed && customStageRef.current === 1 && st.completedWords >= wordGoal) {
        // Advance smoothly from Single Words -> Letter Reflex stage!
        setCustomStage(2);
        customStageRef.current = 2;
        const now = performance.now();
        letterIdxRef.current = 0;
        const first = letterSeq[0] || 'A';
        setActiveLetter(first);
        setLetterToken((t) => t + 1);
        letterDeadlineRef.current = now + letterDurationSec * 1000;
      } else if (!isCustomMixed && effectiveMode === 'single-word' && st.completedWords >= wordGoal) {
        finishedRef.current = true;
        finishTimeRef.current = performance.now() - startMsRef.current;
      }
    },
  });

  const swRef = useRef(swEngine);
  swRef.current = swEngine;

  // Sync mode when parent prop changes
  useEffect(() => {
    setRaceMode(initialMode);
    setPhase('setup');
  }, [initialMode]);

  const startRace = useCallback(async () => {
    const reqLines = (isCustomMixed ? Math.min(3, paragraphLines) : paragraphLines) as ParagraphLineCount;
    let pText = generateParagraphByLines(reqLines, { difficulty: textDifficulty, contentType });
    if (raceMode === 'paragraph') {
      const privateEntry = await fetchPrivateStoryParagraph(reqLines, 'race');
      if (privateEntry) pText = privateEntry.text;
    }
    const wSeq = generateWordSequence(wordLength, Math.max(240, wordGoal + 80));
    const pool = buildActiveAlphabet(letterCaseMode, excludeConfusing, customAlphabet);
    const lSeq = generateLetterSequence(pool, Math.max(450, letterGoal + 160));

    setParagraphText(pText);
    pTextRef.current = pText;
    setParagraphTyped('');
    pTypedRef.current = '';
    pKeysRef.current = { total: 0, correct: 0 };

    setWordSeq(wSeq);
    swRef.current.reset();

    setLetterSeq(lSeq);
    letterIdxRef.current = 0;
    letterGuardRef.current = -1;
    letterCountsRef.current = { correct: 0, incorrect: 0, missed: 0 };
    setActiveLetter(lSeq[0] || 'A');
    setLetterCorrect(0);
    setLetterIncorrect(0);
    setLetterMissed(0);
    setLetterFeedback('idle');

    setCustomStage(0);
    customStageRef.current = 0;
    setRemainingSec(durationSec);
    setLiveWpm(0);
    setLiveAcc(100);
    setLiveProg(0);
    savedRef.current = false;
    finishedRef.current = false;
    finishTimeRef.current = 0;
    setPlayerFinishedState(false);
    setTimerExpiredState(false);
    setRaceEvent(null);
    eventTrackerRef.current.reset();

    const playerRacer: RacerState = {
      id: 'player-me',
      name: settings.playerName,
      isPlayer: true,
      car: settings.car,
      progress: 0,
      wpm: 0,
      rawWpm: 0,
      accuracy: 100,
      errors: 0,
      completedWords: 0,
      correctLetters: 0,
      missedLetters: 0,
      lpm: 0,
      finished: false,
      finishTimeMs: null,
    };

    if (isPractice) {
      botsRef.current = [];
      reflexBotsRef.current = [];
      setRacers([playerRacer]);
    } else if (effectiveMode === 'letter-reflex') {
      botsRef.current = [];
      const rb = createReflexBots(botCount, difficulty);
      reflexBotsRef.current = rb;
      setRacers([
        playerRacer,
        ...rb.map((b) => ({
          id: b.id,
          name: b.name,
          isPlayer: false,
          isBot: true,
          car: b.car,
          progress: 0,
          wpm: 0,
          rawWpm: 0,
          accuracy: 100,
          errors: 0,
          correctLetters: 0,
          missedLetters: 0,
          lpm: 0,
          finished: false,
          finishTimeMs: null,
        })),
      ]);
    } else {
      reflexBotsRef.current = [];
      const b = createBots(botCount, difficulty, undefined, textDifficulty);
      botsRef.current = b;
      setRacers([playerRacer, ...b.map((x) => x.racer)]);
    }

    if (countdownSec <= 0) {
      const now = performance.now();
      startMsRef.current = now;
      lastTickRef.current = now;
      letterDeadlineRef.current = now + letterDurationSec * 1000;
      setPhase('racing');
    } else {
      setCountdownVal(countdownSec);
      setPhase('countdown');
    }
    setKbOpenSignal((n) => n + 1);
  }, [
    isCustomMixed,
    paragraphLines,
    textDifficulty,
    contentType,
    wordLength,
    wordGoal,
    letterCaseMode,
    excludeConfusing,
    customAlphabet,
    letterGoal,
    durationSec,
    settings,
    isPractice,
    effectiveMode,
    botCount,
    difficulty,
    countdownSec,
    letterDurationSec,
  ]);

  // Countdown sequence
  useEffect(() => {
    if (phase !== 'countdown') return;
    soundEngine.playCountdown(countdownVal === 0);
    const delay = countdownVal === 0 ? 400 : 700;
    const t = window.setTimeout(() => {
      if (countdownVal <= 0) {
        const now = performance.now();
        startMsRef.current = now;
        lastTickRef.current = now;
        letterDeadlineRef.current = now + letterDurationSec * 1000;
        setPhase('racing');
      } else {
        setCountdownVal((v) => v - 1);
      }
    }, delay);
    return () => window.clearTimeout(t);
  }, [phase, countdownVal, letterDurationSec]);

  const processReflexKey = useCallback(
    (pressed: string) => {
      if (phase !== 'racing' || finishedRef.current) return;
      const now = performance.now();
      if (now >= letterDeadlineRef.current) return;
      if (letterGuardRef.current === letterIdxRef.current) return;

      const expected = letterSeq[letterIdxRef.current % letterSeq.length];
      if (!expected) return;
      const c = letterCountsRef.current;

      if (pressed === expected) {
        letterGuardRef.current = letterIdxRef.current;
        c.correct++;
        soundEngine.playKey(true);
        setLetterCorrect(c.correct);
        setLetterFeedback('idle');

        if (c.correct >= letterGoal) {
          finishedRef.current = true;
          finishTimeRef.current = now - startMsRef.current;
          setPlayerFinishedState(true);
          return;
        }

        letterIdxRef.current++;
        setActiveLetter(letterSeq[letterIdxRef.current % letterSeq.length]);
        setLetterToken((t) => t + 1);
        letterDeadlineRef.current = now + letterDurationSec * 1000;
      } else {
        c.incorrect++;
        soundEngine.playKey(false);
        setLetterIncorrect(c.incorrect);
        setLetterFeedback('incorrect');
        window.setTimeout(() => setLetterFeedback((f) => (f === 'incorrect' ? 'idle' : f)), 150);
      }
    },
    [phase, letterSeq, letterGoal, letterDurationSec]
  );

  // Physical keyboard handler for Letter Reflex & Custom Stage 2
  useEffect(() => {
    const active =
      phase === 'racing' &&
      !finishedRef.current &&
      (effectiveMode === 'letter-reflex' || (isCustomMixed && customStage === 2));
    if (!active) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isIgnoredReflexKey(e)) return;
      e.preventDefault();
      processReflexKey(e.key);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, effectiveMode, isCustomMixed, customStage, processReflexKey]);

  const finishRace = useCallback(
    (finalRacers: RacerState[], elapsedMs: number, expired = false) => {
      if (savedRef.current) return;
      savedRef.current = true;
      setTimerExpiredState(expired);
      setTotalRaceTimeMs(elapsedMs);
      setPhase('finished');

      const outcome = RaceResultManager.evaluateOutcome(finalRacers, 'player-me', expired);
      const pos = outcome.rank;
      const me = outcome.player;
      soundEngine.playFinish(outcome.kind === 'won');

      if (me) {
        onSaveRecord({
          id: `urace-${Date.now()}`,
          mode: isPractice
            ? effectiveMode === 'paragraph'
              ? 'test'
              : effectiveMode
            : 'bots',
          wpm: me.wpm,
          rawWpm: me.rawWpm || me.wpm,
          accuracy: me.accuracy,
          durationSec: Number((elapsedMs / 1000).toFixed(1)),
          charsCorrect: me.correctLetters ?? me.completedWords ?? 0,
          charsIncorrect: me.errors,
          wordsTyped: me.completedWords ?? me.correctLetters ?? 0,
          textMode: effectiveMode === 'single-word' ? 'single-word' : 'paragraph',
          paragraphLines: effectiveMode === 'paragraph' ? paragraphLines : undefined,
          wordLength: effectiveMode === 'single-word' ? wordLength : undefined,
          placement: isPractice ? undefined : pos,
          totalRacers: isPractice ? undefined : finalRacers.length,
          difficulty: isPractice ? undefined : difficulty,
          won: !isPractice && pos === 1,
          timestamp: Date.now(),
        });
      }
    },
    [effectiveMode, isPractice, paragraphLines, wordLength, difficulty, onSaveRecord]
  );

  // Unified rAF racing & bot simulation loop
  useEffect(() => {
    if (phase !== 'racing') return;
    let rafId = 0;
    let lastUi = 0;

    const tick = (now: number) => {
      const dtMs = Math.min(80, Math.max(1, now - lastTickRef.current));
      lastTickRef.current = now;
      const elapsed = now - startMsRef.current;
      const remMs = durationSec * 1000 - elapsed;

      // Letter expiry & SVG ring update (direct DOM)
      if (effectiveMode === 'letter-reflex' || (isCustomMixed && customStageRef.current === 2)) {
        const durMs = letterDurationSec * 1000;
        if (now >= letterDeadlineRef.current && !finishedRef.current) {
          letterCountsRef.current.missed++;
          setLetterMissed(letterCountsRef.current.missed);
          letterIdxRef.current++;
          setActiveLetter(letterSeq[letterIdxRef.current % letterSeq.length]);
          setLetterToken((t) => t + 1);
          setLetterFeedback('missed');
          letterDeadlineRef.current = now + durMs;
        }
        const frac = Math.max(0, Math.min(1, (letterDeadlineRef.current - now) / durMs));
        if (ringRef.current) {
          ringRef.current.style.strokeDashoffset = `${RING_C * (1 - frac)}`;
          ringRef.current.style.stroke = frac < 0.28 ? '#ef4444' : frac < 0.52 ? '#f59e0b' : '#00e5ff';
        }
      }

      if (now - lastUi >= 65 || finishedRef.current || remMs <= 0) {
        lastUi = now;
        setRemainingSec(Math.max(0, Math.ceil(remMs / 1000)));
        // Freeze the player's own clock the instant they finish so their WPM/LPM NEVER drops while watching bots finish!
        const playerElapsed =
          finishedRef.current && finishTimeRef.current > 0
            ? finishTimeRef.current
            : elapsed;
        const playerElapsedMin = Math.max(playerElapsed / 60000, 0.5 / 60);

        const pM = calculateTypingMetrics(
          pTextRef.current,
          pTypedRef.current,
          playerElapsed,
          pKeysRef.current.total,
          pKeysRef.current.correct
        );
        const swM = swRef.current.getLiveSnapshot(playerElapsed);
        const lc = letterCountsRef.current;
        const lAtt = lc.correct + lc.incorrect;
        const lAcc = lAtt === 0 ? 100 : Number(((lc.correct / lAtt) * 100).toFixed(1));
        const curLpm = Math.round(lc.correct / playerElapsedMin);

        let playerProg = 0;
        let pWpm = 0;
        let pAcc = 100;
        let pErr = 0;
        let pDoneWords = 0;

        if (isCustomMixed) {
          const s0 = customStageRef.current > 0 ? 100 : pM.raceProgress;
          const s1 = customStageRef.current > 1 ? 100 : customStageRef.current === 1 ? (swM.completedWords / wordGoal) * 100 : 0;
          const s2 = customStageRef.current === 2 ? (lc.correct / letterGoal) * 100 : 0;
          playerProg = calculateUniversalProgress({
            mode: 'custom',
            accuracy: Math.round((pM.accuracy + swM.accuracy + lAcc) / 3),
            accuracyPenalty,
            customStageProgresses: [s0, s1, s2],
          });
          pWpm = customStageRef.current === 0 ? pM.wpm : customStageRef.current === 1 ? swM.wpm : Math.round(curLpm / 5);
          pAcc = customStageRef.current === 0 ? pM.accuracy : customStageRef.current === 1 ? swM.accuracy : lAcc;
          pErr = pM.incorrectChars + swM.incorrectAttempts + lc.incorrect;
          pDoneWords = pM.wordsTyped + swM.completedWords + lc.correct;
        } else if (effectiveMode === 'paragraph') {
          playerProg = calculateUniversalProgress({
            mode: 'paragraph',
            accuracy: pM.accuracy,
            accuracyPenalty,
            correctChars: pM.correctChars,
            targetChars: pTextRef.current.length,
            incorrectChars: pM.incorrectChars,
          });
          pWpm = pM.wpm;
          pAcc = pM.accuracy;
          pErr = pM.incorrectChars;
          pDoneWords = pM.wordsTyped;
        } else if (effectiveMode === 'single-word') {
          const wFrac = swRef.current.typed.length / Math.max(1, swRef.current.currentWord.length);
          playerProg = calculateUniversalProgress({
            mode: 'single-word',
            accuracy: swM.accuracy,
            accuracyPenalty,
            completedWords: swM.completedWords,
            activeWordFraction: wFrac,
            targetWords: wordGoal,
          });
          pWpm = swM.wpm;
          pAcc = swM.accuracy;
          pErr = swM.incorrectAttempts;
          pDoneWords = swM.completedWords;
        } else {
          playerProg = calculateUniversalProgress({
            mode: 'letter-reflex',
            accuracy: lAcc,
            accuracyPenalty,
            correctLetters: lc.correct,
            targetLetters: letterGoal,
          });
          pWpm = Math.round(curLpm / 5);
          pAcc = lAcc;
          pErr = lc.incorrect;
          pDoneWords = lc.correct;
        }

        if (finishedRef.current) playerProg = 100;
        setLiveWpm(effectiveMode === 'letter-reflex' ? curLpm : pWpm);
        setLiveAcc(pAcc);
        setLiveProg(playerProg);

        const playerRacer: RacerState = {
          id: 'player-me',
          name: settings.playerName,
          isPlayer: true,
          car: settings.car,
          progress: playerProg,
          wpm: pWpm,
          rawWpm: pWpm,
          accuracy: pAcc,
          errors: pErr,
          completedWords: pDoneWords,
          correctWords: pDoneWords,
          correctLetters: lc.correct,
          missedLetters: lc.missed,
          lpm: curLpm,
          finished: finishedRef.current,
          finishTimeMs: finishedRef.current ? finishTimeRef.current || elapsed : null,
        };

        let nextRacers: RacerState[] = [playerRacer];

        if (!isPractice) {
          if (effectiveMode === 'letter-reflex') {
            reflexBotsRef.current = stepReflexBots(
              reflexBotsRef.current,
              elapsed,
              letterDurationSec * 1000
            );
            nextRacers = [
              playerRacer,
              ...reflexBotsRef.current.map((b) => {
                const done = b.correct >= letterGoal;
                if (done && b.finishTimeMs == null) {
                  b.finishTimeMs = elapsed;
                }
                const prog = calculateUniversalProgress({
                  mode: 'letter-reflex',
                  accuracy: b.accuracy,
                  accuracyPenalty,
                  correctLetters: b.correct,
                  targetLetters: letterGoal,
                });
                return {
                  id: b.id,
                  name: b.name,
                  isPlayer: false,
                  isBot: true,
                  car: b.car,
                  progress: done ? 100 : prog,
                  wpm: Math.round(b.lpm / 5),
                  rawWpm: Math.round(b.lpm / 5),
                  accuracy: b.accuracy,
                  errors: b.incorrect,
                  correctLetters: b.correct,
                  missedLetters: b.missed,
                  lpm: b.lpm,
                  finished: done,
                  finishTimeMs: done ? (b.finishTimeMs ?? elapsed) : null,
                };
              }),
            ];
          } else if (effectiveMode === 'single-word') {
            botsRef.current = stepSingleWordBots(botsRef.current, dtMs, elapsed, wordSeq, wordGoal);
            nextRacers = [playerRacer, ...botsRef.current.map((b) => b.racer)];
          } else {
            const totalTarget = isCustomMixed
              ? pTextRef.current.length + wordGoal * 5 + letterGoal * 4
              : pTextRef.current.length;
            botsRef.current = stepBots(botsRef.current, dtMs, elapsed, totalTarget);
            nextRacers = [playerRacer, ...botsRef.current.map((b) => b.racer)];
          }
        }

      const rankedNow = RaceRankingManager.rankRacers(nextRacers);
        const ev = eventTrackerRef.current.update(rankedNow, 'player-me');
        if (ev) setRaceEvent(ev);
        setRacers(rankedNow);

        // Keep race alive until ALL participants finish OR timer expires!
        const allFinished = nextRacers.every((r) => r.finished);
        if (allFinished || remMs <= 0) {
          const expired = remMs <= 0 && !finishedRef.current;
          finishRace(rankedNow, finishTimeRef.current || elapsed, expired);
          return;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    phase,
    durationSec,
    effectiveMode,
    isCustomMixed,
    letterDurationSec,
    letterSeq,
    letterGoal,
    wordSeq,
    wordGoal,
    accuracyPenalty,
    isPractice,
    settings,
    finishRace,
  ]);

  const handleParagraphChange = (next: string) => {
    if (phase !== 'racing' || finishedRef.current) return;
    const prev = pTypedRef.current;
    if (next.length > prev.length) {
      const idx = next.length - 1;
      const ok = next[idx] === pTextRef.current[idx];
      pKeysRef.current.total++;
      if (ok) pKeysRef.current.correct++;
      soundEngine.playKey(ok);
    }
    setParagraphTyped(next);
    pTypedRef.current = next;

    const m = calculateTypingMetrics(
      pTextRef.current,
      next,
      performance.now() - startMsRef.current,
      pKeysRef.current.total,
      pKeysRef.current.correct
    );
    if (m.isComplete) {
      if (isCustomMixed && customStageRef.current === 0) {
        setCustomStage(1);
        customStageRef.current = 1;
      } else if (!isCustomMixed) {
        finishedRef.current = true;
        finishTimeRef.current = performance.now() - startMsRef.current;
        setPlayerFinishedState(true);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Universal Practice/Race Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            {raceMode === 'custom' ? (
              <Sliders className="h-6 w-6 text-violet-400" />
            ) : raceMode === 'letter-reflex' ? (
              <Crosshair className="h-6 w-6 text-pink-400" />
            ) : raceMode === 'single-word' ? (
              <Zap className="h-6 w-6 text-[#00e5ff]" />
            ) : (
              <FileText className="h-6 w-6 text-amber-400" />
            )}
            {raceMode === 'custom'
              ? 'Custom Typing Arena'
              : raceMode === 'letter-reflex'
              ? 'Letter Reflex Race'
              : raceMode === 'single-word'
              ? 'Single Word Race'
              : 'Paragraph Race'}
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Powered by the unified Velocity Racing Engine · {isPractice ? 'Solo Practice' : `Vs ${botCount} Bots (${difficulty})`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ModeTogglePill
            active={isPractice ? 'practice' : 'race'}
            onPractice={() => {
              setIsPractice(true);
              setPhase('setup');
            }}
            onRace={() => {
              setIsPractice(false);
              setPhase('setup');
            }}
          />
        </div>
      </div>

      {/* SETUP SCREEN */}
      {phase === 'setup' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="panel rounded-3xl p-6 sm:p-7 lg:col-span-8 space-y-6">
            {/* Mode-Specific Settings */}
            {raceMode === 'custom' && (
              <div>
                <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                  Custom Challenge Format
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {([
                    { id: 'mixed', label: 'Mixed Stages' },
                    { id: 'paragraph', label: 'Paragraph Only' },
                    { id: 'single-word', label: 'Single Words' },
                    { id: 'letter-reflex', label: 'Letter Reflex' },
                  ] as Array<{ id: CustomChallengeType; label: string }>).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setCustomChallengeType(opt.id)}
                      className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                        customChallengeType === opt.id
                          ? 'border-violet-400/60 bg-violet-400/15 text-violet-300'
                          : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(effectiveMode === 'paragraph' || isCustomMixed) && (
              <div className="space-y-4">
                <div>
                  <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    Paragraph Length ({paragraphLines} lines)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PARAGRAPH_LINES.map((n) => (
                      <button
                        key={n}
                        onClick={() => setParagraphLines(n)}
                        className={`h-9 min-w-[38px] rounded-xl font-mono-telemetry text-xs font-bold transition ${
                          paragraphLines === n
                            ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40'
                            : 'bg-white/[0.04] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                      Content Type
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {([
                        { id: 'mixed', label: 'All DSA' },
                        { id: 'paragraph', label: 'Definitions' },
                      ] as const).map((c) => (
                        <button
                          key={c.id}
                          onClick={() => setContentType(c.id)}
                          className={`rounded-xl border py-2 text-xs font-semibold transition ${
                            contentType === c.id
                              ? 'border-[#00e5ff]/55 bg-[#00e5ff]/12 text-[#00e5ff]'
                              : 'border-white/10 bg-white/[0.02] text-zinc-400'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                      Text Difficulty
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['all', 'easy', 'medium', 'hard'] as const).map((d) => (
                        <button
                          key={d}
                          onClick={() => setTextDifficulty(d)}
                          className={`rounded-xl border py-2 text-xs font-semibold capitalize transition ${
                            textDifficulty === d
                              ? 'border-amber-400/55 bg-amber-400/15 text-amber-300'
                              : 'border-white/10 bg-white/[0.02] text-zinc-400'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {(effectiveMode === 'single-word' || isCustomMixed) && (
              <div>
                <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                  Word Length
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {WORD_LENGTHS.map((wl) => (
                    <button
                      key={String(wl.value)}
                      onClick={() => setWordLength(wl.value)}
                      className={`rounded-xl border py-2 font-mono-telemetry text-xs font-bold transition ${
                        wordLength === wl.value
                          ? 'border-[#00e5ff]/60 bg-[#00e5ff]/15 text-[#00e5ff]'
                          : 'border-white/10 bg-white/[0.02] text-zinc-400'
                      }`}
                    >
                      {wl.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(effectiveMode === 'letter-reflex' || isCustomMixed) && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                      Letter Display Duration
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {LETTER_DURATION_OPTIONS.map((sec) => (
                        <button
                          key={sec}
                          onClick={() => setLetterDurationSec(sec)}
                          className={`rounded-lg border py-2 font-mono-telemetry text-xs font-bold ${
                            letterDurationSec === sec
                              ? 'border-pink-400/60 bg-pink-400/15 text-pink-300'
                              : 'border-white/10 bg-white/[0.02] text-zinc-400'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                      Case Mode
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['upper', 'lower', 'mixed'] as LetterCaseMode[]).map((cm) => (
                        <button
                          key={cm}
                          onClick={() => setLetterCaseMode(cm)}
                          className={`rounded-lg border py-2 text-xs font-bold capitalize ${
                            letterCaseMode === cm
                              ? 'border-pink-400/60 bg-pink-400/15 text-pink-300'
                              : 'border-white/10 bg-white/[0.02] text-zinc-400'
                          }`}
                        >
                          {cm}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <button
                    onClick={() => setExcludeConfusing((v) => !v)}
                    className={`rounded-lg border px-3 py-1.5 font-semibold ${
                      excludeConfusing
                        ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                        : 'border-white/10 bg-white/[0.02] text-zinc-400'
                    }`}
                  >
                    Exclude I, l, O: {excludeConfusing ? 'ON' : 'OFF'}
                  </button>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => setCustomAlphabet(HOME_ROW_PRESET)}
                      className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[#00e5ff]"
                    >
                      Home Row
                    </button>
                    <button
                      onClick={() => setCustomAlphabet([])}
                      className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-zinc-300"
                    >
                      All A–Z
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Common Race Settings */}
            <div className="border-t border-white/[0.07] pt-5 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    Duration
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[30, 60, 120, 180, 300].map((s) => (
                      <button
                        key={s}
                        onClick={() => setDurationSec(s)}
                        className={`rounded-xl border py-2 font-mono-telemetry text-xs font-bold ${
                          durationSec === s
                            ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                            : 'border-white/10 bg-white/[0.02] text-zinc-400'
                        }`}
                      >
                        {s < 60 ? `${s}s` : `${s / 60}m`}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    Countdown
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[3, 2, 1, 0].map((c) => (
                      <button
                        key={c}
                        onClick={() => setCountdownSec(c)}
                        className={`rounded-xl border py-2 font-mono-telemetry text-xs font-bold ${
                          countdownSec === c
                            ? 'border-[#00e5ff]/60 bg-[#00e5ff]/15 text-[#00e5ff]'
                            : 'border-white/10 bg-white/[0.02] text-zinc-400'
                        }`}
                      >
                        {c === 0 ? 'Off' : `${c}s`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {!isPractice && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                      AI Opponents ({botCount})
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                        <button
                          key={n}
                          onClick={() => setBotCount(n)}
                          className={`rounded-lg py-2 font-mono-telemetry text-xs font-bold ${
                            botCount === n
                              ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40'
                              : 'bg-white/[0.04] text-zinc-400'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                      Bot Difficulty
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {DIFFICULTIES.map((d) => (
                        <button
                          key={d}
                          onClick={() => setDifficulty(d)}
                          className={`rounded-lg border py-2 text-[10px] font-bold capitalize ${
                            difficulty === d
                              ? 'bg-white/[0.07] text-white'
                              : 'border-white/[0.06] bg-white/[0.02] text-zinc-500'
                          }`}
                          style={difficulty === d ? { borderColor: BOT_DIFFICULTIES[d].color } : undefined}
                        >
                          {d.slice(0, 3)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={startRace}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00e5ff] py-4 text-sm font-bold text-[#08090c] shadow-[0_0_28px_rgba(0,229,255,0.3)] hover:bg-cyan-300"
            >
              <Play className="h-4 w-4 fill-current" />
              {isPractice ? 'Start Practice Session' : 'Launch Race'}
            </button>
          </div>

          {/* Right: Track Theme, Accuracy Penalty & Sound */}
          <div className="panel rounded-3xl p-6 lg:col-span-4 space-y-5">
            <div>
              <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                Race Track Theme
              </div>
              <div className="grid gap-2">
                {TRACK_THEME_LIST.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTrackTheme(t.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      trackTheme === t.id
                        ? 'border-[#00e5ff]/55 bg-[#00e5ff]/10'
                        : 'border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-white">
                      <span>{t.name}</span>
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.accent }} />
                    </div>
                    <div className="text-[10px] text-zinc-500">{t.subtitle}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-white/[0.07] pt-4">
              <button
                onClick={() => setAccuracyPenalty((v) => !v)}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                  accuracyPenalty
                    ? 'border-amber-400/45 bg-amber-400/12 text-amber-300'
                    : 'border-white/10 bg-white/[0.02] text-zinc-400'
                }`}
              >
                <span>Accuracy Penalty</span>
                <span className="font-mono-telemetry">{accuracyPenalty ? 'ON' : 'OFF'}</span>
              </button>

              <button
                onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5 text-xs font-semibold text-zinc-300"
              >
                <span className="flex items-center gap-2">
                  {settings.soundEnabled ? <Volume2 className="h-4 w-4 text-[#00e5ff]" /> : <VolumeX className="h-4 w-4" />}
                  Sound FX
                </span>
                <span className="font-mono-telemetry">{settings.soundEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE RACE */}
      {(phase === 'countdown' || phase === 'racing') && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-9 space-y-4">
          <RaceTrack
            racers={racers}
            status={phase === 'countdown' ? 'countdown' : 'racing'}
            countdownValue={countdownVal}
            trackTheme={trackTheme}
            metricLabel={metricLabel}
            remainingSec={remainingSec}
            title={
              isCustomMixed
                ? `Mixed GP · Stage ${customStage + 1}/3 (${customStage === 0 ? 'Paragraph' : customStage === 1 ? 'Single Words' : 'Letter Reflex'})`
                : `${raceMode.replace('-', ' ').toUpperCase()} · ${isPractice ? 'Practice' : 'Race Arena'}`
            }
          />

          {playerFinishedState && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300">
              <span>You crossed the finish line! Remaining racers are finishing...</span>
              <button
                onClick={() => finishRace(racers, finishTimeRef.current || durationSec * 1000, false)}
                className="rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-bold text-black hover:bg-emerald-300"
              >
                Skip to Results
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">{metricLabel}</div>
                <div className="font-mono-telemetry text-2xl font-bold text-[#00e5ff]">{liveWpm}</div>
              </div>
              <Gauge className="h-5 w-5 text-[#00e5ff]/60" />
            </div>
            <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Accuracy</div>
                <div className="font-mono-telemetry text-2xl font-bold text-emerald-400">{liveAcc}%</div>
              </div>
              <Target className="h-5 w-5 text-emerald-400/60" />
            </div>
            <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Progress</div>
                <div className="font-mono-telemetry text-2xl font-bold text-white">{Math.round(liveProg)}%</div>
              </div>
              <Flag className="h-5 w-5 text-zinc-500" />
            </div>
            <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Time Left</div>
                <div className="font-mono-telemetry text-2xl font-bold text-amber-300">{remainingSec}s</div>
              </div>
              <Timer className="h-5 w-5 text-amber-400/60" />
            </div>
          </div>

          {/* Swappable Typing Interface */}
          {effectiveMode === 'letter-reflex' || (isCustomMixed && customStage === 2) ? (
            <div
              className={`panel relative flex min-h-[210px] items-center justify-center rounded-3xl ${
                letterFeedback === 'incorrect'
                  ? 'border-red-500/70 bg-red-500/[0.08]'
                  : letterFeedback === 'missed'
                  ? 'border-amber-500/60 bg-amber-500/[0.07]'
                  : ''
              }`}
            >
              <div className="relative flex h-44 w-44 items-center justify-center">
                <svg className="absolute inset-0 -rotate-90" viewBox="0 0 170 170">
                  <circle cx="85" cy="85" r={RING_R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="5" />
                  <circle
                    ref={ringRef}
                    cx="85"
                    cy="85"
                    r={RING_R}
                    fill="none"
                    stroke="#00e5ff"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={RING_C}
                    strokeDashoffset="0"
                  />
                </svg>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={letterToken}
                    initial={{ opacity: 0, scale: 0.72 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.15 }}
                    transition={{ duration: 0.08 }}
                    className="font-mono-telemetry text-8xl font-bold text-white"
                  >
                    {activeLetter}
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="absolute bottom-3 inset-x-5 flex items-center justify-between text-[11px] font-mono-telemetry text-zinc-400">
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {letterCorrect}/{letterGoal}
                </span>
                <span className="text-red-400">Wrong: {letterIncorrect}</span>
                <span className="text-amber-300">Missed: {letterMissed}</span>
              </div>
            </div>
          ) : effectiveMode === 'single-word' || (isCustomMixed && customStage === 1) ? (
            <SingleWordStage
              word={swEngine.currentWord}
              wordIndex={swEngine.wordIndex}
              typed={swEngine.typed}
              onChange={swEngine.handleInput}
              disabled={phase === 'countdown'}
              errorPulse={swEngine.errorPulse}
              compact
              hint={`Complete ${wordGoal} words!`}
            />
          ) : (
            <TypingArea
              text={paragraphText}
              typed={paragraphTyped}
              onChange={handleParagraphChange}
              disabled={phase === 'countdown'}
              finished={playerFinishedState}
              compact
              placeholderHint="Start typing to accelerate!"
            />
          )}
          </div>
          <div className="lg:col-span-3">
            <LiveRankingsPanel
              ranked={RaceRankingManager.rankRacers(racers)}
              metricLabel={metricLabel}
              event={raceEvent}
            />
          </div>
        </div>
      )}

      {/* RESULTS */}
      {phase === 'finished' && (
        <UniversalRaceResults
          mode={effectiveMode}
          racers={racers}
          totalRaceTimeMs={totalRaceTimeMs}
          timerExpired={timerExpiredState}
          playerId="player-me"
          incorrectAttempts={
            effectiveMode === 'letter-reflex'
              ? letterIncorrect
              : effectiveMode === 'single-word'
              ? swEngine.incorrectAttempts
              : racers.find((r) => r.isPlayer)?.errors ?? 0
          }
          missedLetters={letterMissed}
          onRaceAgain={startRace}
          onChangeSettings={() => setPhase('setup')}
          onRaceArena={onNavigateArena}
          onDashboard={onDashboard}
        />
      )}

      <GenZKeyboard
        visible={(phase === 'countdown' || phase === 'racing') && !playerFinishedState}
        disabled={phase === 'countdown'}
        allowMinimize={phase !== 'countdown'}
        openSignal={kbOpenSignal}
        globalSoundEnabled={settings.soundEnabled}
        wpm={liveWpm}
        accuracy={liveAcc}
        metricLabel={metricLabel}
        autoCapsLock={
          (effectiveMode === 'letter-reflex' || (isCustomMixed && customStage === 2)) &&
          letterCaseMode === 'upper'
        }
        allowBackspace={!(effectiveMode === 'letter-reflex' || (isCustomMixed && customStage === 2))}
        expectedChar={
          effectiveMode === 'letter-reflex' || (isCustomMixed && customStage === 2)
            ? activeLetter
            : effectiveMode === 'single-word' || (isCustomMixed && customStage === 1)
            ? swEngine.currentWord[swEngine.typed.length]
            : paragraphText[paragraphTyped.length]
        }
        onChar={(ch) => {
          if (effectiveMode === 'letter-reflex' || (isCustomMixed && customStage === 2)) {
            processReflexKey(ch);
          } else if (effectiveMode === 'single-word' || (isCustomMixed && customStage === 1)) {
            swEngine.appendChar(ch);
          } else {
            handleParagraphChange(pTypedRef.current + ch);
          }
        }}
        onBackspace={() => {
          if (effectiveMode === 'letter-reflex' || (isCustomMixed && customStage === 2)) {
            return;
          } else if (effectiveMode === 'single-word' || (isCustomMixed && customStage === 1)) {
            swEngine.backspaceChar();
          } else if (pTypedRef.current.length > 0) {
            handleParagraphChange(pTypedRef.current.slice(0, -1));
          }
        }}
      />
    </div>
  );
};
