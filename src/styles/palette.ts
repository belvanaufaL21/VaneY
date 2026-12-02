/**
 * Hex values for the few places that cannot use CSS variables (stored category colours,
 * <meta name="theme-color">, canvas-like confetti). Mirrors src/styles/tokens.css.
 */
export const PASTEL = {
  lavender: '#CDB7F6',
  lavenderSoft: '#F0E9FC',
  lavenderActive: '#AB8DDF',
  mint: '#D5EFD9',
  butter: '#F7E7A8',
  peach: '#F8D8C6',
  pink: '#F4D2E1',
  baby: '#CFE3F8',
  coral: '#F3BFC2',
  neutral: '#E8E4F0',
} as const;

export const THEME_COLOR = { light: '#FFFFFF', dark: '#18181E' } as const;

/** Chart colours as theme-aware CSS values (recharts accepts any CSS colour string). */
export const CHART = {
  // Fixed pastels: the dark theme's *-bg tokens are too dim to read as bars.
  income: PASTEL.mint,
  expense: PASTEL.coral,
  savings: 'rgb(var(--primary))',
  stroke: 'rgb(var(--outline) / 0.55)',
  ideal: 'rgb(var(--primary-strong))',
  actual: 'rgb(var(--bar-over))',
  neutral: PASTEL.neutral,
} as const;
