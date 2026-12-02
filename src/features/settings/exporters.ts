import type { Category, Transaction } from '@/types/models';
import { getDb, SYNC_ORDER } from '@/data/db';
import { TX_TYPE_LABEL } from '@/components/finance';
import { jakartaTimeString } from '@/domain/finance/dates';
import { useUiStore } from '@/stores/uiStore';

function download(content: BlobPart, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Escapes CSV and neutralizes spreadsheet formula injection (=, +, -, @ prefixes). */
export function csvCell(v: unknown): string {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+$/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function transactionsToCsv(txs: Transaction[], lookup?: Map<string, Category>): string {
  const header = ['Tanggal', 'Jam', 'Jenis', 'Nama', 'Kategori', 'Nominal (Rp)', 'Merchant', 'Metode', 'Catatan'];
  const rows = [...txs]
    .filter((t) => !t.deleted_at)
    .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))
    .map((t) => [
      t.occurred_on, jakartaTimeString(t.occurred_at), TX_TYPE_LABEL[t.type], t.title,
      t.category_id ? lookup?.get(t.category_id)?.name ?? '' : '', t.amount, t.merchant ?? '', t.payment_method ?? '', t.notes ?? '',
    ]);
  return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export async function exportCsv(txs: Transaction[], lookup: Map<string, Category> | undefined, filename: string) {
  download(transactionsToCsv(txs, lookup), filename, 'text/csv;charset=utf-8');
  useUiStore.getState().toast({ level: 'success', title: 'CSV diunduh', body: filename });
}

/** Full local backup of the account's records (JSON). Excludes receipt images and sync internals. */
export async function exportJsonBackup() {
  const db = getDb();
  const data: Record<string, unknown> = { app: 'vaney', version: 1, exported_at: new Date().toISOString() };
  for (const t of SYNC_ORDER) data[t] = (await db.tableFor(t).toArray()).filter((r) => !r.deleted_at);
  const name = `vaney-backup-${new Date().toISOString().slice(0, 10)}.json`;
  download(JSON.stringify(data, null, 2), name, 'application/json');
  useUiStore.getState().toast({ level: 'success', title: 'Backup JSON diunduh', body: name });
}
