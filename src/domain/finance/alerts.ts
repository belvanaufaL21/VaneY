import type { Category, CategoryBudget, FinancialPeriod, ISODate, NotificationLevel, Transaction } from '@/types/models';
import { formatRupiah } from './money';
import { dailySpending, spendingByCategory, summarizePeriod, type PeriodSummary } from './calculations';

export interface FinancialAlert {
  /** Stable key: the same condition in the same period never produces a second notification. */
  key: string;
  level: NotificationLevel;
  title: string;
  body: string;
  categoryId?: string;
}

export type MascotMood = 'happy' | 'concerned' | 'serious' | 'celebrate';

/**
 * Derives the active warnings for a period. Pure function: recomputed whenever
 * transactions or budgets change, so edits/deletes automatically clear stale warnings.
 */
export function computeAlerts(
  period: FinancialPeriod,
  transactions: Transaction[],
  budgets: CategoryBudget[],
  categories: Category[],
  today: ISODate,
): FinancialAlert[] {
  const s = summarizePeriod(period, transactions, today);
  const pid = period.id;
  const alerts: FinancialAlert[] = [];
  const fmt = (n: number) => formatRupiah(n);

  switch (s.budgetStatus) {
    case 'over':
      alerts.push({
        key: `${pid}:budget:over`,
        level: 'danger',
        title: 'Pengeluaranmu sudah melebihi rencana bulanan.',
        body: `Lebih ${fmt(s.overspend)} dari budget. Saatnya menyesuaikan pengeluaran untuk sisa bulan ini.`,
      });
      break;
    case 'limit':
      alerts.push({ key: `${pid}:budget:limit`, level: 'warning', title: 'Budget bulan ini sudah tercapai.', body: 'Pengeluaran baru akan melebihi rencana bulananmu.' });
      break;
    case 'warning':
      alerts.push({ key: `${pid}:budget:90`, level: 'warning', title: `Kamu telah menggunakan ${Math.floor(s.budgetUsagePct ?? 0)}% budget bulan ini.`, body: `Sisa ${fmt(s.remainingBudget)} untuk ${s.remainingDays} hari.` });
      break;
    case 'attention':
      alerts.push({ key: `${pid}:budget:70`, level: 'attention', title: 'Kamu telah menggunakan 70% budget bulan ini.', body: `Sisa ${fmt(s.remainingBudget)} untuk ${s.remainingDays} hari.` });
      break;
  }

  const catSpend = spendingByCategory(transactions.filter((t) => t.period_id === pid), budgets.filter((b) => b.period_id === pid));
  for (const c of catSpend) {
    if (!c.categoryId || c.budget == null) continue;
    const name = categories.find((x) => x.id === c.categoryId)?.name ?? 'kategori';
    if (c.status === 'over') {
      alerts.push({ key: `${pid}:cat:${c.categoryId}:over`, level: 'danger', categoryId: c.categoryId, title: `Budget ${name} terlampaui.`, body: `Lebih ${fmt(c.spent - c.budget)} dari budget ${fmt(c.budget)}.` });
    } else if (c.status === 'warning' || c.status === 'limit') {
      alerts.push({ key: `${pid}:cat:${c.categoryId}:90`, level: 'warning', categoryId: c.categoryId, title: `Hati-hati! Budget ${name.toLowerCase()}mu hampir habis.`, body: `Sisa ${fmt(c.budget - c.spent)}.` });
    }
  }

  if (period.daily_limit && period.daily_limit > 0) {
    const todaySpent = dailySpending(transactions.filter((t) => t.period_id === pid)).get(today) ?? 0;
    if (todaySpent > period.daily_limit) {
      alerts.push({ key: `${pid}:daily:${today}`, level: 'warning', title: 'Batas pengeluaran harian terlampaui.', body: `Hari ini ${fmt(todaySpent)} dari batas ${fmt(period.daily_limit)}.` });
    }
  }

  if (s.spendingAhead && s.budgetStatus !== 'over') {
    alerts.push({ key: `${pid}:pace`, level: 'attention', title: 'Pengeluaranmu lebih cepat dari jadwal.', body: `Idealnya sampai hari ini ${fmt(s.expectedSpendToDate)}, kamu sudah ${fmt(s.expense)}.` });
  }

  if (s.savingsTarget && s.savingsTarget > 0 && s.elapsedDays > 0) {
    const expected = Math.round((s.savingsTarget * s.elapsedDays) / s.daysInPeriod);
    if (s.netSavings < expected * 0.5 && s.elapsedDays >= s.daysInPeriod / 2) {
      alerts.push({ key: `${pid}:savings-behind`, level: 'attention', title: 'Target tabungan tertinggal.', body: `Baru ${fmt(s.netSavings)} dari target ${fmt(s.savingsTarget)}.` });
    }
  }

  if (s.availableBalance < 0) {
    alerts.push({ key: `${pid}:negative-balance`, level: 'danger', title: 'Saldo tersedia negatif.', body: `Saldo tercatat ${fmt(s.availableBalance)}. Periksa kembali transaksi atau tambahkan pemasukan.` });
  } else if (s.remainingDays > 0 && s.remainingBudget > s.availableBalance && s.remainingBudget > 0) {
    alerts.push({ key: `${pid}:insufficient`, level: 'attention', title: 'Dana tersedia lebih kecil dari sisa budget.', body: `Saldo ${fmt(s.availableBalance)} vs sisa budget ${fmt(s.remainingBudget)}.` });
  }

  return alerts;
}

export function mascotMood(s: PeriodSummary | null, goalJustReached = false): MascotMood {
  if (goalJustReached) return 'celebrate';
  if (!s) return 'happy';
  if (s.budgetStatus === 'over' || s.availableBalance < 0) return 'serious';
  if (s.budgetStatus === 'attention' || s.budgetStatus === 'warning' || s.budgetStatus === 'limit' || s.spendingAhead) return 'concerned';
  if (s.savingsProgressPct != null && s.savingsProgressPct >= 100) return 'celebrate';
  return 'happy';
}

export function healthMessage(s: PeriodSummary | null): string {
  if (!s) return 'Ayo mulai catat keuanganmu!';
  switch (s.budgetStatus) {
    case 'over': return 'Pengeluaranmu sudah melebihi rencana bulanan.';
    case 'limit': return 'Budget bulan ini sudah tercapai. Tahan dulu ya!';
    case 'warning': return 'Hati-hati! Budget-mu hampir habis.';
    case 'attention': return `Kamu telah menggunakan ${Math.floor(s.budgetUsagePct ?? 70)}% budget bulan ini.`;
    case 'none': return 'Atur budget bulanan supaya Koin bisa membantumu.';
    default: return s.spendingAhead ? 'Pengeluaranmu sedikit lebih cepat dari jadwal.' : 'Keuanganmu masih terkendali!';
  }
}
