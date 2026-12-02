import {
  budgetStatus, goalProgress, recommendedDailySpending, spendingByCategory, summarizePeriod, validateWithdrawal,
} from '@/domain/finance/calculations';
import { computeAlerts, mascotMood } from '@/domain/finance/alerts';
import { buildRecap, carryOverAmount, computeRank } from '@/domain/finance/recap';
import { makeBudget, makeCategory, makeGoal, makePeriod, makeTx } from '../fixtures/factories';

describe('budgetStatus thresholds', () => {
  it.each([
    [0, 1000, 'healthy'],
    [699, 1000, 'healthy'],
    [700, 1000, 'attention'],
    [899, 1000, 'attention'],
    [900, 1000, 'warning'],
    [999, 1000, 'warning'],
    [1000, 1000, 'limit'],
    [1001, 1000, 'over'],
  ] as const)('spent %d of %d → %s', (spent, budget, expected) => {
    expect(budgetStatus(spent, budget)).toBe(expected);
  });
  it('handles zero budgets without dividing by zero', () => {
    expect(budgetStatus(0, 0)).toBe('none');
    expect(budgetStatus(10, 0)).toBe('over');
    expect(budgetStatus(10, null)).toBe('none');
  });
});

describe('summarizePeriod', () => {
  const period = makePeriod();
  it('applies the available balance formula', () => {
    const txs = [
      makeTx(period, 'income', 2_000_000),
      makeTx(period, 'expense', 1_500_000),
      makeTx(period, 'savings_allocation', 800_000),
      makeTx(period, 'savings_withdrawal', 300_000),
    ];
    const s = summarizePeriod(period, txs, '2026-12-10');
    // 5.000.000 + 2.000.000 − 1.500.000 − 800.000 + 300.000
    expect(s.availableBalance).toBe(5_000_000);
    expect(s.remainingBudget).toBe(2_500_000);
    expect(s.netSavings).toBe(500_000);
    expect(s.savingsProgressPct).toBe(50);
    expect(s.budgetUsagePct).toBe(37.5);
    // savings are not consumption
    expect(s.expense).toBe(1_500_000);
    expect(s.remainingDays).toBe(22);
    expect(s.recommendedDaily).toBe(Math.floor(2_500_000 / 22));
  });
  it('does not treat expected income or savings target as real money', () => {
    const p = makePeriod({ expected_income: 3_000_000, savings_target: 1_000_000 });
    const s = summarizePeriod(p, [], '2026-12-01');
    expect(s.availableBalance).toBe(5_000_000);
    expect(s.netSavings).toBe(0);
    expect(s.savingsProgressPct).toBe(0);
  });
  it('ignores deleted transactions and other periods', () => {
    const other = makePeriod({ month: 11 });
    const txs = [
      makeTx(period, 'expense', 100, { deleted_at: '2026-12-02T00:00:00Z' }),
      makeTx(other, 'expense', 999),
      makeTx(period, 'expense', 50),
    ];
    expect(summarizePeriod(period, txs, '2026-12-10').expense).toBe(50);
  });
  it('reports overspending and negative balances without clamping', () => {
    const p = makePeriod({ starting_balance: 100_000, spending_budget: 50_000, savings_target: null });
    const s = summarizePeriod(p, [makeTx(p, 'expense', 150_000)], '2026-12-10');
    expect(s.availableBalance).toBe(-50_000);
    expect(s.remainingBudget).toBe(-100_000);
    expect(s.overspend).toBe(100_000);
    expect(s.budgetStatus).toBe('over');
    expect(s.recommendedDaily).toBe(0);
    expect(s.savingsProgressPct).toBeNull();
  });
  it('returns null recommendation once the period is over', () => {
    expect(summarizePeriod(period, [], '2027-01-02').recommendedDaily).toBeNull();
  });
  it('uses the smaller of balance and remaining budget', () => {
    expect(recommendedDailySpending(300, 1000, 3)).toBe(100);
    expect(recommendedDailySpending(1000, 300, 3)).toBe(100);
    expect(recommendedDailySpending(-5, 300, 3)).toBe(0);
    expect(recommendedDailySpending(100, 100, 0)).toBeNull();
  });
  it('detects spending faster than the timeline', () => {
    const s = summarizePeriod(period, [makeTx(period, 'expense', 3_000_000)], '2026-12-10');
    expect(s.spendingAhead).toBe(true);
  });
});

describe('category spending and alerts', () => {
  const period = makePeriod({ daily_limit: 100_000 });
  const food = makeCategory({ name: 'Makanan & Minuman' });
  it('flags category overspend, daily limit and monthly overspend', () => {
    const txs = [
      makeTx(period, 'expense', 600_000, { category_id: food.id, occurred_on: '2026-12-10' }),
      makeTx(period, 'expense', 3_500_000, { category_id: null, occurred_on: '2026-12-02' }),
    ];
    const budgets = [makeBudget(period, food, 500_000)];
    const cs = spendingByCategory(txs, budgets);
    expect(cs.find((c) => c.categoryId === food.id)?.status).toBe('over');
    const keys = computeAlerts(period, txs, budgets, [food], '2026-12-10').map((a) => a.key);
    expect(keys).toContain(`${period.id}:budget:over`);
    expect(keys).toContain(`${period.id}:cat:${food.id}:over`);
    expect(keys).toContain(`${period.id}:daily:2026-12-10`);
  });
  it('clears warnings when the triggering transaction is deleted', () => {
    const tx = makeTx(period, 'expense', 4_100_000);
    expect(computeAlerts(period, [tx], [], [], '2026-12-10').some((a) => a.key.endsWith('budget:over'))).toBe(true);
    const deleted = { ...tx, deleted_at: '2026-12-10T00:00:00Z' };
    expect(computeAlerts(period, [deleted], [], [], '2026-12-10').some((a) => a.key.endsWith('budget:over'))).toBe(false);
  });
  it('maps mascot mood to financial health', () => {
    const healthy = summarizePeriod(period, [], '2026-12-10');
    expect(mascotMood(healthy)).toBe('happy');
    const over = summarizePeriod(period, [makeTx(period, 'expense', 5_000_000)], '2026-12-10');
    expect(mascotMood(over)).toBe('serious');
  });
});

describe('savings', () => {
  const period = makePeriod();
  const goal = makeGoal({ target_amount: 400 });
  it('tracks goal progress and milestones', () => {
    const txs = [
      makeTx(period, 'savings_allocation', 300, { savings_goal_id: goal.id }),
      makeTx(period, 'savings_withdrawal', 100, { savings_goal_id: goal.id }),
    ];
    const p = goalProgress(goal, txs);
    expect(p.saved).toBe(200);
    expect(p.pct).toBe(50);
    expect(p.milestone).toBe(50);
  });
  it('rejects withdrawals larger than the saved amount', () => {
    const txs = [makeTx(period, 'savings_allocation', 300, { savings_goal_id: goal.id })];
    expect(validateWithdrawal(300, txs, goal.id)).toEqual({ ok: true });
    expect(validateWithdrawal(301, txs, goal.id)).toEqual({ ok: false, available: 300 });
    expect(validateWithdrawal(1, [], null)).toEqual({ ok: false, available: 0 });
  });
  it('lets an edited withdrawal exclude itself', () => {
    const w = makeTx(period, 'savings_withdrawal', 200, { savings_goal_id: goal.id });
    const txs = [makeTx(period, 'savings_allocation', 300, { savings_goal_id: goal.id }), w];
    expect(validateWithdrawal(300, txs, goal.id, w.id)).toEqual({ ok: true });
  });
});

describe('monthly recap', () => {
  it('assigns ranks with transparent criteria', () => {
    const p = makePeriod({ spending_budget: 1000, savings_target: 100, starting_balance: 5000 });
    const s = (txs: ReturnType<typeof makeTx>[]) => summarizePeriod(p, txs, '2027-01-02');
    expect(computeRank(s([makeTx(p, 'expense', 800), makeTx(p, 'savings_allocation', 100)])).id).toBe('budget_master');
    expect(computeRank(s([makeTx(p, 'expense', 1000)])).id).toBe('smart_spender');
    expect(computeRank(s([makeTx(p, 'expense', 1200), makeTx(p, 'savings_allocation', 10)])).id).toBe('steady_saver');
    expect(computeRank(s([makeTx(p, 'expense', 1200)])).id).toBe('room_to_improve');
  });
  it('compares with the previous month and suggests (not applies) carry-over', () => {
    const prev = makePeriod({ month: 11 });
    const cur = makePeriod();
    const food = makeCategory({ name: 'Makanan' });
    const txs = [makeTx(prev, 'expense', 1000), makeTx(cur, 'expense', 1500, { category_id: food.id })];
    const r = buildRecap(cur, prev, txs, [], [food], '2027-01-01');
    expect(r.expenseChangePct).toBe(50);
    expect(r.largestCategory?.name).toBe('Makanan');
    expect(carryOverAmount(r.summary)).toBe(5_000_000 - 1500);
  });
});
