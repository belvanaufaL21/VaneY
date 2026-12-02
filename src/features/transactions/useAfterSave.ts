import { useCallback } from 'react';
import type { Transaction } from '@/types/models';
import { useUiStore } from '@/stores/uiStore';
import { getDb } from '@/data/db';
import { summarizePeriod } from '@/domain/finance/calculations';
import { goalProgress, MILESTONES } from '@/domain/finance/calculations';
import { toJakartaDate } from '@/domain/finance/dates';
import { formatRupiah } from '@/domain/finance/money';
import { playSfx } from '@/lib/sfx';

/**
 * Post-save feedback: coin animations, budget-exceeded shake, savings milestone chest.
 * Compares state before/after so milestones and warnings fire only when crossed.
 */
export function useAfterSave() {
  const { celebrate, triggerShake, toast } = useUiStore.getState();
  return useCallback(async (tx: Transaction, prev: Transaction | null) => {
    const db = getDb();
    const today = toJakartaDate(new Date());
    const period = await db.financial_periods.get(tx.period_id);
    const all = (await db.transactions.toArray()).filter((t) => !t.deleted_at);
    const without = all.filter((t) => t.id !== tx.id).concat(prev && !prev.deleted_at ? [prev] : []);

    if (tx.type === 'income' || tx.type === 'savings_withdrawal') { celebrate('coins-in'); playSfx('coin-in'); }
    else if (tx.type === 'expense') { celebrate('coins-out'); playSfx('coin-out'); }

    if (period && tx.type === 'expense') {
      const before = summarizePeriod(period, without, today);
      const after = summarizePeriod(period, all, today);
      if (after.budgetStatus === 'over' && before.budgetStatus !== 'over') {
        triggerShake();
        playSfx('warn');
        toast({ level: 'danger', title: 'Pengeluaranmu sudah melebihi rencana bulanan.', body: `Lebih ${formatRupiah(after.overspend)}. Transaksi tetap tersimpan.` });
      }
    }

    if (tx.type === 'savings_allocation' && tx.savings_goal_id) {
      const goal = await db.savings_goals.get(tx.savings_goal_id);
      if (goal) {
        const b = goalProgress(goal, without).milestone;
        const a = goalProgress(goal, all).milestone;
        if (a > b && MILESTONES.includes(a as 25)) {
          setTimeout(() => {
            celebrate(a === 100 ? 'chest' : 'confetti', a === 100 ? `${goal.name} tercapai!` : `${goal.name}: ${a}%!`);
            playSfx('fanfare');
          }, 700);
        }
      }
    }
    toast({ level: 'success', title: prev ? 'Transaksi diperbarui' : 'Transaksi tersimpan' });
  }, [celebrate, triggerShake, toast]);
}
