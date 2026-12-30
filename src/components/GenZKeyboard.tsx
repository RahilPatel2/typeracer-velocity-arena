import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowBigUp,
  ArrowBigUpDash,
  ChevronDown,
  ChevronUp,
  CornerDownLeft,
  Delete,
  Sparkles,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useIsTouchDevice } from '../hooks/useIsTouchDevice';
import {
  keyboardSynth,
  loadKeyboardPrefs,
  saveKeyboardPrefs,
  triggerHaptic,
  type KeyboardPrefs,
} from '../utils/keyboardSynth';

export type KeyboardLayer = 'abc' | 'num' | 'sym';
type ShiftMode = 'off' | 'once' | 'caps';
type FlashTone = 'idle' | 'correct' | 'miss';

export interface GenZKeyboardProps {
  visible: boolean;
  disabled?: boolean;
  onChar: (char: string) => void;
  onBackspace: () => void;
  onEnter?: () => void;
  /** Next expected character for neon guide + instant correct/miss flash */
  expectedChar?: string;
  wpm?: number;
  accuracy?: number;
  /** Optional external streak override (e.g. Letter Reflex). Otherwise tracked internally. */
  streak?: number;
  /** Increment/change whenever a race starts/restarts to auto-reopen a minimized keyboard */
  openSignal?: number | string;
  /** When false (e.g. active countdown), keep the keyboard strictly open */
  allowMinimize?: boolean;
  /** Default Caps Lock ON for uppercase-only Letter Reflex sessions */
  autoCapsLock?: boolean;
  /** Hide WPM/Acc pill when using LPM or custom label */
  metricLabel?: string;
  /** Respect app-level sound mute switch if passed */
  globalSoundEnabled?: boolean;
  /** When false, backspace button stays inert (e.g. Letter Reflex) */
  allowBackspace?: boolean;
  /** Show compact Enter label (e.g. 'NEXT' or '↵') */
  enterLabel?: string;
}

const ABC_ROW_1 = [
  { ch: 'q', hint: '1' },
  { ch: 'w', hint: '2' },
  { ch: 'e', hint: '3' },
  { ch: 'r', hint: '4' },
  { ch: 't', hint: '5' },
  { ch: 'y', hint: '6' },
  { ch: 'u', hint: '7' },
  { ch: 'i', hint: '8' },
  { ch: 'o', hint: '9' },
  { ch: 'p', hint: '0' },
] as const;

const ABC_ROW_2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'] as const;
const ABC_ROW_3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'] as const;

const NUM_ROW_1 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as const;
const NUM_ROW_2 = ['-', '/', ':', ';', '(', ')', '$', '&', '@', '"'] as const;
const NUM_ROW_3 = ['.', ',', '?', '!', "'", '_'] as const;

const SYM_ROW_1 = ['[', ']', '{', '}', '#', '%', '^', '*', '+', '='] as const;
const SYM_ROW_2 = ['_', '\\', '|', '~', '<', '>', '€', '£', '¥', '•'] as const;
const SYM_ROW_3 = ['.', ',', '?', '!', "'", '"'] as const;

const NUM_SET = new Set<string>([...NUM_ROW_1, ...NUM_ROW_2, ...NUM_ROW_3]);
const SYM_SET = new Set<string>([...SYM_ROW_1, ...SYM_ROW_2, ...SYM_ROW_3]);
const ABC_DIRECT_PUNCT = new Set<string>([',', '.', "'", ' ']);

interface AuraTheme {
  tier: 'cyan' | 'hyper' | 'plasma' | 'overdrive';
  barBg: string;
  barClass: string;
  accent: string;
  badgeText: string;
  badgeBg: string;
  guideBorder: string;
  spaceGlow: string;
}

export function getAuraTheme(streak: number): AuraTheme {
  if (streak >= 60) {
    return {
      tier: 'overdrive',
      barBg: 'linear-gradient(90deg, #00e5ff, #c026d3, #ff2a6d, #facc15, #39ff14, #00e5ff)',
      barClass: 'kb-aura-overdrive',
      accent: '#facc15',
      badgeText: `💀 ${streak}x GODMODE`,
      badgeBg: 'border-amber-400/50 bg-gradient-to-r from-fuchsia-500/25 via-cyan-500/20 to-amber-500/25 text-amber-200',
      guideBorder: '#facc15',
      spaceGlow: '0 0 18px rgba(250, 204, 21, 0.35)',
    };
  }
  if (streak >= 35) {
    return {
      tier: 'plasma',
      barBg: 'linear-gradient(90deg, #a3e635, #00e5ff, #39ff14, #a3e635)',
      barClass: 'kb-aura-bar',
      accent: '#a3e635',
      badgeText: `⚡ ${streak}x PLASMA`,
      badgeBg: 'border-lime-400/45 bg-lime-400/15 text-lime-200',
      guideBorder: '#a3e635',
      spaceGlow: '0 0 16px rgba(163, 230, 53, 0.3)',
    };
  }
  if (streak >= 15) {
    return {
      tier: 'hyper',
      barBg: 'linear-gradient(90deg, #c026d3, #ec4899, #00e5ff, #c026d3)',
      barClass: 'kb-aura-bar',
      accent: '#ec4899',
      badgeText: `🔥 ${streak}x HYPER`,
      badgeBg: 'border-fuchsia-400/45 bg-fuchsia-500/20 text-fuchsia-200',
      guideBorder: '#ec4899',
      spaceGlow: '0 0 16px rgba(236, 72, 153, 0.32)',
    };
  }
  return {
    tier: 'cyan',
    barBg: 'linear-gradient(90deg, #00e5ff, #8b5cf6, #ec4899, #00e5ff)',
    barClass: 'kb-aura-bar',
    accent: '#00e5ff',
    badgeText: `⚡ ${streak}x`,
    badgeBg: 'border-[#00e5ff]/35 bg-[#00e5ff]/10 text-[#00e5ff]',
    guideBorder: '#00e5ff',
    spaceGlow: '0 0 14px rgba(0, 229, 255, 0.2)',
  };
}

interface NextGuideInfo {
  highlightKey: string | null;
  highlightShift: boolean;
  highlightNum: boolean;
  highlightSym: boolean;
  highlightAbc: boolean;
  hintPill: string | null;
}

export function computeNextGuide(
  expectedChar: string | undefined,
  layer: KeyboardLayer,
  shiftMode: ShiftMode,
  enabled: boolean
): NextGuideInfo {
  const empty: NextGuideInfo = {
    highlightKey: null,
    highlightShift: false,
    highlightNum: false,
    highlightSym: false,
    highlightAbc: false,
    hintPill: null,
  };
  if (!enabled || !expectedChar || expectedChar.length === 0) return empty;

  const ch = expectedChar;
  const isLetter = /^[a-zA-Z]$/.test(ch);
  const isUpper = isLetter && ch === ch.toUpperCase();
  const isShiftOn = shiftMode !== 'off';

  if (ch === ' ') {
    return { ...empty, highlightKey: ' ' };
  }

  if (isLetter) {
    if (layer !== 'abc') {
      return {
        ...empty,
        highlightAbc: true,
        hintPill: `ABC → ${ch}`,
      };
    }
    const needShift = isUpper && !isShiftOn;
    return {
      ...empty,
      highlightKey: ch.toLowerCase(),
      highlightShift: needShift,
      hintPill: needShift ? `⇧ ${ch}` : null,
    };
  }

  if (layer === 'abc') {
    if (ABC_DIRECT_PUNCT.has(ch)) {
      return { ...empty, highlightKey: ch };
    }
    if (NUM_SET.has(ch)) {
      return { ...empty, highlightNum: true, hintPill: `123 → ${ch}` };
    }
    if (SYM_SET.has(ch)) {
      return { ...empty, highlightNum: true, hintPill: `#+= → ${ch}` };
    }
    return empty;
  }

  if (layer === 'num') {
    if (NUM_SET.has(ch)) {
      return { ...empty, highlightKey: ch };
    }
    if (SYM_SET.has(ch)) {
      return { ...empty, highlightSym: true, hintPill: `#+= → ${ch}` };
    }
    return empty;
  }

  // layer === 'sym'
  if (SYM_SET.has(ch)) {
    return { ...empty, highlightKey: ch };
  }
  if (NUM_SET.has(ch)) {
    return { ...empty, highlightNum: true, hintPill: `123 → ${ch}` };
  }
  return empty;
}

interface KeyCapProps {
  id: string;
  label: string;
  value: string;
  hint?: string;
  flex?: number;
  isGuided?: boolean;
  guideColor?: string;
  disabled?: boolean;
  showBubble?: boolean;
  isSpace?: boolean;
  spaceGlow?: string;
  onPress: (value: string, keyId: string) => FlashTone;
}

const KeyCap: React.FC<KeyCapProps> = React.memo(
  ({
    id,
    label,
    value,
    hint,
    flex = 1,
    isGuided = false,
    guideColor = '#00e5ff',
    disabled = false,
    showBubble = true,
    isSpace = false,
    spaceGlow,
    onPress,
  }) => {
    const [pressed, setPressed] = useState(false);
    const [flash, setFlash] = useState<FlashTone>('idle');
    const [pulseSeq, setPulseSeq] = useState(0);
    const releaseTimerRef = useRef<number | null>(null);
    const flashTimerRef = useRef<number | null>(null);

    useEffect(() => {
      return () => {
        if (releaseTimerRef.current) window.clearTimeout(releaseTimerRef.current);
        if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      };
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (disabled) return;

      const tone = onPress(value, id);
      setPressed(true);
      setFlash(tone);
      setPulseSeq((n) => n + 1);

      if (releaseTimerRef.current) window.clearTimeout(releaseTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);

      releaseTimerRef.current = window.setTimeout(() => {
        setPressed(false);
      }, 95);
      flashTimerRef.current = window.setTimeout(() => {
        setFlash('idle');
      }, 190);
    };

    const flashStyle: React.CSSProperties | undefined =
      flash === 'correct'
        ? {
            backgroundColor: 'rgba(0, 245, 255, 0.28)',
            borderColor: '#00f5ff',
            color: '#e0ffff',
            boxShadow: '0 0 14px rgba(0, 245, 255, 0.45)',
          }
        : flash === 'miss'
        ? {
            backgroundColor: 'rgba(255, 42, 109, 0.34)',
            borderColor: '#ff2a6d',
            color: '#ffe4ec',
            boxShadow: '0 0 16px rgba(255, 42, 109, 0.5)',
          }
        : isGuided
        ? {
            borderColor: guideColor,
            boxShadow: isSpace ? spaceGlow : undefined,
          }
        : isSpace && spaceGlow
        ? { boxShadow: spaceGlow }
        : undefined;

    return (
      <div className="relative flex min-w-0" style={{ flex }}>
        {/* Instant floating preview bubble above tapped key */}
        {showBubble && pulseSeq > 0 && flash !== 'idle' && !isSpace && (
          <div
            key={`b-${pulseSeq}`}
            aria-hidden
            className="kb-pop-bubble pointer-events-none absolute -top-11 left-1/2 z-30 flex h-10 min-w-[38px] items-center justify-center rounded-xl border px-2 font-display text-lg font-bold text-white shadow-2xl"
            style={{
              backgroundColor: flash === 'miss' ? 'rgba(60, 12, 32, 0.96)' : 'rgba(11, 19, 34, 0.96)',
              borderColor: flash === 'miss' ? '#ff2a6d' : '#00f5ff',
              boxShadow:
                flash === 'miss'
                  ? '0 0 18px rgba(255,42,109,0.55)'
                  : '0 0 18px rgba(0,245,255,0.45)',
            }}
          >
            {label}
          </div>
        )}

        <button
          type="button"
          onPointerDown={handlePointerDown}
          style={flashStyle}
          aria-label={isSpace ? 'Space' : label}
          className={`relative flex h-[43px] w-full min-w-0 items-center justify-center overflow-hidden rounded-[10px] border transition-[transform,background-color,border-color] duration-75 will-change-transform ${
            isSpace
              ? 'border-[#00e5ff]/30 bg-gradient-to-r from-[#0e1729] via-[#152238] to-[#0e1729] text-[10px] font-mono-telemetry font-bold tracking-[0.22em] text-[#00e5ff]'
              : 'border-white/[0.1] bg-gradient-to-b from-[#1a2234] to-[#111622] text-[17px] font-semibold text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_2px_0_rgba(0,0,0,0.65)]'
          } ${pressed ? 'scale-[0.91] translate-y-[2px]' : 'scale-100 translate-y-0'} ${
            flash === 'miss' ? 'kb-miss-shake' : ''
          } ${isGuided && flash === 'idle' ? 'kb-guide-pulse' : ''} ${
            disabled ? 'opacity-55' : ''
          }`}
        >
          {/* Neon radial shockwave ring */}
          {pulseSeq > 0 && flash !== 'idle' && (
            <span
              key={`r-${pulseSeq}`}
              aria-hidden
              className="kb-shockwave pointer-events-none absolute left-1/2 top-1/2 h-9 w-9 rounded-full"
              style={{
                background:
                  flash === 'miss'
                    ? 'radial-gradient(circle, rgba(255,42,109,0.65) 0%, transparent 72%)'
                    : 'radial-gradient(circle, rgba(0,245,255,0.58) 0%, transparent 72%)',
              }}
            />
          )}

          {hint && (
            <span className="pointer-events-none absolute right-[3px] top-[2px] text-[8px] font-mono-telemetry leading-none text-zinc-500">
              {hint}
            </span>
          )}

          {isSpace ? (
            <span className="kb-chevron-pulse relative z-10 flex items-center gap-1.5 text-[10px] font-mono-telemetry tracking-[0.2em]">
              <span className="opacity-70">»</span>
              <span>VELOCITY</span>
              <span className="opacity-70">«</span>
            </span>
          ) : (
            <span className="relative z-10 leading-none">{label}</span>
          )}
        </button>
      </div>
    );
  }
);

KeyCap.displayName = 'KeyCap';

const GenZKeyboardComponent: React.FC<GenZKeyboardProps> = ({
  visible,
  disabled = false,
  onChar,
  onBackspace,
  onEnter,
  expectedChar,
  wpm = 0,
  accuracy = 100,
  streak: externalStreak,
  openSignal,
  allowMinimize = true,
  autoCapsLock = false,
  metricLabel = 'WPM',
  globalSoundEnabled = true,
  allowBackspace = true,
  enterLabel,
}) => {
  const isTouchDevice = useIsTouchDevice();
  const [layer, setLayer] = useState<KeyboardLayer>('abc');
  const [shiftMode, setShiftMode] = useState<ShiftMode>(autoCapsLock ? 'caps' : 'off');
  const [minimized, setMinimized] = useState(false);
  const [internalStreak, setInternalStreak] = useState(0);
  const [prefs, setPrefs] = useState<KeyboardPrefs>(() => loadKeyboardPrefs());
  const dockRef = useRef<HTMLDivElement>(null);
  const lastShiftTapRef = useRef(0);

  // Backspace hold repeat timers
  const bsDelayRef = useRef<number | null>(null);
  const bsRepeatRef = useRef<number | null>(null);
  const bsActiveRef = useRef(false);

  // Keep latest callbacks in refs so KeyCap stays 100% memoized
  const onCharRef = useRef(onChar);
  const onBackspaceRef = useRef(onBackspace);
  const onEnterRef = useRef(onEnter);
  const expectedCharRef = useRef(expectedChar);
  const disabledRef = useRef(disabled);
  const prefsRef = useRef(prefs);
  const globalSoundRef = useRef(globalSoundEnabled);
  const streakRef = useRef(externalStreak ?? internalStreak);

  onCharRef.current = onChar;
  onBackspaceRef.current = onBackspace;
  onEnterRef.current = onEnter;
  expectedCharRef.current = expectedChar;
  disabledRef.current = disabled;
  prefsRef.current = prefs;
  globalSoundRef.current = globalSoundEnabled;
  streakRef.current = externalStreak ?? internalStreak;

  const stopBackspaceRepeat = useCallback(() => {
    bsActiveRef.current = false;
    if (bsDelayRef.current) {
      window.clearTimeout(bsDelayRef.current);
      bsDelayRef.current = null;
    }
    if (bsRepeatRef.current) {
      window.clearInterval(bsRepeatRef.current);
      bsRepeatRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopBackspaceRepeat();
  }, [stopBackspaceRepeat]);

  // Sync default caps mode when game changes
  useEffect(() => {
    setShiftMode(autoCapsLock ? 'caps' : 'off');
  }, [autoCapsLock]);

  // Auto-open whenever visibility turns on, openSignal increments, or minimize is disallowed
  useEffect(() => {
    if (visible) {
      setMinimized(false);
    } else {
      stopBackspaceRepeat();
      setLayer('abc');
      setInternalStreak(0);
    }
  }, [visible, openSignal, stopBackspaceRepeat]);

  useEffect(() => {
    if (!allowMinimize && minimized) {
      setMinimized(false);
    }
  }, [allowMinimize, minimized]);

  // Update CSS bottom clearance variable + body class so active lanes stay visible above keyboard
  const shouldRender = isTouchDevice && typeof document !== 'undefined';
  const isExpanded = shouldRender && visible && !minimized;

  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;
    if (!isExpanded) {
      document.documentElement.style.setProperty('--custom-kb-height', '0px');
      document.body.classList.remove('has-custom-kb');
      return;
    }

    const applyHeight = () => {
      const h = dockRef.current?.offsetHeight || 248;
      document.documentElement.style.setProperty('--custom-kb-height', `${h}px`);
      document.body.classList.add('has-custom-kb');
    };

    applyHeight();
    const ro =
      typeof ResizeObserver !== 'undefined' && dockRef.current
        ? new ResizeObserver(applyHeight)
        : null;
    if (ro && dockRef.current) ro.observe(dockRef.current);

    return () => {
      ro?.disconnect();
      document.documentElement.style.setProperty('--custom-kb-height', '0px');
      document.body.classList.remove('has-custom-kb');
    };
  }, [isExpanded]);

  const updatePref = useCallback((key: keyof KeyboardPrefs) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveKeyboardPrefs(next);
      return next;
    });
  }, []);

  const handleKeyPress = useCallback((charValue: string): FlashTone => {
    if (disabledRef.current) return 'idle';
    keyboardSynth.unlock();

    const expected = expectedCharRef.current;
    const hasExpected = typeof expected === 'string' && expected.length > 0;
    const isCorrect = hasExpected ? charValue === expected : true;

    if (prefsRef.current.sfx && globalSoundRef.current) {
      keyboardSynth.playKey(
        !isCorrect ? 'error' : charValue === ' ' ? 'space' : 'correct',
        streakRef.current
      );
    }
    triggerHaptic(isCorrect ? 'tap' : 'error', prefsRef.current.haptic);

    if (hasExpected) {
      setInternalStreak((prev) => (isCorrect ? prev + 1 : 0));
    }

    onCharRef.current(charValue);

    // One-shot Shift automatically resets after a single letter
    setShiftMode((curr) => (curr === 'once' ? 'off' : curr));

    return isCorrect ? 'correct' : 'miss';
  }, []);

  const handleShiftDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    keyboardSynth.unlock();
    if (prefsRef.current.sfx && globalSoundRef.current) {
      keyboardSynth.playKey('shift', streakRef.current);
    }
    triggerHaptic('shift', prefsRef.current.haptic);

    const now = performance.now();
    const isDoubleTap = now - lastShiftTapRef.current <= 350;
    lastShiftTapRef.current = now;

    setShiftMode((curr) => {
      if (isDoubleTap) return 'caps';
      if (curr === 'caps') return 'off';
      if (curr === 'once') return 'off';
      return 'once';
    });
  }, []);

  const handleLayerSwitch = useCallback(
    (target: KeyboardLayer) => (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      keyboardSynth.unlock();
      if (prefsRef.current.sfx && globalSoundRef.current) {
        keyboardSynth.playKey('shift', streakRef.current);
      }
      triggerHaptic('shift', prefsRef.current.haptic);
      setLayer(target);
    },
    []
  );

  const handleBackspaceDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (disabledRef.current || !allowBackspace) return;
      keyboardSynth.unlock();
      stopBackspaceRepeat();
      bsActiveRef.current = true;

      const fireDelete = () => {
        if (disabledRef.current || !allowBackspace) return;
        if (prefsRef.current.sfx && globalSoundRef.current) {
          keyboardSynth.playKey('backspace', 0);
        }
        triggerHaptic('tap', prefsRef.current.haptic);
        onBackspaceRef.current();
      };

      fireDelete();
      bsDelayRef.current = window.setTimeout(() => {
        if (!bsActiveRef.current) return;
        bsRepeatRef.current = window.setInterval(fireDelete, 55);
      }, 320);
    },
    [allowBackspace, stopBackspaceRepeat]
  );

  const handleEnterDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabledRef.current) return;
    keyboardSynth.unlock();
    if (prefsRef.current.sfx && globalSoundRef.current) {
      keyboardSynth.playKey('shift', streakRef.current);
    }
    triggerHaptic('shift', prefsRef.current.haptic);
    onEnterRef.current?.();
  }, []);

  const activeStreak = externalStreak ?? internalStreak;
  const aura = useMemo(() => getAuraTheme(activeStreak), [activeStreak]);
  const isUpper = shiftMode !== 'off';
  const guide = useMemo(
    () => computeNextGuide(expectedChar, layer, shiftMode, prefs.guide && !disabled),
    [expectedChar, layer, shiftMode, prefs.guide, disabled]
  );

  if (!shouldRender) return null;

  // Compact restore tab when manually minimized outside countdown
  const showMinimizedBar = visible && minimized;

  return createPortal(
    <>
      {showMinimizedBar && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMinimized(false);
          }}
          className="safe-bottom fixed bottom-2 right-3 z-[60] inline-flex items-center gap-1.5 rounded-full border border-[#00e5ff]/50 bg-[#090d18]/95 px-3.5 py-2 text-[11px] font-mono-telemetry font-bold text-[#00e5ff] shadow-[0_0_20px_rgba(0,229,255,0.3)]"
        >
          <ChevronUp className="h-3.5 w-3.5" />
          OPEN KB
        </button>
      )}

      <div
        ref={dockRef}
        aria-hidden={!isExpanded}
        className="genz-kb-dock fixed bottom-0 left-0 right-0 z-[60] flex flex-col bg-[#090d18]/[0.97] shadow-[0_-12px_40px_rgba(0,0,0,0.85)] transition-transform duration-200 ease-out will-change-transform"
        style={{
          transform: isExpanded ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
          pointerEvents: isExpanded ? 'auto' : 'none',
          paddingBottom: 'max(6px, env(safe-area-inset-bottom, 0px))',
        }}
        onPointerDown={(e) => {
          // Block accidental focus jumps/text selection on dock background
          e.preventDefault();
        }}
      >
        {/* Animated Cyber-Neon Top Edge */}
        <div
          className={`h-[2.5px] w-full ${aura.barClass}`}
          style={{ backgroundImage: aura.barBg }}
        />

        {/* Integrated Micro-HUD Strip */}
        <div className="flex h-8 items-center justify-between gap-1.5 border-b border-white/[0.06] bg-[#0c1220]/95 px-2">
          {/* Streak / Combo Badge */}
          <span
            className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 font-mono-telemetry text-[10px] font-bold tracking-tight ${aura.badgeBg}`}
          >
            {aura.badgeText}
          </span>

          {/* Center Mini Telemetry & Next-Key Hint */}
          <div className="flex min-w-0 items-center gap-1.5 overflow-hidden font-mono-telemetry text-[10px]">
            <span className="truncate rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-zinc-200">
              <strong style={{ color: aura.accent }}>{wpm}</strong>{' '}
              <span className="text-zinc-500">{metricLabel}</span>
              <span className="mx-1 text-zinc-600">·</span>
              <strong className="text-emerald-400">{Math.round(accuracy)}%</strong>
            </span>
            {guide.hintPill && (
              <span
                className="shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-bold text-white"
                style={{
                  borderColor: aura.guideBorder,
                  backgroundColor: 'rgba(0,229,255,0.14)',
                }}
              >
                {guide.hintPill}
              </span>
            )}
          </div>

          {/* Right Micro Toggles */}
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                updatePref('sfx');
              }}
              aria-label="Toggle keyboard sound"
              className={`flex h-6 w-6 items-center justify-center rounded-md border ${
                prefs.sfx
                  ? 'border-[#00e5ff]/40 bg-[#00e5ff]/15 text-[#00e5ff]'
                  : 'border-white/[0.08] bg-white/[0.02] text-zinc-500'
              }`}
            >
              {prefs.sfx ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                updatePref('haptic');
              }}
              aria-label="Toggle haptics"
              className={`flex h-6 w-6 items-center justify-center rounded-md border ${
                prefs.haptic
                  ? 'border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-300'
                  : 'border-white/[0.08] bg-white/[0.02] text-zinc-500'
              }`}
            >
              <Vibrate className="h-3 w-3" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                updatePref('guide');
              }}
              aria-label="Toggle next key glow"
              className={`flex h-6 w-6 items-center justify-center rounded-md border ${
                prefs.guide
                  ? 'border-lime-400/40 bg-lime-400/15 text-lime-300'
                  : 'border-white/[0.08] bg-white/[0.02] text-zinc-500'
              }`}
            >
              <Sparkles className="h-3 w-3" />
            </button>
            {allowMinimize && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  stopBackspaceRepeat();
                  setMinimized(true);
                }}
                aria-label="Minimize keyboard"
                className="flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.02] text-zinc-400"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Key Matrix */}
        <div className="flex flex-col gap-[6px] px-[5px] pt-[7px]">
          {layer === 'abc' && (
            <>
              {/* Row 1: q–p with 1–0 hints */}
              <div className="flex gap-[4.5px]">
                {ABC_ROW_1.map(({ ch, hint }) => {
                  const display = isUpper ? ch.toUpperCase() : ch;
                  return (
                    <KeyCap
                      key={ch}
                      id={`abc-${ch}`}
                      label={display}
                      value={display}
                      hint={hint}
                      isGuided={guide.highlightKey === ch}
                      guideColor={aura.guideBorder}
                      disabled={disabled}
                      onPress={handleKeyPress}
                    />
                  );
                })}
              </div>

              {/* Row 2: a–l centered with authentic ~5% horizontal padding */}
              <div className="flex gap-[4.5px] px-[4.8%]">
                {ABC_ROW_2.map((ch) => {
                  const display = isUpper ? ch.toUpperCase() : ch;
                  return (
                    <KeyCap
                      key={ch}
                      id={`abc-${ch}`}
                      label={display}
                      value={display}
                      isGuided={guide.highlightKey === ch}
                      guideColor={aura.guideBorder}
                      disabled={disabled}
                      onPress={handleKeyPress}
                    />
                  );
                })}
              </div>

              {/* Row 3: Shift + z–m + Backspace */}
              <div className="flex gap-[4.5px]">
                <button
                  type="button"
                  onPointerDown={handleShiftDown}
                  aria-label={shiftMode === 'caps' ? 'Caps lock on' : shiftMode === 'once' ? 'Shift on' : 'Shift'}
                  style={
                    guide.highlightShift
                      ? { borderColor: aura.guideBorder }
                      : shiftMode === 'caps'
                      ? { borderColor: '#ec4899', boxShadow: '0 0 12px rgba(236,72,153,0.4)' }
                      : shiftMode === 'once'
                      ? { borderColor: '#00e5ff', boxShadow: '0 0 10px rgba(0,229,255,0.35)' }
                      : undefined
                  }
                  className={`flex h-[43px] flex-[1.45] items-center justify-center rounded-[10px] border transition-transform duration-75 active:scale-[0.92] ${
                    shiftMode === 'caps'
                      ? 'bg-gradient-to-b from-fuchsia-500/35 to-cyan-500/25 text-white'
                      : shiftMode === 'once'
                      ? 'bg-[#00e5ff]/25 text-[#00e5ff]'
                      : 'border-white/[0.1] bg-[#161c2c] text-zinc-200'
                  } ${guide.highlightShift ? 'kb-guide-pulse' : ''}`}
                >
                  {shiftMode === 'caps' ? (
                    <ArrowBigUpDash className="h-5 w-5 fill-current text-fuchsia-300" />
                  ) : (
                    <ArrowBigUp className={`h-5 w-5 ${shiftMode === 'once' ? 'fill-current' : ''}`} />
                  )}
                </button>

                <div className="flex min-w-0 flex-[7] gap-[4.5px]">
                  {ABC_ROW_3.map((ch) => {
                    const display = isUpper ? ch.toUpperCase() : ch;
                    return (
                      <KeyCap
                        key={ch}
                        id={`abc-${ch}`}
                        label={display}
                        value={display}
                        isGuided={guide.highlightKey === ch}
                        guideColor={aura.guideBorder}
                        disabled={disabled}
                        onPress={handleKeyPress}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onPointerDown={handleBackspaceDown}
                  onPointerUp={stopBackspaceRepeat}
                  onPointerCancel={stopBackspaceRepeat}
                  onPointerLeave={stopBackspaceRepeat}
                  aria-label="Backspace"
                  className={`flex h-[43px] flex-[1.45] items-center justify-center rounded-[10px] border border-white/[0.1] bg-[#161c2c] text-zinc-200 transition-transform duration-75 active:scale-[0.92] active:border-rose-400/60 active:bg-rose-500/25 active:text-rose-200 ${
                    !allowBackspace ? 'opacity-35' : ''
                  }`}
                >
                  <Delete className="h-5 w-5" />
                </button>
              </div>

              {/* Row 4: 123 | , | SPACEBAR | . | ' | Enter */}
              <div className="flex gap-[4.5px]">
                <button
                  type="button"
                  onPointerDown={handleLayerSwitch('num')}
                  style={guide.highlightNum ? { borderColor: aura.guideBorder } : undefined}
                  className={`flex h-[43px] flex-[1.4] items-center justify-center rounded-[10px] border border-white/[0.1] bg-[#161c2c] font-mono-telemetry text-[12px] font-bold text-zinc-200 transition-transform duration-75 active:scale-[0.92] ${
                    guide.highlightNum ? 'kb-guide-pulse text-[#00e5ff]' : ''
                  }`}
                >
                  123
                </button>
                <KeyCap
                  id="abc-comma"
                  label=","
                  value=","
                  flex={0.9}
                  isGuided={guide.highlightKey === ','}
                  guideColor={aura.guideBorder}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <KeyCap
                  id="abc-space"
                  label=" "
                  value=" "
                  flex={4.5}
                  isSpace
                  showBubble={false}
                  isGuided={guide.highlightKey === ' '}
                  guideColor={aura.guideBorder}
                  spaceGlow={aura.spaceGlow}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <KeyCap
                  id="abc-period"
                  label="."
                  value="."
                  flex={0.9}
                  isGuided={guide.highlightKey === '.'}
                  guideColor={aura.guideBorder}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <KeyCap
                  id="abc-apos"
                  label="'"
                  value="'"
                  flex={0.9}
                  isGuided={guide.highlightKey === "'"}
                  guideColor={aura.guideBorder}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <button
                  type="button"
                  onPointerDown={handleEnterDown}
                  aria-label={enterLabel || 'Enter'}
                  className="flex h-[43px] flex-[1.4] items-center justify-center rounded-[10px] border border-[#00e5ff]/40 bg-gradient-to-b from-[#00e5ff]/25 to-[#0284c7]/25 font-mono-telemetry text-[11px] font-bold text-[#00e5ff] transition-transform duration-75 active:scale-[0.92]"
                >
                  {enterLabel ? enterLabel : <CornerDownLeft className="h-4 w-4" />}
                </button>
              </div>
            </>
          )}

          {layer === 'num' && (
            <>
              <div className="flex gap-[4.5px]">
                {NUM_ROW_1.map((ch) => (
                  <KeyCap
                    key={ch}
                    id={`num-${ch}`}
                    label={ch}
                    value={ch}
                    isGuided={guide.highlightKey === ch}
                    guideColor={aura.guideBorder}
                    disabled={disabled}
                    onPress={handleKeyPress}
                  />
                ))}
              </div>
              <div className="flex gap-[4.5px]">
                {NUM_ROW_2.map((ch) => (
                  <KeyCap
                    key={ch}
                    id={`num-${ch}`}
                    label={ch}
                    value={ch}
                    isGuided={guide.highlightKey === ch}
                    guideColor={aura.guideBorder}
                    disabled={disabled}
                    onPress={handleKeyPress}
                  />
                ))}
              </div>
              <div className="flex gap-[4.5px]">
                <button
                  type="button"
                  onPointerDown={handleLayerSwitch('sym')}
                  style={guide.highlightSym ? { borderColor: aura.guideBorder } : undefined}
                  className={`flex h-[43px] flex-[1.45] items-center justify-center rounded-[10px] border border-white/[0.1] bg-[#161c2c] font-mono-telemetry text-[11px] font-bold text-zinc-200 transition-transform duration-75 active:scale-[0.92] ${
                    guide.highlightSym ? 'kb-guide-pulse text-[#00e5ff]' : ''
                  }`}
                >
                  #+=
                </button>
                <div className="flex min-w-0 flex-[6] gap-[4.5px]">
                  {NUM_ROW_3.map((ch) => (
                    <KeyCap
                      key={ch}
                      id={`num-r3-${ch}`}
                      label={ch}
                      value={ch}
                      isGuided={guide.highlightKey === ch}
                      guideColor={aura.guideBorder}
                      disabled={disabled}
                      onPress={handleKeyPress}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onPointerDown={handleBackspaceDown}
                  onPointerUp={stopBackspaceRepeat}
                  onPointerCancel={stopBackspaceRepeat}
                  onPointerLeave={stopBackspaceRepeat}
                  aria-label="Backspace"
                  className={`flex h-[43px] flex-[1.45] items-center justify-center rounded-[10px] border border-white/[0.1] bg-[#161c2c] text-zinc-200 transition-transform duration-75 active:scale-[0.92] active:border-rose-400/60 active:bg-rose-500/25 active:text-rose-200 ${
                    !allowBackspace ? 'opacity-35' : ''
                  }`}
                >
                  <Delete className="h-5 w-5" />
                </button>
              </div>
              <div className="flex gap-[4.5px]">
                <button
                  type="button"
                  onPointerDown={handleLayerSwitch('abc')}
                  style={guide.highlightAbc ? { borderColor: aura.guideBorder } : undefined}
                  className={`flex h-[43px] flex-[1.4] items-center justify-center rounded-[10px] border border-white/[0.1] bg-[#161c2c] font-mono-telemetry text-[12px] font-bold text-zinc-200 transition-transform duration-75 active:scale-[0.92] ${
                    guide.highlightAbc ? 'kb-guide-pulse text-[#00e5ff]' : ''
                  }`}
                >
                  ABC
                </button>
                <KeyCap
                  id="num-comma"
                  label=","
                  value=","
                  flex={0.9}
                  isGuided={guide.highlightKey === ','}
                  guideColor={aura.guideBorder}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <KeyCap
                  id="num-space"
                  label=" "
                  value=" "
                  flex={4.5}
                  isSpace
                  showBubble={false}
                  isGuided={guide.highlightKey === ' '}
                  guideColor={aura.guideBorder}
                  spaceGlow={aura.spaceGlow}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <KeyCap
                  id="num-period"
                  label="."
                  value="."
                  flex={0.9}
                  isGuided={guide.highlightKey === '.'}
                  guideColor={aura.guideBorder}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <KeyCap
                  id="num-colon"
                  label=":"
                  value=":"
                  flex={0.9}
                  isGuided={guide.highlightKey === ':'}
                  guideColor={aura.guideBorder}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <button
                  type="button"
                  onPointerDown={handleEnterDown}
                  aria-label={enterLabel || 'Enter'}
                  className="flex h-[43px] flex-[1.4] items-center justify-center rounded-[10px] border border-[#00e5ff]/40 bg-gradient-to-b from-[#00e5ff]/25 to-[#0284c7]/25 font-mono-telemetry text-[11px] font-bold text-[#00e5ff] transition-transform duration-75 active:scale-[0.92]"
                >
                  {enterLabel ? enterLabel : <CornerDownLeft className="h-4 w-4" />}
                </button>
              </div>
            </>
          )}

          {layer === 'sym' && (
            <>
              <div className="flex gap-[4.5px]">
                {SYM_ROW_1.map((ch) => (
                  <KeyCap
                    key={ch}
                    id={`sym-${ch}`}
                    label={ch}
                    value={ch}
                    isGuided={guide.highlightKey === ch}
                    guideColor={aura.guideBorder}
                    disabled={disabled}
                    onPress={handleKeyPress}
                  />
                ))}
              </div>
              <div className="flex gap-[4.5px]">
                {SYM_ROW_2.map((ch) => (
                  <KeyCap
                    key={ch}
                    id={`sym-${ch}`}
                    label={ch}
                    value={ch}
                    isGuided={guide.highlightKey === ch}
                    guideColor={aura.guideBorder}
                    disabled={disabled}
                    onPress={handleKeyPress}
                  />
                ))}
              </div>
              <div className="flex gap-[4.5px]">
                <button
                  type="button"
                  onPointerDown={handleLayerSwitch('num')}
                  style={guide.highlightNum ? { borderColor: aura.guideBorder } : undefined}
                  className={`flex h-[43px] flex-[1.45] items-center justify-center rounded-[10px] border border-white/[0.1] bg-[#161c2c] font-mono-telemetry text-[11px] font-bold text-zinc-200 transition-transform duration-75 active:scale-[0.92] ${
                    guide.highlightNum ? 'kb-guide-pulse text-[#00e5ff]' : ''
                  }`}
                >
                  123
                </button>
                <div className="flex min-w-0 flex-[6] gap-[4.5px]">
                  {SYM_ROW_3.map((ch) => (
                    <KeyCap
                      key={ch}
                      id={`sym-r3-${ch}`}
                      label={ch}
                      value={ch}
                      isGuided={guide.highlightKey === ch}
                      guideColor={aura.guideBorder}
                      disabled={disabled}
                      onPress={handleKeyPress}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onPointerDown={handleBackspaceDown}
                  onPointerUp={stopBackspaceRepeat}
                  onPointerCancel={stopBackspaceRepeat}
                  onPointerLeave={stopBackspaceRepeat}
                  aria-label="Backspace"
                  className={`flex h-[43px] flex-[1.45] items-center justify-center rounded-[10px] border border-white/[0.1] bg-[#161c2c] text-zinc-200 transition-transform duration-75 active:scale-[0.92] active:border-rose-400/60 active:bg-rose-500/25 active:text-rose-200 ${
                    !allowBackspace ? 'opacity-35' : ''
                  }`}
                >
                  <Delete className="h-5 w-5" />
                </button>
              </div>
              <div className="flex gap-[4.5px]">
                <button
                  type="button"
                  onPointerDown={handleLayerSwitch('abc')}
                  style={guide.highlightAbc ? { borderColor: aura.guideBorder } : undefined}
                  className={`flex h-[43px] flex-[1.4] items-center justify-center rounded-[10px] border border-white/[0.1] bg-[#161c2c] font-mono-telemetry text-[12px] font-bold text-zinc-200 transition-transform duration-75 active:scale-[0.92] ${
                    guide.highlightAbc ? 'kb-guide-pulse text-[#00e5ff]' : ''
                  }`}
                >
                  ABC
                </button>
                <KeyCap
                  id="sym-comma"
                  label=","
                  value=","
                  flex={0.9}
                  isGuided={guide.highlightKey === ','}
                  guideColor={aura.guideBorder}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <KeyCap
                  id="sym-space"
                  label=" "
                  value=" "
                  flex={4.5}
                  isSpace
                  showBubble={false}
                  isGuided={guide.highlightKey === ' '}
                  guideColor={aura.guideBorder}
                  spaceGlow={aura.spaceGlow}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <KeyCap
                  id="sym-period"
                  label="."
                  value="."
                  flex={0.9}
                  isGuided={guide.highlightKey === '.'}
                  guideColor={aura.guideBorder}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <KeyCap
                  id="sym-colon"
                  label=":"
                  value=":"
                  flex={0.9}
                  isGuided={guide.highlightKey === ':'}
                  guideColor={aura.guideBorder}
                  disabled={disabled}
                  onPress={handleKeyPress}
                />
                <button
                  type="button"
                  onPointerDown={handleEnterDown}
                  aria-label={enterLabel || 'Enter'}
                  className="flex h-[43px] flex-[1.4] items-center justify-center rounded-[10px] border border-[#00e5ff]/40 bg-gradient-to-b from-[#00e5ff]/25 to-[#0284c7]/25 font-mono-telemetry text-[11px] font-bold text-[#00e5ff] transition-transform duration-75 active:scale-[0.92]"
                >
                  {enterLabel ? enterLabel : <CornerDownLeft className="h-4 w-4" />}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>,
    document.body
  );
};

export const GenZKeyboard = React.memo(GenZKeyboardComponent);
