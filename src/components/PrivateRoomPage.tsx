import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  Users,
  Plus,
  LogIn,
  Copy,
  Check,
  Crown,
  Play,
  LogOut,
  Wifi,
  WifiOff,
  Terminal,
  Gauge,
  Target,
  Clock,
  Hash,
  FileText,
  Zap,
  CheckCircle2,
  Crosshair,
  Sliders,
} from 'lucide-react';
import { RaceTrack } from './RaceTrack';
import { TypingArea } from './TypingArea';
import { SingleWordStage } from './SingleWordStage';
import { GenZKeyboard } from './GenZKeyboard';
import { LetterReflexRoomArena } from './LetterReflexRoomArena';
import { RaceLeaderboard } from './RaceLeaderboard';
import { CarSvg } from './CarSvg';
import { useSingleWordEngine } from '../hooks/useSingleWordEngine';
import { FULL_ALPHABET, HOME_ROW_PRESET, LETTER_DURATION_OPTIONS } from '../utils/letterReflex';
import { calculateTypingMetrics, formatTimeMs } from '../utils/storage';
import { soundEngine } from '../utils/sound';
import type {
  GameRecord,
  LetterCaseMode,
  LetterDurationSec,
  ParagraphLineCount,
  PlayerSettings,
  RacerState,
  RoomGameMode,
  RoomSettings,
  RoomSnapshot,
  TextMode,
  WordLengthOption,
  WpmSample,
} from '../types';

interface PrivateRoomPageProps {
  settings: PlayerSettings;
  initialRoomCode?: string | null;
  initialTab?: 'create' | 'join';
  initialGameMode?: RoomGameMode;
  onSaveRecord: (record: GameRecord) => void;
  onDashboard: () => void;
}

const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  gameMode: 'paragraph',
  maxPlayers: 4,
  textMode: 'paragraph',
  textLength: 'medium',
  paragraphLines: 4,
  paragraphDifficulty: 'all',
  wordLength: 4,
  durationSec: 60,
  letterDurationSec: 2,
  letterCaseMode: 'upper',
  excludeConfusing: false,
  customAlphabet: [],
  customChallengeType: 'mixed',
};

const WORD_LENGTH_OPTIONS: Array<{ value: WordLengthOption; label: string }> = [
  { value: 3, label: '3L' },
  { value: 4, label: '4L' },
  { value: 5, label: '5L' },
  { value: 6, label: '6L' },
  { value: 7, label: '7L' },
  { value: 'all', label: 'All' },
];

const SINGLE_WORD_DURATIONS = [
  { sec: 30, label: '30s' },
  { sec: 60, label: '1m' },
  { sec: 120, label: '2m' },
  { sec: 180, label: '3m' },
  { sec: 300, label: '5m' },
];

const PARAGRAPH_LINES: ParagraphLineCount[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const PrivateRoomPage: React.FC<PrivateRoomPageProps> = ({
  settings,
  initialRoomCode,
  initialTab,
  initialGameMode,
  onSaveRecord,
  onDashboard,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>(
    initialRoomCode ? 'join' : initialTab || 'create'
  );
  const [joinCode, setJoinCode] = useState(initialRoomCode?.toUpperCase() || '');
  const [createSettings, setCreateSettings] = useState<RoomSettings>(() => ({
    ...DEFAULT_ROOM_SETTINGS,
    gameMode: initialGameMode || 'paragraph',
  }));

  const [connStatus, setConnStatus] = useState<'connecting' | 'connected' | 'offline'>('connecting');
  const [socketId, setSocketId] = useState<string>('');
  const [room, setRoom] = useState<RoomSnapshot | null>(null);

  useEffect(() => {
    if (initialGameMode && !room) {
      setCreateSettings((s) => ({ ...s, gameMode: initialGameMode }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialGameMode]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const [typed, setTyped] = useState('');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [samples, setSamples] = useState<WpmSample[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const typedRef = useRef('');
  const textRef = useRef('');
  const roomRef = useRef<RoomSnapshot | null>(null);
  const startTimeRef = useRef<number>(0);
  const lastSampleSecRef = useRef<number>(0);
  const lastEmitRef = useRef<number>(0);
  const keystrokesRef = useRef({ total: 0, correct: 0, errorsThisSec: 0 });
  const finishedRef = useRef(false);
  const savedRef = useRef(false);
  const prevRoomStatusRef = useRef<RoomSnapshot['status'] | null>(null);
  const prevCountdownRef = useRef<number | null>(null);

  typedRef.current = typed;
  textRef.current = room?.text || '';
  roomRef.current = room;

  useEffect(() => {
    if (initialTab && !room) {
      setTab(initialTab);
    }
  }, [initialTab, room]);

  // Reusable single-word engine synchronized to server wordSequence
  const handleSwWordComplete = useCallback(
    (stats: { completedWords: number }) => {
      const r = roomRef.current;
      if (!r || r.status !== 'racing' || finishedRef.current) return;
      const elapsed = performance.now() - startTimeRef.current;
      const snap = swEngineRef.current?.getLiveSnapshot(elapsed);
      if (!snap) return;

      const isDone = stats.completedWords >= r.targetWords;
      if (isDone) finishedRef.current = true;

      const pct = isDone ? 100 : Math.min(99.5, (stats.completedWords / Math.max(1, r.targetWords)) * 100);
      socketRef.current?.emit('race:progress', {
        code: r.code,
        progress: pct,
        wpm: snap.wpm,
        rawWpm: snap.rawWpm,
        accuracy: snap.accuracy,
        errors: snap.incorrectAttempts,
        completedWords: stats.completedWords,
        correctWords: stats.completedWords,
        finished: isDone,
        finishTimeMs: isDone ? elapsed : undefined,
      });
    },
    []
  );

  const swEngine = useSingleWordEngine({
    sequence: room?.wordSequence || [],
    active: !!room && room.status === 'racing' && room.settings.gameMode === 'single-word' && !finishedRef.current,
    onWordComplete: handleSwWordComplete,
  });

  const swEngineRef = useRef(swEngine);
  swEngineRef.current = swEngine;

  const socketUrl = useMemo(() => {
    const socketEnv = import.meta.env.VITE_SOCKET_URL;
    const apiEnv = import.meta.env.VITE_API_URL;
    const raw = socketEnv || apiEnv || '';
    return String(raw).trim().length > 0 ? String(raw).trim().replace(/\/+$/, '') : undefined;
  }, []);

  useEffect(() => {
    const socket = io(socketUrl, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnectionAttempts: 5,
      timeout: 5000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnStatus('connected');
      setSocketId(socket.id || '');
      setErrorMsg(null);
    });
    socket.on('connect_error', () => setConnStatus('offline'));
    socket.on('disconnect', () => setConnStatus('offline'));
    socket.on('room:update', (snapshot: RoomSnapshot) => {
      setRoom(snapshot);
      setErrorMsg(null);
    });
    socket.on('room:error', (payload: { message: string }) => {
      setErrorMsg(payload?.message || 'Room action failed.');
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [socketUrl]);

  // Lifecycle transitions
  useEffect(() => {
    if (!room) {
      prevRoomStatusRef.current = null;
      return;
    }

    const prevStatus = prevRoomStatusRef.current;
    if (room.status === 'countdown' && room.countdownValue !== prevCountdownRef.current) {
      prevCountdownRef.current = room.countdownValue;
      soundEngine.playCountdown(room.countdownValue === 0);
    }

    if (room.status === 'countdown' && prevStatus !== 'countdown') {
      setTyped('');
      typedRef.current = '';
      swEngineRef.current.reset();
      setElapsedMs(0);
      setSamples([]);
      keystrokesRef.current = { total: 0, correct: 0, errorsThisSec: 0 };
      lastSampleSecRef.current = 0;
      finishedRef.current = false;
      savedRef.current = false;
    }

    if (room.status === 'racing' && prevStatus !== 'racing') {
      startTimeRef.current = performance.now();
    }

    if (room.status === 'finished' && prevStatus !== 'finished' && !savedRef.current) {
      savedRef.current = true;
      const myPlayer = room.players.find((p) => p.id === socketId);
      const sorted = [...room.players].sort((a, b) => {
        if (a.finished && b.finished) return (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0);
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.progress - a.progress;
      });
      const placement = sorted.findIndex((p) => p.id === socketId) + 1;
      soundEngine.playFinish(placement === 1);

      if (myPlayer) {
        const finalDur = myPlayer.finishTimeMs ?? elapsedMs;
        if (room.settings.gameMode === 'letter-reflex') {
          onSaveRecord({
            id: `private-rfx-${Date.now()}`,
            mode: 'private',
            wpm: Math.round((myPlayer.lpm ?? 0) / 5),
            rawWpm: Math.round((myPlayer.lpm ?? 0) / 5),
            accuracy: myPlayer.accuracy,
            durationSec: Number((finalDur / 1000).toFixed(1)),
            charsCorrect: myPlayer.correctLetters ?? 0,
            charsIncorrect: myPlayer.errors,
            wordsTyped: myPlayer.correctLetters ?? 0,
            textMode: 'words',
            placement,
            totalRacers: room.players.length,
            won: placement === 1,
            timestamp: Date.now(),
          });
        } else if (room.settings.gameMode === 'single-word') {
          const snap = swEngineRef.current.getLiveSnapshot(finalDur);
          onSaveRecord({
            id: `private-sw-${Date.now()}`,
            mode: 'private',
            wpm: myPlayer.wpm || snap.wpm,
            rawWpm: snap.rawWpm,
            accuracy: myPlayer.accuracy || snap.accuracy,
            durationSec: Number((finalDur / 1000).toFixed(1)),
            charsCorrect: snap.correctChars,
            charsIncorrect: snap.incorrectChars,
            wordsTyped: myPlayer.completedWords ?? snap.completedWords,
            actualWordsPerMin: snap.actualWordsPerMin,
            wordLength: room.settings.wordLength,
            textMode: 'single-word',
            placement,
            totalRacers: room.players.length,
            won: placement === 1,
            timestamp: Date.now(),
          });
        } else {
          const m = calculateTypingMetrics(
            room.text,
            typedRef.current,
            finalDur,
            keystrokesRef.current.total,
            keystrokesRef.current.correct
          );
          onSaveRecord({
            id: `private-${Date.now()}`,
            mode: 'private',
            wpm: myPlayer.wpm || m.wpm,
            rawWpm: m.rawWpm,
            accuracy: myPlayer.accuracy || m.accuracy,
            durationSec: Number((finalDur / 1000).toFixed(1)),
            charsCorrect: m.correctChars,
            charsIncorrect: m.incorrectChars,
            wordsTyped: m.wordsTyped,
            paragraphLines: room.settings.paragraphLines,
            textMode: room.settings.textMode,
            placement,
            totalRacers: room.players.length,
            won: placement === 1,
            timestamp: Date.now(),
          });
        }
      }
    }

    prevRoomStatusRef.current = room.status;
  }, [room, socketId, elapsedMs, onSaveRecord]);

  // Live race timer + samples + periodic single-word car progress emit
  useEffect(() => {
    if (!room || room.status !== 'racing') return;

    const timer = window.setInterval(() => {
      const elapsed = performance.now() - startTimeRef.current;
      setElapsedMs(elapsed);

      const secMark = Math.floor(elapsed / 1000);
      if (!finishedRef.current && secMark > lastSampleSecRef.current) {
        lastSampleSecRef.current = secMark;
        if (room.settings.gameMode === 'single-word') {
          const snap = swEngineRef.current.getLiveSnapshot(elapsed);
          const errs = swEngineRef.current.consumeErrorsThisSec();
          setSamples((prev) => [
            ...prev,
            { timeSec: secMark, wpm: snap.wpm, rawWpm: snap.rawWpm, errors: errs, accuracy: snap.accuracy },
          ]);
        } else {
          const m = calculateTypingMetrics(
            textRef.current,
            typedRef.current,
            elapsed,
            keystrokesRef.current.total,
            keystrokesRef.current.correct
          );
          const errs = keystrokesRef.current.errorsThisSec;
          keystrokesRef.current.errorsThisSec = 0;
          setSamples((prev) => [
            ...prev,
            { timeSec: secMark, wpm: m.wpm, rawWpm: m.rawWpm, errors: errs, accuracy: m.accuracy },
          ]);
        }
      }

      // Live fractional progress emit during single-word typing
      if (room.settings.gameMode === 'single-word' && !finishedRef.current) {
        const now = performance.now();
        if (now - lastEmitRef.current > 110) {
          lastEmitRef.current = now;
          const snap = swEngineRef.current.getLiveSnapshot(elapsed);
          const wordFrac =
            swEngineRef.current.typed.length / Math.max(1, swEngineRef.current.currentWord.length);
          const pct = Math.min(99.5, ((snap.completedWords + wordFrac) / Math.max(1, room.targetWords)) * 100);
          socketRef.current?.emit('race:progress', {
            code: room.code,
            progress: pct,
            wpm: snap.wpm,
            rawWpm: snap.rawWpm,
            accuracy: snap.accuracy,
            errors: snap.incorrectAttempts,
            completedWords: snap.completedWords,
            correctWords: snap.completedWords,
            finished: false,
          });
        }
      }

      if (elapsed >= room.settings.durationSec * 1000 && !finishedRef.current) {
        socketRef.current?.emit('race:timeout', { code: room.code });
      }
    }, 90);

    return () => window.clearInterval(timer);
  }, [room]);

  useEffect(() => {
    if (room && room.status === 'lobby' && socketRef.current?.connected) {
      socketRef.current.emit('room:update-player', {
        code: room.code,
        name: settings.playerName,
        car: settings.car,
      });
    }
  }, [settings.playerName, settings.car, room?.code, room?.status]);

  const handleCreateRoom = () => {
    if (!socketRef.current?.connected) {
      setErrorMsg('Real-time server is offline. Run `npm run dev` to start Socket.IO.');
      return;
    }
    setErrorMsg(null);
    socketRef.current.emit('room:create', {
      player: { name: settings.playerName, car: settings.car },
      settings: createSettings,
    });
  };

  const handleJoinRoom = () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4) {
      setErrorMsg('Please enter a valid room code.');
      return;
    }
    if (!socketRef.current?.connected) {
      setErrorMsg('Real-time server is offline. Run `npm run dev` to start Socket.IO.');
      return;
    }
    setErrorMsg(null);
    socketRef.current.emit('room:join', {
      code,
      player: { name: settings.playerName, car: settings.car },
    });
  };

  const handleLeaveRoom = () => {
    if (room && socketRef.current) {
      socketRef.current.emit('room:leave', { code: room.code });
    }
    setRoom(null);
    setTyped('');
    swEngine.reset();
    setSamples([]);
    setErrorMsg(null);
    if (window.location.search.includes('room=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const handleToggleReady = () => {
    if (!room || !socketRef.current) return;
    socketRef.current.emit('room:toggle-ready', { code: room.code });
  };

  const handleUpdateRoomSettings = (partial: Partial<RoomSettings>) => {
    if (!room || !socketRef.current || room.hostId !== socketId) return;
    socketRef.current.emit('room:update-settings', {
      code: room.code,
      settings: { ...room.settings, ...partial },
    });
  };

  const handleStartRace = () => {
    if (!room || !socketRef.current || room.hostId !== socketId) return;
    socketRef.current.emit('room:start', { code: room.code });
  };

  const handleReturnLobby = () => {
    if (!room || !socketRef.current) return;
    if (room.hostId === socketId) {
      socketRef.current.emit('room:reset', { code: room.code });
    } else {
      handleLeaveRoom();
    }
  };

  const copyToClipboard = useCallback((value: string, type: 'code' | 'link') => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedType(type);
    window.setTimeout(() => setCopiedType(null), 1800);
  }, []);

  const handleParagraphChange = (next: string) => {
    if (!room || room.status !== 'racing' || finishedRef.current) return;
    const prev = typedRef.current;

    if (next.length > prev.length) {
      const idx = next.length - 1;
      const isCorrect = next[idx] === room.text[idx];
      keystrokesRef.current.total++;
      if (isCorrect) keystrokesRef.current.correct++;
      else keystrokesRef.current.errorsThisSec++;
      soundEngine.playKey(isCorrect);
    }

    setTyped(next);
    typedRef.current = next;

    const now = performance.now();
    const elapsed = now - startTimeRef.current;
    const metrics = calculateTypingMetrics(
      room.text,
      next,
      elapsed,
      keystrokesRef.current.total,
      keystrokesRef.current.correct
    );

    if (metrics.isComplete) {
      finishedRef.current = true;
      socketRef.current?.emit('race:progress', {
        code: room.code,
        progress: 100,
        wpm: metrics.wpm,
        rawWpm: metrics.rawWpm,
        accuracy: metrics.accuracy,
        errors: metrics.incorrectChars,
        completedWords: metrics.wordsTyped,
        correctWords: metrics.wordsTyped,
        finished: true,
        finishTimeMs: elapsed,
      });
      return;
    }

    if (now - lastEmitRef.current > 65) {
      lastEmitRef.current = now;
      socketRef.current?.emit('race:progress', {
        code: room.code,
        progress: metrics.raceProgress,
        wpm: metrics.wpm,
        rawWpm: metrics.rawWpm,
        accuracy: metrics.accuracy,
        errors: metrics.incorrectChars,
        completedWords: metrics.wordsTyped,
        correctWords: metrics.wordsTyped,
        finished: false,
      });
    }
  };

  const racersForTrack: RacerState[] = useMemo(() => {
    if (!room) return [];
    return room.players.map((p) => ({
      ...p,
      isPlayer: p.id === socketId,
    }));
  }, [room, socketId]);

  const isHost = room?.hostId === socketId;
  const inviteLink = room
    ? `${window.location.origin}${window.location.pathname}?room=${room.code}`
    : '';

  const isSingleWordRoom = room?.settings.gameMode === 'single-word';
  const isLetterReflexRoom = room?.settings.gameMode === 'letter-reflex';
  const myParagraphMetrics =
    room && !isSingleWordRoom
      ? calculateTypingMetrics(room.text, typed, elapsedMs, keystrokesRef.current.total, keystrokesRef.current.correct)
      : null;
  const mySwMetrics = room && isSingleWordRoom ? swEngine.getLiveSnapshot(elapsedMs) : null;

  const hasUncorrectedEndError =
    !!room &&
    !isSingleWordRoom &&
    room.status === 'racing' &&
    typed.length >= room.text.length &&
    (myParagraphMetrics?.incorrectChars || 0) > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Users className="h-6 w-6 text-violet-400" />
            Private Rooms
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Host synchronized Paragraph or Single Word Typing Races with shared sequences.
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-mono-telemetry ${
            connStatus === 'connected'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
              : connStatus === 'connecting'
              ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
              : 'border-red-500/35 bg-red-500/10 text-red-400'
          }`}
        >
          {connStatus === 'connected' ? (
            <>
              <Wifi className="h-3.5 w-3.5" /> Server Live
            </>
          ) : connStatus === 'connecting' ? (
            <>
              <Wifi className="h-3.5 w-3.5 animate-pulse" /> Connecting...
            </>
          ) : (
            <>
              <WifiOff className="h-3.5 w-3.5" /> Server Offline
            </>
          )}
        </div>
      </div>

      {connStatus === 'offline' && !room && (
        <div className="panel rounded-2xl border-amber-500/30 bg-amber-500/[0.06] p-5 flex gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
            <Terminal className="h-5 w-5" />
          </div>
          <div className="text-xs text-zinc-400 leading-relaxed">
            <div className="font-display text-sm font-bold text-amber-200 mb-1">
              Socket.IO Backend Required for Live Rooms
            </div>
            Start both frontend and backend locally with{' '}
            <code className="rounded bg-black/50 px-1.5 py-0.5 font-mono-telemetry text-[#00e5ff]">
              npm run dev
            </code>{' '}
            (port 3001). Set <code className="font-mono-telemetry text-zinc-200">VITE_SOCKET_URL</code>{' '}
            and <code className="font-mono-telemetry text-zinc-200">CLIENT_ORIGIN</code> when hosting separately.
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Create / Join */}
      {!room && (
        <div className="panel mx-auto max-w-2xl overflow-hidden rounded-3xl">
          <div className="grid grid-cols-2 border-b border-white/[0.08] bg-[#0b0d13]">
            <button
              onClick={() => {
                setTab('create');
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-4 text-sm font-semibold transition ${
                tab === 'create'
                  ? 'border-b-2 border-[#00e5ff] bg-[#00e5ff]/[0.06] text-[#00e5ff]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Plus className="h-4 w-4" /> Create Room
            </button>
            <button
              onClick={() => {
                setTab('join');
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-4 text-sm font-semibold transition ${
                tab === 'join'
                  ? 'border-b-2 border-[#00e5ff] bg-[#00e5ff]/[0.06] text-[#00e5ff]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <LogIn className="h-4 w-4" /> Join Private Room
            </button>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {tab === 'create' ? (
              <>
                {/* Room Game Mode */}
                <div>
                  <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    Select Room Game Mode
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {([
                      { id: 'paragraph', label: 'Paragraph', icon: FileText },
                      { id: 'single-word', label: 'Single Word', icon: Zap },
                      { id: 'letter-reflex', label: 'Letter Reflex', icon: Crosshair },
                      { id: 'custom', label: 'Custom', icon: Sliders },
                    ] as Array<{ id: RoomGameMode; label: string; icon: React.ComponentType<{ className?: string }> }>).map(
                      ({ id, label, icon: Icon }) => (
                        <button
                          key={id}
                          onClick={() => setCreateSettings((s) => ({ ...s, gameMode: id }))}
                          className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-bold transition ${
                            createSettings.gameMode === id
                              ? 'border-[#00e5ff]/60 bg-[#00e5ff]/15 text-[#00e5ff]'
                              : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{label}</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Max Players */}
                <div>
                  <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    Maximum Players
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <button
                        key={n}
                        onClick={() => setCreateSettings((s) => ({ ...s, maxPlayers: n }))}
                        className={`rounded-lg border py-2 font-mono-telemetry text-xs font-bold transition ${
                          createSettings.maxPlayers === n
                            ? 'border-[#00e5ff]/60 bg-[#00e5ff]/15 text-[#00e5ff]'
                            : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Single Word vs Letter Reflex vs Paragraph specific settings */}
                {createSettings.gameMode === 'letter-reflex' ? (
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                          Letter Display Duration
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {LETTER_DURATION_OPTIONS.map((sec: LetterDurationSec) => (
                            <button
                              key={sec}
                              onClick={() => setCreateSettings((s) => ({ ...s, letterDurationSec: sec }))}
                              className={`rounded-lg border py-2 font-mono-telemetry text-xs font-bold transition ${
                                createSettings.letterDurationSec === sec
                                  ? 'border-[#00e5ff]/60 bg-[#00e5ff]/15 text-[#00e5ff]'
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
                          Total Duration
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {SINGLE_WORD_DURATIONS.map((d) => (
                            <button
                              key={d.sec}
                              onClick={() => setCreateSettings((s) => ({ ...s, durationSec: d.sec }))}
                              className={`rounded-lg border py-2 font-mono-telemetry text-xs font-bold transition ${
                                createSettings.durationSec === d.sec
                                  ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                                  : 'border-white/10 bg-white/[0.02] text-zinc-400'
                              }`}
                            >
                              {d.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                          Case Mode
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(['upper', 'lower', 'mixed'] as LetterCaseMode[]).map((cm) => (
                            <button
                              key={cm}
                              onClick={() => setCreateSettings((s) => ({ ...s, letterCaseMode: cm }))}
                              className={`rounded-lg border py-2 text-xs font-bold capitalize transition ${
                                createSettings.letterCaseMode === cm
                                  ? 'border-violet-400/60 bg-violet-400/15 text-violet-300'
                                  : 'border-white/10 bg-white/[0.02] text-zinc-400'
                              }`}
                            >
                              {cm}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-col justify-end gap-1.5">
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => setCreateSettings((s) => ({ ...s, customAlphabet: HOME_ROW_PRESET }))}
                            className="flex-1 rounded-lg border border-white/10 bg-white/[0.03] py-2 text-[11px] font-semibold text-[#00e5ff]"
                          >
                            Home Row
                          </button>
                          <button
                            onClick={() => setCreateSettings((s) => ({ ...s, customAlphabet: [] }))}
                            className="flex-1 rounded-lg border border-white/10 bg-white/[0.03] py-2 text-[11px] font-semibold text-zinc-300"
                          >
                            Full A–Z
                          </button>
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[10px] font-mono-telemetry uppercase text-zinc-500">
                        Custom Letters ({createSettings.customAlphabet?.length ? `${createSettings.customAlphabet.length} selected` : 'All A–Z'})
                      </div>
                      <div className="grid grid-cols-9 gap-1 sm:grid-cols-13">
                        {FULL_ALPHABET.map((l) => {
                          const on = (createSettings.customAlphabet || []).includes(l);
                          return (
                            <button
                              key={l}
                              onClick={() =>
                                setCreateSettings((s) => {
                                  const curr = s.customAlphabet || [];
                                  return {
                                    ...s,
                                    customAlphabet: curr.includes(l)
                                      ? curr.filter((x) => x !== l)
                                      : [...curr, l].sort(),
                                  };
                                })
                              }
                              className={`h-7 rounded font-mono-telemetry text-[11px] font-bold ${
                                on ? 'bg-[#00e5ff]/25 text-[#00e5ff] ring-1 ring-[#00e5ff]/50' : 'bg-white/[0.03] text-zinc-500'
                              }`}
                            >
                              {l}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : createSettings.gameMode === 'single-word' ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                        Word Length
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {WORD_LENGTH_OPTIONS.map((opt) => (
                          <button
                            key={String(opt.value)}
                            onClick={() => setCreateSettings((s) => ({ ...s, wordLength: opt.value }))}
                            className={`rounded-lg border py-2 font-mono-telemetry text-xs font-bold transition ${
                              createSettings.wordLength === opt.value
                                ? 'border-violet-400/60 bg-violet-400/15 text-violet-300'
                                : 'border-white/10 bg-white/[0.02] text-zinc-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                        Race Duration
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {SINGLE_WORD_DURATIONS.map((d) => (
                          <button
                            key={d.sec}
                            onClick={() => setCreateSettings((s) => ({ ...s, durationSec: d.sec }))}
                            className={`rounded-lg border py-2 font-mono-telemetry text-xs font-bold transition ${
                              createSettings.durationSec === d.sec
                                ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
                                : 'border-white/10 bg-white/[0.02] text-zinc-400'
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                        Text Mode
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {(['paragraph', 'words'] as TextMode[]).map((m) => (
                          <button
                            key={m}
                            onClick={() => setCreateSettings((s) => ({ ...s, textMode: m }))}
                            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold capitalize transition ${
                              createSettings.textMode === m
                                ? 'border-[#00e5ff]/50 bg-[#00e5ff]/12 text-[#00e5ff]'
                                : 'border-white/10 bg-white/[0.02] text-zinc-400'
                            }`}
                          >
                            {m === 'words' ? <Hash className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                        Paragraph Lines
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {PARAGRAPH_LINES.map((n) => (
                          <button
                            key={n}
                            onClick={() => setCreateSettings((s) => ({ ...s, paragraphLines: n }))}
                            className={`h-9 min-w-[30px] rounded-lg font-mono-telemetry text-xs font-bold transition ${
                              createSettings.paragraphLines === n
                                ? 'bg-[#00e5ff]/20 text-[#00e5ff] ring-1 ring-[#00e5ff]/40'
                                : 'bg-white/[0.04] text-zinc-400 hover:text-white'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                    {createSettings.textMode === 'paragraph' && (
                      <div className="sm:col-span-2">
                        <div className="mb-2 text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                          DSA Difficulty
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {(['all', 'easy', 'medium', 'hard'] as const).map((d) => (
                            <button
                              key={d}
                              onClick={() => setCreateSettings((s) => ({ ...s, paragraphDifficulty: d }))}
                              className={`rounded-xl border py-2 text-xs font-semibold capitalize transition ${
                                (createSettings.paragraphDifficulty || 'all') === d
                                  ? 'border-amber-400/55 bg-amber-400/15 text-amber-300'
                                  : 'border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white'
                              }`}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <button
                  onClick={handleCreateRoom}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00e5ff] py-3.5 text-sm font-bold text-[#08090c] transition hover:bg-cyan-300"
                >
                  <Plus className="h-4 w-4" />
                  Create Private Lobby
                </button>
              </>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-[11px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                    Enter 6-Character Room Code
                  </label>
                  <input
                    type="text"
                    value={joinCode}
                    maxLength={8}
                    placeholder="e.g. A7K9MP"
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleJoinRoom();
                    }}
                    className="w-full rounded-2xl border border-white/10 bg-[#0a0d13] px-5 py-4 text-center font-mono-telemetry text-2xl font-bold uppercase tracking-[0.35em] text-white outline-none focus:border-[#00e5ff]/60"
                  />
                </div>
                <button
                  onClick={handleJoinRoom}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00e5ff] py-3.5 text-sm font-bold text-[#08090c] transition hover:bg-cyan-300"
                >
                  <LogIn className="h-4 w-4" />
                  Join Lobby
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Waiting Lobby */}
      {room && room.status === 'lobby' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="panel rounded-3xl p-6 lg:col-span-5 space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono-telemetry uppercase tracking-[0.2em] text-zinc-500">
                  Room Code
                </div>
                <div className="mt-1 font-mono-telemetry text-4xl font-bold tracking-[0.18em] text-[#00e5ff]">
                  {room.code}
                </div>
              </div>
              <button
                onClick={handleLeaveRoom}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-zinc-400 hover:border-red-500/40 hover:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" /> Leave
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => copyToClipboard(room.code, 'code')}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.08]"
              >
                {copiedType === 'code' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy Code
                  </>
                )}
              </button>
              <button
                onClick={() => copyToClipboard(inviteLink, 'link')}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-3 py-2.5 text-xs font-semibold text-[#00e5ff] hover:bg-[#00e5ff]/20"
              >
                {copiedType === 'link' ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Link Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy Invite Link
                  </>
                )}
              </button>
            </div>

            {/* Match settings */}
            <div className="space-y-3 border-t border-white/[0.06] pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-300">Room Settings</span>
                <span className="text-[10px] font-mono-telemetry uppercase text-zinc-500">
                  {isHost ? 'Click to edit' : 'Host controls'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  disabled={!isHost}
                  onClick={() => {
                    const order: RoomGameMode[] = ['paragraph', 'single-word', 'letter-reflex', 'custom'];
                    const next = order[(order.indexOf(room.settings.gameMode) + 1) % order.length];
                    handleUpdateRoomSettings({ gameMode: next });
                  }}
                  className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-left disabled:opacity-65 hover:enabled:border-[#00e5ff]/40"
                >
                  <div className="text-[10px] font-mono-telemetry text-zinc-500">Game Mode</div>
                  <div className="font-semibold text-[#00e5ff]">
                    {room.settings.gameMode === 'single-word'
                      ? 'Single Word'
                      : room.settings.gameMode === 'letter-reflex'
                      ? 'Letter Reflex'
                      : room.settings.gameMode === 'custom'
                      ? 'Custom'
                      : 'Paragraph'}
                  </div>
                </button>

                {room.settings.gameMode === 'letter-reflex' ? (
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                    <div className="text-[10px] font-mono-telemetry text-zinc-500">Letter Window</div>
                    <div className="font-semibold text-white">
                      {room.settings.letterDurationSec || 2}s · {room.settings.letterCaseMode || 'upper'}
                    </div>
                  </div>
                ) : room.settings.gameMode === 'single-word' ? (
                  <button
                    disabled={!isHost}
                    onClick={() => {
                      const opts: WordLengthOption[] = [3, 4, 5, 6, 7, 'all'];
                      const next = opts[(opts.indexOf(room.settings.wordLength) + 1) % opts.length];
                      handleUpdateRoomSettings({ wordLength: next });
                    }}
                    className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-left disabled:opacity-65 hover:enabled:border-[#00e5ff]/40"
                  >
                    <div className="text-[10px] font-mono-telemetry text-zinc-500">Word Length</div>
                    <div className="font-semibold text-white">
                      {room.settings.wordLength === 'all'
                        ? 'All (3–7)'
                        : `${room.settings.wordLength} Letters`}
                    </div>
                  </button>
                ) : (
                  <button
                    disabled={!isHost}
                    onClick={() => {
                      const next = ((room.settings.paragraphLines - 1) % 9) + 2;
                      handleUpdateRoomSettings({ paragraphLines: next as ParagraphLineCount });
                    }}
                    className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-left disabled:opacity-65 hover:enabled:border-[#00e5ff]/40"
                  >
                    <div className="text-[10px] font-mono-telemetry text-zinc-500">Lines</div>
                    <div className="font-semibold text-white">{room.settings.paragraphLines} lines</div>
                  </button>
                )}

                <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                  <div className="text-[10px] font-mono-telemetry text-zinc-500">Capacity</div>
                  <div className="font-semibold text-white">
                    {room.players.length} / {room.settings.maxPlayers}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                  <div className="text-[10px] font-mono-telemetry text-zinc-500">Duration</div>
                  <div className="font-semibold text-white">{room.settings.durationSec}s</div>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                onClick={handleToggleReady}
                className="flex-1 rounded-xl border border-white/10 bg-white/[0.05] py-3 text-xs font-bold text-white hover:bg-white/[0.1]"
              >
                {room.players.find((p) => p.id === socketId)?.ready ? 'Set Not Ready' : 'Mark Ready'}
              </button>
              {isHost && (
                <button
                  onClick={handleStartRace}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00e5ff] py-3 text-xs font-bold text-[#08090c] hover:bg-cyan-300"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> Start Race
                </button>
              )}
            </div>
          </div>

          <div className="panel rounded-3xl p-6 lg:col-span-7 space-y-3">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-zinc-300">
              Drivers in Lobby ({room.players.length}/{room.settings.maxPlayers})
            </h3>
            <p className="text-xs text-zinc-500">
              {room.settings.gameMode === 'single-word'
                ? 'Everyone will receive the exact same word sequence when the race launches.'
                : 'Everyone races the exact same passage from Position A to B.'}
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {room.players.map((p, idx) => {
                const isMe = p.id === socketId;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between rounded-2xl border p-3.5 ${
                      isMe ? 'border-[#00e5ff]/40 bg-[#00e5ff]/10' : 'border-white/[0.07] bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CarSvg
                        modelId={p.car.modelId}
                        bodyColor={p.car.bodyColor}
                        accentColor={p.car.accentColor}
                        showShadow={false}
                        className="h-8 w-16 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-white">{p.name}</span>
                          {p.isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                        </div>
                        <div className="text-[10px] font-mono-telemetry text-zinc-500">
                          Lane {idx + 1} {isMe ? '· You' : ''}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-mono-telemetry font-bold ${
                        p.ready ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/[0.05] text-zinc-500'
                      }`}
                    >
                      {p.ready ? 'READY' : 'WAIT'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Active Race / Countdown / Finished */}
      {room && room.status !== 'lobby' && isLetterReflexRoom && (
        <LetterReflexRoomArena
          room={room}
          socketId={socketId}
          isHost={isHost}
          onEmitProgress={(payload) => {
            socketRef.current?.emit('race:progress', { code: room.code, ...payload });
          }}
          onReturnLobby={handleReturnLobby}
          onDashboard={onDashboard}
        />
      )}

      {room && room.status !== 'lobby' && !isLetterReflexRoom && (
        <div className="space-y-4">
          <RaceTrack
            racers={racersForTrack}
            status={room.status === 'countdown' ? 'countdown' : room.status === 'racing' ? 'racing' : 'finished'}
            countdownValue={room.countdownValue}
            title={`Room ${room.code} · ${
              isSingleWordRoom
                ? `Single Word (${room.settings.wordLength === 'all' ? 'Mixed' : `${room.settings.wordLength}L`}) · Goal ${room.targetWords}`
                : 'Paragraph Race'
            }`}
          />

          {room.status === 'finished' ? (
            <RaceLeaderboard
              racers={racersForTrack}
              samples={samples}
              playerId={socketId}
              timerExpired={
                !racersForTrack.find((r) => r.id === socketId)?.finished
              }
              onRaceAgain={handleReturnLobby}
              onDashboard={onDashboard}
              raceAgainLabel={isHost ? 'Back to Lobby' : 'Leave Room'}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">WPM</div>
                    <div className="font-mono-telemetry text-2xl font-bold text-[#00e5ff]">
                      {isSingleWordRoom ? mySwMetrics?.wpm ?? 0 : myParagraphMetrics?.wpm ?? 0}
                    </div>
                  </div>
                  <Gauge className="h-5 w-5 text-[#00e5ff]/60" />
                </div>

                <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">Accuracy</div>
                    <div className="font-mono-telemetry text-2xl font-bold text-emerald-400">
                      {isSingleWordRoom ? mySwMetrics?.accuracy ?? 100 : myParagraphMetrics?.accuracy ?? 100}%
                    </div>
                  </div>
                  <Target className="h-5 w-5 text-emerald-400/60" />
                </div>

                <div className="panel rounded-2xl px-4 py-3 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-mono-telemetry uppercase text-zinc-500">
                      {isSingleWordRoom ? 'Words' : 'Progress'}
                    </div>
                    <div className="font-mono-telemetry text-2xl font-bold text-white">
                      {isSingleWordRoom
                        ? `${swEngine.completedWords}/${room.targetWords}`
                        : `${Math.round(myParagraphMetrics?.raceProgress ?? 0)}%`}
                    </div>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-zinc-500" />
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

              {isSingleWordRoom ? (
                <SingleWordStage
                  word={swEngine.currentWord}
                  wordIndex={swEngine.wordIndex}
                  typed={swEngine.typed}
                  onChange={swEngine.handleInput}
                  disabled={room.status === 'countdown'}
                  finished={finishedRef.current}
                  errorPulse={swEngine.errorPulse}
                  compact
                  hint={room.status === 'countdown' ? 'Synchronizing start lights...' : 'Type words to race!'}
                />
              ) : (
                <TypingArea
                  text={room.text}
                  typed={typed}
                  onChange={handleParagraphChange}
                  disabled={room.status === 'countdown'}
                  finished={finishedRef.current}
                  hasUncorrectedEndError={hasUncorrectedEndError}
                  placeholderHint={
                    room.status === 'countdown' ? 'Synchronizing start lights...' : 'Type to race your friends!'
                  }
                  compact
                />
              )}

              {finishedRef.current && room.status === 'racing' && (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-center text-xs font-semibold text-emerald-300">
                  Checkered flag crossed! Waiting for remaining drivers to finish...
                </div>
              )}

              <GenZKeyboard
                visible={(room.status === 'countdown' || room.status === 'racing') && !finishedRef.current}
                disabled={room.status === 'countdown'}
                allowMinimize={room.status !== 'countdown'}
                globalSoundEnabled={settings.soundEnabled}
                wpm={isSingleWordRoom ? mySwMetrics?.wpm ?? 0 : myParagraphMetrics?.wpm ?? 0}
                accuracy={isSingleWordRoom ? mySwMetrics?.accuracy ?? 100 : myParagraphMetrics?.accuracy ?? 100}
                expectedChar={
                  isSingleWordRoom
                    ? swEngine.currentWord[swEngine.typed.length]
                    : room.text[typed.length]
                }
                onChar={(ch) => {
                  if (isSingleWordRoom) swEngine.appendChar(ch);
                  else handleParagraphChange(typedRef.current + ch);
                }}
                onBackspace={() => {
                  if (isSingleWordRoom) swEngine.backspaceChar();
                  else if (typedRef.current.length > 0) {
                    handleParagraphChange(typedRef.current.slice(0, -1));
                  }
                }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
};
