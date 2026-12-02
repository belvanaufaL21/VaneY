import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { useActivePeriod, useBudgets, useCategoryLookup, useOutbox, usePeriodSummary, usePeriodTransactions, useProfile } from '@/data/hooks';
import { useAuthStore } from '@/stores/authStore';
import { useActiveAlerts } from '@/features/budgets/useAlertWatcher';
import { mascotMood } from '@/domain/finance/alerts';
import { spendingByCategory } from '@/domain/finance/calculations';
import { formatRupiah } from '@/domain/finance/money';
import { jakartaGreeting, periodLabel } from '@/domain/finance/dates';
import { CoinCounter, PixelButton, PixelLinkButton, PixelCard, PixelEmptyState, PixelIcon, PixelProgressBar, PixelSkeleton, SavingsChest, Stagger, StaggerItem, StatusBadge } from '@/components/pixel';
import { BudgetWarningCard, FinancialHealthIndicator, NotAvailable, StatTile, TransactionCard } from '@/components/finance';
import { useHideAmounts } from '@/hooks/usePreferences';
import { useUiStore } from '@/stores/uiStore';
import { CategoryDonut } from '@/features/reports/charts';

export function DashboardPage() {
  const { period, periods, isCurrentMonth } = useActivePeriod();
  const summary = usePeriodSummary(period);
  const txs = usePeriodTransactions(period?.id);
  const budgets = useBudgets(period?.id);
  const catLookup = useCategoryLookup();
  const alerts = useActiveAlerts();
  const outbox = useOutbox();
  const hidden = useHideAmounts();
  const openQuickAdd = useUiStore((s) => s.openQuickAdd);
  const profile = useProfile();
  const user = useAuthStore((s) => s.user);
  const pendingIds = useMemo(() => new Set(outbox?.map((o) => o.record_id)), [outbox]);

  const catSpend = useMemo(() => (txs && budgets ? spendingByCategory(txs, budgets) : []), [txs, budgets]);
  const recent = useMemo(() => (txs ? [...txs].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)).slice(0, 6) : []), [txs]);

  if (periods === undefined || period === undefined) {
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        <PixelSkeleton className="h-56 rounded-[1.75rem] lg:col-span-2" />
        <PixelSkeleton className="h-56 rounded-[1.75rem]" />
        <PixelSkeleton className="h-64 rounded-[1.75rem] lg:col-span-3" />
      </div>
    );
  }

  if (!period) {
    return (
      <PixelCard>
        <PixelEmptyState
          icon="scroll"
          title="Belum ada rencana bulanan"
          body="Mulai dengan menentukan saldo awal dan budget bulan ini. Koin akan membantu memantau sisanya."
          action={<PixelLinkButton to="/periods/new" variant="primary" icon="plus">Buat periode bulan ini</PixelLinkButton>}
        />
      </PixelCard>
    );
  }

  const mood = mascotMood(summary);
  const name = (profile?.display_name ?? user?.displayName ?? '').trim().split(/\s+/)[0];

  return (
    <Stagger className="space-y-6">
      <StaggerItem className="flex flex-wrap items-end justify-between gap-2 px-1">
        <div>
          <p className="text-sm font-medium text-ink-muted">{jakartaGreeting()}{name ? ',' : ''}</p>
          <h1 className="candy-text font-pixel text-3xl font-bold leading-tight">{name ? `${name}!` : 'Hai!'}</h1>
        </div>
        <p className="text-sm text-ink-muted">Small coins, big dreams.</p>
      </StaggerItem>

      {!isCurrentMonth ? (
        <StaggerItem className="flex flex-wrap items-center gap-2 rounded-full bg-surface/80 px-4 py-2.5 text-sm">
          <PixelIcon name="info" size={14} /> Kamu sedang melihat periode {periodLabel(period.year, period.month)}.
          {summary && summary.remainingDays === 0 ? <Link to={`/recap/${period.id}`} className="font-bold underline">Lihat rekap bulan ini</Link> : null}
        </StaggerItem>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Balance hero */}
        <StaggerItem className="lg:col-span-2">
          <PixelCard tone="forest" className="sheen sheen-auto relative h-full overflow-hidden p-6">
            <span className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/25 blur-sm" aria-hidden />
            <span className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-sky/50 blur-md" aria-hidden />
            <div className="relative flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">Saldo tersedia · {periodLabel(period.year, period.month)}</p>
                <p className={`text-4xl font-extrabold tracking-tight sm:text-5xl ${summary && summary.availableBalance < 0 ? 'text-danger' : ''}`}>
                  {summary ? <CoinCounter value={summary.availableBalance} hidden={hidden} /> : '—'}
                </p>
                <p className="mt-1 text-sm">Saldo awal {formatRupiah(period.starting_balance, { hidden })}</p>
              </div>
              <div className="rounded-3xl bg-white/45 p-3 backdrop-blur">
                <FinancialHealthIndicator summary={summary} mood={mood} />
              </div>
            </div>
            <div className="relative mt-6 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm">
                <span className="font-medium">Budget terpakai</span>
                <span className="tabular font-semibold">
                  {summary?.budgetUsagePct != null ? `${summary.budgetUsagePct}%` : 'Budget 0'} · sisa {formatRupiah(summary?.remainingBudget ?? 0, { hidden })}
                </span>
              </div>
              <div className="rounded-full bg-white/50 p-1">
                <PixelProgressBar label="Pemakaian budget bulanan" value={summary?.expense ?? 0} max={period.spending_budget || 1} status={summary?.budgetStatus} />
              </div>
            </div>
            <div className="relative mt-6 flex flex-wrap gap-2.5">
              <PixelButton variant="ink" icon="plus" onClick={() => openQuickAdd('expense')}>Tambah Transaksi</PixelButton>
              <PixelLinkButton to="/scan" variant="glass" icon="camera">Scan Struk</PixelLinkButton>
              <PixelLinkButton to="/reports" variant="glass" icon="chart">Laporan</PixelLinkButton>
            </div>
          </PixelCard>
        </StaggerItem>

        {/* Savings */}
        <StaggerItem>
          <PixelCard className="h-full" title="Tabungan" icon="chest" action={<Link to="/savings" className="rounded-full px-2 py-1 text-sm font-semibold underline-offset-4 hover:underline">Kelola</Link>}>
            <div className="flex items-center gap-4">
              <SavingsChest pct={summary?.savingsProgressPct ?? null} size={72} />
              <div className="min-w-0">
                <p className="text-xs text-ink-muted">Disisihkan bulan ini</p>
                <p className="text-xl font-bold tabular">{formatRupiah(summary?.netSavings ?? 0, { hidden })}</p>
                {period.savings_target ? (
                  <p className="text-xs text-ink-muted">dari target {formatRupiah(period.savings_target, { hidden })}</p>
                ) : (
                  <NotAvailable reason="Tanpa target" />
                )}
              </div>
            </div>
            {period.savings_target ? (
              <div className="mt-4">
                <PixelProgressBar label="Progres target tabungan" value={Math.max(0, summary?.netSavings ?? 0)} max={period.savings_target} showValue />
              </div>
            ) : null}
            <div className="mt-4 flex gap-2">
              <PixelButton size="sm" variant="primary" onClick={() => openQuickAdd('savings_allocation')}>Tabung</PixelButton>
              <PixelButton size="sm" variant="ghost" onClick={() => openQuickAdd('savings_withdrawal')}>Ambil</PixelButton>
            </div>
          </PixelCard>
        </StaggerItem>
      </div>

      {/* Stats: frameless, no boxes */}
      <StaggerItem className="grid grid-cols-2 gap-1 lg:grid-cols-4">
        <StatTile accent={0} label="Pemasukan" icon="plus" value={formatRupiah(summary?.income ?? 0, { hidden })} sub={period.expected_income ? `Perkiraan ${formatRupiah(period.expected_income, { hidden })}` : undefined} tone="success" />
        <StatTile accent={1} label="Pengeluaran" icon="minus" value={formatRupiah(summary?.expense ?? 0, { hidden })} sub={summary ? <StatusBadge status={summary.budgetStatus} /> : undefined} />
        <StatTile
          accent={2}
          label="Saran harian"
          icon="target"
          value={summary?.recommendedDaily == null ? 'Periode selesai' : formatRupiah(summary.recommendedDaily, { hidden })}
          sub={summary ? `${summary.remainingDays} hari tersisa` : undefined}
        />
        <StatTile
          accent={3}
          label={summary && summary.remainingBudget < 0 ? 'Melebihi budget' : 'Sisa budget'}
          icon="wallet"
          value={formatRupiah(Math.abs(summary?.remainingBudget ?? 0), { hidden })}
          tone={summary && summary.remainingBudget < 0 ? 'danger' : undefined}
        />
      </StaggerItem>

      <div className="grid gap-5 lg:grid-cols-3">
        <StaggerItem className="lg:col-span-1">
          <PixelCard tone="plain" className="h-full" title="Peringatan" icon="warning">
            {alerts === undefined ? <PixelSkeleton className="h-20" /> : alerts.length === 0 ? (
              <p className="flex items-center gap-2 text-sm">
                <span className="on-pastel flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky" aria-hidden><PixelIcon name="check" size={14} /></span>
                Keuanganmu masih terkendali!
              </p>
            ) : (
              <div className="space-y-2">{alerts.slice(0, 4).map((a) => <BudgetWarningCard key={a.key} alert={a} />)}</div>
            )}
          </PixelCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-2">
          <PixelCard className="h-full" title="Pengeluaran per Kategori" icon="chart">
            {catSpend.filter((c) => c.spent > 0).length === 0 ? (
              <PixelEmptyState icon="chart" title="Belum ada pengeluaran" body="Grafik muncul setelah kamu mencatat pengeluaran." />
            ) : (
              <div className="grid items-center gap-4 sm:grid-cols-2">
                <CategoryDonut data={catSpend} lookup={catLookup} />
                <ul className="space-y-3">
                  {catSpend.slice(0, 5).map((c) => {
                    const cat = c.categoryId ? catLookup?.get(c.categoryId) : undefined;
                    return (
                      <li key={c.categoryId ?? 'none'}>
                        <div className="mb-1 flex justify-between gap-2 text-sm">
                          <span className="flex min-w-0 items-center gap-1.5 truncate font-semibold">
                            <span className="on-pastel inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full" style={{ background: cat?.color ?? '#DCD3E0' }}><PixelIcon name={cat?.icon ?? 'dots'} size={10} /></span>
                            <span className="truncate">{cat?.name ?? 'Tanpa kategori'}</span>
                          </span>
                          <span className="tabular">{formatRupiah(c.spent, { hidden })}{c.budget ? ` / ${formatRupiah(c.budget, { hidden })}` : ''}</span>
                        </div>
                        {c.budget ? <PixelProgressBar label={`Budget ${cat?.name}`} value={c.spent} max={c.budget} status={c.status} /> : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </PixelCard>
        </StaggerItem>
      </div>

      <StaggerItem>
        <PixelCard tone="plain" title="Transaksi Terbaru" icon="list" action={<Link to="/transactions" className="rounded-full px-2 py-1 text-sm font-semibold underline-offset-4 hover:underline">Lihat semua</Link>}>
          {recent.length === 0 ? (
            <PixelEmptyState icon="coin" title="Belum ada transaksi" body="Catat transaksi pertamamu untuk membuka pencapaian First Coin!" action={<PixelButton variant="primary" icon="plus" onClick={() => openQuickAdd('expense')}>Tambah transaksi</PixelButton>} />
          ) : (
            <div className="space-y-0.5">
              {recent.map((t) => (
                <TransactionCard key={t.id} tx={t} category={t.category_id ? catLookup?.get(t.category_id) : undefined} pending={pendingIds.has(t.id)} onClick={() => openQuickAdd(t.type, t.id)} />
              ))}
            </div>
          )}
        </PixelCard>
      </StaggerItem>
    </Stagger>
  );
}
