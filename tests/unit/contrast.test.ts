import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES } from '@/domain/categories/defaults';
import { PASTEL } from '@/styles/palette';

/** Parses `--name: r g b;` declarations of one theme block in tokens.css. */
function themeTokens(selectorStart: string): Record<string, [number, number, number]> {
  const css = readFileSync(resolve(__dirname, '../../src/styles/tokens.css'), 'utf8');
  const start = css.indexOf(selectorStart);
  const block = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  const out: Record<string, [number, number, number]> = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(\d+)\s+(\d+)\s+(\d+)/g)) out[m[1]!] = [Number(m[2]), Number(m[3]), Number(m[4])];
  return out;
}

const lum = ([r, g, b]: [number, number, number]) => {
  const ch = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const ratio = (a: [number, number, number], b: [number, number, number]) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};
const hexRgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const THEMES = { light: themeTokens(":root,\n[data-theme='light']"), dark: themeTokens("[data-theme='dark']") };

describe.each(Object.entries(THEMES))('%s theme contrast (WCAG)', (_name, t) => {
  const text: [fg: string, bg: string][] = [
    ['ink', 'bg'], ['ink', 'surface'], ['ink', 'surface-2'], ['ink', 'primary-soft'],
    ['ink-muted', 'bg'], ['ink-muted', 'surface'], ['ink-muted', 'surface-2'],
    ['primary-strong', 'bg'], ['primary-strong', 'surface'], ['primary-strong', 'primary-soft'],
    ['action-ink', 'primary'], ['action-ink', 'primary-hover'],
    ['success', 'success-bg'], ['warning', 'warning-bg'], ['danger', 'danger-bg'], ['info', 'info-bg'],
    ['success', 'surface'], ['warning', 'surface'], ['danger', 'surface'], ['info', 'surface'],
  ];
  it.each(text)('%s on %s ≥ 4.5:1', (fg, bg) => {
    expect(t[fg], fg).toBeDefined();
    expect(t[bg], bg).toBeDefined();
    expect(ratio(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([['ink-subtle', 'bg'], ['focus', 'bg'], ['focus', 'surface']])('%s on %s ≥ 3:1 (secondary text / focus ring)', (fg, bg) => {
    expect(ratio(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(3);
  });

  it.each(['bar-healthy', 'bar-attention', 'bar-warning', 'bar-over'])('progress fill %s ≥ 3:1 against its track', (bar) => {
    expect(ratio(t[bar]!, t['surface-2']!)).toBeGreaterThanOrEqual(3);
  });
});

describe('pastel fills carry charcoal text', () => {
  const charcoal = hexRgb('#3F3F4A');
  // lavenderActive is only a decorative/confetti tone, never behind text.
  const fills = [...Object.values(PASTEL).filter((c) => c !== PASTEL.lavenderActive), ...DEFAULT_CATEGORIES.map((c) => c.color)];
  it.each([...new Set(fills)])('#3F3F4A on %s ≥ 4.5:1', (hex) => {
    expect(ratio(charcoal, hexRgb(hex))).toBeGreaterThanOrEqual(4.5);
  });
});
