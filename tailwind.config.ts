import type { Config } from 'tailwindcss';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        // Brand palette (fixed)
        forest: '#182820',
        moss: '#395443',
        leaf: '#A8CB83',
        coin: '#F4D17A',
        cream: '#F6EFDA',
        alert: '#D97070',
        // Semantic tokens (theme-aware, defined in src/styles/tokens.css)
        bg: token('bg'),
        surface: token('surface'),
        'surface-2': token('surface-2'),
        border: token('border'),
        ink: token('ink'),
        'ink-muted': token('ink-muted'),
        action: token('action'),
        'action-ink': token('action-ink'),
        accent: token('accent'),
        success: token('success'),
        warning: token('warning'),
        danger: token('danger'),
        'danger-ink': token('danger-ink'),
      },
      fontFamily: {
        pixel: ['"Pixelify Sans"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        pixel: '4px 4px 0 0 rgb(var(--shadow))',
        'pixel-sm': '2px 2px 0 0 rgb(var(--shadow))',
        'pixel-inset': 'inset -3px -3px 0 0 rgb(0 0 0 / 0.18), inset 3px 3px 0 0 rgb(255 255 255 / 0.25)',
      },
      screens: { lg: '1024px', xl: '1280px', '2xl': '1600px' },
      keyframes: {
        'pulse-warn': { '0%,100%': { boxShadow: '0 0 0 0 rgb(217 112 112 / 0.0)' }, '50%': { boxShadow: '0 0 0 4px rgb(217 112 112 / 0.45)' } },
        bob: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-3px)' } },
        blink: { '0%,92%,100%': { transform: 'scaleY(1)' }, '95%': { transform: 'scaleY(0.1)' } },
        scan: { '0%': { top: '0%' }, '100%': { top: '100%' } },
      },
      animation: {
        'pulse-warn': 'pulse-warn 1.6s steps(4) infinite',
        bob: 'bob 1.4s steps(2) infinite',
        scan: 'scan 1.8s steps(18) infinite alternate',
      },
    },
  },
  plugins: [],
} satisfies Config;
