import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { TransactionType } from '@/types/models';
import { useActivePeriod, useAllTransactions, useCategories, useCategoryLookup, useOutbox } from '@/data/hooks';
import { ActionKey, PixelButton, PixelCard, PixelEmptyState, PixelIcon, PixelInput, PixelSelect, PixelSkeleton } from '@/components/pixel';
import { TransactionCard, TX_TYPE_LABEL } from '@/components/finance';
import { useUiStore } from '@/stores/uiStore';
import { formatDateId, periodLabel } from '@/domain/finance/dates';
import { formatRupiah } from '@/domain/finance/money';
import { computeTotals } from '@/domain/finance/calculations';
import { useHideAmounts } from '@/hooks/usePreferences';

type Sort = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

export function TransactionsPage() {
  const all = useAllTransactions();
  const { period, periods } = useActivePeriod();
  const categories = useCategories(true);
  const lookup = useCategoryLookup();
  const outbox = useOutbox();
  const hidden = useHideAmounts();
  const openQuickAdd = useUiStore((s) => s.openQuickAdd);
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [type, setType] = useState<TransactionType | 'all'>('all');
  const [cat, setCat] = useState<string>('all');
  const [scope, setScope] = useState<string>('period');
  const [sort, setSort] = useState<Sort>('date-desc');
  const [limit, setLimit] = useState(60);

  useEffect(() => {
    if (params.get('new')) {
      openQuickAdd('expense');
      params.delete('new');
      setParams(params, { replace: true });
    }
  }, [params, setParams, openQuickAdd]);

  const pendingIds = useMemo(() => new Set(outbox?.map((o) => o.record_id)), [outbox]);
  const scopePeriodId = scope === 'period' ? period?.id : scope === 'all' ? null : scope;

  const filtered = useMemo(() => {
    if (!all) return undefined;
    const needle = q.trim().toLowerCase();
    const rows = all.filter((t) => {
      if (scopePeriodId && t.period_id !== scopePeriodId) return false;
      if (type !== 'all' && t.type !== type) return false;
      if (cat !== 'all' && t.category_id !== cat) return false;
      if (needle) {
        const catName = t.category_id ? lookup?.get(t.category_id)?.name ?? '' : '';
        const hay = `${t.title} ${t.merchant ?? ''} ${t.notes ?? ''} ${catName} ${t.amount}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    rows.sort((a, b) => {
      switch (sort) {
        case 'date-asc': return a.occurred_at.localeCompare(b.occurred_at);
        case 'amount-desc': return b.amount - a.amount;
        case 'amount-asc': return a.amount - b.amount;
        default: return b.occurred_at.localeCompare(a.occurred_at);
      }
    });
    return rows;
  }, [all, q, type, cat, scopePeriodId, sort, lookup]);

  const totals = useMemo(() => computeTotals(filtered ?? []), [filtered]);
  const grouped = useMemo(() => {
    if (!filtered) return [];
    if (!sort.startsWith('date')) return [{ date: null as string | null, rows: filtered.slice(0, limit) }];
    const map = new Map<string, typeof filtered>();
    for (const t of filtered.slice(0, limit)) {
      const arr = map.get(t.occurred_on) ?? [];
      arr.push(t);
      map.set(t.occurred_on, arr);
    }
    return [...map.entries()].map(([date, rows]) => ({ date: date as string | null, rows }));
  }, [filtered, limit, sort]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Transaksi</h1>
        <ActionKey icon="plus" label="Tambah transaksi" shortcut="N" tooltip="top-end" onClick={() => openQuickAdd('expense')} />
      </div>

      <PixelCard>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-1">
            <PixelInput label="Cari" type="search" placeholder="Nama, merchant, catatan…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <PixelSelect label="Periode" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="period">{period ? periodLabel(period.year, period.month) : 'Periode aktif'}</option>
            <option value="all">Semua periode</option>
            {(periods ?? []).filter((p) => p.id !== period?.id).map((p) => <option key={p.id} value={p.id}>{periodLabel(p.year, p.month)}</option>)}
          </PixelSelect>
          <PixelSelect label="Jenis" value={type} onChange={(e) => setType(e.target.value as TransactionType | 'all')}>
            <option value="all">Semua jenis</option>
            {Object.entries(TX_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </PixelSelect>
          <PixelSelect label="Kategori" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">Semua kategori</option>
            {(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.archived ? ' (arsip)' : ''}</option>)}
          </PixelSelect>
          <PixelSelect label="Urutkan" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="date-desc">Terbaru</option>
            <option value="date-asc">Terlama</option>
            <option value="amount-desc">Nominal terbesar</option>
            <option value="amount-asc">Nominal terkecil</option>
          </PixelSelect>
        </div>
        {filtered ? (
          <p className="mt-3 text-sm text-ink-muted" aria-live="polite">
            {filtered.length} transaksi · masuk {formatRupiah(totals.income, { hidden })} · keluar {formatRupiah(totals.expense, { hidden })}
          </p>
        ) : null}
      </PixelCard>

      <PixelCard>
        {filtered === undefined ? (
          <div className="space-y-2">{[0, 1, 2, 3].map((i) => <PixelSkeleton key={i} className="h-14" />)}</div>
        ) : filtered.length === 0 ? (
          <PixelEmptyState
            icon="search"
            title={all && all.length ? 'Tidak ada hasil' : 'Belum ada transaksi'}
            body={all && all.length ? 'Coba ubah kata kunci atau filter.' : 'Catat pemasukan atau pengeluaran pertamamu.'}
            action={<PixelButton variant="primary" icon="plus" onClick={() => openQuickAdd('expense')}>Tambah transaksi</PixelButton>}
          />
        ) : (
          <div className="space-y-4">
            {grouped.map((g) => (
              <section key={g.date ?? 'all'}>
                {g.date ? <h2 className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-muted"><PixelIcon name="calendar" size={10} />{formatDateId(g.date, { withWeekday: true })}</h2> : null}
                <div className="divide-y divide-border/25">
                  {g.rows.map((t) => (
                    <TransactionCard key={t.id} tx={t} category={t.category_id ? lookup?.get(t.category_id) : undefined} pending={pendingIds.has(t.id)} onClick={() => openQuickAdd(t.type, t.id)} />
                  ))}
                </div>
              </section>
            ))}
            {filtered.length > limit ? (
              <div className="flex justify-center"><PixelButton variant="secondary" onClick={() => setLimit(limit + 60)}>Tampilkan lebih banyak</PixelButton></div>
            ) : null}
          </div>
        )}
      </PixelCard>
    </div>
  );
}
