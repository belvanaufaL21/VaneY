import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import type { FinancialPeriod } from '@/types/models';
import { peekDb } from './db';
import { useUiStore } from '@/stores/uiStore';
import { useAuthStore } from '@/stores/authStore';
import { jakartaParts } from '@/domain/finance/dates';
import { summarizePeriod } from '@/domain/finance/calculations';
import { useToday } from '@/hooks/useToday';

/**
 * Reactive local reads (IndexedDB via Dexie liveQuery). Every write — local or pulled from
 * the server — re-renders subscribers, so dashboards and reports update immediately.
 * `undefined` means "still loading".
 */
function useDbQuery<T>(fn: () => Promise<T> | T, deps: unknown[] = []): T | undefined {
  const uid = useAuthStore((s) => s.user?.id);
  return useLiveQuery(() => (peekDb() ? fn() : undefined), [uid, ...deps]);
}

const alive = <T extends { deleted_at: string | null }>(rows: T[]) => rows.filter((r) => !r.deleted_at);

export const usePeriods = () =>
  useDbQuery(async () => alive(await peekDb()!.financial_periods.toArray()).sort((a, b) => b.year - a.year || b.month - a.month));

export const useAllTransactions = () => useDbQuery(async () => alive(await peekDb()!.transactions.toArray()));

export const usePeriodTransactions = (periodId: string | null | undefined) =>
  useDbQuery(async () => (periodId ? alive(await peekDb()!.transactions.where('period_id').equals(periodId).toArray()) : []), [periodId]);

export const useCategories = (includeArchived = false) =>
  useDbQuery(async () => {
    const rows = alive(await peekDb()!.categories.toArray()).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
    return includeArchived ? rows : rows.filter((c) => !c.archived);
  }, [includeArchived]);

/** Includes archived and deleted categories — for rendering historical transactions safely. */
export const useCategoryLookup = () =>
  useDbQuery(async () => new Map((await peekDb()!.categories.toArray()).map((c) => [c.id, c])));

export const useBudgets = (periodId: string | null | undefined) =>
  useDbQuery(async () => (periodId ? alive(await peekDb()!.category_budgets.where('period_id').equals(periodId).toArray()) : []), [periodId]);

export const useGoals = () => useDbQuery(async () => alive(await peekDb()!.savings_goals.toArray()).sort((a, b) => a.created_at.localeCompare(b.created_at)));
export const useMerchantRules = () => useDbQuery(async () => alive(await peekDb()!.merchant_category_rules.toArray()));
export const useReceipts = () => useDbQuery(async () => alive(await peekDb()!.receipts.toArray()));
export const useAchievements = () => useDbQuery(async () => alive(await peekDb()!.user_achievements.toArray()));
export const useNotifications = () =>
  useDbQuery(async () => alive(await peekDb()!.notifications.toArray()).sort((a, b) => b.created_at.localeCompare(a.created_at)));
export const usePrefs = () => useDbQuery(async () => alive(await peekDb()!.user_preferences.toArray())[0] ?? null);
export const useProfile = () => {
  const uid = useAuthStore((s) => s.user?.id);
  return useDbQuery(async () => (uid ? (await peekDb()!.profiles.get(uid)) ?? null : null));
};
export const useConflicts = () => useDbQuery(async () => peekDb()!.conflicts.toArray());
export const useOutbox = () => useDbQuery(async () => peekDb()!.outbox.toArray());

/**
 * The period the UI is focused on: the user's explicit choice, else the one matching the
 * current Jakarta month, else the most recent.
 */
export function useActivePeriod(): { period: FinancialPeriod | null | undefined; periods: FinancialPeriod[] | undefined; isCurrentMonth: boolean } {
  const periods = usePeriods();
  const selectedId = useUiStore((s) => s.selectedPeriodId);
  const today = useToday();
  return useMemo(() => {
    if (!periods) return { period: undefined, periods, isCurrentMonth: false };
    const { year, month } = jakartaParts(new Date(`${today}T12:00:00+07:00`));
    const current = periods.find((p) => p.year === year && p.month === month) ?? null;
    const chosen = (selectedId && periods.find((p) => p.id === selectedId)) || current || periods[0] || null;
    return { period: chosen, periods, isCurrentMonth: !!chosen && chosen.year === year && chosen.month === month };
  }, [periods, selectedId, today]);
}

export function usePeriodSummary(period: FinancialPeriod | null | undefined) {
  const txs = usePeriodTransactions(period?.id);
  const today = useToday();
  return useMemo(() => (period && txs ? summarizePeriod(period, txs, today) : null), [period, txs, today]);
}
