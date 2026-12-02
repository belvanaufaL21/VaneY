import { useEffect, useState } from 'react';
import { usePrefs } from '@/data/hooks';
import { THEME_COLOR } from '@/styles/palette';
import { useReducedMotion } from 'framer-motion';

/** Applies theme preference to <html data-theme>. */
export function useApplyTheme(): void {
  const prefs = usePrefs();
  const theme = prefs?.theme ?? 'system';
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      root.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? THEME_COLOR.dark : THEME_COLOR.light);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}

/** True when animations should be minimized (OS setting or user preference). */
export function useMotionReduced(): boolean {
  const prefs = usePrefs();
  const osReduced = useReducedMotion();
  if (prefs?.motion === 'reduced') return true;
  if (prefs?.motion === 'full') return false;
  return !!osReduced;
}

export function useHideAmounts(): boolean {
  return usePrefs()?.hide_amounts ?? false;
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const fn = () => setMatches(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, [query]);
  return matches;
}

export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)');
