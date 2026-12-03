import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import type { SavingsGoal } from '@/types/models';
import { useActivePeriod, useAllTransactions, useGoals, usePeriodSummary } from '@/data/hooks';
import { goalProgress, MILESTONES, totalSavingsBalance } from '@/domain/finance/calculations';
import { formatRupiah } from '@/domain/finance/money';
import { formatDateId } from '@/domain/finance/dates';
import { savingsGoalSchema } from '@/domain/validation';
import { createRecord, deleteRecord, updateRecord } from '@/data/repo';
import { ActionKey, MoneyInput, PixelBadge, PixelButton, PixelCard, PixelDialog, PixelEmptyState, PixelInput, PixelModal, PixelProgressBar, PixelSkeleton, SavingsChest } from '@/components/pixel';
import { useUiStore } from '@/stores/uiStore';
import { useHideAmounts } from '@/hooks/usePreferences';

type GoalInput = z.infer<typeof savingsGoalSchema>;

export function SavingsPage() {
  const goals = useGoals();
  const txs = useAllTransactions();
  const { period } = useActivePeriod();
  const summary = usePeriodSummary(period);
  const openQuickAdd = useUiStore((s) => s.openQuickAdd);
  const hidden = useHideAmounts();
  const [editing, setEditing] = useState<SavingsGoal | 'new' | null>(null);
  const [archiving, setArchiving] = useState<SavingsGoal | null>(null);
  const total = useMemo(() => (txs ? totalSavingsBalance(txs) : 0), [txs]);

  if (!goals || !txs) return <PixelSkeleton className="h-96" />;
  const active = goals.filter((g) => !g.archived && !g.completed_at);
  const done = goals.filter((g) => !g.archived && g.completed_at);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Tabungan</h1>
        <div className="ml-auto flex gap-2">
          <ActionKey tone="mint" icon="piggy" label="Tabung" onClick={() => openQuickAdd('savings_allocation')} />
          <ActionKey tone="peach" icon="wallet" label="Ambil dari tabungan" tooltip="top-end" onClick={() => openQuickAdd('savings_withdrawal')} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <PixelCard tone="forest">
          <div className="flex items-center gap-4">
            <SavingsChest pct={null} size={88} />
            <div>
              <p className="text-sm font-medium">Total tabungan (semua periode)</p>
              <p className="text-3xl font-bold tabular tracking-tight">{formatRupiah(total, { hidden })}</p>
              <p className="text-xs">Hanya bertambah saat kamu mencatat alokasi tabungan.</p>
            </div>
          </div>
        </PixelCard>
        <PixelCard title="Target bulan ini" icon="target">
          {period?.savings_target ? (
            <>
              <p className="mb-2 text-sm">{formatRupiah(Math.max(0, summary?.netSavings ?? 0), { hidden })} dari {formatRupiah(period.savings_target, { hidden })}</p>
              <PixelProgressBar label="Progres target tabungan bulanan" value={Math.max(0, summary?.netSavings ?? 0)} max={period.savings_target} showValue />
            </>
          ) : (
            <p className="text-sm text-ink-muted">Belum ada target tabungan bulanan. Atur di rencana bulanan.</p>
          )}
        </PixelCard>
      </div>

      <PixelCard title="Target Pribadi" icon="chest" action={<ActionKey size="sm" icon="plus" label="Target baru" tooltip="top-end" onClick={() => setEditing('new')} />}>
        {active.length === 0 ? (
          <PixelEmptyState icon="chest" title="Belum ada target" body="Contoh: Dana darurat, laptop baru, liburan." action={<PixelButton variant="primary" icon="plus" onClick={() => setEditing('new')}>Buat target</PixelButton>} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {active.map((g) => <GoalCard key={g.id} goal={g} txs={txs} onEdit={() => setEditing(g)} onArchive={() => setArchiving(g)} />)}
          </div>
        )}
      </PixelCard>

      {done.length ? (
        <PixelCard title="Target Tercapai" icon="trophy">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {done.map((g) => <GoalCard key={g.id} goal={g} txs={txs} onEdit={() => setEditing(g)} onArchive={() => setArchiving(g)} />)}
          </div>
        </PixelCard>
      ) : null}

      <GoalModal goal={editing} onClose={() => setEditing(null)} />
      <PixelDialog
        open={!!archiving}
        title="Arsipkan target?"
        body="Riwayat transaksi tabungan tetap tersimpan. Target tidak lagi tampil di daftar."
        confirmLabel="Arsipkan"
        onCancel={() => setArchiving(null)}
        onConfirm={async () => { if (archiving) await updateRecord('savings_goals', archiving.id, { archived: true }); setArchiving(null); }}
      />
    </div>
  );
}

function GoalCard({ goal, txs, onEdit, onArchive }: { goal: SavingsGoal; txs: Parameters<typeof goalProgress>[1]; onEdit: () => void; onArchive: () => void }) {
  const p = goalProgress(goal, txs);
  const hidden = useHideAmounts();
  const openQuickAdd = useUiStore((s) => s.openQuickAdd);
  // Mark completion once reached; un-mark if later withdrawals drop it below target.
  const reached = p.pct != null && p.pct >= 100;
  useEffect(() => {
    if (reached && !goal.completed_at) void updateRecord('savings_goals', goal.id, { completed_at: new Date().toISOString() });
    if (!reached && goal.completed_at) void updateRecord('savings_goals', goal.id, { completed_at: null });
  }, [reached, goal.completed_at, goal.id]);
  return (
    <div className="space-y-3 rounded-3xl bg-raised/70 p-4 ring-1 ring-border/40">
      <div className="flex items-center gap-3">
        <SavingsChest pct={p.pct} size={48} />
        <div className="min-w-0">
          <p className="truncate font-bold">{goal.name}</p>
          <p className="text-sm tabular">{formatRupiah(p.saved, { hidden })} / {formatRupiah(goal.target_amount, { hidden })}</p>
          {goal.deadline ? <p className="text-xs text-ink-muted">Tenggat {formatDateId(goal.deadline, { short: true })}</p> : null}
        </div>
      </div>
      <PixelProgressBar label={`Progres ${goal.name}`} value={Math.max(0, p.saved)} max={goal.target_amount} segments={16} showValue />
      <div className="flex flex-wrap gap-1">
        {MILESTONES.map((m) => <PixelBadge key={m} tone={p.pct != null && p.pct >= m ? 'gold' : 'muted'}>{m}%</PixelBadge>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <ActionKey size="sm" tone="mint" icon="piggy" label="Tabung" tooltip="top-start" onClick={() => openQuickAdd('savings_allocation')} />
        <ActionKey size="sm" tone="neutral" icon="edit" label="Ubah target" onClick={onEdit} />
        <ActionKey size="sm" tone="neutral" icon="archive" label="Arsipkan target" onClick={onArchive} />
      </div>
    </div>
  );
}

function GoalModal({ goal, onClose }: { goal: SavingsGoal | 'new' | null; onClose: () => void }) {
  const existing = goal && goal !== 'new' ? goal : null;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { control, register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<GoalInput>({
    resolver: zodResolver(savingsGoalSchema),
    values: existing ? { name: existing.name, target_amount: existing.target_amount, icon: existing.icon, deadline: existing.deadline } : { name: '', target_amount: undefined as unknown as number, icon: 'chest', deadline: null },
  });
  const close = () => { reset(); onClose(); };
  return (
    <>
      <PixelModal open={!!goal && !confirmDelete} onClose={close} title={existing ? 'Ubah Target' : 'Target Tabungan Baru'}>
        <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
          if (existing) await updateRecord('savings_goals', existing.id, v);
          else await createRecord('savings_goals', { ...v, completed_at: null, archived: false });
          close();
        })}>
          <PixelInput label="Nama target" required placeholder="mis. Dana darurat" error={errors.name?.message} {...register('name')} />
          <Controller control={control} name="target_amount" render={({ field }) => <MoneyInput label="Jumlah target" required value={field.value} onChange={(v) => field.onChange(v ?? undefined)} error={errors.target_amount?.message} />} />
          <PixelInput label="Tenggat (opsional)" type="date" {...register('deadline', { setValueAs: (v) => v || null })} />
          <div className="flex flex-wrap justify-between gap-2">
            {existing ? <PixelButton variant="danger" size="sm" icon="trash" onClick={() => setConfirmDelete(true)}>Hapus</PixelButton> : <span />}
            <PixelButton type="submit" variant="primary" icon="check" loading={isSubmitting}>Simpan</PixelButton>
          </div>
        </form>
      </PixelModal>
      <PixelDialog
        open={confirmDelete}
        danger
        title="Hapus target?"
        body="Transaksi tabungan yang terkait tetap tersimpan sebagai tabungan umum."
        confirmLabel="Hapus"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => { if (existing) await deleteRecord('savings_goals', existing.id); setConfirmDelete(false); close(); }}
      />
    </>
  );
}
