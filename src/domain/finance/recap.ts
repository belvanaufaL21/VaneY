import type { Category, CategoryBudget, FinancialPeriod, ISODate, Transaction } from '@/types/models';
import { spendingByCategory, summarizePeriod, type PeriodSummary } from './calculations';

export type RankId = 'budget_master' | 'smart_spender' | 'steady_saver' | 'room_to_improve';

export interface Rank {
  id: RankId;
  title: string;
  description: string;
  criteria: string;
}

export const RANKS: Record<RankId, Rank> = {
  budget_master: {
    id: 'budget_master',
    title: 'Budget Master',
    description: 'Pengeluaran rapi dan tabungan tercapai. Luar biasa!',
    criteria: 'Pengeluaran ≤ 90% budget dan target tabungan tercapai (atau ada tabungan bila tanpa target).',
  },
  smart_spender: {
    id: 'smart_spender',
    title: 'Smart Spender',
    description: 'Kamu tetap dalam budget bulan ini.',
    criteria: 'Pengeluaran tidak melebihi budget bulanan.',
  },
  steady_saver: {
    id: 'steady_saver',
    title: 'Steady Saver',
    description: 'Budget terlewati, tapi kamu tetap menabung. Terus konsisten!',
    criteria: 'Pengeluaran melebihi budget, namun tabungan bersih lebih dari 0.',
  },
  room_to_improve: {
    id: 'room_to_improve',
    title: 'Room to Improve',
    description: 'Bulan depan adalah kesempatan baru. Coba atur budget per kategori.',
    criteria: 'Belum memenuhi kriteria peringkat lain — bukan kegagalan, hanya ruang untuk tumbuh.',
  },
};

export function computeRank(s: PeriodSummary): Rank {
  const withinBudget = s.spendingBudget > 0 ? s.expense <= s.spendingBudget : true;
  const within90 = s.spendingBudget > 0 ? s.expense * 100 <= s.spendingBudget * 90 : false;
  const savingsOk = s.savingsTarget && s.savingsTarget > 0 ? s.netSavings >= s.savingsTarget : s.netSavings > 0;
  if (within90 && savingsOk) return RANKS.budget_master;
  if (withinBudget && s.spendingBudget > 0) return RANKS.smart_spender;
  if (s.netSavings > 0) return RANKS.steady_saver;
  return RANKS.room_to_improve;
}

export interface MonthlyRecap {
  summary: PeriodSummary;
  rank: Rank;
  largestCategory: { id: string | null; name: string; spent: number } | null;
  previous: PeriodSummary | null;
  expenseChangePct: number | null;
}

export function buildRecap(
  period: FinancialPeriod,
  previousPeriod: FinancialPeriod | null,
  transactions: Transaction[],
  budgets: CategoryBudget[],
  categories: Category[],
  today: ISODate,
): MonthlyRecap {
  const summary = summarizePeriod(period, transactions, today);
  const cats = spendingByCategory(transactions.filter((t) => t.period_id === period.id), budgets.filter((b) => b.period_id === period.id));
  const top = cats.find((c) => c.spent > 0) ?? null;
  const previous = previousPeriod ? summarizePeriod(previousPeriod, transactions, today) : null;
  return {
    summary,
    rank: computeRank(summary),
    largestCategory: top
      ? { id: top.categoryId, name: categories.find((c) => c.id === top.categoryId)?.name ?? 'Lainnya', spent: top.spent }
      : null,
    previous,
    expenseChangePct: previous && previous.expense > 0 ? Math.round(((summary.expense - previous.expense) / previous.expense) * 1000) / 10 : null,
  };
}

/** The suggested carry-over amount for the next period. Never applied without user confirmation. */
export function carryOverAmount(s: PeriodSummary): number {
  return Math.max(0, s.availableBalance);
}
