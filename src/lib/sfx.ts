/**
 * Optional 8-bit sound effects synthesized with WebAudio (no audio files, no network).
 * Disabled by default; enabled only via Settings → Efek suara.
 */
let enabled = false;
let ctx: AudioContext | null = null;

export function setSfxEnabled(on: boolean): void {
  enabled = on;
}

type Sfx = 'click' | 'coin-in' | 'coin-out' | 'warn' | 'fanfare';

const PATTERNS: Record<Sfx, [freq: number, dur: number][]> = {
  click: [[660, 0.03]],
  'coin-in': [[988, 0.07], [1319, 0.12]],
  'coin-out': [[659, 0.07], [440, 0.12]],
  warn: [[220, 0.12], [196, 0.18]],
  fanfare: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]],
};

export function playSfx(name: Sfx): void {
  if (!enabled || typeof window === 'undefined' || !('AudioContext' in window)) return;
  try {
    ctx ??= new AudioContext();
    let t = ctx.currentTime;
    for (const [freq, dur] of PATTERNS[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
      t += dur;
    }
  } catch {
    /* audio is best-effort */
  }
}
