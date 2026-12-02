import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo } from 'react';
import { useUiStore } from '@/stores/uiStore';
import { CoinSprite, PixelIcon, SavingsChest } from '@/components/pixel';
import { Mascot } from '@/components/finance';
import { useMotionReduced } from '@/hooks/usePreferences';
import { cn } from '@/lib/cn';

export function Toasts() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  const tone = { info: 'bg-surface text-ink', success: 'bg-leaf text-forest', attention: 'bg-coin text-forest', warning: 'bg-[#F0A960] text-forest', danger: 'bg-alert text-forest' };
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 p-3 safe-top lg:items-end lg:pr-6" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className={cn('pixel-box pointer-events-auto flex w-full max-w-sm items-start gap-2 p-3', tone[t.level])}
            role={t.level === 'danger' ? 'alert' : 'status'}
          >
            <PixelIcon name={t.level === 'success' ? 'check' : t.level === 'danger' || t.level === 'warning' ? 'warning' : 'info'} size={16} className="mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{t.title}</p>
              {t.body ? <p className="text-xs opacity-90">{t.body}</p> : null}
            </div>
            {t.action ? (
              <button className="text-sm font-bold underline" onClick={() => { t.action!.onClick(); dismiss(t.id); }}>{t.action.label}</button>
            ) : null}
            <button aria-label="Tutup notifikasi" onClick={() => dismiss(t.id)} className="shrink-0 p-1">
              <PixelIcon name="x" size={10} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

const CONFETTI_COLORS = ['#F4D17A', '#A8CB83', '#D97070', '#F6EFDA', '#7FB7E0', '#C77DBA'];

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
        <div className="pixel-box bg-coin px-4 py-2 font-pixel font-bold text-forest">{celebration.label ?? 'Hore!'}</div>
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
            className="absolute top-0 block h-2.5 w-2.5"
            style={{ left: `${p.x}%`, background: p.color }}
            initial={{ y: -20, rotate: 0 }}
            animate={{ y: '105vh', rotate: p.rot + 360 }}
            transition={{ duration: 2.2, delay: p.delay, ease: 'linear' }}
          />
        ))}
      {(celebration.kind === 'chest' || celebration.kind === 'achievement' || celebration.kind === 'confetti') && (
        <motion.div className="absolute inset-0 flex items-center justify-center" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: [0.6, 1.1, 1], opacity: 1 }} transition={{ duration: 0.5 }}>
          <div className="pixel-box flex flex-col items-center gap-2 bg-surface px-6 py-4 text-center">
            {celebration.kind === 'chest' ? <SavingsChest pct={100} size={96} celebrate /> : <Mascot mood="celebrate" size={88} />}
            <p className="font-pixel text-xl font-bold">{celebration.label ?? 'Hore!'}</p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
