import { periodSchema, transactionSchema } from '@/domain/validation';
import { evaluateAchievements } from '@/domain/achievements';
import { makeGoal, makePeriod, makeTx } from '../fixtures/factories';

const baseTx = {
  type: 'expense' as const,
  title: 'Makan siang',
  amount: 25000,
  category_id: '00000000-0000-4000-8000-000000000001',
  savings_goal_id: null,
  date: '2026-12-01',
  time: '12:00',
  notes: null,
  payment_method: null,
  merchant: null,
};

describe('transactionSchema', () => {
  it('accepts a valid expense', () => {
    expect(transactionSchema.safeParse(baseTx).success).toBe(true);
  });
  it.each([
    [{ amount: 0 }, 'amount'],
    [{ amount: -1 }, 'amount'],
    [{ amount: 1.5 }, 'amount'],
    [{ title: '  ' }, 'title'],
    [{ category_id: null }, 'category_id'],
    [{ date: '01/12/2026' }, 'date'],
  ])('rejects %o', (patch, path) => {
    const r = transactionSchema.safeParse({ ...baseTx, ...patch });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.path[0]).toBe(path);
  });
  it('does not require a category for savings', () => {
    expect(transactionSchema.safeParse({ ...baseTx, type: 'savings_allocation', category_id: null }).success).toBe(true);
  });
});

describe('periodSchema', () => {
  const base = { year: 2026, month: 12, starting_balance: 5_000_000, spending_budget: 4_000_000, expected_income: null, savings_target: 1_000_000, daily_limit: null, notes: null };
  it('accepts the documented example', () => {
    expect(periodSchema.safeParse(base).success).toBe(true);
  });
  it('allows zero budgets but rejects negatives', () => {
    expect(periodSchema.safeParse({ ...base, spending_budget: 0 }).success).toBe(true);
    expect(periodSchema.safeParse({ ...base, starting_balance: -1 }).success).toBe(false);
  });
  it('rejects a daily limit above the monthly budget', () => {
    expect(periodSchema.safeParse({ ...base, daily_limit: 5_000_000 }).success).toBe(false);
  });
});

describe('evaluateAchievements', () => {
  it('unlocks habit achievements from real data', () => {
    const p = makePeriod({ spending_budget: 1000 });
    const goal = makeGoal({ target_amount: 100 });
    const days = Array.from({ length: 7 }, (_, i) => `2026-12-0${i + 1}`);
    const txs = [
      ...days.map((d) => makeTx(p, 'expense', 10, { occurred_on: d })),
      makeTx(p, 'savings_allocation', 100, { savings_goal_id: goal.id }),
    ];
    const keys = evaluateAchievements({ periods: [p], transactions: txs, goals: [goal], receipts: [], today: '2027-01-05' });
    expect(keys).toEqual(expect.arrayContaining(['first_coin', 'smart_planner', 'consistent_tracker', 'budget_keeper', 'treasure_hunter', 'first_saving']));
    expect(keys).not.toContain('receipt_explorer');
  });
});
