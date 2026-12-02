import { describe, expect, it } from 'vitest';
import { contrastBounds } from '@/features/receipts/image';

function hist(entries: [number, number][]): Uint32Array {
  const h = new Uint32Array(256);
  for (const [v, n] of entries) h[v] = n;
  return h;
}

describe('contrastBounds', () => {
  it('clips 2% on each side for a normal photo', () => {
    const h = new Uint32Array(256);
    for (let v = 40; v <= 220; v++) h[v] = 100;
    const { lo, hi } = contrastBounds(h);
    expect(lo).toBeGreaterThan(40);
    expect(hi).toBeLessThan(220);
  });

  it('does not collapse on a sparse receipt (text < 2% of pixels) — regression', () => {
    // 99% white paper, 1% black text: the old logic put lo = hi = 255 and blacked out the image.
    const { lo, hi } = contrastBounds(hist([[0, 1_000], [255, 99_000]]));
    expect(lo).toBe(0);
    expect(hi).toBe(255);
  });

  it('stretches a faded sparse receipt to its true min/max', () => {
    const { lo, hi } = contrastBounds(hist([[90, 500], [200, 99_500]]));
    expect(lo).toBe(90);
    expect(hi).toBe(200);
    expect((200 - lo) * 255 / (hi - lo)).toBe(255); // paper stays white
  });

  it('leaves a flat image unchanged', () => {
    expect(contrastBounds(hist([[128, 1000]]))).toEqual({ lo: 0, hi: 255 });
  });
});
