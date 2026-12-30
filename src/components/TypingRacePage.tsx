import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flag,
  Bot,
  Play,
  RotateCcw,
  Gauge,
  Target,
  Clock,
  Hash,
  FileText,
  Sparkles,
} from 'lucide-react';
import { RaceTrack } from './RaceTrack';
import { TypingArea } from './TypingArea';
import { RaceLeaderboard } from './RaceLeaderboard';
import { LiveRankingsPanel } from './LiveRankingsPanel';
import { CarSvg } from './CarSvg';
import { generateRaceText } from '../data/texts';
import {
  checkPrivateStoryAvailable,
  fetchPrivateStoryParagraph,
} from '../utils/privateStoryClient';
import type { ContentTypeFilter, ParagraphDifficulty } from '../content/paragraphLibrary';
import {
  BOT_DIFFICULTIES,
  type BotSimProfile,
  createBots,
  stepBots,
} from '../utils/bots';
import {
  RaceEventTracker,
  RaceRankingManager,
  RaceResultManager,
  type RaceEventNotification,
} from '../engine/raceCore';
import { calculateTypingMetrics, formatTimeMs } from '../utils/storage';
import { soundEngine } from '../utils/sound';
import type {
  BotDifficulty,
  GameRecord,
  PlayerSettings,
  RacerState,
  TextLength,
  TextMode,
  WpmSample,
} from '../types';

interface TypingRacePageProps {
  mode: 'race' | 'bots';
  settings: PlayerSettings;
  bestRaceWpm: number;
  onSaveRecord: (record: GameRecord) => void;
  onDashboard: () => void;
  onSwitchToSingleWordBots?: () => void;
}

const DIFFICULTIES: BotDifficulty[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];

export const TypingRacePage: React.FC<TypingRacePageProps> = ({
  mode,
  settings,
  bestRaceWpm,
  onSaveRecord,
  onDashboard,
  onSwitchToSingleWordBots,
}) => {
  const [textMode, setTextMode] = useState<TextMode>('paragraph');
  const [textLength, setTextLength] = useState<TextLength>('medium');
  const [contentType, setContentType] = useState<ContentTypeFilter>('mixed');
  const [textDifficulty, setTextDifficulty] = useState<ParagraphDifficulty | 'all'>('all');
  const [botCount, setBotCount] = useState<number>(3);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');

  const [phase, setPhase] = useState<'setup' | 'countdown' | 'racing' | 'finished'>(
    mode === 'bots' ? 'setup' : 'setup'
  );
  const [countdownValue, setCountdownValue] = useState<number>(3);
  const [text, setText] = useState<string>(() => generateRaceText('paragraph', 'medium'));
  const [typed, setTyped] = useState<string>('');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [samples, setSamples] = useState<WpmSample[]>([]);
  const [previewBots, setPreviewBots] = useState<BotSimProfile[]>(() =>
    createBots(3, 'medium')
  );
  const [racers, setRacers] = useState<RacerState[]>([]);
  const [raceEvent, setRaceEvent] = useState<RaceEventNotification | null>(null);
  const [playerFinishedState, setPlayerFinishedState] = useState(false);
  const [featuredLabel, setFeaturedLabel] = useState<string | null>(null);
  const [useFeaturedPassage, setUseFeaturedPassage] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void checkPrivateStoryAvailable().then((info) => {
      if (!cancelled && info) setFeaturedLabel(info.label || 'Featured Passage');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const botsRef = useRef<BotSimProfile[]>([]);
  const eventTrackerRef = useRef(new RaceEventTracker());
  const playerFinishedRef = useRef(false);
  const playerFinishTimeRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const lastTickRef = useRef<number>(0);
  const lastSampleSecRef = useRef<number>(0);
  const keystrokesRef = useRef({ total: 0, correct: 0, errorsThisSec: 0 });
  const typedRef = useRef('');
  const textRef = useRef(text);
  const recordSavedRef = useRef(false);
  const lastSurgeRef = useRef(0);
  const ghostTargetWpmRef = useRef(Math.max(45, bestRaceWpm || 60));

  typedRef.current = typed;
  textRef.current = text;

  // Refresh bot preview when user changes count/difficulty/textDifficulty in setup
  useEffect(() => {
    if (mode === 'bots' && phase === 'setup') {
      setPreviewBots(createBots(botCount, difficulty, undefined, textDifficulty));
    }
  }, [botCount, difficulty, textDifficulty, mode, phase]);

  // Reset cleanly when switching between Solo Race and Vs Bots
  useEffect(() => {
    setPhase('setup');
    setTyped('');
    setElapsedMs(0);
    setSamples([]);
    playerFinishedRef.current = false;
    playerFinishTimeRef.current = null;
    recordSavedRef.current = false;
    setPlayerFinishedState(false);
    setRaceEvent(null);
    eventTrackerRef.current.reset();
  }, [mode]);

  const buildInitialRacers = useCallback(
    (activeBots: BotSimProfile[]): RacerState[] => {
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
        finished: false,
        finishTimeMs: null,
      };

      if (mode === 'race') {
        const ghostWpm = Math.max(40, bestRaceWpm || 62);
        ghostTargetWpmRef.current = ghostWpm;
        const ghostRacer: RacerState = {
          id: 'ghost-pb',
          name: bestRaceWpm > 0 ? `PB Ghost (${ghostWpm})` : `Pace Car (${ghostWpm})`,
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
          finished: false,
          finishTimeMs: null,
        };
        return [playerRacer, ghostRacer];
      }

      return [playerRacer, ...activeBots.map((b) => b.racer)];
    },
    [settings, mode, bestRaceWpm]
  );

  const startRace = useCallback(async () => {
    let newText = generateRaceText(textMode, textLength, undefined, textDifficulty, contentType);
    if (textMode === 'paragraph') {
      const targetLines = textLength === 'short' ? 3 : textLength === 'long' ? 8 : 5;
      const privateEntry = await fetchPrivateStoryParagraph(targetLines, 'race', {
        select: useFeaturedPassage,
      });
      if (privateEntry) newText = privateEntry.text;
    }
    setText(newText);
    textRef.current = newText;
    setTyped('');
    typedRef.current = '';
    setElapsedMs(0);
    setSamples([]);
    keystrokesRef.current = { total: 0, correct: 0, errorsThisSec: 0 };
    lastSampleSecRef.current = 0;
    playerFinishedRef.current = false;
    playerFinishTimeRef.current = null;
    recordSavedRef.current = false;
    setPlayerFinishedState(false);
    setRaceEvent(null);
    eventTrackerRef.current.reset();

    const activeBots =
      mode === 'bots'
        ? createBots(botCount, difficulty, undefined, textDifficulty)
        : [];
    botsRef.current = activeBots;
    setRacers(buildInitialRacers(activeBots));
    setCountdownValue(3);
    setPhase('countdown');
  }, [textMode, textLength, textDifficulty, contentType, mode, botCount, difficulty, useFeaturedPassage, buildInitialRacers]);

  // Countdown sequence: 3 -> 2 -> 1 -> GO!
  useEffect(() => {
    if (phase !== 'countdown') return;
    soundEngine.playCountdown(countdownValue === 0);

    const delay = countdownValue === 0 ? 450 : 750;
    const timer = window.setTimeout(() => {
      if (countdownValue <= 0) {
        const now = performance.now();
        startTimeRef.current = now;
        lastTickRef.current = now;
        setPhase('racing');
      } else {
        setCountdownValue((v) => v - 1);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [phase, countdownValue]);

  const finalizeAndSave = useCallback(
    (finalRacers: RacerState[], totalElapsedMs: number) => {
      if (recordSavedRef.current) return;
      recordSavedRef.current = true;

      const outcome = RaceResultManager.evaluateOutcome(finalRacers, 'player-local', false);
      const playerPos = outcome.rank;
      const pRacer = outcome.player;
      if (!pRacer) return;

      const metrics = calculateTypingMetrics(
        textRef.current,
        typedRef.current,
        totalElapsedMs,
        keystrokesRef.current.total,
        keystrokesRef.current.correct
      );

      setSamples((prev) => {
        const sec = Math.max(1, Math.round(totalElapsedMs / 1000));
        if (prev.some((s) => s.timeSec === sec)) return prev;
        return [
          ...prev,
          { timeSec: sec, wpm: metrics.wpm, rawWpm: metrics.rawWpm, errors: keystrokesRef.current.errorsThisSec },
        ];
      });

      soundEngine.playFinish(playerPos === 1);

      onSaveRecord({
        id: `${mode}-${Date.now()}`,
        mode,
        wpm: metrics.wpm,
        rawWpm: metrics.rawWpm,
        accuracy: metrics.accuracy,
        durationSec: Number((totalElapsedMs / 1000).toFixed(1)),
        charsCorrect: metrics.correctChars,
        charsIncorrect: metrics.incorrectChars,
        wordsTyped: metrics.wordsTyped,
        timestamp: Date.now(),
        textMode,
        placement: playerPos,
        totalRacers: finalRacers.length,
        difficulty: mode === 'bots' ? difficulty : undefined,
        won: playerPos === 1,
      });
    },
    [mode, difficulty, textMode, onSaveRecord]
  );

  // Main race simulation loop (bots / ghost + timer + telemetry)
  useEffect(() => {
    if (phase !== 'racing') return;

    const interval = window.setInterval(() => {
      const now = performance.now();
      const dtMs = now - lastTickRef.current;
      lastTickRef.current = now;
      const totalElapsed = now - startTimeRef.current;
      setElapsedMs(totalElapsed);

      const playerMetrics = calculateTypingMetrics(
        textRef.current,
        typedRef.current,
        playerFinishedRef.current && playerFinishTimeRef.current
          ? playerFinishTimeRef.current
          : totalElapsed,
        keystrokesRef.current.total,
        keystrokesRef.current.correct
      );

      // 1-second telemetry sample while player is still racing
      const secMark = Math.floor(totalElapsed / 1000);
      if (!playerFinishedRef.current && secMark > lastSampleSecRef.current) {
        lastSampleSecRef.current = secMark;
        const errs = keystrokesRef.current.errorsThisSec;
        keystrokesRef.current.errorsThisSec = 0;
        setSamples((prev) => [
          ...prev,
          {
            timeSec: secMark,
            wpm: playerMetrics.wpm,
            rawWpm: playerMetrics.rawWpm,
            errors: errs,
          },
        ]);
      }

      const playerRacer: RacerState = {
        id: 'player-local',
        name: settings.playerName,
        isPlayer: true,
        car: settings.car,
        progress: playerFinishedRef.current ? 100 : playerMetrics.raceProgress,
        wpm: playerMetrics.wpm,
        rawWpm: playerMetrics.rawWpm,
        accuracy: playerMetrics.accuracy,
        errors: playerMetrics.incorrectChars,
        finished: playerFinishedRef.current,
        finishTimeMs: playerFinishTimeRef.current,
      };

      let nextRacers: RacerState[] = [playerRacer];

      if (mode === 'race') {
        const ghostWpm = ghostTargetWpmRef.current;
        const ghostCps = (ghostWpm * 5) / 60;
        const ghostChars = Math.min(textRef.current.length, (totalElapsed / 1000) * ghostCps);
        const ghostPct = (ghostChars / textRef.current.length) * 100;
        const ghostFinished = ghostChars >= textRef.current.length;
        const ghostTime = (textRef.current.length / ghostCps) * 1000;

        nextRacers.push({
          id: 'ghost-pb',
          name: bestRaceWpm > 0 ? `PB Ghost (${ghostWpm})` : `Pace Car (${ghostWpm})`,
          isPlayer: false,
          isGhost: true,
          car: {
            modelId: settings.car.modelId,
            bodyColor: '#94a3b8',
            accentColor: '#00e5ff',
          },
          progress: ghostFinished ? 100 : ghostPct,
          wpm: ghostWpm,
          rawWpm: ghostWpm,
          accuracy: 100,
          errors: 0,
          finished: ghostFinished,
          finishTimeMs: ghostFinished ? ghostTime : null,
        });
      } else {
        botsRef.current = stepBots(
          botsRef.current,
          dtMs,
          totalElapsed,
          textRef.current.length
        );
        nextRacers = [playerRacer, ...botsRef.current.map((b) => b.racer)];
      }

      const rankedNow = RaceRankingManager.rankRacers(nextRacers);
      const ev = eventTrackerRef.current.update(rankedNow, 'player-local');
      if (ev) setRaceEvent(ev);
      setRacers(rankedNow);

      // Race continues for remaining bots until ALL participants finish!
      const allFinished = nextRacers.every((r) => r.finished);
      if (allFinished) {
        setPhase('finished');
        finalizeAndSave(nextRacers, playerFinishTimeRef.current ?? totalElapsed);
      }
    }, 60);

    return () => window.clearInterval(interval);
  }, [phase, mode, settings, bestRaceWpm, finalizeAndSave]);

  const handleTypingChange = (next: string) => {
    if (phase !== 'racing' || playerFinishedRef.current) return;
    const prev = typedRef.current;

    if (next.length > prev.length) {
      const idx = next.length - 1;
      const isCorrect = next[idx] === textRef.current[idx];
      keystrokesRef.current.total++;
      if (isCorrect) {
        keystrokesRef.current.correct++;
      } else {
        keystrokesRef.current.errorsThisSec++;
      }
      soundEngine.playKey(isCorrect);
    }

    setTyped(next);
    typedRef.current = next;

    const now = performance.now();
    const elapsed = now - startTimeRef.current;
    const metrics = calculateTypingMetrics(
      textRef.current,
      next,
      elapsed,
      keystrokesRef.current.total,
      keystrokesRef.current.correct
    );

    // Subtle acceleration surge audio on high speed streaks
    if (metrics.wpm >= 75 && metrics.incorrectChars === 0 && now - lastSurgeRef.current > 4500) {
      lastSurgeRef.current = now;
      soundEngine.playAccelSurge();
    }

    if (metrics.isComplete) {
      playerFinishedRef.current = true;
      playerFinishTimeRef.current = elapsed;
      setPlayerFinishedState(true);
    }
  };

  const liveMetrics = calculateTypingMetrics(
    text,
    typed,
    playerFinishedRef.current && playerFinishTimeRef.current ? playerFinishTimeRef.current : elapsedMs,
    keystrokesRef.current.total,
    keystrokesRef.current.correct
  );

  const hasUncorrectedEndError =
    phase === 'racing' && typed.length >= text.length && liveMetrics.incorrectChars > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            {mode === 'bots' ? (
              <Bot className="h-6 w-6 text-emerald-400" />
            ) : (
              <Flag className="h-6 w-6 text-[#00e5ff]" />
            )}
            {mode === 'bots' ? 'Play with Bots' : 'Typing Race'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            {mode === 'bots'
              ? 'Customize your AI grid from 1 to 7 rivals and battle for P1.'
              : 'Sprint from Position A to B against your Personal Best ghost car.'}
          </p>
        </div>

        {phase === 'setup' && mode === 'bots' && onSwitchToSingleWordBots && (
          <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0e1017] p-1">
            <span className="rounded-lg bg-[#00e5ff]/15 px-3 py-1.5 text-xs font-semibold text-[#00e5ff]">
              Paragraph Race
            </span>
            <button
              onClick={onSwitchToSingleWordBots}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-zinc-400 transition hover:bg-white/[0.05] hover:text-white"
            >
              Single Word Race
            </button>
          </div>
        )}

        {phase !== 'setup' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPhase('setup')}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-white/[0.08]"
            >
              Race Setup
            </button>
            <button
              onClick={startRace}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-3.5 py-2 text-xs font-semibold text-[#00e5ff] transition hover:bg-[#00e5ff]/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Race
            </button>
          </div>
        )}
      </div>

      {/* Setup Screen */}
      {phase === 'setup' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="panel rounded-3xl p-6 sm:p-7 lg:col-span-7 space-y-6">
            {/* Mode & Length */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                  Passage Type
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setTextMode('paragraph')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                      textMode === 'paragraph'
                        ? 'border-[#00e5ff]/50 bg-[#00e5ff]/12 text-[#00e5ff]'
                        : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" /> Paragraph
                  </button>
                  <button
                    onClick={() => setTextMode('words')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                      textMode === 'words'
                        ? 'border-[#00e5ff]/50 bg-[#00e5ff]/12 text-[#00e5ff]'
                        : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Hash className="h-3.5 w-3.5" /> Random Words
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                  Track Distance
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['short', 'medium', 'long'] as TextLength[]).map((len) => (
                    <button
                      key={len}
                      onClick={() => setTextLength(len)}
                      className={`rounded-xl border py-2.5 text-xs font-semibold capitalize transition ${
                        textLength === len
                          ? 'border-[#00e5ff]/50 bg-[#00e5ff]/12 text-[#00e5ff]'
                          : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {len}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {textMode === 'paragraph' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    Content Type
                  </div>
                  <div className={`grid gap-1.5 ${featuredLabel ? 'grid-cols-3' : 'grid-cols-2'}`}>
                    {featuredLabel && (
                      <button
                        type="button"
                        onClick={() => setUseFeaturedPassage((v) => !v)}
                        className={`rounded-xl border py-2 text-xs font-semibold transition ${
                          useFeaturedPassage
                            ? 'border-[#00e5ff]/55 bg-[#00e5ff]/15 text-[#00e5ff]'
                            : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {featuredLabel}
                      </button>
                    )}
                    {([
                      { id: 'mixed', label: 'All DSA' },
                      { id: 'paragraph', label: 'Definitions' },
                    ] as const).map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          setUseFeaturedPassage(false);
                          setContentType(c.id);
                        }}
                        className={`rounded-xl border py-2 text-xs font-semibold transition ${
                          !useFeaturedPassage && contentType === c.id
                            ? 'border-[#00e5ff]/55 bg-[#00e5ff]/12 text-[#00e5ff]'
                            : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white'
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
                            : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {mode === 'bots' && (
              <>
                {/* Bot Count */}
                <div>
                  <div className="mb-2 flex items-center justify-between text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    <span>AI Opponents</span>
                    <span className="text-emerald-400 font-bold">
                      {botCount} {botCount === 1 ? 'Bot' : 'Bots'} ({botCount + 1} Lanes)
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <button
                        key={n}
                        onClick={() => setBotCount(n)}
                        className={`rounded-xl border py-2.5 font-mono-telemetry text-sm font-bold transition ${
                          botCount === n
                            ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-300 shadow-[0_0_16px_rgba(34,197,94,0.18)]'
                            : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bot Difficulty */}
                <div>
                  <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    Difficulty Tier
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
                          style={
                            active ? { borderColor: cfg.color, boxShadow: `0 0 18px ${cfg.color}22` } : undefined
                          }
                        >
                          <div className="text-xs font-bold" style={{ color: active ? cfg.color : undefined }}>
                            {cfg.label}
                          </div>
                          <div className="mt-0.5 font-mono-telemetry text-[10px] text-zinc-500">
                            {cfg.minWpm}–{cfg.maxWpm}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-zinc-500">
                    {BOT_DIFFICULTIES[difficulty].description}
                  </p>
                </div>
              </>
            )}

            <button
              onClick={startRace}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00e5ff] px-6 py-4 text-sm font-bold text-[#08090c] shadow-[0_0_28px_rgba(0,229,255,0.3)] transition hover:bg-cyan-300 active:scale-[0.99]"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Race
            </button>
          </div>

          {/* Starting Grid Preview */}
          <div className="panel rounded-3xl p-6 lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-zinc-300">
                Starting Grid Preview
              </h3>
              <Sparkles className="h-4 w-4 text-[#00e5ff]" />
            </div>

            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {/* Player slot */}
              <div className="flex items-center justify-between rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-3.5 py-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <CarSvg
                    modelId={settings.car.modelId}
                    bodyColor={settings.car.bodyColor}
                    accentColor={settings.car.accentColor}
                    showShadow={false}
                    className="h-7 w-14 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#00e5ff]">
                      {settings.playerName} (You)
                    </div>
                    <div className="text-[10px] font-mono-telemetry text-zinc-400">Lane 1</div>
                  </div>
                </div>
                <span className="rounded bg-[#00e5ff]/20 px-2 py-0.5 text-[10px] font-mono-telemetry font-bold text-[#00e5ff]">
                  READY
                </span>
              </div>

              {mode === 'race' ? (
                <div className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <CarSvg
                      modelId={settings.car.modelId}
                      bodyColor="#94a3b8"
                      accentColor="#00e5ff"
                      isGhost
                      showShadow={false}
                      className="h-7 w-14 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-zinc-300">
                        {bestRaceWpm > 0 ? 'Personal Best Ghost' : 'Target Pace Car'}
                      </div>
                      <div className="text-[10px] font-mono-telemetry text-zinc-500">
                        Steady {Math.max(40, bestRaceWpm || 62)} WPM
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono-telemetry text-zinc-500">GHOST</span>
                </div>
              ) : (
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
                        <div className="truncate text-xs font-semibold text-zinc-200">
                          {bot.racer.name}
                        </div>
                        <div className="text-[10px] font-mono-telemetry text-zinc-500">
                          Lane {idx + 2} · {bot.personalityLabel}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-telemetry text-[11px] font-semibold text-zinc-400">
                      ~{bot.baseWpm} WPM
                    </span>
                  </div>
                ))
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
                title={
                  mode === 'bots'
                    ? `AI Grand Prix · ${BOT_DIFFICULTIES[difficulty].label} (${botCount + 1} Cars)`
                    : 'Solo Sprint · Beat Your Ghost'
                }
              />

              {phase !== 'finished' && (
                <>
                  {playerFinishedState && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300">
                      <span>You crossed the finish line! Remaining racers are finishing...</span>
                      <button
                        onClick={() => {
                          setPhase('finished');
                          finalizeAndSave(racers, playerFinishTimeRef.current ?? elapsedMs);
                        }}
                        className="rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-bold text-black hover:bg-emerald-300"
                      >
                        Skip to Results
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Speed</div>
                        <div className="font-mono-telemetry text-2xl font-bold text-[#00e5ff]">
                          {liveMetrics.wpm} <span className="text-xs font-normal text-zinc-500">WPM</span>
                        </div>
                      </div>
                      <Gauge className="h-5 w-5 text-[#00e5ff]/60" />
                    </div>

                    <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Accuracy</div>
                        <div className="font-mono-telemetry text-2xl font-bold text-emerald-400">
                          {liveMetrics.accuracy}%
                        </div>
                      </div>
                      <Target className="h-5 w-5 text-emerald-400/60" />
                    </div>

                    <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Progress</div>
                        <div className="font-mono-telemetry text-2xl font-bold text-white">
                          {playerFinishedState ? 100 : Math.round(liveMetrics.raceProgress)}%
                        </div>
                      </div>
                      <Flag className="h-5 w-5 text-zinc-500" />
                    </div>

                    <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Elapsed</div>
                        <div className="font-mono-telemetry text-2xl font-bold text-amber-300">
                          {formatTimeMs(elapsedMs)}
                        </div>
                      </div>
                      <Clock className="h-5 w-5 text-amber-400/60" />
                    </div>
                  </div>

                  <TypingArea
                    text={text}
                    typed={typed}
                    onChange={handleTypingChange}
                    disabled={phase === 'countdown'}
                    finished={playerFinishedState}
                    hasUncorrectedEndError={hasUncorrectedEndError}
                    placeholderHint={
                      phase === 'countdown'
                        ? 'Lights dropping — fingers ready!'
                        : 'Type accurately to accelerate!'
                    }
                    compact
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
              onRaceAgain={startRace}
              onDashboard={onDashboard}
            />
          )}
        </div>
      )}
    </div>
  );
};
