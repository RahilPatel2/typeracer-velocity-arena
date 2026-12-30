import { useEffect, useState } from 'react';

function detectTouchViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  return coarse || window.innerWidth <= 1024;
}

/**
 * Reliably detects mobile / tablet touch devices where the custom Gen-Z
 * keyboard should auto-open and the native OS keyboard should be suppressed.
 * Desktop / laptop (pointer: fine AND width > 1024px) returns false.
 */
export function useIsTouchDevice(): boolean {
  const [isTouch, setIsTouch] = useState<boolean>(() => detectTouchViewport());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;

    const update = () => setIsTouch(detectTouchViewport());
    update();

    window.addEventListener('resize', update, { passive: true });
    if (mq) {
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', update);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(update);
      }
    }

    return () => {
      window.removeEventListener('resize', update);
      if (mq) {
        if (typeof mq.removeEventListener === 'function') {
          mq.removeEventListener('change', update);
        } else if (typeof mq.removeListener === 'function') {
          mq.removeListener(update);
        }
      }
    };
  }, []);

  return isTouch;
}
