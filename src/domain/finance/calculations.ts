import type { Category, CategoryBudget, FinancialPeriod, ISODate, Rupiah, SavingsGoal, Transaction } from '@/types/models';
import { percent, sum } from './money';
import { elapsedDaysInPeriod, daysInMonth, remainingDaysInPeriod } from './dates';

export type BudgetStatus = 'none' | 'healthy' | 'attention' | 'warning' | 'limit' | 'over';

/**
 * Budget thresholds (usage = spent / budget):
 *  < 70%         healthy
 *  70% – <90%    attention
 *  90% – <100%   warning
 *  exactly 100%  limit (Budget Limit Reached)
 *  > 100%        over
 * A zero/absent budget has no meaningful usage → 'none'.
 * Integer comparison (spent*100 vs budget*N) avoids floating-point edge errors at the boundaries.
 */
export function budgetStatus(spent: Rupiah, budget: Rupiah | null | undefined): BudgetStatus {
  if (!budget || budget <= 0) return spent > 0 && budget === 0 ? 'over' : 'none';
  if (spent > budget) return 'over';
  if (spent === budget) return 'limit';
  if (spent * 100 >= budget * 90) return 'warning';
  if (spent * 100 >= budget * 70) return 'attention';
  return 'healthy';
}

export const BUDGET_STATUS_LABEL: Record<BudgetStatus, string> = {
  none: 'Belum ada budget',
  healthy: 'Sehat',
  attention: 'Perhatian',
  warning: 'Waspada',
  limit: 'Batas Tercapai',
  over: 'Melebihi Budget',
};

export interface Totals {
  income: Rupiah;
  expense: Rupiah;
  savingsAllocated: Rupiah;
  savingsWithdrawn: Rupiah;
}

export function active<T extends { deleted_at: string | null }>(rows: T[]): T[] {
  return rows.filter((r) => !r.deleted_at);
}

export function computeTotals(transactions: Transaction[]): Totals {
  const t: Totals = { income: 0, expense: 0, savingsAllocated: 0, savingsWithdrawn: 0 };
  for (const tx of active(transactions)) {
    switch (tx.type) {
      case 'income': t.income += tx.amount; break;
      case 'expense': t.expense += tx.amount; break;
      case 'savings_allocation': t.savingsAllocated += tx.amount; break;
      case 'savings_withdrawal': t.savingsWithdrawn += tx.amount; break;
    }
  }
  return t;
}

export interface PeriodSummary extends Totals {
  startingBalance: Rupiah;
  spendingBudget: Rupiah;
  /** Starting + income − expenses − allocations + withdrawals. Can be negative; never clamped. */
  availableBalance: Rupiah;
  /** Budget − expenses. Negative means overspending. */
  remainingBudget: Rupiah;
  netSavings: Rupiah;
  savingsTarget: Rupiah | null;
  /** null when there is no savings target (undefined ratio). */
  savingsProgressPct: number | null;
  /** null when the budget is zero. */
  budgetUsagePct: number | null;
  budgetStatus: BudgetStatus;
  overspend: Rupiah; // max(0, expenses − budget)
  daysInPeriod: number;
  remainingDays: number;
  elapsedDays: number;
  /** null when the period is over (no remaining days). Never negative. */
  recommendedDaily: Rupiah | null;
  /** Expected spending pace: budget × elapsed/total. */
  expectedSpendToDate: Rupiah;
  spendingAhead: boolean;
  expectedIncome: Rupiah | null;
  transactionCount: number;
}

export function summarizePeriod(period: FinancialPeriod, transactions: Transaction[], today: ISODate): PeriodSummary {
  const txs = active(transactions).filter((t) => t.period_id === period.id);
  const totals = computeTotals(txs);
  const availableBalance =
    period.starting_balance + totals.income - totals.expense - totals.savingsAllocated + totals.savingsWithdrawn;
  const remainingBudget = period.spending_budget - totals.expense;
  const netSavings = totals.savingsAllocated - totals.savingsWithdrawn;
  const remainingDays = remainingDaysInPeriod(period.year, period.month, today);
  const elapsedDays = elapsedDaysInPeriod(period.year, period.month, today);
  const total = daysInMonth(period.year, period.month);
  const expectedSpendToDate = Math.round((period.spending_budget * elapsedDays) / total);

  return {
    ...totals,
    startingBalance: period.starting_balance,
    spendingBudget: period.spending_budget,
    availableBalance,
    remainingBudget,
    netSavings,
    savingsTarget: period.savings_target,
    savingsProgressPct: period.savings_target ? percent(netSavings, period.savings_target) : null,
    budgetUsagePct: percent(totals.expense, period.spending_budget),
    budgetStatus: budgetStatus(totals.expense, period.spending_budget),
    overspend: Math.max(0, totals.expense - period.spending_budget),
    daysInPeriod: total,
    remainingDays,
    elapsedDays,
    recommendedDaily: recommendedDailySpending(availableBalance, remainingBudget, remainingDays),
    expectedSpendToDate,
    spendingAhead: elapsedDays > 0 && elapsedDays < total && totals.expense > expectedSpendToDate && period.spending_budget > 0,
    expectedIncome: period.expected_income,
    transactionCount: txs.length,
  };
}

/**
 * max(0, min(available, remainingBudget)) / remainingDays, floored to whole Rupiah.
 * Returns null when no days remain (the ratio is undefined).
 */
export function recommendedDailySpending(available: Rupiah, remainingBudget: Rupiah, remainingDays: number): Rupiah | null {
  if (remainingDays <= 0) return null;
  const spendable = Math.max(0, Math.min(available, remainingBudget));
  return Math.floor(spendable / remainingDays);
}

export interface CategorySpending {
  categoryId: string | null;
  spent: Rupiah;
  budget: Rupiah | null;
  status: BudgetStatus;
  usagePct: number | null;
  count: number;
}

export function spendingByCategory(
  transactions: Transaction[],
  budgets: CategoryBudget[] = [],
  kind: 'expense' | 'income' = 'expense',
): CategorySpending[] {
  const map = new Map<string | null, { spent: number; count: number }>();
  for (const t of active(transactions)) {
    if (t.type !== kind) continue;
    const cur = map.get(t.category_id) ?? { spent: 0, count: 0 };
    cur.spent += t.amount;
    cur.count += 1;
    map.set(t.category_id, cur);
  }
  const budgetMap = new Map(active(budgets).map((b) => [b.category_id, b.amount]));
  for (const id of budgetMap.keys()) if (!map.has(id)) map.set(id, { spent: 0, count: 0 });
  return [...map.entries()]
    .map(([categoryId, v]) => {
      const budget = categoryId ? budgetMap.get(categoryId) ?? null : null;
      return {
        categoryId,
        spent: v.spent,
        count: v.count,
        budget,
        status: budget != null ? budgetStatus(v.spent, budget) : 'none',
        usagePct: budget ? percent(v.spent, budget) : null,
      } satisfies CategorySpending;
    })
    .sort((a, b) => b.spent - a.spent);
}

/** Net saved for a goal across all periods (allocations − withdrawals). */
export function goalSaved(goalId: string, transactions: Transaction[]): Rupiah {
  let s = 0;
  for (const t of active(transactions)) {
    if (t.savings_goal_id !== goalId) continue;
    if (t.type === 'savings_allocation') s += t.amount;
    else if (t.type === 'savings_withdrawal') s -= t.amount;
  }
  return s;
}

/** Total savings balance across everything (all goals + unassigned). */
export function totalSavingsBalance(transactions: Transaction[]): Rupiah {
  const t = computeTotals(transactions);
  return t.savingsAllocated - t.savingsWithdrawn;
}

export const MILESTONES = [25, 50, 75, 100] as const;

export function goalProgress(goal: SavingsGoal, transactions: Transaction[]) {
  const saved = goalSaved(goal.id, transactions);
  const pct = goal.target_amount > 0 ? percent(saved, goal.target_amount) : null;
  const reached = MILESTONES.filter((m) => pct != null && pct >= m);
  return { saved, pct, remaining: Math.max(0, goal.target_amount - saved), milestone: reached[reached.length - 1] ?? 0 };
}

/**
 * Validates a savings withdrawal: cannot withdraw more than is saved
 * (in the goal when a goal is chosen, otherwise from total savings).
 * `excludeTxId` lets an edited withdrawal not count against itself.
 */
export function validateWithdrawal(
  amount: Rupiah,
  transactions: Transaction[],
  goalId: string | null,
  excludeTxId?: string,
): { ok: true } | { ok: false; available: Rupiah } {
  const rows = transactions.filter((t) => t.id !== excludeTxId);
  const available = goalId ? goalSaved(goalId, rows) : totalSavingsBalance(rows);
  return amount <= available ? { ok: true } : { ok: false, available: Math.max(0, available) };
}

export function dailySpending(transactions: Transaction[]): Map<ISODate, Rupiah> {
  const m = new Map<ISODate, Rupiah>();
  for (const t of active(transactions)) {
    if (t.type !== 'expense') continue;
    m.set(t.occurred_on, (m.get(t.occurred_on) ?? 0) + t.amount);
  }
  return m;
}

export function averageDailySpending(summary: PeriodSummary): Rupiah | null {
  const days = summary.elapsedDays;
  return days > 0 ? Math.round(summary.expense / days) : null;
}

export function categoryName(categories: Category[], id: string | null): string {
  if (!id) return 'Tanpa kategori';
  return categories.find((c) => c.id === id)?.name ?? 'Kategori terhapus';
}

export { sum };
