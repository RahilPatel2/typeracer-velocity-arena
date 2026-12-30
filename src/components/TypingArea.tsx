import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Keyboard } from 'lucide-react';
import { useIsTouchDevice } from '../hooks/useIsTouchDevice';

interface TypingAreaProps {
  text: string;
  typed: string;
  onChange: (nextTyped: string) => void;
  disabled?: boolean;
  finished?: boolean;
  autoFocus?: boolean;
  placeholderHint?: string;
  hasUncorrectedEndError?: boolean;
  compact?: boolean;
  maxLength?: number;
}

/**
 * Paragraph/word-stream typing viewport with decoupled keyboard input and
 * requestAnimationFrame-interpolated translate3d cursor for ultra-smooth glide.
 */
const TypingAreaComponent: React.FC<TypingAreaProps> = ({
  text,
  typed,
  onChange,
  disabled = false,
  finished = false,
  autoFocus = true,
  placeholderHint = 'Start typing to launch...',
  hasUncorrectedEndError = false,
  compact = false,
  maxLength,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLDivElement>(null);
  const charRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const [focused, setFocused] = useState(false);
  const isTouchDevice = useIsTouchDevice();

  // Decoupled cursor physics state (never triggers React re-renders!)
  const targetPosRef = useRef({ x: 0, y: 0, h: 26, valid: false });
  const currentPosRef = useRef({ x: 0, y: 0, h: 26, initialized: false });
  const isMovingRef = useRef(false);

  useEffect(() => {
    if (!isTouchDevice && autoFocus && !disabled && !finished) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [isTouchDevice, autoFocus, disabled, finished, text]);

  // Reset cached refs when text changes cleanly
  useEffect(() => {
    charRefs.current.length = text.length;
    currentPosRef.current.initialized = false;
    targetPosRef.current.valid = false;
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [text]);

  const measureCaretTarget = useCallback(() => {
    const inner = innerRef.current;
    const container = scrollContainerRef.current;
    if (!inner || !container || text.length === 0) return;

    const idx = Math.min(typed.length, text.length - 1);
    const el = charRefs.current[idx];
    if (!el) return;

    // offsetLeft / offsetTop are relative to innerRef (position: relative), cheap & exact
    const atEnd = typed.length >= text.length;
    const x = atEnd ? el.offsetLeft + el.offsetWidth : el.offsetLeft;
    const y = el.offsetTop;
    const h = Math.max(20, el.offsetHeight - 8);

    targetPosRef.current = { x, y: y + 4, h, valid: true };

    if (!currentPosRef.current.initialized) {
      currentPosRef.current = { x, y: y + 4, h, initialized: true };
      if (caretRef.current) {
        caretRef.current.style.height = `${h}px`;
        caretRef.current.style.transform = `translate3d(${x}px, ${y + 4}px, 0)`;
      }
    }

    // Smoothly keep active line inside viewport
    const cScroll = container.scrollTop;
    const cHeight = container.clientHeight;
    if (y > cScroll + cHeight * 0.62) {
      container.scrollTo({ top: Math.max(0, y - cHeight * 0.3), behavior: 'smooth' });
    } else if (y < cScroll + 12) {
      container.scrollTo({ top: Math.max(0, y - 16), behavior: 'smooth' });
    }
  }, [typed.length, text.length]);

  useLayoutEffect(() => {
    measureCaretTarget();
  }, [measureCaretTarget]);

  // Re-measure on container resize (debounced via ResizeObserver)
  useEffect(() => {
    const node = innerRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      currentPosRef.current.initialized = false;
      measureCaretTarget();
    });
    ro.observe(node);
    return () => ro.disconnect();
  }, [measureCaretTarget]);

  // Single lightweight rAF loop for silk-smooth cursor glide (no layout reads!)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const target = targetPosRef.current;
      const curr = currentPosRef.current;
      const caret = caretRef.current;

      if (caret && target.valid && curr.initialized) {
        const dx = target.x - curr.x;
        const dy = target.y - curr.y;
        const dist = Math.hypot(dx, dy);

        // Faster snap for single-char step, graceful arc for line jump
        const stiffness = dist > 90 ? 24 : 30;
        const factor = 1 - Math.exp(-dt * stiffness);

        if (dist > 0.25) {
          curr.x += dx * factor;
          curr.y += dy * factor;
          curr.h += (target.h - curr.h) * factor;
          caret.style.transform = `translate3d(${curr.x.toFixed(2)}px, ${curr.y.toFixed(2)}px, 0)`;
          caret.style.height = `${curr.h.toFixed(1)}px`;
          if (!isMovingRef.current) {
            isMovingRef.current = true;
            caret.classList.remove('caret-blink');
          }
        } else {
          if (curr.x !== target.x || curr.y !== target.y) {
            curr.x = target.x;
            curr.y = target.y;
            caret.style.transform = `translate3d(${curr.x.toFixed(2)}px, ${curr.y.toFixed(2)}px, 0)`;
          }
          if (isMovingRef.current) {
            isMovingRef.current = false;
            caret.classList.add('caret-blink');
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const wordGroups = useMemo(() => {
    const groups: Array<{ startIdx: number; chars: Array<{ char: string; idx: number }> }> = [];
    let current: Array<{ char: string; idx: number }> = [];
    let startIdx = 0;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === ' ') {
        if (current.length > 0) {
          groups.push({ startIdx, chars: current });
          current = [];
        }
        groups.push({ startIdx: i, chars: [{ char: ' ', idx: i }] });
        startIdx = i + 1;
      } else {
        if (current.length === 0) startIdx = i;
        current.push({ char: ch, idx: i });
      }
    }
    if (current.length > 0) {
      groups.push({ startIdx, chars: current });
    }
    return groups;
  }, [text]);

  const handleFocus = () => {
    if (!isTouchDevice && !disabled && !finished) {
      inputRef.current?.focus({ preventScroll: true });
    }
  };

  return (
    <div
      onClick={handleFocus}
      className={`panel relative overflow-hidden rounded-2xl transition-all duration-200 ${
        disabled
          ? 'opacity-65 cursor-not-allowed'
          : isTouchDevice
          ? 'cursor-default border-[#00e5ff]/25'
          : 'cursor-text hover:border-[#00e5ff]/25 focus-within:border-[#00e5ff]/55 focus-within:shadow-[0_0_0_1px_rgba(0,229,255,0.2)]'
      }`}
    >
      <input
        ref={inputRef}
        type="text"
        value={typed}
        disabled={disabled || finished}
        readOnly={isTouchDevice}
        inputMode={isTouchDevice ? 'none' : undefined}
        tabIndex={isTouchDevice ? -1 : undefined}
        maxLength={maxLength ?? text.length}
        onChange={(e) => {
          if (!isTouchDevice) onChange(e.target.value);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onPaste={(e) => e.preventDefault()}
        onCopy={(e) => e.preventDefault()}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="done"
        aria-label="Typing input area"
        className="pointer-events-none absolute opacity-0 h-px w-px text-[16px]"
      />

      <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-1.5 sm:px-5 sm:py-2.5 text-[10px] sm:text-[11px] uppercase tracking-wider text-zinc-500">
        <span className="flex items-center gap-2">
          <Keyboard className="h-3.5 w-3.5 text-[#00e5ff]" />
          {finished
            ? 'Passage complete'
            : disabled
            ? 'Get ready...'
            : isTouchDevice
            ? 'Velocity keyboard active'
            : typed.length === 0
            ? placeholderHint
            : focused
            ? 'Live input active'
            : 'Click to resume focus'}
        </span>
        <span className="font-mono-telemetry text-zinc-400">
          {typed.length} / {text.length} chars
        </span>
      </div>

      <div
        ref={scrollContainerRef}
        className={`relative overflow-y-auto break-words px-3.5 py-2.5 sm:px-7 sm:py-6 font-mono-telemetry leading-[1.68] sm:leading-[1.92] tracking-[0.012em] sm:tracking-[0.015em] select-none ${
          compact ? 'max-h-[120px] sm:max-h-[165px] text-[15px] sm:text-xl' : 'max-h-[165px] sm:max-h-[250px] text-[16px] sm:text-[22px]'
        }`}
      >
        <div ref={innerRef} className="relative">
          {/* Dedicated floating smooth cursor */}
          {!finished && !disabled && (
            <div
              ref={caretRef}
              aria-hidden
              className="caret-blink pointer-events-none absolute left-0 top-0 z-20 w-[2.5px] rounded-full bg-[#00e5ff] shadow-[0_0_10px_rgba(0,229,255,0.9)] will-change-transform"
              style={{ height: '26px', transform: 'translate3d(0px, 4px, 0)' }}
            />
          )}

          <div className="flex flex-wrap">
            {wordGroups.map((group) => (
              <span
                key={group.startIdx}
                className={group.chars[0].char === ' ' ? 'inline' : 'inline-flex whitespace-nowrap'}
              >
                {group.chars.map(({ char, idx }) => {
                  const isTyped = idx < typed.length;
                  const isCorrect = isTyped && typed[idx] === char;
                  const isIncorrect = isTyped && typed[idx] !== char;

                  let cls = 'text-zinc-500/80 transition-colors duration-100 ';
                  if (isCorrect) cls = 'text-emerald-400 transition-colors duration-75 ';
                  if (isIncorrect) {
                    cls =
                      char === ' '
                        ? 'bg-red-500/45 text-red-200 rounded-[2px] '
                        : 'text-red-400 bg-red-500/15 rounded-[2px] underline decoration-red-500/75 decoration-2 underline-offset-4 ';
                  }

                  return (
                    <span
                      key={idx}
                      ref={(el) => {
                        charRefs.current[idx] = el;
                      }}
                      className={cls}
                    >
                      {char === ' ' ? '\u00A0' : char}
                    </span>
                  );
                })}
              </span>
            ))}
          </div>
        </div>
      </div>

      {hasUncorrectedEndError && (
        <div className="border-t border-red-500/25 bg-red-500/10 px-3.5 sm:px-5 py-2 text-[11px] sm:text-xs font-medium text-red-300 flex flex-wrap items-center justify-between gap-2">
          <span>Fix highlighted mistake(s) with Backspace to cross the finish line!</span>
          <span className="font-mono-telemetry text-[10px] sm:text-[11px] uppercase">Correction required</span>
        </div>
      )}
    </div>
  );
};

export const TypingArea = React.memo(TypingAreaComponent);
