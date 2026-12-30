import { describe, expect, it } from 'vitest';
import { computeNextGuide, getAuraTheme } from '../../components/GenZKeyboard';
import { loadKeyboardPrefs, saveKeyboardPrefs } from '../keyboardSynth';

describe('GenZKeyboard helpers', () => {
  it('escalates combo aura tiers across streak thresholds', () => {
    expect(getAuraTheme(0).tier).toBe('cyan');
    expect(getAuraTheme(14).tier).toBe('cyan');
    expect(getAuraTheme(15).tier).toBe('hyper');
    expect(getAuraTheme(34).tier).toBe('hyper');
    expect(getAuraTheme(35).tier).toBe('plasma');
    expect(getAuraTheme(59).tier).toBe('plasma');
    expect(getAuraTheme(60).tier).toBe('overdrive');
  });

  it('guides lowercase, shifted uppercase, spaces, and Maitri story ending symbols :\')', () => {
    expect(computeNextGuide('a', 'abc', 'off', true).highlightKey).toBe('a');
    expect(computeNextGuide(' ', 'abc', 'off', true).highlightKey).toBe(' ');

    const upperGuide = computeNextGuide('R', 'abc', 'off', true);
    expect(upperGuide.highlightKey).toBe('r');
    expect(upperGuide.highlightShift).toBe(true);

    const upperWhenShifted = computeNextGuide('R', 'abc', 'once', true);
    expect(upperWhenShifted.highlightKey).toBe('r');
    expect(upperWhenShifted.highlightShift).toBe(false);

    // Direct Row 4 punctuation in ABC layer
    expect(computeNextGuide("'", 'abc', 'off', true).highlightKey).toBe("'");
    expect(computeNextGuide(',', 'abc', 'off', true).highlightKey).toBe(',');
    expect(computeNextGuide('.', 'abc', 'off', true).highlightKey).toBe('.');

    // Colon and closing paren guide to 123 layer, then highlight directly on 123
    const colonFromAbc = computeNextGuide(':', 'abc', 'off', true);
    expect(colonFromAbc.highlightNum).toBe(true);
    expect(colonFromAbc.hintPill).toContain(':');
    expect(computeNextGuide(':', 'num', 'off', true).highlightKey).toBe(':');
    expect(computeNextGuide(')', 'num', 'off', true).highlightKey).toBe(')');

    // Coding symbol guides from num -> sym -> key
    expect(computeNextGuide('{', 'num', 'off', true).highlightSym).toBe(true);
    expect(computeNextGuide('{', 'sym', 'off', true).highlightKey).toBe('{');
  });

  it('guides returning from symbol layer to ABC for letters', () => {
    const g = computeNextGuide('m', 'num', 'off', true);
    expect(g.highlightAbc).toBe(true);
    expect(g.hintPill).toBe('ABC → m');
  });

  it('returns empty guide when disabled', () => {
    const g = computeNextGuide(':', 'abc', 'off', false);
    expect(g.highlightKey).toBeNull();
    expect(g.highlightNum).toBe(false);
    expect(g.hintPill).toBeNull();
  });

  it('loads and saves keyboard preferences safely', () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => void store.set(k, v),
        },
      },
    });
    try {
      const defaults = loadKeyboardPrefs();
      expect(defaults).toEqual({ sfx: true, haptic: true, guide: true });
      saveKeyboardPrefs({ sfx: false, haptic: true, guide: false });
      expect(loadKeyboardPrefs()).toEqual({ sfx: false, haptic: true, guide: false });
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, 'window', { configurable: true, value: prevWindow });
      }
    }
  });
});
