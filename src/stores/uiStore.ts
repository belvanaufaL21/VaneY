import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { NotificationLevel } from '@/types/models';

export interface Toast {
  id: number;
  level: NotificationLevel;
  title: string;
  body?: string;
  action?: { label: string; onClick: () => void };
}

export type Celebration = { kind: 'coins-in' | 'coins-out' | 'chest' | 'confetti' | 'achievement'; label?: string; id: number } | null;

interface UiState {
  selectedPeriodId: string | null;
  toasts: Toast[];
  celebration: Celebration;
  shake: number;
  quickAddOpen: boolean;
  quickAddType: 'income' | 'expense' | 'savings_allocation' | 'savings_withdrawal';
  editingTxId: string | null;
  /** Desktop sidebar collapsed to an icon rail (remembered per device). */
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSelectedPeriod: (id: string | null) => void;
  toast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: number) => void;
  celebrate: (kind: NonNullable<Celebration>['kind'], label?: string) => void;
  clearCelebration: () => void;
  triggerShake: () => void;
  openQuickAdd: (type?: UiState['quickAddType'], editingTxId?: string | null) => void;
  closeQuickAdd: () => void;
}

let toastId = 0;

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      selectedPeriodId: null,
      toasts: [],
      celebration: null,
      shake: 0,
      quickAddOpen: false,
      quickAddType: 'expense',
      editingTxId: null,
      sidebarCollapsed: false,
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      setSelectedPeriod: (id) => set({ selectedPeriodId: id }),
      toast: (t) => {
        const id = ++toastId;
        set({ toasts: [...get().toasts.slice(-3), { ...t, id }] });
        setTimeout(() => get().dismissToast(id), t.action ? 7000 : 4000);
      },
      dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
      celebrate: (kind, label) => set({ celebration: { kind, label, id: Date.now() } }),
      clearCelebration: () => set({ celebration: null }),
      triggerShake: () => set({ shake: get().shake + 1 }),
      openQuickAdd: (type = 'expense', editingTxId = null) => set({ quickAddOpen: true, quickAddType: type, editingTxId }),
      closeQuickAdd: () => set({ quickAddOpen: false, editingTxId: null }),
    }),
    { name: 'vaney-ui', partialize: (s) => ({ selectedPeriodId: s.selectedPeriodId, sidebarCollapsed: s.sidebarCollapsed }) },
  ),
);
