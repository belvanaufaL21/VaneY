import { useEffect, useMemo, useRef } from 'react';
import { useActivePeriod, useBudgets, useCategories, usePeriodTransactions, usePrefs } from '@/data/hooks';
import { computeAlerts, type FinancialAlert } from '@/domain/finance/alerts';
import { useToday } from '@/hooks/useToday';
import { upsertNotification } from '@/data/repo';
import { useUiStore } from '@/stores/uiStore';

/** Active alerts for the focused period (pure, recomputed on every data change). */
export function useActiveAlerts(): FinancialAlert[] | undefined {
  const { period } = useActivePeriod();
  const txs = usePeriodTransactions(period?.id);
  const budgets = useBudgets(period?.id);
  const categories = useCategories(true);
  const today = useToday();
  return useMemo(() => {
    if (!period || !txs || !budgets || !categories) return period === null ? [] : undefined;
    return computeAlerts(period, txs, budgets, categories, today);
  }, [period, txs, budgets, categories, today]);
}

/**
 * Persists newly-triggered alerts into the notification center exactly once per condition
 * (deterministic id from the alert key), and optionally shows a browser notification.
 */
export function useAlertWatcher(): void {
  const alerts = useActiveAlerts();
  const prefs = usePrefs();
  const seen = useRef(new Set<string>());
  const { period, isCurrentMonth } = useActivePeriod();

  useEffect(() => {
    if (!alerts || !period || !isCurrentMonth) return;
    void (async () => {
      for (const a of alerts) {
        if (seen.current.has(a.key)) continue;
        seen.current.add(a.key);
        if (a.level === 'info' || a.level === 'success') continue;
        const created = await upsertNotification({ dedupe_key: a.key, level: a.level, title: a.title, body: a.body, period_id: period.id });
        if (!created) continue;
        if (a.level === 'danger' || a.level === 'warning') useUiStore.getState().toast({ level: a.level, title: a.title, body: a.body });
        if (prefs?.notifications_enabled && 'Notification' in window && Notification.permission === 'granted') {
          try {
            const reg = await navigator.serviceWorker?.getRegistration();
            const opts = { body: a.body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: a.key };
            if (reg) await reg.showNotification(`VaneY · ${a.title}`, opts);
            else new Notification(`VaneY · ${a.title}`, opts);
          } catch {
            /* best effort */
          }
        }
      }
    })();
  }, [alerts, period, isCurrentMonth, prefs?.notifications_enabled]);
}
