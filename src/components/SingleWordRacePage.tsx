import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Zap,
  Bot,
  Play,
  RotateCcw,
  Gauge,
  Target,
  Timer,
  CheckCircle2,
  Sparkles,
  Flag,
} from 'lucide-react';
import { RaceTrack } from './RaceTrack';
import { SingleWordStage } from './SingleWordStage';
import { GenZKeyboard } from './GenZKeyboard';
import { RaceLeaderboard } from './RaceLeaderboard';
import { LiveRankingsPanel } from './LiveRankingsPanel';
import { CarSvg } from './CarSvg';
import { useSingleWordEngine } from '../hooks/useSingleWordEngine';
import { generateWordSequence, getSingleWordTargetCount } from '../data/texts';
import {
  BOT_DIFFICULTIES,
  type BotSimProfile,
  createBots,
  stepSingleWordBots,
} from '../utils/bots';
import {
  RaceEventTracker,
  RaceRankingManager,
  RaceResultManager,
  type RaceEventNotification,
} from '../engine/raceCore';
import { soundEngine } from '../utils/sound';
import type {
  BotDifficulty,
  GameRecord,
  PlayerSettings,
  RacerState,
  WordLengthOption,
  WpmSample,
} from '../types';

interface SingleWordRacePageProps {
  settings: PlayerSettings;
  bestSingleWordWpm: number;
  defaultWithBots?: boolean;
  onSaveRecord: (record: GameRecord) => void;
  onDashboard: () => void;
}

const WORD_LENGTHS: Array<{ value: WordLengthOption; label: string }> = [
  { value: 3, label: '3L' },
  { value: 4, label: '4L' },
  { value: 5, label: '5L' },
  { value: 6, label: '6L' },
  { value: 7, label: '7L' },
  { value: 'all', label: 'All' },
];

const DURATIONS = [
  { sec: 30, label: '30s' },
  { sec: 60, label: '1 min' },
  { sec: 120, label: '2 min' },
  { sec: 180, label: '3 min' },
  { sec: 300, label: '5 min' },
];

const DIFFICULTIES: BotDifficulty[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];

export const SingleWordRacePage: React.FC<SingleWordRacePageProps> = ({
  settings,
  bestSingleWordWpm,
  defaultWithBots = false,
  onSaveRecord,
  onDashboard,
}) => {
  const [wordLength, setWordLength] = useState<WordLengthOption>(4);
  const [durationSec, setDurationSec] = useState<number>(60);
  const [withBots, setWithBots] = useState<boolean>(defaultWithBots);
  const [botCount, setBotCount] = useState<number>(3);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');

  const [phase, setPhase] = useState<'setup' | 'countdown' | 'racing' | 'finished'>('setup');
  const [countdownValue, setCountdownValue] = useState<number>(3);
  const [sequence, setSequence] = useState<string[]>(() => generateWordSequence(4, 300));
  const [targetWords, setTargetWords] = useState<number>(() => getSingleWordTargetCount(60));
  const [timeLeftMs, setTimeLeftMs] = useState<number>(60000);
  const [samples, setSamples] = useState<WpmSample[]>([]);
  const [previewBots, setPreviewBots] = useState<BotSimProfile[]>(() => createBots(3, 'medium'));
  const [racers, setRacers] = useState<RacerState[]>([]);
  const [raceEvent, setRaceEvent] = useState<RaceEventNotification | null>(null);
  const [playerFinishedState, setPlayerFinishedState] = useState(false);
  const [timerExpiredState, setTimerExpiredState] = useState(false);
  const [kbOpenSignal, setKbOpenSignal] = useState(0);

  const botsRef = useRef<BotSimProfile[]>([]);
  const eventTrackerRef = useRef(new RaceEventTracker());
  const startTimeRef = useRef<number>(0);
  const lastTickRef = useRef<number>(0);
  const lastSampleSecRef = useRef<number>(0);
  const savedRef = useRef<boolean>(false);
  const finishedRef = useRef<boolean>(false);
  const playerFinishTimeRef = useRef<number | null>(null);
  const seqRef = useRef<string[]>(sequence);
  const goalRef = useRef<number>(targetWords);
  seqRef.current = sequence;
  goalRef.current = targetWords;

  useEffect(() => {
    if (phase === 'setup' && withBots) {
      setPreviewBots(createBots(botCount, difficulty));
    }
  }, [botCount, difficulty, phase, withBots]);

  const handleWordComplete = useCallback(
    (stats: { completedWords: number; wordIndex: number }) => {
      if (finishedRef.current) return;
      if (stats.completedWords >= goalRef.current) {
        finishedRef.current = true;
        playerFinishTimeRef.current = performance.now() - startTimeRef.current;
        setPlayerFinishedState(true);
      }
    },
    []
  );

  const engine = useSingleWordEngine({
    sequence,
    active: phase === 'racing' && !finishedRef.current,
    onWordComplete: handleWordComplete,
  });

  const engineRef = useRef(engine);
  engineRef.current = engine;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const finalizeRef = useRef<typeof finalize | null>(null);

  const startRace = useCallback(() => {
    const goal = getSingleWordTargetCount(durationSec);
    const seq = generateWordSequence(wordLength, Math.max(goal + 40, durationSec * 4));
    setSequence(seq);
    seqRef.current = seq;
    setTargetWords(goal);
    goalRef.current = goal;
    engine.reset();
    setSamples([]);
    setTimeLeftMs(durationSec * 1000);
    lastSampleSecRef.current = 0;
    savedRef.current = false;
    finishedRef.current = false;
    playerFinishTimeRef.current = null;
    setPlayerFinishedState(false);
    setTimerExpiredState(false);
    setRaceEvent(null);
    eventTrackerRef.current.reset();

    const activeBots = withBots ? createBots(botCount, difficulty) : [];
    botsRef.current = activeBots;

    const playerRacer: RacerState = {
      id: 'player-local',
      name: settings.playerName,
      isPlayer: true,
      car: settings.car,
      progress: 0,
      wpm: 0,
      rawWpm: 0,
      accuracy: 100,
      errors: 0,
      completedWords: 0,
      correctWords: 0,
      finished: false,
      finishTimeMs: null,
    };

    if (!withBots) {
      const ghostWpm = Math.max(40, bestSingleWordWpm || 58);
      setRacers([
        playerRacer,
        {
          id: 'ghost-pb',
          name: bestSingleWordWpm > 0 ? `PB Ghost (${ghostWpm})` : `Pace Car (${ghostWpm})`,
          isPlayer: false,
          isGhost: true,
          car: {
            modelId: settings.car.modelId,
            bodyColor: '#94a3b8',
            accentColor: '#00e5ff',
          },
          progress: 0,
          wpm: 0,
          rawWpm: 0,
          accuracy: 100,
          errors: 0,
          completedWords: 0,
          correctWords: 0,
          finished: false,
          finishTimeMs: null,
        },
      ]);
    } else {
      setRacers([playerRacer, ...activeBots.map((b) => b.racer)]);
    }

    setCountdownValue(3);
    setPhase('countdown');
    setKbOpenSignal((n) => n + 1);
  }, [durationSec, wordLength, withBots, botCount, difficulty, settings, bestSingleWordWpm, engine]);

  useEffect(() => {
    if (phase !== 'countdown') return;
    soundEngine.playCountdown(countdownValue === 0);
    const delay = countdownValue === 0 ? 420 : 720;
    const t = window.setTimeout(() => {
      if (countdownValue <= 0) {
        const now = performance.now();
        startTimeRef.current = now;
        lastTickRef.current = now;
        setPhase('racing');
      } else {
        setCountdownValue((v) => v - 1);
      }
    }, delay);
    return () => window.clearTimeout(t);
  }, [phase, countdownValue]);

  const finalize = useCallback(
    (finalRacers: RacerState[], totalElapsedMs: number, expired = false) => {
      if (savedRef.current) return;
      savedRef.current = true;
      setTimerExpiredState(expired);
      setPhase('finished');

      const outcome = RaceResultManager.evaluateOutcome(finalRacers, 'player-local', expired);
      const placement = outcome.rank;
      const snap = engine.getLiveSnapshot(totalElapsedMs);

      soundEngine.playFinish(outcome.kind === 'won');

      onSaveRecord({
        id: `swrace-${Date.now()}`,
        mode: withBots ? 'bots' : 'single-word-race',
        wpm: snap.wpm,
        rawWpm: snap.rawWpm,
        accuracy: snap.accuracy,
        durationSec: Number((totalElapsedMs / 1000).toFixed(1)),
        charsCorrect: snap.correctChars,
        charsIncorrect: snap.incorrectChars,
        wordsTyped: snap.completedWords,
        actualWordsPerMin: snap.actualWordsPerMin,
        incorrectAttempts: snap.incorrectAttempts,
        avgTimePerWordMs: snap.avgTimePerWordMs,
        fastestWordMs: snap.fastestWordMs ?? undefined,
        avgTimePerCharMs: snap.avgTimePerCharMs,
        consistency: snap.consistency,
        wordLength,
        textMode: 'single-word',
        placement,
        totalRacers: finalRacers.length,
        difficulty: withBots ? difficulty : undefined,
        won: placement === 1,
        timestamp: Date.now(),
      });
    },
    [engine, withBots, wordLength, difficulty, onSaveRecord]
  );
  finalizeRef.current = finalize;

  // Main race loop with word-by-word bot progression on the EXACT SAME sequence
  useEffect(() => {
    if (phase !== 'racing') return;

    const interval = window.setInterval(() => {
      const now = performance.now();
      const dtMs = now - lastTickRef.current;
      lastTickRef.current = now;
      const elapsed = now - startTimeRef.current;
      const remaining = Math.max(0, durationSec * 1000 - elapsed);
      setTimeLeftMs(remaining);

      const curEngine = engineRef.current;
      const curSettings = settingsRef.current;
      const snap = curEngine.getLiveSnapshot(
        finishedRef.current && playerFinishTimeRef.current ? playerFinishTimeRef.current : elapsed
      );

      const secMark = Math.floor(elapsed / 1000);
      if (!finishedRef.current && secMark > lastSampleSecRef.current) {
        lastSampleSecRef.current = secMark;
        const errs = curEngine.consumeErrorsThisSec();
        setSamples((prev) => [
          ...prev,
          { timeSec: secMark, wpm: snap.wpm, rawWpm: snap.rawWpm, errors: errs, accuracy: snap.accuracy },
        ]);
      }

      // Compute player race progress from completed words + active word fraction
      const currentTargetLen = Math.max(1, curEngine.currentWord.length);
      const fracWords = snap.completedWords + Math.min(0.95, curEngine.typed.length / currentTargetLen);
      const accPenaltyFactor = snap.accuracy < 92 ? Math.max(0.85, snap.accuracy / 100) : 1;
      const rawPct = (fracWords / goalRef.current) * 100 * accPenaltyFactor;
      const playerPct = finishedRef.current ? 100 : Math.min(99.5, rawPct);

      const playerRacer: RacerState = {
        id: 'player-local',
        name: curSettings.playerName,
        isPlayer: true,
        car: curSettings.car,
        progress: playerPct,
        wpm: snap.wpm,
        rawWpm: snap.rawWpm,
        accuracy: snap.accuracy,
        errors: snap.incorrectAttempts,
        completedWords: snap.completedWords,
        correctWords: snap.completedWords,
        finished: finishedRef.current,
        finishTimeMs: playerFinishTimeRef.current,
      };

      let nextRacers: RacerState[] = [playerRacer];

      if (!withBots) {
        const ghostWpm = Math.max(40, bestSingleWordWpm || 58);
        const avgWordChars = wordLength === 'all' ? 5 : wordLength;
        const ghostWordsPerSec = (ghostWpm * 5) / 60 / avgWordChars;
        const ghostWordsDone = Math.min(goalRef.current, (elapsed / 1000) * ghostWordsPerSec);
        const ghostPct = Math.min(100, (ghostWordsDone / goalRef.current) * 100);
        const ghostDone = ghostWordsDone >= goalRef.current;

        nextRacers.push({
          id: 'ghost-pb',
          name: bestSingleWordWpm > 0 ? `PB Ghost (${ghostWpm})` : `Pace Car (${ghostWpm})`,
          isPlayer: false,
          isGhost: true,
          car: {
            modelId: curSettings.car.modelId,
            bodyColor: '#94a3b8',
            accentColor: '#00e5ff',
          },
          progress: ghostPct,
          wpm: ghostWpm,
          rawWpm: ghostWpm,
          accuracy: 100,
          errors: 0,
          completedWords: Math.floor(ghostWordsDone),
          correctWords: Math.floor(ghostWordsDone),
          finished: ghostDone,
          finishTimeMs: ghostDone ? (goalRef.current / ghostWordsPerSec) * 1000 : null,
        });
      } else {
        botsRef.current = stepSingleWordBots(
          botsRef.current,
          dtMs,
          elapsed,
          seqRef.current,
          goalRef.current
        );
        nextRacers = [playerRacer, ...botsRef.current.map((b) => b.racer)];
      }

      const rankedNow = RaceRankingManager.rankRacers(nextRacers);
      const ev = eventTrackerRef.current.update(rankedNow, 'player-local');
      if (ev) setRaceEvent(ev);
      setRacers(rankedNow);

      const allFinished = nextRacers.every((r) => r.finished);
      if (allFinished || remaining <= 0) {
        const finalTime = playerFinishTimeRef.current ?? durationSec * 1000;
        const expired = remaining <= 0 && !finishedRef.current;
        finalizeRef.current?.(rankedNow, finalTime, expired);
      }
    }, 60);

    return () => window.clearInterval(interval);
    // Use refs so typing keystrokes NEVER tear down or freeze the bot race loop!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, durationSec, withBots, wordLength, bestSingleWordWpm]);

  const elapsedMs = phase === 'racing' ? Math.max(0, performance.now() - startTimeRef.current) : 0;
  const live = engine.getLiveSnapshot(elapsedMs);
  const remSec = phase === 'racing' ? Math.ceil(timeLeftMs / 1000) : durationSec;

  const formatTimer = (sec: number) => {
    if (sec < 60) return `${sec}s`;
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Flag className="h-6 w-6 text-[#00e5ff]" />
            Single Word Racing
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Race individual words from Position A to B. Every completed word accelerates your car.
          </p>
        </div>

        {phase !== 'setup' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPhase('setup')}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/[0.08]"
            >
              Race Setup
            </button>
            <button
              onClick={startRace}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-3.5 py-2 text-xs font-semibold text-[#00e5ff] hover:bg-[#00e5ff]/20"
            >
              <RotateCcw className="h-3.5 w-3.5" /> New Race
            </button>
          </div>
        )}
      </div>

      {/* Setup */}
      {phase === 'setup' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="panel rounded-3xl p-6 sm:p-7 lg:col-span-7 space-y-6">
            {/* Opponents toggle */}
            <div>
              <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                Opponent Mode
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setWithBots(false)}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-bold transition ${
                    !withBots
                      ? 'border-[#00e5ff]/60 bg-[#00e5ff]/15 text-[#00e5ff]'
                      : 'border-white/10 bg-white/[0.02] text-zinc-400'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" /> Solo vs PB Ghost
                </button>
                <button
                  onClick={() => setWithBots(true)}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-bold transition ${
                    withBots
                      ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-300'
                      : 'border-white/10 bg-white/[0.02] text-zinc-400'
                  }`}
                >
                  <Bot className="h-3.5 w-3.5" /> Race AI Bots (1–7)
                </button>
              </div>
            </div>

            {/* Word length + Duration */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                  Word Length
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {WORD_LENGTHS.map((wl) => (
                    <button
                      key={String(wl.value)}
                      onClick={() => setWordLength(wl.value)}
                      className={`rounded-xl border py-2.5 font-mono-telemetry text-xs font-bold transition ${
                        wordLength === wl.value
                          ? 'border-[#00e5ff]/60 bg-[#00e5ff]/15 text-[#00e5ff]'
                          : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {wl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                  Race Duration
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {DURATIONS.map((d) => (
                    <button
                      key={d.sec}
                      onClick={() => setDurationSec(d.sec)}
                      className={`rounded-xl border py-2.5 font-mono-telemetry text-xs font-bold transition ${
                        durationSec === d.sec
                          ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                          : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bot Controls */}
            {withBots && (
              <>
                <div>
                  <div className="mb-2 flex items-center justify-between text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    <span>AI Bots</span>
                    <span className="text-emerald-400 font-bold">{botCount} Bots</span>
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <button
                        key={n}
                        onClick={() => setBotCount(n)}
                        className={`rounded-xl border py-2.5 font-mono-telemetry text-sm font-bold transition ${
                          botCount === n
                            ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-300'
                            : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    Difficulty
                  </div>
                  <div className="grid gap-2 sm:grid-cols-5">
                    {DIFFICULTIES.map((d) => {
                      const cfg = BOT_DIFFICULTIES[d];
                      const active = difficulty === d;
                      return (
                        <button
                          key={d}
                          onClick={() => setDifficulty(d)}
                          className={`rounded-xl border p-2.5 text-left transition ${
                            active
                              ? 'bg-white/[0.06] text-white'
                              : 'border-white/[0.07] bg-white/[0.015] text-zinc-400 hover:bg-white/[0.04]'
                          }`}
                          style={active ? { borderColor: cfg.color } : undefined}
                        >
                          <div className="text-xs font-bold" style={{ color: active ? cfg.color : undefined }}>
                            {cfg.label}
                          </div>
                          <div className="font-mono-telemetry text-[10px] text-zinc-500">
                            {cfg.minWpm}–{cfg.maxWpm}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <button
              onClick={startRace}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00e5ff] py-4 text-sm font-bold text-[#08090c] shadow-[0_0_28px_rgba(0,229,255,0.3)] transition hover:bg-cyan-300"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Single Word Race ({getSingleWordTargetCount(durationSec)} Word Goal)
            </button>
          </div>

          <div className="panel rounded-3xl p-6 lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-zinc-300">
                Shared Word Grid
              </h3>
              <Sparkles className="h-4 w-4 text-[#00e5ff]" />
            </div>
            <p className="text-xs text-zinc-500">
              All racers follow the exact same generated sequence of{' '}
              {wordLength === 'all' ? 'mixed 3–7' : `${wordLength}-letter`} words.
            </p>
            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              <div className="flex items-center justify-between rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-3.5 py-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <CarSvg
                    modelId={settings.car.modelId}
                    bodyColor={settings.car.bodyColor}
                    accentColor={settings.car.accentColor}
                    showShadow={false}
                    className="h-7 w-14 shrink-0"
                  />
                  <span className="truncate text-xs font-bold text-[#00e5ff]">
                    {settings.playerName} (You)
                  </span>
                </div>
                <span className="text-[10px] font-mono-telemetry font-bold text-[#00e5ff]">READY</span>
              </div>
              {withBots ? (
                previewBots.map((bot, idx) => (
                  <div
                    key={bot.racer.id}
                    className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CarSvg
                        modelId={bot.racer.car.modelId}
                        bodyColor={bot.racer.car.bodyColor}
                        accentColor={bot.racer.car.accentColor}
                        showShadow={false}
                        className="h-7 w-14 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="truncate block text-xs font-semibold text-zinc-200">
                          {bot.racer.name}
                        </span>
                        <span className="text-[10px] font-mono-telemetry text-zinc-500">
                          {bot.personalityLabel}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono-telemetry text-[11px] text-zinc-400">
                      ~{bot.baseWpm} WPM
                    </span>
                  </div>
                ))
              ) : (
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                  <div className="flex items-center gap-3">
                    <CarSvg
                      modelId={settings.car.modelId}
                      bodyColor="#94a3b8"
                      accentColor="#00e5ff"
                      isGhost
                      showShadow={false}
                      className="h-7 w-14 shrink-0"
                    />
                    <span className="text-xs font-semibold text-zinc-300">
                      {bestSingleWordWpm > 0 ? 'PB Ghost' : 'Pace Car'}
                    </span>
                  </div>
                  <span className="font-mono-telemetry text-[11px] text-zinc-500">
                    {Math.max(40, bestSingleWordWpm || 58)} WPM
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Active Race Arena */}
      {phase !== 'setup' && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-9 space-y-4">
              <RaceTrack
                racers={racers}
                status={phase === 'countdown' ? 'countdown' : phase === 'racing' ? 'racing' : 'finished'}
                countdownValue={countdownValue}
                remainingSec={phase === 'racing' ? remSec : null}
                title={`Single Word GP · ${wordLength === 'all' ? 'Mixed' : `${wordLength}-Letter`} · Goal: ${targetWords} Words`}
              />

              {phase !== 'finished' && (
                <>
                  {playerFinishedState && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300">
                      <span>You completed the word goal! Watching remaining racers finish...</span>
                      <button
                        onClick={() => finalize(racers, playerFinishTimeRef.current ?? elapsedMs, false)}
                        className="rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-bold text-black hover:bg-emerald-300"
                      >
                        Skip to Results
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">WPM</div>
                        <div className="font-mono-telemetry text-2xl font-bold text-[#00e5ff]">{live.wpm}</div>
                      </div>
                      <Gauge className="h-5 w-5 text-[#00e5ff]/60" />
                    </div>

                    <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Words</div>
                        <div className="font-mono-telemetry text-2xl font-bold text-white">
                          {engine.completedWords}
                          <span className="text-xs font-normal text-zinc-500"> / {targetWords}</span>
                        </div>
                      </div>
                      <CheckCircle2 className="h-5 w-5 text-emerald-400/60" />
                    </div>

                    <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Accuracy</div>
                        <div className="font-mono-telemetry text-2xl font-bold text-emerald-400">
                          {live.accuracy}%
                        </div>
                      </div>
                      <Target className="h-5 w-5 text-emerald-400/60" />
                    </div>

                    <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Time Left</div>
                        <div className={`font-mono-telemetry text-2xl font-bold ${remSec <= 5 ? 'text-red-400' : 'text-amber-300'}`}>
                          {formatTimer(remSec)}
                        </div>
                      </div>
                      <Timer className="h-5 w-5 text-amber-400/60" />
                    </div>
                  </div>

                  <SingleWordStage
                    word={engine.currentWord}
                    wordIndex={engine.wordIndex}
                    typed={engine.typed}
                    onChange={engine.handleInput}
                    disabled={phase === 'countdown'}
                    finished={playerFinishedState}
                    errorPulse={engine.errorPulse}
                    compact
                    hint={phase === 'countdown' ? 'Lights dropping...' : 'Type the word to accelerate!'}
                  />
                </>
              )}
            </div>

            {phase !== 'finished' && (
              <div className="lg:col-span-3">
                <LiveRankingsPanel
                  ranked={RaceRankingManager.rankRacers(racers)}
                  metricLabel="WPM"
                  event={raceEvent}
                />
              </div>
            )}
          </div>

          {phase === 'finished' && (
            <RaceLeaderboard
              racers={racers}
              samples={samples}
              playerId="player-local"
              timerExpired={timerExpiredState}
              onRaceAgain={startRace}
              onDashboard={onDashboard}
            />
          )}
        </div>
      )}

      <GenZKeyboard
        visible={(phase === 'countdown' || phase === 'racing') && !playerFinishedState}
        disabled={phase === 'countdown'}
        allowMinimize={phase !== 'countdown'}
        expectedChar={engine.currentWord[engine.typed.length]}
        wpm={live.wpm}
        accuracy={live.accuracy}
        openSignal={kbOpenSignal}
        globalSoundEnabled={settings.soundEnabled}
        onChar={engine.appendChar}
        onBackspace={engine.backspaceChar}
      />
    </div>
  );
};
