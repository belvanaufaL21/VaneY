import { useEffect } from 'react';
import { useAchievements, useAllTransactions, useGoals, usePeriods, useReceipts } from '@/data/hooks';
import { ACHIEVEMENTS, evaluateAchievements } from '@/domain/achievements';
import { unlockAchievement } from '@/data/repo';
import { useUiStore } from '@/stores/uiStore';
import { useToday } from '@/hooks/useToday';
import { playSfx } from '@/lib/sfx';

/** Unlocks achievements as their (transparent) criteria become true. Never removes them. */
export function useAchievementWatcher(): void {
  const periods = usePeriods();
  const transactions = useAllTransactions();
  const goals = useGoals();
  const receipts = useReceipts();
  const unlocked = useAchievements();
  const today = useToday();

  useEffect(() => {
    if (!periods || !transactions || !goals || !receipts || !unlocked) return;
    const have = new Set(unlocked.map((u) => u.achievement_key));
    const keys = evaluateAchievements({ periods, transactions, goals, receipts, today }).filter((k) => !have.has(k));
    if (!keys.length) return;
    void (async () => {
      for (const k of keys) {
        const created = await unlockAchievement(k);
        const def = ACHIEVEMENTS.find((a) => a.key === k);
        if (created && def) {
          useUiStore.getState().toast({ level: 'success', title: `Pencapaian terbuka: ${def.title}`, body: def.description });
          playSfx('fanfare');
        }
      }
    })();
  }, [periods, transactions, goals, receipts, unlocked, today]);
}
