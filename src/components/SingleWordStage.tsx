import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Keyboard } from 'lucide-react';
import { useIsTouchDevice } from '../hooks/useIsTouchDevice';

interface SingleWordStageProps {
  word: string;
  wordIndex: number;
  typed: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  finished?: boolean;
  errorPulse?: number;
  compact?: boolean;
  hint?: string;
}

/**
 * Prominent single-word display stage. Shows ONLY the active word with a
 * decoupled rAF-interpolated sliding caret and instant fade/slide swap.
 */
export const SingleWordStage: React.FC<SingleWordStageProps> = ({
  word,
  wordIndex,
  typed,
  onChange,
  disabled = false,
  finished = false,
  errorPulse = 0,
  compact = false,
  hint = 'Type the word to start the timer...',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const wordRowRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLDivElement>(null);
  const charRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const [focused, setFocused] = useState(false);
  const isTouchDevice = useIsTouchDevice();

  const targetXRef = useRef(0);
  const currentXRef = useRef(0);
  const initializedRef = useRef(false);

  // Auto-keep input focused effortlessly on desktop (suppressed on touch devices)
  useEffect(() => {
    if (!isTouchDevice && !disabled && !finished) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [isTouchDevice, disabled, finished, wordIndex]);

  // Reset char refs on word change
  useEffect(() => {
    charRefs.current.length = word.length;
    initializedRef.current = false;
  }, [word, wordIndex]);

  const measureCaret = useCallback(() => {
    const row = wordRowRef.current;
    if (!row || word.length === 0) return;

    const idx = Math.min(typed.length, word.length - 1);
    const el = charRefs.current[idx];
    if (!el) return;

    const atEnd = typed.length >= word.length;
    const x = atEnd ? el.offsetLeft + el.offsetWidth + 2 : el.offsetLeft - 2;
    targetXRef.current = x;

    if (!initializedRef.current) {
      initializedRef.current = true;
      currentXRef.current = x;
      if (caretRef.current) {
        caretRef.current.style.transform = `translate3d(${x}px, 0, 0)`;
      }
    }
  }, [typed.length, word.length]);

  useLayoutEffect(() => {
    measureCaret();
  }, [measureCaret, wordIndex]);

  // Smooth rAF cursor glide strictly via translate3d
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const caret = caretRef.current;

      if (caret && initializedRef.current) {
        const diff = targetXRef.current - currentXRef.current;
        const factor = 1 - Math.exp(-dt * 34);
        if (Math.abs(diff) > 0.25) {
          currentXRef.current += diff * factor;
          caret.style.transform = `translate3d(${currentXRef.current.toFixed(2)}px, 0, 0)`;
        } else if (currentXRef.current !== targetXRef.current) {
          currentXRef.current = targetXRef.current;
          caret.style.transform = `translate3d(${currentXRef.current.toFixed(2)}px, 0, 0)`;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const focusInput = () => {
    if (!isTouchDevice && !disabled && !finished) {
      inputRef.current?.focus({ preventScroll: true });
    }
  };

  return (
    <div
      onClick={focusInput}
      className={`panel relative overflow-hidden rounded-3xl transition-all duration-200 ${
        disabled
          ? 'opacity-65 cursor-not-allowed'
          : isTouchDevice
          ? 'cursor-default border-[#00e5ff]/25'
          : 'cursor-text hover:border-[#00e5ff]/30 focus-within:border-[#00e5ff]/60 focus-within:shadow-[0_0_0_1px_rgba(0,229,255,0.22),0_0_40px_-16px_rgba(0,229,255,0.28)]'
      }`}
    >
      {/* Hidden keyboard capture (disabled on touch so native OS keyboard never pops up) */}
      <input
        ref={inputRef}
        type="text"
        value={typed}
        disabled={disabled || finished}
        readOnly={isTouchDevice}
        inputMode={isTouchDevice ? 'none' : undefined}
        tabIndex={isTouchDevice ? -1 : undefined}
        maxLength={word.length}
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
        enterKeyHint="next"
        aria-label="Single word input"
        className="pointer-events-none absolute opacity-0 h-px w-px text-[16px]"
      />

      {/* Top status bar */}
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-1.5 sm:px-5 sm:py-2.5 text-[10px] sm:text-[11px] uppercase tracking-wider text-zinc-500">
        <span className="flex items-center gap-2">
          <Keyboard className="h-3.5 w-3.5 text-[#00e5ff]" />
          {finished
            ? 'Session finished'
            : disabled
            ? 'Get ready...'
            : isTouchDevice
            ? 'Velocity keyboard active'
            : wordIndex === 0 && typed.length === 0
            ? hint
            : focused
            ? 'Instant word advance active'
            : 'Click here to keep typing'}
        </span>
        <span className="font-mono-telemetry text-zinc-400">
          {word.length} letters
        </span>
      </div>

      {/* Prominent centered single word stage */}
      <motion.div
        key={errorPulse}
        animate={errorPulse > 0 ? { x: [0, -5, 5, -3, 0] } : { x: 0 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className={`relative flex items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_center,rgba(0,229,255,0.06),transparent_68%)] select-none ${
          compact ? 'min-h-[104px] py-5 sm:min-h-[140px] sm:py-8' : 'min-h-[132px] py-7 sm:min-h-[240px] sm:py-12'
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${wordIndex}-${word}`}
            initial={{ opacity: 0.35, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.095, ease: [0.22, 1, 0.36, 1] }}
            ref={wordRowRef}
            className={`relative inline-flex items-center font-mono-telemetry font-bold tracking-[0.14em] ${
              compact ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-7xl'
            }`}
          >
            {/* Dedicated smooth sliding caret */}
            {!disabled && !finished && (
              <div
                ref={caretRef}
                aria-hidden
                className="pointer-events-none absolute left-0 top-[8%] bottom-[8%] w-[3.5px] rounded-full bg-[#00e5ff] shadow-[0_0_16px_rgba(0,229,255,0.95)] will-change-transform"
                style={{ transform: 'translate3d(-2px, 0, 0)' }}
              />
            )}

            {word.split('').map((ch, idx) => {
              const isTyped = idx < typed.length;
              const isCorrect = isTyped && typed[idx] === ch;
              const isIncorrect = isTyped && typed[idx] !== ch;

              return (
                <span
                  key={idx}
                  ref={(el) => {
                    charRefs.current[idx] = el;
                  }}
                  className={`inline-block transition-colors duration-75 ${
                    isCorrect
                      ? 'text-emerald-400 drop-shadow-[0_0_14px_rgba(34,197,94,0.35)]'
                      : isIncorrect
                      ? 'text-red-400 bg-red-500/15 rounded-lg underline decoration-red-500 decoration-[3px] underline-offset-8'
                      : 'text-zinc-200/85'
                  }`}
                >
                  {ch}
                </span>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Bottom slim word progress dots */}
      <div className="flex items-center justify-center gap-1.5 border-t border-white/[0.05] bg-[#0a0c12]/70 py-2.5">
        {word.split('').map((ch, idx) => {
          const isTyped = idx < typed.length;
          const isCorrect = isTyped && typed[idx] === ch;
          return (
            <span
              key={idx}
              className={`h-1.5 w-6 rounded-full transition-colors duration-100 ${
                !isTyped
                  ? 'bg-white/[0.08]'
                  : isCorrect
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(34,197,94,0.5)]'
                  : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};
