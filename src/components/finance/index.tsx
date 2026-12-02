import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { Category, Transaction } from '@/types/models';
import type { MascotMood } from '@/domain/finance/alerts';
import { healthMessage } from '@/domain/finance/alerts';
import type { PeriodSummary } from '@/domain/finance/calculations';
import { formatRupiah } from '@/domain/finance/money';
import { formatDateId, jakartaTimeString } from '@/domain/finance/dates';
import { BUBBLE_PALETTE, HEART_BUBBLE, canBlink, mascotGrid, MASCOT_PALETTE, type MascotExpression } from '@/assets/sprites/mascot';
import { PixelIcon, PixelSprite } from '@/components/pixel/PixelSprite';
import { PixelBadge, StatusBadge } from '@/components/pixel';
import { useMotionReduced, useHideAmounts } from '@/hooks/usePreferences';
import { cn } from '@/lib/cn';
import { PASTEL } from '@/styles/palette';
import type { FinancialAlert } from '@/domain/finance/alerts';

const MOOD_LABEL: Record<MascotExpression, string> = {
  idle: 'Koin santai',
  happy: 'Koin senang',
  excited: 'Koin bersemangat',
  concerned: 'Koin khawatir',
  encouraging: 'Koin menyemangati',
  serious: 'Koin menyemangati',
  celebrate: 'Koin merayakan',
  sleeping: 'Koin beristirahat',
};

/** Koin, the heart mascot. Expression follows financial health; it blinks and breathes while idle. */
export function Mascot({ mood, size = 72, className, bubble }: { mood: MascotExpression; size?: number; className?: string; bubble?: boolean }) {
  const reduced = useMotionReduced();
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    if (reduced || !canBlink(mood)) return;
    let open: ReturnType<typeof setTimeout>;
    const id = setInterval(() => {
      setBlink(true);
      open = setTimeout(() => setBlink(false), 140);
    }, 3200 + Math.round(Math.random() * 1600));
    return () => { clearInterval(id); clearTimeout(open); setBlink(false); };
  }, [mood, reduced]);

  const anim = reduced
    ? undefined
    : mood === 'celebrate' || mood === 'excited'
      ? { y: [0, -8, 0], rotate: [0, -5, 5, 0] }
      : mood === 'sleeping'
        ? { scaleY: [1, 0.97, 1] }
        : { y: [0, -2, 0] };
  const showBubble = bubble ?? (mood === 'happy' || mood === 'celebrate' || mood === 'excited');
  return (
    <span className={cn('relative inline-flex', className)}>
      <motion.span
        className="inline-flex origin-bottom"
        animate={anim}
        transition={{ duration: mood === 'celebrate' || mood === 'excited' ? 0.9 : 2.4, repeat: Infinity, ease: 'easeInOut' }}
      >
        <PixelSprite grid={mascotGrid(mood, { blink })} palette={MASCOT_PALETTE} size={size} title={MOOD_LABEL[mood]} />
      </motion.span>
      {showBubble ? (
        <motion.span
          className="absolute -right-3 -top-2"
          initial={reduced ? false : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 20, delay: 0.2 }}
          aria-hidden
        >
          <PixelSprite grid={HEART_BUBBLE} palette={BUBBLE_PALETTE} size={Math.round(size * 0.38)} />
        </motion.span>
      ) : null}
    </span>
  );
}

export function FinancialHealthIndicator({ summary, mood }: { summary: PeriodSummary | null; mood: MascotMood }) {
  return (
    <div className="flex items-center gap-3">
      <Mascot mood={mood} size={60} />
      <div className="min-w-0 space-y-1.5">
        {summary ? <StatusBadge status={summary.budgetStatus} /> : null}
        <p className="text-sm leading-snug text-ink" aria-live="polite">{healthMessage(summary)}</p>
      </div>
    </div>
  );
}

const TYPE_META: Record<Transaction['type'], { label: string; sign: 1 | -1; icon: string; tone: string }> = {
  income: { label: 'Pemasukan', sign: 1, icon: 'plus', tone: 'text-success' },
  expense: { label: 'Pengeluaran', sign: -1, icon: 'minus', tone: 'text-ink' },
  savings_allocation: { label: 'Ke Tabungan', sign: -1, icon: 'chest', tone: 'text-ink' },
  savings_withdrawal: { label: 'Ambil Tabungan', sign: 1, icon: 'chest', tone: 'text-success' },
};

export const TX_TYPE_LABEL = Object.fromEntries(Object.entries(TYPE_META).map(([k, v]) => [k, v.label])) as Record<Transaction['type'], string>;

/** Savings rows use the mint pastel; unknown categories a neutral pastel. */
const SAVINGS_COLOR = PASTEL.mint;
const FALLBACK_COLOR = PASTEL.neutral;

export function TransactionCard({ tx, category, onClick, pending }: { tx: Transaction; category?: Category; onClick?: () => void; pending?: boolean }) {
  const hidden = useHideAmounts();
  const meta = TYPE_META[tx.type];
  const isSavings = tx.type === 'savings_allocation' || tx.type === 'savings_withdrawal';
  const icon = isSavings ? 'chest' : category?.icon ?? 'dots';
  const color = isSavings ? SAVINGS_COLOR : category?.color ?? FALLBACK_COLOR;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors duration-150 hover:bg-surface-2 focus-visible:bg-surface-2 active:bg-primary-soft"
    >
      <span className="on-pastel pixel-corners-sm flex h-10 w-10 shrink-0 items-center justify-center transition-transform duration-200 ease-spring group-hover:-translate-y-0.5" style={{ background: color }} aria-hidden>
        <PixelIcon name={icon} size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{tx.title}</span>
        <span className="block truncate text-xs text-ink-muted">
          {isSavings ? meta.label : category?.name ?? 'Kategori terhapus'}
          {category?.archived ? ' (arsip)' : ''} · {formatDateId(tx.occurred_on, { short: true })} {jakartaTimeString(tx.occurred_at)}
          {tx.receipt_id ? ' · struk' : ''}
        </span>
      </span>
      <span className="flex flex-col items-end gap-0.5">
        <span className={cn('tabular font-semibold', meta.tone)}>
          {meta.sign > 0 ? '+' : '−'}{formatRupiah(tx.amount, { hidden })}
        </span>
        {pending ? <span className="flex items-center gap-1 text-[10px] text-ink-muted"><PixelIcon name="cloud-off" size={10} /> belum sinkron</span> : null}
      </span>
    </button>
  );
}

const LEVEL_STYLE: Record<FinancialAlert['level'], string> = {
  info: 'bg-surface-2 text-ink',
  success: 'bg-success-bg text-success',
  attention: 'bg-info-bg text-info',
  warning: 'bg-warning-bg text-warning',
  danger: 'bg-danger-bg text-danger',
};

export function BudgetWarningCard({ alert }: { alert: FinancialAlert }) {
  const reduced = useMotionReduced();
  return (
    <motion.div
      layout
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className={cn('flex items-start gap-2.5 rounded-xl p-3', LEVEL_STYLE[alert.level], alert.level === 'danger' && 'animate-pulse-warn')}
      role={alert.level === 'danger' ? 'alert' : 'status'}
    >
      <PixelIcon name={alert.level === 'danger' || alert.level === 'warning' ? 'warning' : alert.level === 'success' ? 'check' : 'info'} size={14} className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-sm font-semibold leading-snug">{alert.title}</p>
        <p className="text-xs leading-snug">{alert.body}</p>
      </div>
    </motion.div>
  );
}

const STAT_ACCENT = ['bg-success-bg text-success', 'bg-danger-bg text-danger', 'bg-primary-soft text-primary-strong', 'bg-warning-bg text-warning'] as const;

/** White stat card with a small pastel icon tile. */
export function StatTile({ label, value, sub, icon, tone, accent = 0 }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon?: string; tone?: 'danger' | 'success'; accent?: 0 | 1 | 2 | 3 }) {
  return (
    <div className="pixel-box group min-w-0 p-4 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex items-center gap-2">
        {icon ? (
          <span className={cn('pixel-corners-sm flex h-8 w-8 shrink-0 items-center justify-center', STAT_ACCENT[accent])} aria-hidden>
            <PixelIcon name={icon} size={14} />
          </span>
        ) : null}
        <p className="truncate text-xs font-medium text-ink-muted">{label}</p>
      </div>
      <p className={cn('mt-2.5 truncate text-lg font-bold tabular', tone === 'danger' && 'text-danger', tone === 'success' && 'text-success')}>{value}</p>
      {sub ? <div className="mt-0.5 truncate text-xs text-ink-muted">{sub}</div> : null}
    </div>
  );
}

export function NotAvailable({ reason }: { reason: string }) {
  return <PixelBadge tone="muted">{reason}</PixelBadge>;
}
