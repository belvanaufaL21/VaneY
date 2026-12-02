import { motion } from 'framer-motion';
import type { Category, Transaction } from '@/types/models';
import type { MascotMood } from '@/domain/finance/alerts';
import { healthMessage } from '@/domain/finance/alerts';
import type { PeriodSummary } from '@/domain/finance/calculations';
import { formatRupiah } from '@/domain/finance/money';
import { formatDateId, jakartaTimeString } from '@/domain/finance/dates';
import { mascotGrid, MASCOT_PALETTE } from '@/assets/sprites/mascot';
import { PixelIcon, PixelSprite } from '@/components/pixel/PixelSprite';
import { PixelBadge, StatusBadge } from '@/components/pixel';
import { useMotionReduced, useHideAmounts } from '@/hooks/usePreferences';
import { cn } from '@/lib/cn';
import type { FinancialAlert } from '@/domain/finance/alerts';

const MOOD_LABEL: Record<MascotMood, string> = {
  happy: 'Koin senang',
  concerned: 'Koin khawatir',
  serious: 'Koin serius tapi tetap mendukung',
  celebrate: 'Koin merayakan',
};

/** Koin, the mascot. Expression follows financial health. */
export function Mascot({ mood, size = 72, className }: { mood: MascotMood; size?: number; className?: string }) {
  const reduced = useMotionReduced();
  const anim = reduced
    ? undefined
    : mood === 'celebrate'
      ? { y: [0, -10, 0], rotate: [0, -8, 8, 0] }
      : mood === 'serious'
        ? { x: [0, -1, 1, 0] }
        : { y: [0, -3, 0] };
  return (
    <motion.div
      className={cn('inline-flex', className)}
      animate={anim}
      transition={{ duration: mood === 'celebrate' ? 0.8 : 1.6, repeat: Infinity, ease: 'easeInOut', repeatDelay: mood === 'serious' ? 2 : 0 }}
    >
      <PixelSprite grid={mascotGrid(mood)} palette={MASCOT_PALETTE} size={size} title={MOOD_LABEL[mood]} />
    </motion.div>
  );
}

export function FinancialHealthIndicator({ summary, mood }: { summary: PeriodSummary | null; mood: MascotMood }) {
  return (
    <div className="flex items-center gap-3">
      <Mascot mood={mood} size={64} />
      <div className="min-w-0 space-y-1">
        {summary ? <StatusBadge status={summary.budgetStatus} /> : null}
        <p className="text-sm font-medium leading-snug" aria-live="polite">{healthMessage(summary)}</p>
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

export function TransactionCard({ tx, category, onClick, pending }: { tx: Transaction; category?: Category; onClick?: () => void; pending?: boolean }) {
  const hidden = useHideAmounts();
  const meta = TYPE_META[tx.type];
  const isSavings = tx.type === 'savings_allocation' || tx.type === 'savings_withdrawal';
  const icon = isSavings ? 'chest' : category?.icon ?? 'dots';
  const color = isSavings ? '#D3BCEB' : category?.color ?? '#DCD3E0';
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-[background-color,transform] duration-300 ease-spring hover:translate-x-1 hover:bg-surface/70 focus-visible:bg-surface/70 active:scale-[0.98]"
    >
      <span className="on-pastel flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-inner transition-transform duration-300 ease-spring group-hover:-rotate-6 group-hover:scale-110" style={{ background: color }} aria-hidden>
        <PixelIcon name={icon} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{tx.title}</span>
        <span className="block truncate text-xs text-ink-muted">
          {isSavings ? meta.label : category?.name ?? 'Kategori terhapus'}
          {category?.archived ? ' (arsip)' : ''} · {formatDateId(tx.occurred_on, { short: true })} {jakartaTimeString(tx.occurred_at)}
          {tx.receipt_id ? ' · struk' : ''}
        </span>
      </span>
      <span className="flex flex-col items-end gap-0.5">
        <span className={cn('tabular font-bold', meta.tone)}>
          {meta.sign > 0 ? '+' : '−'}{formatRupiah(tx.amount, { hidden })}
        </span>
        {pending ? <span className="flex items-center gap-1 text-[10px] text-ink-muted"><PixelIcon name="cloud-off" size={10} /> belum sinkron</span> : null}
      </span>
    </button>
  );
}

const LEVEL_STYLE: Record<FinancialAlert['level'], string> = {
  info: 'bg-surface/80',
  success: 'bg-sky/80 on-pastel',
  attention: 'bg-lavender/80 on-pastel',
  warning: 'bg-peach on-pastel',
  danger: 'bg-rose on-pastel',
};

export function BudgetWarningCard({ alert }: { alert: FinancialAlert }) {
  const reduced = useMotionReduced();
  return (
    <motion.div
      layout
      initial={reduced ? false : { opacity: 0, x: -12, scale: 0.97 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
      className={cn('flex items-start gap-2.5 rounded-2xl p-3', LEVEL_STYLE[alert.level], alert.level === 'danger' && 'animate-pulse-warn')}
      role={alert.level === 'danger' ? 'alert' : 'status'}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/60" aria-hidden>
        <PixelIcon name={alert.level === 'danger' || alert.level === 'warning' ? 'warning' : alert.level === 'success' ? 'check' : 'info'} size={14} />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold leading-snug">{alert.title}</p>
        <p className="text-xs leading-snug opacity-90">{alert.body}</p>
      </div>
    </motion.div>
  );
}

const STAT_BUBBLE = ['bg-sky', 'bg-rose', 'bg-lavender', 'bg-peach'] as const;

/** Frameless stat: a pastel icon bubble, a label and a big number. Lifts gently on hover. */
export function StatTile({ label, value, sub, icon, tone, accent = 0 }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon?: string; tone?: 'danger' | 'success'; accent?: 0 | 1 | 2 | 3 }) {
  return (
    <div className="group min-w-0 rounded-3xl p-3 transition-[background-color,transform] duration-300 ease-spring hover:-translate-y-1 hover:bg-raised/70">
      <div className="flex items-center gap-2">
        {icon ? (
          <span className={cn('on-pastel flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl transition-transform duration-300 ease-spring group-hover:rotate-[-8deg] group-hover:scale-110', STAT_BUBBLE[accent])} aria-hidden>
            <PixelIcon name={icon} size={16} />
          </span>
        ) : null}
        <p className="truncate text-xs font-semibold text-ink-muted">{label}</p>
      </div>
      <p className={cn('mt-2 truncate text-xl font-bold tabular', tone === 'danger' && 'text-danger', tone === 'success' && 'text-success')}>{value}</p>
      {sub ? <div className="mt-0.5 truncate text-xs text-ink-muted">{sub}</div> : null}
    </div>
  );
}

export function NotAvailable({ reason }: { reason: string }) {
  return <PixelBadge tone="muted">{reason}</PixelBadge>;
}
