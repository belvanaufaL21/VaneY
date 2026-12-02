import type { Category, CategoryBudget, FinancialPeriod, SavingsGoal, Transaction, TransactionType } from '@/types/models';

let n = 0;
const uid = () => {
  n++;
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
};
const meta = () => ({ id: uid(), user_id: 'user-1', version: 1, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', deleted_at: null });

export function makePeriod(p: Partial<FinancialPeriod> = {}): FinancialPeriod {
  return {
    ...meta(),
    year: 2026,
    month: 12,
    starting_balance: 5_000_000,
    spending_budget: 4_000_000,
    expected_income: null,
    savings_target: 1_000_000,
    daily_limit: null,
    notes: null,
    carried_over_from_period_id: null,
    closed_at: null,
    ...p,
  };
}

export function makeTx(period: FinancialPeriod, type: TransactionType, amount: number, p: Partial<Transaction> = {}): Transaction {
  return {
    ...meta(),
    period_id: period.id,
    type,
    title: type,
    amount,
    category_id: null,
    savings_goal_id: null,
    occurred_at: '2026-12-05T05:00:00Z',
    occurred_on: '2026-12-05',
    notes: null,
    payment_method: null,
    merchant: null,
    receipt_id: null,
    ...p,
  };
}

export function makeCategory(p: Partial<Category> = {}): Category {
  return { ...meta(), key: null, name: 'Cat', kind: 'expense', icon: 'dots', color: '#000000', archived: false, sort_order: 0, ...p };
}

export function makeBudget(period: FinancialPeriod, category: Category, amount: number): CategoryBudget {
  return { ...meta(), period_id: period.id, category_id: category.id, amount };
}

export function makeGoal(p: Partial<SavingsGoal> = {}): SavingsGoal {
  return { ...meta(), name: 'Dana Darurat', target_amount: 1_000_000, icon: 'chest', deadline: null, completed_at: null, archived: false, ...p };
}
