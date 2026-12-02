import { useMemo, useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAllTransactions, useBudgets, useCategories, usePeriods } from '@/data/hooks';
import { buildRecap, carryOverAmount, RANKS } from '@/domain/finance/recap';
import { nextMonth, periodLabel, prevMonth } from '@/domain/finance/dates';
import { formatRupiah } from '@/domain/finance/money';
import { PixelLinkButton, PixelCard, PixelSkeleton, SavingsChest, StatusBadge } from '@/components/pixel';
import { Mascot } from '@/components/finance';
import { useToday } from '@/hooks/useToday';
import { useMotionReduced } from '@/hooks/usePreferences';
import { useUiStore } from '@/stores/uiStore';

export function RecapPage() {
  const { id } = useParams();
  const periods = usePeriods();
  const txs = useAllTransactions();
  const budgets = useBudgets(id);
  const categories = useCategories(true);
  const today = useToday();
  const reduced = useMotionReduced();
  const celebrate = useUiStore((s) => s.celebrate);
  const fired = useRef(false);

  const period = periods?.find((p) => p.id === id) ?? null;
  const prev = useMemo(() => {
    if (!period || !periods) return null;
    const pm = prevMonth(period.year, period.month);
    return periods.find((p) => p.year === pm.year && p.month === pm.month) ?? null;
  }, [period, periods]);
  const recap = useMemo(() => (period && txs && budgets && categories ? buildRecap(period, prev, txs, budgets, categories, today) : null), [period, prev, txs, budgets, categories, today]);

  useEffect(() => {
    if (recap && !fired.current && (recap.rank.id === 'budget_master' || recap.rank.id === 'smart_spender')) {
      fired.current = true;
      celebrate('confetti', recap.rank.title);
    }
  }, [recap, celebrate]);

  if (!periods || !txs) return <PixelSkeleton className="h-96" />;
  if (!period || !recap) return <PixelCard>Periode tidak ditemukan. <Link className="underline" to="/budget">Kembali</Link></PixelCard>;

  const s = recap.summary;
  const nm = nextMonth(period.year, period.month);
  const nextExists = periods.some((p) => p.year === nm.year && p.month === nm.month);
  const inProgress = s.remainingDays > 0;
  const rows: [string, string][] = [
    ['Saldo awal', formatRupiah(s.startingBalance)],
    ['Pemasukan tambahan', formatRupiah(s.income)],
    ['Total pengeluaran', formatRupiah(s.expense)],
    ['Tabungan bersih', formatRupiah(s.netSavings)],
    ['Sisa saldo tersedia', formatRupiah(s.availableBalance)],
    ['Jumlah transaksi', String(s.transactionCount)],
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <motion.div initial={reduced ? false : { scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
        <PixelCard tone="forest" className="text-center">
          <p className="font-pixel text-sm uppercase tracking-widest text-leaf">Rekap Bulanan {inProgress ? '(sementara)' : ''}</p>
          <h1 className="font-pixel text-3xl font-bold text-coin">{periodLabel(period.year, period.month)}</h1>
          <div className="my-4 flex justify-center"><Mascot mood={recap.rank.id === 'room_to_improve' ? 'concerned' : 'celebrate'} size={110} /></div>
          <p className="font-pixel text-2xl font-bold">{recap.rank.title}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-cream/85">{recap.rank.description}</p>
        </PixelCard>
      </motion.div>

      <PixelCard title="Statistik" icon="scroll">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {rows.map(([k, v], i) => (
            <motion.div key={k} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08 }}>
              <dt className="text-xs text-ink-muted">{k}</dt>
              <dd className="text-lg font-bold tabular">{v}</dd>
            </motion.div>
          ))}
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <span>Performa budget:</span> <StatusBadge status={s.budgetStatus} />
          {s.budgetUsagePct != null ? <span className="tabular">{s.budgetUsagePct}% terpakai</span> : null}
        </div>
        <div className="mt-3 flex items-center gap-3 text-sm">
          <SavingsChest pct={s.savingsProgressPct} size={40} />
          {s.savingsTarget ? <span>Target tabungan: {s.savingsProgressPct ?? 0}% dari {formatRupiah(s.savingsTarget)}</span> : <span>Tidak ada target tabungan bulan ini.</span>}
        </div>
        {recap.largestCategory ? <p className="mt-3 text-sm">Kategori terbesar: <strong>{recap.largestCategory.name}</strong> ({formatRupiah(recap.largestCategory.spent)})</p> : null}
        {recap.previous ? (
          <p className="mt-1 text-sm">
            Dibanding bulan lalu: pengeluaran {recap.expenseChangePct == null ? 'tidak dapat dibandingkan' : `${recap.expenseChangePct > 0 ? 'naik' : 'turun'} ${Math.abs(recap.expenseChangePct)}%`}.
          </p>
        ) : <p className="mt-1 text-sm text-ink-muted">Belum ada data bulan sebelumnya untuk dibandingkan.</p>}
      </PixelCard>

      <PixelCard title="Kriteria peringkat" icon="info">
        <ul className="space-y-2 text-sm">
          {Object.values(RANKS).map((r) => (
            <li key={r.id} className={r.id === recap.rank.id ? 'font-bold' : 'text-ink-muted'}>
              {r.id === recap.rank.id ? '▶ ' : ''}{r.title}: {r.criteria}
            </li>
          ))}
        </ul>
      </PixelCard>

      <PixelCard title="Bulan berikutnya" icon="arrow-right">
        {nextExists ? (
          <p className="text-sm">Periode {periodLabel(nm.year, nm.month)} sudah dibuat.</p>
        ) : (
          <div className="space-y-3 text-sm">
            <p>Siapkan {periodLabel(nm.year, nm.month)}. Kamu bisa memilih membawa sisa saldo ({formatRupiah(carryOverAmount(s))}) dan memakai ulang budget kategori — hanya jika kamu konfirmasi.</p>
            <PixelLinkButton to={`/periods/new?from=${period.id}`} variant="gold" icon="plus">Buat periode {periodLabel(nm.year, nm.month)}</PixelLinkButton>
          </div>
        )}
      </PixelCard>
    </div>
  );
}
