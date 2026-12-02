import type { FinancialPeriod, ISODate, Receipt, SavingsGoal, Transaction } from '@/types/models';
import { active, goalSaved, summarizePeriod } from './finance/calculations';
import { addDays } from './finance/dates';

export interface AchievementDef {
  key: string;
  title: string;
  description: string;
  sprite: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { key: 'first_coin', title: 'First Coin', description: 'Catat transaksi pertamamu.', sprite: 'coin' },
  { key: 'smart_planner', title: 'Smart Planner', description: 'Selesaikan pengaturan budget bulanan.', sprite: 'scroll' },
  { key: 'receipt_explorer', title: 'Receipt Explorer', description: 'Scan struk pertamamu.', sprite: 'magnifier' },
  { key: 'consistent_tracker', title: 'Consistent Tracker', description: 'Catat transaksi 7 hari berturut-turut.', sprite: 'flame' },
  { key: 'budget_keeper', title: 'Budget Keeper', description: 'Selesaikan satu bulan dalam budget.', sprite: 'shield' },
  { key: 'treasure_hunter', title: 'Treasure Hunter', description: 'Capai satu target tabungan.', sprite: 'chest' },
  { key: 'first_saving', title: 'Little Piggy', description: 'Sisihkan uang ke tabungan pertama kali.', sprite: 'piggy' },
];

export interface AchievementInput {
  periods: FinancialPeriod[];
  transactions: Transaction[];
  goals: SavingsGoal[];
  receipts: Receipt[];
  today: ISODate;
}

/** Returns the keys of achievements whose criteria are currently satisfied. */
export function evaluateAchievements({ periods, transactions, goals, receipts, today }: AchievementInput): string[] {
  const txs = active(transactions);
  const unlocked: string[] = [];
  if (txs.length > 0) unlocked.push('first_coin');
  if (active(periods).length > 0) unlocked.push('smart_planner');
  if (active(receipts).some((r) => r.transaction_id)) unlocked.push('receipt_explorer');
  if (txs.some((t) => t.type === 'savings_allocation')) unlocked.push('first_saving');

  const days = new Set(txs.map((t) => t.occurred_on));
  for (const d of days) {
    let streak = 1;
    while (streak < 7 && days.has(addDays(d, streak))) streak++;
    if (streak >= 7) { unlocked.push('consistent_tracker'); break; }
  }

  for (const p of active(periods)) {
    const s = summarizePeriod(p, txs, today);
    // A month counts only once it has ended and had a real budget.
    if (s.remainingDays === 0 && p.spending_budget > 0 && s.expense <= p.spending_budget && s.transactionCount > 0) {
      unlocked.push('budget_keeper');
      break;
    }
  }
  if (active(goals).some((g) => g.target_amount > 0 && goalSaved(g.id, txs) >= g.target_amount)) unlocked.push('treasure_hunter');
  return unlocked;
}
