export interface KeyboardPrefs {
  sfx: boolean;
  haptic: boolean;
  guide: boolean;
}

const PREFS_KEY = 'typeracer_genz_kb_prefs_v1';

const DEFAULT_PREFS: KeyboardPrefs = {
  sfx: true,
  haptic: true,
  guide: true,
};

export function loadKeyboardPrefs(): KeyboardPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<KeyboardPrefs>;
    return {
      sfx: typeof parsed.sfx === 'boolean' ? parsed.sfx : true,
      haptic: typeof parsed.haptic === 'boolean' ? parsed.haptic : true,
      guide: typeof parsed.guide === 'boolean' ? parsed.guide : true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveKeyboardPrefs(prefs: KeyboardPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

class KeyboardSynthEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.buildNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildNoiseBuffer(ctx: AudioContext): void {
    const len = Math.floor(ctx.sampleRate * 0.032);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.008));
    }
    this.noiseBuffer = buffer;
  }

  public unlock(): void {
    this.ensureContext();
  }

  /**
   * Crisp zero-latency mechanical "thock" synthesized with Web Audio API.
   * Pitch gently rises as consecutive correct streak climbs.
   */
  public playKey(kind: 'correct' | 'error' | 'space' | 'backspace' | 'shift', streak = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const pitchBoost = Math.min(1.45, 1 + Math.min(streak, 60) * 0.0065);

    if (kind === 'error') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.085);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
      return;
    }

    // Body thock (low sine/triangle drop)
    const osc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    const baseFreq =
      kind === 'space'
        ? 145
        : kind === 'backspace'
        ? 185
        : kind === 'shift'
        ? 240
        : 210 * pitchBoost;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(55, baseFreq * 0.36), now + 0.042);

    bodyGain.gain.setValueAtTime(kind === 'space' ? 0.11 : 0.075, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

    osc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.052);

    // Tactile top click transient (bandpass noise burst)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(
        kind === 'space' ? 1400 : kind === 'backspace' ? 2100 : 2800 * Math.min(1.25, pitchBoost),
        now
      );
      filter.Q.setValueAtTime(1.8, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.05, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.03);
    }
  }
}

export const keyboardSynth = new KeyboardSynthEngine();

export function triggerHaptic(kind: 'tap' | 'error' | 'shift', enabled: boolean): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    if (kind === 'error') navigator.vibrate([12, 18, 12]);
    else if (kind === 'shift') navigator.vibrate(9);
    else navigator.vibrate(6);
  } catch {
    // Ignore unsupported vibration API restrictions
  }
}
