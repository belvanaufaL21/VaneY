import { useMemo, useState } from 'react';
import { useActivePeriod, useAllTransactions, useBudgets, useCategories, useCategoryLookup } from '@/data/hooks';
import { averageDailySpending, computeTotals, spendingByCategory, summarizePeriod } from '@/domain/finance/calculations';
import { addDays, daysInMonth, formatDateId, periodBounds, periodLabel, prevMonth, weekStart } from '@/domain/finance/dates';
import { formatRupiah } from '@/domain/finance/money';
import { PixelButton, PixelLinkButton, PixelCard, PixelEmptyState, PixelIcon, PixelProgressBar, PixelSelect, PixelSkeleton, StatusBadge } from '@/components/pixel';
import { StatTile } from '@/components/finance';
import { CategoryDonut, IncomeExpenseBars, SpendingPaceLine } from './charts';
import { useToday } from '@/hooks/useToday';
import { useHideAmounts } from '@/hooks/usePreferences';
import { PASTEL } from '@/styles/palette';
import { exportCsv, exportJsonBackup } from '@/features/settings/exporters';

type Range = 'daily' | 'weekly' | 'monthly';

export function ReportsPage() {
  const { period: activePeriod, periods } = useActivePeriod();
  const [periodId, setPeriodId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState('all');
  const [range, setRange] = useState<Range>('daily');
  const all = useAllTransactions();
  const categories = useCategories(true);
  const lookup = useCategoryLookup();
  const today = useToday();
  const hidden = useHideAmounts();

  const period = (periodId && periods?.find((p) => p.id === periodId)) || activePeriod;
  const budgets = useBudgets(period?.id);
  const prev = useMemo(() => {
    if (!period || !periods) return null;
    const pm = prevMonth(period.year, period.month);
    return periods.find((p) => p.year === pm.year && p.month === pm.month) ?? null;
  }, [period, periods]);

  const txs = useMemo(() => {
    if (!all || !period) return undefined;
    return all.filter((t) => t.period_id === period.id && (categoryId === 'all' || t.category_id === categoryId));
  }, [all, period, categoryId]);

  const summary = useMemo(() => (period && all ? summarizePeriod(period, all, today) : null), [period, all, today]);
  const prevSummary = useMemo(() => (prev && all ? summarizePeriod(prev, all, today) : null), [prev, all, today]);
  const catSpend = useMemo(() => (txs && budgets ? spendingByCategory(txs, budgets) : []), [txs, budgets]);
  const filteredTotals = useMemo(() => computeTotals(txs ?? []), [txs]);

  const series = useMemo(() => {
    if (!period || !txs) return [];
    const { start } = periodBounds(period.year, period.month);
    const n = daysInMonth(period.year, period.month);
    const days = Array.from({ length: n }, (_, i) => addDays(start, i));
    const bucketOf = (d: string) => (range === 'daily' ? d : range === 'weekly' ? weekStart(d) : d.slice(0, 7));
    const map = new Map<string, { income: number; expense: number; savings: number }>();
    for (const d of days) map.set(bucketOf(d), { income: 0, expense: 0, savings: 0 });
    for (const t of txs) {
      const b = map.get(bucketOf(t.occurred_on));
      if (!b) continue;
      if (t.type === 'income') b.income += t.amount;
      else if (t.type === 'expense') b.expense += t.amount;
      else if (t.type === 'savings_allocation') b.savings += t.amount;
      else b.savings -= t.amount;
    }
    return [...map.entries()].map(([k, v]) => ({
      label: range === 'daily' ? String(Number(k.slice(8, 10))) : range === 'weekly' ? `Mg ${formatDateId(k, { short: true }).split(' ').slice(0, 2).join(' ')}` : periodLabel(period.year, period.month),
      ...v,
    }));
  }, [period, txs, range]);

  const pace = useMemo(() => {
    if (!period || !txs) return [];
    const { start } = periodBounds(period.year, period.month);
    const n = daysInMonth(period.year, period.month);
    let cum = 0;
    return Array.from({ length: n }, (_, i) => {
      const d = addDays(start, i);
      cum += txs.filter((t) => t.type === 'expense' && t.occurred_on === d).reduce((s, t) => s + t.amount, 0);
      return { label: String(i + 1), ideal: Math.round((period.spending_budget * (i + 1)) / n), actual: d <= today ? cum : null };
    });
  }, [period, txs, today]);

  if (periods === undefined || all === undefined) return <PixelSkeleton className="h-96" />;
  if (!period) return <PixelCard><PixelEmptyState icon="chart" title="Belum ada data laporan" body="Buat periode dan catat transaksi untuk melihat laporan." /></PixelCard>;

  const expenseChange = prevSummary && prevSummary.expense > 0 && summary ? Math.round(((summary.expense - prevSummary.expense) / prevSummary.expense) * 1000) / 10 : null;
  const avg = summary ? averageDailySpending(summary) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Laporan</h1>
        <div className="flex flex-wrap gap-2">
          <PixelButton size="sm" variant="surface" icon="download" onClick={() => void exportCsv(txs ?? [], lookup, `vaney-${period.year}-${String(period.month).padStart(2, '0')}.csv`)}>CSV</PixelButton>
          <PixelButton size="sm" variant="surface" icon="download" onClick={() => void exportJsonBackup()}>Backup JSON</PixelButton>
          <PixelLinkButton to={`/recap/${period.id}`} size="sm" variant="primary" icon="trophy">Rekap bulanan</PixelLinkButton>
        </div>
      </div>

      <PixelCard>
        <div className="grid gap-3 sm:grid-cols-3">
          <PixelSelect label="Periode" value={period.id} onChange={(e) => setPeriodId(e.target.value)}>
            {periods.map((p) => <option key={p.id} value={p.id}>{periodLabel(p.year, p.month)}</option>)}
          </PixelSelect>
          <PixelSelect label="Kategori" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="all">Semua kategori</option>
            {(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </PixelSelect>
          <PixelSelect label="Rentang" value={range} onChange={(e) => setRange(e.target.value as Range)}>
            <option value="daily">Harian</option>
            <option value="weekly">Mingguan</option>
            <option value="monthly">Bulanan</option>
          </PixelSelect>
        </div>
      </PixelCard>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Pemasukan" value={formatRupiah(filteredTotals.income, { hidden })} tone="success" />
        <StatTile label="Pengeluaran" value={formatRupiah(filteredTotals.expense, { hidden })} sub={expenseChange != null ? `${expenseChange > 0 ? '+' : ''}${expenseChange}% vs bulan lalu` : 'Belum ada pembanding'} />
        <StatTile label="Rata-rata harian" value={avg == null ? '—' : formatRupiah(avg, { hidden })} sub="pengeluaran per hari berjalan" />
        <StatTile label="Tabungan bersih" value={formatRupiah(filteredTotals.savingsAllocated - filteredTotals.savingsWithdrawn, { hidden })} />
      </div>

      {txs && txs.length === 0 ? (
        <PixelCard><PixelEmptyState icon="chart" title="Tidak ada transaksi" body="Tidak ada transaksi untuk filter ini." /></PixelCard>
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            <PixelCard title="Pemasukan vs Pengeluaran" icon="chart">
              <IncomeExpenseBars data={series} />
            </PixelCard>
            <PixelCard title="Pengeluaran per Kategori" icon="chart">
              {catSpend.some((c) => c.spent > 0) ? <CategoryDonut data={catSpend} lookup={lookup} height={260} /> : <p className="text-sm text-ink-muted">Belum ada pengeluaran.</p>}
            </PixelCard>
          </div>
          <PixelCard title="Laju pengeluaran vs budget" icon="target">
            <SpendingPaceLine data={pace} />
          </PixelCard>
        </>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <PixelCard title="Budget vs Aktual" icon="target">
          <ul className="space-y-3">
            <li className="space-y-1">
              <div className="flex justify-between text-sm font-semibold"><span>Total bulanan</span>{summary ? <StatusBadge status={summary.budgetStatus} /> : null}</div>
              <PixelProgressBar label="Budget total" value={summary?.expense ?? 0} max={period.spending_budget || 1} status={summary?.budgetStatus} showValue />
            </li>
            {catSpend.filter((c) => c.budget != null).map((c) => {
              const cat = c.categoryId ? lookup?.get(c.categoryId) : undefined;
              return (
                <li key={c.categoryId} className="space-y-1">
                  <div className="flex justify-between gap-2 text-sm"><span className="truncate">{cat?.name}</span><span className="tabular">{formatRupiah(c.spent, { hidden })} / {formatRupiah(c.budget!, { hidden })}</span></div>
                  <PixelProgressBar label={`Budget ${cat?.name ?? ''}`} value={c.spent} max={c.budget!} status={c.status} segments={18} />
                </li>
              );
            })}
          </ul>
        </PixelCard>
        <PixelCard title="Kategori terbesar" icon="trophy">
          <ol className="space-y-2">
            {catSpend.filter((c) => c.spent > 0).slice(0, 5).map((c, i) => {
              const cat = c.categoryId ? lookup?.get(c.categoryId) : undefined;
              return (
                <li key={c.categoryId ?? 'none'} className="flex items-center gap-2 text-sm">
                  <span className="w-5 font-semibold tabular text-ink-muted">{i + 1}.</span>
                  <span className="on-pastel pixel-corners-sm inline-flex h-5 w-5 items-center justify-center" style={{ background: cat?.color ?? PASTEL.neutral }}><PixelIcon name={cat?.icon ?? 'dots'} size={12} /></span>
                  <span className="flex-1 truncate">{cat?.name ?? 'Tanpa kategori'}</span>
                  <span className="tabular font-semibold">{formatRupiah(c.spent, { hidden })}</span>
                </li>
              );
            })}
          </ol>
          {prevSummary ? (
            <p className="mt-4 text-sm text-ink-muted">
              {periodLabel(prev!.year, prev!.month)}: keluar {formatRupiah(prevSummary.expense, { hidden })}, masuk {formatRupiah(prevSummary.income, { hidden })}.
            </p>
          ) : null}
        </PixelCard>
      </div>
    </div>
  );
}
