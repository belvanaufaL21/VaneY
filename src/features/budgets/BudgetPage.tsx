import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { useActivePeriod, useAllTransactions, useBudgets, useCategoryLookup, usePeriodSummary, usePeriodTransactions } from '@/data/hooks';
import { spendingByCategory, summarizePeriod } from '@/domain/finance/calculations';
import { formatRupiah } from '@/domain/finance/money';
import { periodLabel } from '@/domain/finance/dates';
import { ActionKey, PixelLinkButton, PixelCard, PixelEmptyState, PixelIcon, PixelProgressBar, PixelSkeleton, StatusBadge } from '@/components/pixel';
import { BudgetWarningCard, StatTile } from '@/components/finance';
import { useActiveAlerts } from './useAlertWatcher';
import { useUiStore } from '@/stores/uiStore';
import { useToday } from '@/hooks/useToday';
import { PASTEL } from '@/styles/palette';
import { useHideAmounts } from '@/hooks/usePreferences';

export function BudgetPage() {
  const { period, periods } = useActivePeriod();
  const summary = usePeriodSummary(period);
  const txs = usePeriodTransactions(period?.id);
  const budgets = useBudgets(period?.id);
  const lookup = useCategoryLookup();
  const alerts = useActiveAlerts();
  const allTx = useAllTransactions();
  const setSelected = useUiStore((s) => s.setSelectedPeriod);
  const today = useToday();
  const hidden = useHideAmounts();
  const cats = useMemo(() => (txs && budgets ? spendingByCategory(txs, budgets) : []), [txs, budgets]);

  if (periods === undefined) return <PixelSkeleton className="h-96" />;
  if (!period) {
    return <PixelCard><PixelEmptyState icon="target" title="Belum ada periode" action={<PixelLinkButton to="/periods/new" variant="primary" icon="plus">Buat periode</PixelLinkButton>} /></PixelCard>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Budget · {periodLabel(period.year, period.month)}</h1>
        <div className="ml-auto flex gap-2">
          <ActionKey tone="neutral" icon="edit" label="Ubah rencana" tooltip="top-end" to={`/periods/${period.id}/edit`} />
          <ActionKey icon="calendar" label="Periode baru" tooltip="top-end" to="/periods/new" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Budget bulanan" value={formatRupiah(period.spending_budget, { hidden })} />
        <StatTile label="Terpakai" value={formatRupiah(summary?.expense ?? 0, { hidden })} sub={summary?.budgetUsagePct != null ? `${summary.budgetUsagePct}%` : 'Budget 0 — tidak dihitung'} />
        <StatTile label={summary && summary.remainingBudget < 0 ? 'Kelebihan' : 'Sisa'} value={formatRupiah(Math.abs(summary?.remainingBudget ?? 0), { hidden })} tone={summary && summary.remainingBudget < 0 ? 'danger' : undefined} />
        <StatTile label="Saran harian" value={summary?.recommendedDaily == null ? '—' : formatRupiah(summary.recommendedDaily, { hidden })} sub={`${summary?.remainingDays ?? 0} hari tersisa`} />
      </div>

      <PixelCard title="Status bulan ini" icon="target">
        <div className="mb-3 flex flex-wrap items-center gap-2">{summary ? <StatusBadge status={summary.budgetStatus} /> : null}</div>
        <PixelProgressBar label="Pemakaian budget" value={summary?.expense ?? 0} max={period.spending_budget || 1} status={summary?.budgetStatus} showValue />
        {period.daily_limit ? <p className="mt-2 text-sm text-ink-muted">Batas harian: {formatRupiah(period.daily_limit, { hidden })}</p> : null}
        {alerts?.length ? <div className="mt-4 grid gap-2 lg:grid-cols-2">{alerts.map((a) => <BudgetWarningCard key={a.key} alert={a} />)}</div> : null}
      </PixelCard>

      <PixelCard title="Budget per kategori" icon="list">
        {cats.length === 0 ? (
          <p className="text-sm text-ink-muted">Belum ada budget kategori atau pengeluaran. <Link className="underline" to={`/periods/${period.id}/edit`}>Atur budget kategori</Link></p>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {cats.map((c) => {
              const cat = c.categoryId ? lookup?.get(c.categoryId) : undefined;
              return (
                <li key={c.categoryId ?? 'none'} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                      <span className="on-pastel pixel-corners-sm inline-flex h-5 w-5 shrink-0 items-center justify-center" style={{ background: cat?.color ?? PASTEL.neutral }}><PixelIcon name={cat?.icon ?? 'dots'} size={12} /></span>
                      <span className="truncate">{cat?.name ?? 'Tanpa kategori'}</span>
                    </span>
                    {c.budget != null ? <StatusBadge status={c.status} /> : <span className="text-xs text-ink-muted">tanpa budget</span>}
                  </div>
                  <p className="text-xs tabular text-ink-muted">
                    {formatRupiah(c.spent, { hidden })}{c.budget != null ? ` dari ${formatRupiah(c.budget, { hidden })} · ${c.spent > c.budget ? `lebih ${formatRupiah(c.spent - c.budget, { hidden })}` : `sisa ${formatRupiah(c.budget - c.spent, { hidden })}`}` : ''}
                  </p>
                  {c.budget ? <PixelProgressBar label={`Budget ${cat?.name ?? ''}`} value={c.spent} max={c.budget} status={c.status} segments={18} /> : null}
                </li>
              );
            })}
          </ul>
        )}
      </PixelCard>

      <PixelCard title="Riwayat periode" icon="calendar">
        <ul className="divide-y divide-border/25">
          {(periods ?? []).map((p) => {
            const s = allTx ? summarizePeriod(p, allTx, today) : null;
            return (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <p className="font-semibold">{periodLabel(p.year, p.month)} {p.id === period.id ? <span className="text-xs text-ink-muted">(dipilih)</span> : null}</p>
                  {s ? <p className="text-xs tabular text-ink-muted">Keluar {formatRupiah(s.expense, { hidden })} / {formatRupiah(p.spending_budget, { hidden })} · saldo {formatRupiah(s.availableBalance, { hidden })}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  {s ? <StatusBadge status={s.budgetStatus} /> : null}
                  <ActionKey size="sm" tone="neutral" icon="eye" label="Buka periode" onClick={() => setSelected(p.id)} />
                  <ActionKey size="sm" tone="neutral" icon="trophy" label="Rekap" tooltip="top-end" to={`/recap/${p.id}`} />
                </div>
              </li>
            );
          })}
        </ul>
      </PixelCard>
    </div>
  );
}
