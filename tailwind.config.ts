import type { Config } from 'tailwindcss';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        // Theme-aware semantic tokens (src/styles/tokens.css). Prefer these everywhere.
        bg: token('bg'),
        surface: token('surface'),
        'surface-2': token('surface-2'),
        raised: token('raised'),
        border: token('border'),
        outline: token('outline'),
        ink: token('ink'),
        'ink-muted': token('ink-muted'),
        'ink-subtle': token('ink-subtle'),
        primary: {
          DEFAULT: token('primary'),
          hover: token('primary-hover'),
          active: token('primary-active'),
          soft: token('primary-soft'),
          strong: token('primary-strong'),
        },
        action: token('primary'),
        'action-ink': token('action-ink'),
        success: { DEFAULT: token('success'), bg: token('success-bg') },
        warning: { DEFAULT: token('warning'), bg: token('warning-bg') },
        danger: { DEFAULT: token('danger'), bg: token('danger-bg') },
        info: { DEFAULT: token('info'), bg: token('info-bg') },
        bar: { healthy: token('bar-healthy'), attention: token('bar-attention'), warning: token('bar-warning'), over: token('bar-over') },
        // Fixed pastel accents (fills only; text on them must be dark, see `.on-pastel`).
        lavender: '#CDB7F6',
        mint: '#D5EFD9',
        butter: '#F7E7A8',
        peach: '#F8D8C6',
        pink: '#F4D2E1',
        baby: '#CFE3F8',
        coral: '#F3BFC2',
        charcoal: '#3F3F4A',
      },
      fontFamily: {
        pixel: ['"Pixelify Sans"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgb(var(--shadow) / 0.04), 0 4px 16px -8px rgb(var(--shadow) / 0.12)',
        lift: '0 2px 4px rgb(var(--shadow) / 0.06), 0 12px 28px -12px rgb(var(--shadow) / 0.22)',
        // Hard, stepped "pixel" drop used under primary buttons and pixel accents.
        pixel: '0 3px 0 0 rgb(var(--primary-active))',
        'pixel-sm': '0 2px 0 0 rgb(var(--primary-active))',
        'pixel-outline': '0 3px 0 0 rgb(var(--border))',
        // "Pixel key": top highlight + stepped drop + soft lavender glow. Collapses on press.
        key: 'inset 0 1px 0 0 rgb(255 255 255 / 0.55), 0 3px 0 0 rgb(var(--primary-active)), 0 10px 18px -10px rgb(var(--primary-strong) / 0.6)',
        'key-hover': 'inset 0 1px 0 0 rgb(255 255 255 / 0.55), 0 4px 0 0 rgb(var(--primary-active)), 0 14px 22px -10px rgb(var(--primary-strong) / 0.65)',
        'key-soft': '0 2px 0 0 rgb(var(--border))',
        // Quick-action tiles: charcoal-tinted stepped drop under a pastel fill.
        tile: '0 3px 0 0 rgb(63 63 74 / 0.16)',
        'tile-hover': '0 5px 0 0 rgb(63 63 74 / 0.16), 0 12px 20px -12px rgb(63 63 74 / 0.4)',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      screens: { lg: '1024px', xl: '1280px', '2xl': '1600px' },
      keyframes: {
        'pulse-warn': { '0%,100%': { boxShadow: '0 0 0 0 rgb(var(--bar-over) / 0)' }, '50%': { boxShadow: '0 0 0 4px rgb(var(--bar-over) / 0.3)' } },
        bob: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-3px)' } },
        shimmer: { '0%': { backgroundPosition: '200% 0' }, '100%': { backgroundPosition: '-200% 0' } },
        wiggle: { '0%,100%': { transform: 'rotate(0)' }, '25%': { transform: 'rotate(-8deg)' }, '75%': { transform: 'rotate(8deg)' } },
        scan: { '0%': { top: '0%' }, '100%': { top: '100%' } },
        twinkle: { '0%,100%': { opacity: '0.35', transform: 'scale(0.85)' }, '50%': { opacity: '1', transform: 'scale(1)' } },
      },
      animation: {
        'pulse-warn': 'pulse-warn 2.4s ease-in-out infinite',
        bob: 'bob 2.6s ease-in-out infinite',
        shimmer: 'shimmer 1.6s linear infinite',
        wiggle: 'wiggle 0.5s ease-in-out',
        scan: 'scan 1.8s ease-in-out infinite alternate',
        twinkle: 'twinkle 2.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
