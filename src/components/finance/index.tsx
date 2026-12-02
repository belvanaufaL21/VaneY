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
  const color = isSavings ? '#F4D17A' : category?.color ?? '#9A9A8A';
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-2 py-2.5 text-left hover:bg-surface-2 focus-visible:bg-surface-2"
    >
      <span className="pixel-box-thin flex h-10 w-10 shrink-0 items-center justify-center text-forest [--pb:rgb(24_40_32)]" style={{ background: color }} aria-hidden>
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
  info: 'bg-surface-2',
  success: 'bg-leaf text-forest',
  attention: 'bg-coin text-forest',
  warning: 'bg-[#F0A960] text-forest',
  danger: 'bg-alert text-forest',
};

export function BudgetWarningCard({ alert }: { alert: FinancialAlert }) {
  const reduced = useMotionReduced();
  return (
    <motion.div
      layout
      initial={reduced ? false : { opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      className={cn('pixel-box-thin flex items-start gap-2 p-3 [--pb:rgb(24_40_32)]', LEVEL_STYLE[alert.level], alert.level === 'danger' && 'animate-pulse-warn')}
      role={alert.level === 'danger' ? 'alert' : 'status'}
    >
      <PixelIcon name={alert.level === 'danger' || alert.level === 'warning' ? 'warning' : 'info'} size={16} className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-sm font-bold leading-snug">{alert.title}</p>
        <p className="text-xs leading-snug opacity-90">{alert.body}</p>
      </div>
    </motion.div>
  );
}

export function StatTile({ label, value, sub, icon, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon?: string; tone?: 'danger' | 'success' }) {
  return (
    <div className="pixel-box-thin min-w-0 bg-surface p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
        {icon ? <PixelIcon name={icon} size={12} /> : null}
        {label}
      </p>
      <p className={cn('mt-1 truncate text-lg font-bold tabular', tone === 'danger' && 'text-danger', tone === 'success' && 'text-success')}>{value}</p>
      {sub ? <p className="truncate text-xs text-ink-muted">{sub}</p> : null}
    </div>
  );
}

export function NotAvailable({ reason }: { reason: string }) {
  return <PixelBadge tone="muted">{reason}</PixelBadge>;
}
