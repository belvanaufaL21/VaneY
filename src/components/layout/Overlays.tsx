import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo } from 'react';
import { useUiStore } from '@/stores/uiStore';
import { CoinSprite, PixelIcon, SavingsChest } from '@/components/pixel';
import { Mascot } from '@/components/finance';
import { useMotionReduced } from '@/hooks/usePreferences';
import { cn } from '@/lib/cn';
import { PASTEL } from '@/styles/palette';

export function Toasts() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  const tone = { info: 'text-ink', success: 'text-ink', attention: 'text-ink', warning: 'text-ink', danger: 'text-ink' };
  const iconTone = { info: 'bg-info-bg text-info', success: 'bg-success-bg text-success', attention: 'bg-primary-soft text-primary-strong', warning: 'bg-warning-bg text-warning', danger: 'bg-danger-bg text-danger' };
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 p-3 safe-top lg:items-end lg:pr-6" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 460, damping: 30 }}
            className={cn('pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl border border-border bg-raised p-3 shadow-lift', tone[t.level])}
            role={t.level === 'danger' ? 'alert' : 'status'}
          >
            <span className={cn('pixel-corners-sm flex h-7 w-7 shrink-0 items-center justify-center', iconTone[t.level])} aria-hidden><PixelIcon name={t.level === 'success' ? 'check' : t.level === 'danger' || t.level === 'warning' ? 'warning' : 'info'} size={14} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{t.title}</p>
              {t.body ? <p className="text-xs opacity-90">{t.body}</p> : null}
            </div>
            {t.action ? (
              <button className="text-sm font-bold underline" onClick={() => { t.action!.onClick(); dismiss(t.id); }}>{t.action.label}</button>
            ) : null}
            <button aria-label="Tutup notifikasi" onClick={() => dismiss(t.id)} className="shrink-0 rounded-lg p-2 text-ink-muted transition-colors hover:bg-surface-2">
              <PixelIcon name="x" size={10} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Pastel pixel confetti: the brand lavender plus the supporting pastels. */
const CONFETTI_COLORS = [PASTEL.lavender, PASTEL.lavenderActive, PASTEL.mint, PASTEL.butter, PASTEL.peach, PASTEL.pink, PASTEL.baby, PASTEL.coral];

/** Celebration overlay: coins rain on income, coins fly out on expense, chest + confetti on milestones. */
export function CelebrationLayer() {
  const celebration = useUiStore((s) => s.celebration);
  const clear = useUiStore((s) => s.clearCelebration);
  const reduced = useMotionReduced();

  useEffect(() => {
    if (!celebration) return;
    const ms = celebration.kind === 'coins-in' || celebration.kind === 'coins-out' ? 1100 : 2600;
    const t = setTimeout(clear, reduced ? 1200 : ms);
    return () => clearTimeout(t);
  }, [celebration, clear, reduced]);

  const pieces = useMemo(
    () => Array.from({ length: 28 }, (_, i) => ({ x: (i * 37) % 100, delay: (i % 7) * 0.05, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]!, rot: (i * 53) % 360 })),
    [],
  );
  if (!celebration) return null;

  if (reduced) {
    if (celebration.kind === 'coins-in' || celebration.kind === 'coins-out') return null;
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[55] flex justify-center lg:bottom-8">
        <div className="rounded-xl bg-primary px-5 py-2 font-pixel font-bold text-action-ink shadow-pixel">{celebration.label ?? 'Hore!'}</div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-[55] overflow-hidden" aria-hidden key={celebration.id}>
      {celebration.kind === 'coins-in' &&
        pieces.slice(0, 12).map((p, i) => (
          <motion.span key={i} className="absolute top-0" style={{ left: `${p.x}%` }} initial={{ y: -30 }} animate={{ y: '60vh', opacity: [1, 1, 0] }} transition={{ duration: 0.9, delay: p.delay, ease: 'easeIn' }}>
            <CoinSprite size={20} />
          </motion.span>
        ))}
      {celebration.kind === 'coins-out' &&
        pieces.slice(0, 8).map((p, i) => (
          <motion.span key={i} className="absolute bottom-28 left-1/2 lg:bottom-1/2" initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: (p.x - 50) * 3, y: -120 - (i % 3) * 40, opacity: 0 }} transition={{ duration: 0.8, delay: p.delay, ease: 'easeOut' }}>
            <CoinSprite size={16} />
          </motion.span>
        ))}
      {(celebration.kind === 'confetti' || celebration.kind === 'chest' || celebration.kind === 'achievement') &&
        pieces.map((p, i) => (
          <motion.span
            key={i}
            className={cn('absolute top-0 block', i % 3 === 0 ? 'h-2.5 w-2.5' : i % 3 === 1 ? 'h-2 w-2' : 'h-3 w-1.5')}
            style={{ left: `${p.x}%`, background: p.color }}
            initial={{ y: -20, x: 0, rotate: 0 }}
            animate={{ y: '105vh', x: [0, (i % 2 ? 1 : -1) * 24, 0, (i % 2 ? -1 : 1) * 16], rotate: p.rot + 360 }}
            transition={{ duration: 2.4, delay: p.delay, ease: 'easeIn' }}
          />
        ))}
      {(celebration.kind === 'chest' || celebration.kind === 'achievement' || celebration.kind === 'confetti') && (
        <motion.div className="absolute inset-0 flex items-center justify-center" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }}>
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-raised px-8 py-5 text-center shadow-lift">
            {celebration.kind === 'chest' ? <SavingsChest pct={100} size={96} celebrate /> : <Mascot mood="celebrate" size={88} />}
            <p className="font-pixel text-xl font-bold">{celebration.label ?? 'Hore!'}</p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
