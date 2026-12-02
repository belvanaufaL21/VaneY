import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { PixelButton, PixelDialog, PixelModal } from '@/components/pixel';
import { useUiStore } from '@/stores/uiStore';
import { peekDb } from '@/data/db';
import { deleteRecord } from '@/data/repo';
import { formatRupiah } from '@/domain/finance/money';
import { formatDateId } from '@/domain/finance/dates';
import { TransactionForm } from './TransactionForm';
import { useAfterSave } from './useAfterSave';
import { ReceiptPreview } from '@/features/receipts/ReceiptPreview';

/** Add / view / edit / delete a transaction (bottom sheet on Android, dialog on Windows). */
export function QuickAddModal() {
  const open = useUiStore((s) => s.quickAddOpen);
  const type = useUiStore((s) => s.quickAddType);
  const editingId = useUiStore((s) => s.editingTxId);
  const close = useUiStore((s) => s.closeQuickAdd);
  const toast = useUiStore((s) => s.toast);
  const afterSave = useAfterSave();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const existing = useLiveQuery(async () => (editingId ? (await peekDb()?.transactions.get(editingId)) ?? null : null), [editingId]);
  const pending = useLiveQuery(async () => (editingId ? (await peekDb()?.outbox.where('[table+record_id]').equals(['transactions', editingId]).count()) ?? 0 : 0), [editingId]);
  const loadingEdit = !!editingId && existing === undefined;

  return (
    <>
      <PixelModal open={open && !confirmDelete} onClose={close} title={editingId ? 'Detail Transaksi' : 'Tambah Transaksi'}>
        {!editingId ? (
          <div className="mb-4 flex">
            <PixelButton variant="surface" size="sm" icon="camera" onClick={() => { close(); navigate('/scan'); }}>
              Scan struk
            </PixelButton>
          </div>
        ) : existing ? (
          <div className="mb-4 space-y-2 bg-surface-2 p-3 text-xs text-ink-muted">
            <p>Dibuat {formatDateId(existing.created_at.slice(0, 10), { short: true })} · {pending ? 'Menunggu sinkronisasi' : 'Tersimpan'}</p>
            {existing.receipt_id ? <ReceiptPreview receiptId={existing.receipt_id} /> : null}
          </div>
        ) : null}
        {loadingEdit ? null : editingId && !existing ? (
          <p>Transaksi tidak ditemukan atau sudah dihapus.</p>
        ) : (
          <TransactionForm
            key={editingId ?? `new-${String(open)}-${type}`}
            existing={existing ?? null}
            initialType={type}
            onCancel={close}
            onSaved={(tx, prev) => {
              close();
              void afterSave(tx, prev);
            }}
            extraFields={
              existing ? (
                <div className="border-t-[3px] border-dashed border-border/20 pt-3">
                  <PixelButton variant="danger" size="sm" icon="trash" onClick={() => setConfirmDelete(true)}>Hapus transaksi</PixelButton>
                </div>
              ) : null
            }
          />
        )}
      </PixelModal>
      <PixelDialog
        open={confirmDelete && !!existing}
        title="Hapus transaksi?"
        danger
        confirmLabel="Hapus"
        body={existing ? <>“{existing.title}” sebesar <strong>{formatRupiah(existing.amount)}</strong> akan dihapus dari semua perangkat. Perhitungan akan diperbarui.</> : null}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          if (!existing) return;
          await deleteRecord('transactions', existing.id);
          setConfirmDelete(false);
          close();
          toast({ level: 'info', title: 'Transaksi dihapus' });
        }}
      />
    </>
  );
}
