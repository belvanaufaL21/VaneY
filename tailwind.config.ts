import type { Config } from 'tailwindcss';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        // Fixed "Cotton Candy" palette. Legacy names are kept so every screen recolours at once:
        //   forest → plum text, cream → background white-pink, coin → lavender (primary),
        //   leaf → sky (accent / positive), alert → rose, moss → deep lavender.
        forest: '#594760',
        plum: '#594760',
        moss: '#8C74A3',
        coin: '#D3BCEB',
        lavender: '#D3BCEB',
        leaf: '#BBDFF2',
        sky: '#BBDFF2',
        cream: '#FFF7FC',
        blush: '#F2DEF0',
        alert: '#F3BCC6',
        rose: '#F3BCC6',
        peach: '#F8D3B8', // warning tint (70–99 %)
        berry: '#EE9DB2', // limit / over tint (≥ 100 %)
        // Semantic tokens (theme-aware, defined in src/styles/tokens.css)
        bg: token('bg'),
        surface: token('surface'),
        'surface-2': token('surface-2'),
        raised: token('raised'),
        border: token('border'),
        ink: token('ink'),
        'ink-muted': token('ink-muted'),
        action: token('action'),
        'action-2': token('action-2'),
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
      borderRadius: {
        '4xl': '2rem',
      },
      boxShadow: {
        soft: '0 1px 2px rgb(var(--shadow) / 0.06), 0 8px 24px -12px rgb(var(--shadow) / 0.28)',
        lift: '0 2px 4px rgb(var(--shadow) / 0.08), 0 18px 36px -16px rgb(var(--shadow) / 0.38)',
        glow: '0 10px 30px -8px rgb(211 188 235 / 0.9)',
        'glow-sky': '0 10px 30px -8px rgb(187 223 242 / 0.9)',
        inner: 'inset 0 1px 0 rgb(255 255 255 / 0.55)',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      screens: { lg: '1024px', xl: '1280px', '2xl': '1600px' },
      keyframes: {
        'pulse-warn': { '0%,100%': { boxShadow: '0 0 0 0 rgb(238 157 178 / 0)' }, '50%': { boxShadow: '0 0 0 6px rgb(238 157 178 / 0.45)' } },
        bob: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-4px)' } },
        float: { '0%,100%': { transform: 'translate3d(0,0,0) scale(1)' }, '50%': { transform: 'translate3d(0,-18px,0) scale(1.05)' } },
        drift: { '0%,100%': { transform: 'translate3d(0,0,0)' }, '33%': { transform: 'translate3d(30px,-20px,0)' }, '66%': { transform: 'translate3d(-20px,15px,0)' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        shine: { '0%': { transform: 'translateX(-120%) skewX(-20deg)' }, '60%,100%': { transform: 'translateX(220%) skewX(-20deg)' } },
        wiggle: { '0%,100%': { transform: 'rotate(0)' }, '25%': { transform: 'rotate(-8deg)' }, '75%': { transform: 'rotate(8deg)' } },
        scan: { '0%': { top: '0%' }, '100%': { top: '100%' } },
      },
      animation: {
        'pulse-warn': 'pulse-warn 1.8s ease-in-out infinite',
        bob: 'bob 2.4s ease-in-out infinite',
        float: 'float 9s ease-in-out infinite',
        drift: 'drift 18s ease-in-out infinite',
        shimmer: 'shimmer 1.6s linear infinite',
        shine: 'shine 3.2s ease-in-out infinite',
        wiggle: 'wiggle 0.5s ease-in-out',
        scan: 'scan 1.8s ease-in-out infinite alternate',
      },
    },
  },
  plugins: [],
} satisfies Config;
