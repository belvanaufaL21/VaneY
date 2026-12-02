import { describe, expect, it } from 'vitest';
import { ICONS } from '@/assets/sprites/icons';
import { BUBBLE_PALETTE, CHEST_CLOSED, CHEST_OPEN, CHEST_PALETTE, COIN, COIN_PALETTE, HEART_BUBBLE, MASCOT_EXPRESSIONS, MASCOT_PALETTE, canBlink, mascotGrid } from '@/assets/sprites/mascot';

function assertGrid(grid: string[], palette: Record<string, string> | null, w: number, h: number) {
  expect(grid).toHaveLength(h);
  for (const row of grid) {
    expect(row).toHaveLength(w);
    for (const ch of row) {
      if (ch === '.') continue;
      if (palette) expect(palette, `unknown pixel "${ch}"`).toHaveProperty(ch);
      else expect(ch).toBe('#');
    }
  }
}

describe('pixel sprites', () => {
  it.each(Object.keys(ICONS))('icon %s is a 10x10 mono grid', (name) => {
    assertGrid(ICONS[name]!, null, 10, 10);
  });

  it.each(['happy', 'concerned', 'serious', 'celebrate'] as const)('mascot mood %s uses the palette on a 16x18 grid (body + feet)', (mood) => {
    assertGrid(mascotGrid(mood), MASCOT_PALETTE, 16, 18);
  });

  it('moods are visually distinct', () => {
    const grids = (['happy', 'concerned', 'serious', 'celebrate'] as const).map((m) => mascotGrid(m).join(''));
    expect(new Set(grids).size).toBe(4);
  });

  it.each(MASCOT_EXPRESSIONS)('expression %s uses the palette on the 16x18 grid', (mood) => {
    assertGrid(mascotGrid(mood), MASCOT_PALETTE, 16, 18);
  });

  it('all seven expressions are visually distinct', () => {
    expect(new Set(MASCOT_EXPRESSIONS.map((m) => mascotGrid(m).join(''))).size).toBe(7);
  });

  it.each(MASCOT_EXPRESSIONS.filter(canBlink))('blink frame for %s differs but keeps the grid valid', (mood) => {
    const blink = mascotGrid(mood, { blink: true });
    assertGrid(blink, MASCOT_PALETTE, 16, 18);
    expect(blink.join('')).not.toBe(mascotGrid(mood).join(''));
  });

  it('heart speech bubble uses its palette', () => {
    assertGrid(HEART_BUBBLE, BUBBLE_PALETTE, 9, HEART_BUBBLE.length);
  });

  it('chest and coin sprites are consistent', () => {
    assertGrid(CHEST_CLOSED, CHEST_PALETTE, 16, CHEST_CLOSED.length);
    assertGrid(CHEST_OPEN, CHEST_PALETTE, 16, CHEST_OPEN.length);
    assertGrid(COIN, COIN_PALETTE, 8, 8);
  });
});
