import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import type { Category, MotionPref, ThemePref, UserPreferences } from '@/types/models';
import { useAllTransactions, useCategories, useCategoryLookup, useConflicts, useMerchantRules, useOutbox, usePrefs, useProfile } from '@/data/hooks';
import { createRecord, deleteRecord, updateRecord } from '@/data/repo';
import { useAuthStore, authErrorMessage } from '@/stores/authStore';
import { useSyncStore } from '@/stores/syncStore';
import { getEngine, retryFailedSync, syncNow } from '@/data/syncController';
import { categorySchema } from '@/domain/validation';
import { CATEGORY_COLOR_CHOICES, CATEGORY_ICON_CHOICES } from '@/domain/categories/defaults';
import { ActionKey, CategoryChip, PixelAvatar, PixelBadge, PixelButton, PixelCard, PixelDialog, PixelIcon, PixelInput, PixelModal, PixelSelect, PixelSkeleton } from '@/components/pixel';
import { exportCsv, exportJsonBackup } from './exporters';
import { detectPlatform, usePwaInstall } from '@/hooks/usePwa';
import { formatDateId, jakartaTimeString, toJakartaDate } from '@/domain/finance/dates';
import { isSupabaseConfigured } from '@/lib/supabase';
import { cn } from '@/lib/cn';

const LINKS = [
  { to: '/settings/profile', label: 'Profil', icon: 'user', desc: 'Nama tampilan' },
  { to: '/settings/preferences', label: 'Preferensi', icon: 'gear', desc: 'Tema, animasi, suara, notifikasi, privasi' },
  { to: '/settings/categories', label: 'Kategori', icon: 'list', desc: 'Buat, ubah, arsipkan kategori' },
  { to: '/settings/rules', label: 'Aturan merchant', icon: 'sparkle', desc: 'Kategori otomatis yang dipelajari' },
  { to: '/settings/sync', label: 'Sinkronisasi', icon: 'cloud', desc: 'Status, data tertunda, konflik' },
  { to: '/settings/data', label: 'Data & akun', icon: 'download', desc: 'Ekspor, keluar, hapus akun' },
  { to: '/settings/install', label: 'Pasang aplikasi', icon: 'laptop', desc: 'Android & Windows' },
];

function SettingsLayout({ title, children, back = true }: { title: string; children: ReactNode; back?: boolean }) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-2">
        {back ? <Link to="/settings" aria-label="Kembali ke pengaturan" className="inline-flex h-11 w-11 items-center justify-center hover:bg-surface-2"><PixelIcon name="arrow-left" size={16} /></Link> : null}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      </div>
      {children}
    </div>
  );
}

/** Settings hub (also the mobile "Profil" tab). */
export function SettingsHubPage() {
  const user = useAuthStore((s) => s.user);
  const profile = useProfile();
  return (
    <SettingsLayout title="Pengaturan" back={false}>
      <PixelCard>
        <div className="flex items-center gap-3">
          <PixelAvatar name={profile?.display_name ?? user?.displayName ?? '?'} size={52} />
          <div className="min-w-0">
            <p className="truncate font-bold">{profile?.display_name ?? user?.displayName}</p>
            <p className="truncate text-sm text-ink-muted">{user?.mode === 'local' ? 'Mode lokal (perangkat ini saja)' : user?.email}</p>
          </div>
        </div>
      </PixelCard>
      <nav className="grid gap-3 sm:grid-cols-2" aria-label="Menu pengaturan">
        {[...LINKS, { to: '/savings', label: 'Tabungan', icon: 'chest', desc: 'Target & peti harta' }, { to: '/achievements', label: 'Pencapaian', icon: 'trophy', desc: 'Koleksi lencana' }, { to: '/budget', label: 'Budget & periode', icon: 'target', desc: 'Rencana bulanan & riwayat' }].map((l) => (
          <Link key={l.to} to={l.to} className={cn('group flex items-center gap-3 rounded-xl border border-border bg-surface p-3 transition-[border-color,background-color] duration-150 hover:border-primary hover:bg-primary-soft/40', ['/savings', '/achievements', '/budget'].includes(l.to) && 'lg:hidden')}>
            <PixelIcon name={l.icon} size={20} />
            <span className="min-w-0"><span className="block font-semibold">{l.label}</span><span className="block truncate text-xs text-ink-muted">{l.desc}</span></span>
          </Link>
        ))}
      </nav>
    </SettingsLayout>
  );
}

export function ProfileSettingsPage() {
  const profile = useProfile();
  const [name, setName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  if (!profile) return <PixelSkeleton className="h-40" />;
  const value = name ?? profile.display_name;
  return (
    <SettingsLayout title="Profil">
      <PixelCard>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          const v = value.trim();
          if (!v) return;
          await updateRecord('profiles', profile.id, { display_name: v.slice(0, 40) });
          setSaved(true);
        }}>
          <PixelInput label="Nama tampilan" value={value} maxLength={40} onChange={(e) => { setName(e.target.value); setSaved(false); }} error={!value.trim() ? 'Nama wajib diisi' : undefined} />
          <div className="flex items-center gap-3"><PixelButton type="submit" variant="primary">Simpan</PixelButton>{saved ? <span className="text-sm text-success">Tersimpan</span> : null}</div>
        </form>
      </PixelCard>
    </SettingsLayout>
  );
}

function Toggle({ label, desc, checked, onChange }: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
      <span><span className="block font-semibold">{label}</span>{desc ? <span className="block text-xs text-ink-muted">{desc}</span> : null}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[rgb(var(--focus))]', checked ? 'bg-primary-strong' : 'bg-surface-2 ring-1 ring-inset ring-border')}>
        <span className={cn('absolute top-1 h-5 w-5 rounded-full bg-white shadow-card ring-1 ring-black/10 transition-all duration-200 ease-spring', checked ? 'left-6' : 'left-1')} />
      </span>
    </label>
  );
}

export function PreferencesPage() {
  const prefs = usePrefs();
  const user = useAuthStore((s) => s.user);
  const [notifMsg, setNotifMsg] = useState<string | null>(null);
  if (!prefs) return <PixelSkeleton className="h-64" />;
  const set = (patch: Partial<UserPreferences>) => updateRecord('user_preferences', prefs.id, patch);
  return (
    <SettingsLayout title="Preferensi">
      <PixelCard title="Tampilan" icon="sun">
        <div className="grid gap-3 sm:grid-cols-2">
          <PixelSelect label="Tema" value={prefs.theme} onChange={(e) => void set({ theme: e.target.value as ThemePref })}>
            <option value="system">Ikuti sistem</option><option value="light">Terang</option><option value="dark">Gelap</option>
          </PixelSelect>
          <PixelSelect label="Animasi" value={prefs.motion} onChange={(e) => void set({ motion: e.target.value as MotionPref })}>
            <option value="system">Ikuti sistem</option><option value="full">Penuh</option><option value="reduced">Dikurangi</option>
          </PixelSelect>
          <PixelSelect label="Bahasa" value="id" disabled hint="Bahasa lain akan hadir kemudian."><option value="id">Bahasa Indonesia</option></PixelSelect>
          <PixelSelect label="Mata uang" value="IDR" disabled><option value="IDR">Rupiah (IDR)</option></PixelSelect>
        </div>
        <div className="mt-2 divide-y divide-border/25">
          <Toggle label="Sembunyikan nominal" desc="Tampilkan Rp••••• di layar (berguna di tempat umum)." checked={prefs.hide_amounts} onChange={(v) => void set({ hide_amounts: v })} />
          <Toggle label="Efek suara 8-bit" desc="Nonaktif secara bawaan." checked={prefs.sound_enabled} onChange={(v) => void set({ sound_enabled: v })} />
        </div>
      </PixelCard>
      <PixelCard title="Notifikasi" icon="bell">
        <Toggle
          label="Notifikasi browser"
          desc="Peringatan budget sebagai notifikasi sistem (Android/Windows) bila diizinkan."
          checked={prefs.notifications_enabled}
          onChange={async (v) => {
            setNotifMsg(null);
            if (v) {
              if (!('Notification' in window)) { setNotifMsg('Browser ini tidak mendukung notifikasi.'); return; }
              const perm = await Notification.requestPermission();
              if (perm !== 'granted') { setNotifMsg('Izin notifikasi ditolak. Ubah di pengaturan situs browser.'); return; }
            }
            await set({ notifications_enabled: v });
          }}
        />
        {notifMsg ? <p role="alert" className="text-sm text-danger">{notifMsg}</p> : null}
        <p className="text-xs text-ink-muted">Pusat notifikasi di aplikasi selalu aktif. Setiap peringatan hanya dikirim sekali.</p>
      </PixelCard>
      <PixelCard title="Struk & Kategori" icon="receipt">
        <div className="divide-y divide-border/25">
          <Toggle
            label="Simpan gambar struk di cloud"
            desc={user?.mode === 'cloud' ? 'Gambar disimpan di penyimpanan privat akunmu. Nonaktif = gambar tidak disimpan.' : 'Hanya tersedia untuk akun cloud.'}
            checked={prefs.store_receipt_images && user?.mode === 'cloud'}
            onChange={(v) => { if (user?.mode === 'cloud') void set({ store_receipt_images: v }); }}
          />
          <Toggle label="Pelajari koreksi kategori" desc="Ingat kategori pilihanmu untuk merchant yang sama." checked={prefs.remember_merchant_rules} onChange={(v) => void set({ remember_merchant_rules: v })} />
        </div>
      </PixelCard>
    </SettingsLayout>
  );
}

type CatInput = z.infer<typeof categorySchema>;

export function CategoriesPage() {
  const categories = useCategories(true);
  const txs = useAllTransactions();
  const [editing, setEditing] = useState<Category | 'new-expense' | 'new-income' | null>(null);
  if (!categories) return <PixelSkeleton className="h-64" />;
  const usage = new Map<string, number>();
  for (const t of txs ?? []) if (t.category_id) usage.set(t.category_id, (usage.get(t.category_id) ?? 0) + 1);
  const section = (kind: 'expense' | 'income', title: string) => (
    <PixelCard title={title} icon={kind === 'expense' ? 'minus' : 'plus'} action={<ActionKey size="sm" icon="plus" tooltip="top-end" label={kind === 'expense' ? 'Kategori pengeluaran baru' : 'Kategori pemasukan baru'} onClick={() => setEditing(kind === 'expense' ? 'new-expense' : 'new-income')} />}>
      <ul className="divide-y divide-border/25">
        {categories.filter((c) => c.kind === kind).map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-2 py-2">
            <CategoryChip name={c.name} icon={c.icon} color={c.color} archived={c.archived} />
            <span className="flex items-center gap-2">
              <span className="text-xs text-ink-muted">{usage.get(c.id) ?? 0} trx</span>
              <ActionKey size="sm" tone="neutral" icon="edit" tooltip="top-end" label={`Ubah ${c.name}`} onClick={() => setEditing(c)} />
            </span>
          </li>
        ))}
      </ul>
    </PixelCard>
  );
  return (
    <SettingsLayout title="Kategori">
      <p className="text-sm text-ink-muted">Kategori yang diarsipkan tetap tampil di riwayat transaksi lama, tetapi tidak muncul di pilihan baru. Kategori tidak pernah dihapus permanen agar riwayat tetap utuh.</p>
      {section('expense', 'Pengeluaran')}
      {section('income', 'Pemasukan')}
      <CategoryModal value={editing} onClose={() => setEditing(null)} count={editing && typeof editing !== 'string' ? usage.get(editing.id) ?? 0 : 0} />
    </SettingsLayout>
  );
}

function CategoryModal({ value, onClose }: { value: Category | 'new-expense' | 'new-income' | null; onClose: () => void; count: number }) {
  const existing = value && typeof value !== 'string' ? value : null;
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<CatInput>({
    resolver: zodResolver(categorySchema),
    values: existing ? { name: existing.name, kind: existing.kind, icon: existing.icon, color: existing.color } : { name: '', kind: value === 'new-income' ? 'income' : 'expense', icon: 'dots', color: CATEGORY_COLOR_CHOICES[0]! },
  });
  const icon = watch('icon');
  const color = watch('color');
  return (
    <PixelModal open={!!value} onClose={onClose} title={existing ? 'Ubah Kategori' : 'Kategori Baru'}>
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
        if (existing) await updateRecord('categories', existing.id, { name: v.name, icon: v.icon, color: v.color });
        else await createRecord('categories', { ...v, key: null, archived: false, sort_order: 100 });
        onClose();
      })}>
        <PixelInput label="Nama" required maxLength={40} error={errors.name?.message} {...register('name')} />
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Ikon</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup">
            {CATEGORY_ICON_CHOICES.map((i) => (
              <button key={i} type="button" role="radio" aria-checked={icon === i} aria-label={i} onClick={() => setValue('icon', i)} className={cn('flex h-11 w-11 items-center justify-center rounded-xl border transition-[transform,border-color] duration-150 hover:-translate-y-0.5', icon === i ? 'border-primary-strong bg-primary-soft text-primary-strong' : 'border-border bg-raised hover:border-primary')}>
                <PixelIcon name={i} size={18} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Warna</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup">
            {CATEGORY_COLOR_CHOICES.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={`Warna ${c}`} onClick={() => setValue('color', c)} className={cn('pixel-corners-sm h-9 w-9 ring-1 ring-inset ring-black/10 transition-transform duration-150 hover:-translate-y-0.5', color === c && 'scale-110 outline outline-[3px] outline-offset-2 outline-[rgb(var(--focus))]')} style={{ background: c }} />
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap justify-between gap-2">
          {existing ? (
            <PixelButton variant="secondary" size="sm" onClick={async () => { await updateRecord('categories', existing.id, { archived: !existing.archived }); onClose(); }}>
              {existing.archived ? 'Aktifkan kembali' : 'Arsipkan'}
            </PixelButton>
          ) : <span />}
          <PixelButton type="submit" variant="primary" loading={isSubmitting}>Simpan</PixelButton>
        </div>
      </form>
    </PixelModal>
  );
}

export function MerchantRulesPage() {
  const rules = useMerchantRules();
  const categories = useCategories();
  const lookup = useCategoryLookup();
  const [pattern, setPattern] = useState('');
  const [cat, setCat] = useState('');
  if (!rules || !categories) return <PixelSkeleton className="h-64" />;
  return (
    <SettingsLayout title="Aturan Merchant">
      <PixelCard title="Tambah aturan" icon="plus">
        <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={async (e) => {
          e.preventDefault();
          const p = pattern.trim().toLowerCase();
          if (!p || !cat) return;
          await createRecord('merchant_category_rules', { pattern: p.slice(0, 60), category_id: cat });
          setPattern('');
        }}>
          <PixelInput label="Jika nama/merchant mengandung" value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="mis. kopi kenangan" maxLength={60} />
          <PixelSelect label="Maka kategori" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">Pilih…</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </PixelSelect>
          <PixelButton type="submit" variant="primary" disabled={!pattern.trim() || !cat}>Tambah</PixelButton>
        </form>
      </PixelCard>
      <PixelCard title="Aturan tersimpan" icon="list">
        {rules.length === 0 ? <p className="text-sm text-ink-muted">Belum ada aturan. Aturan juga dibuat otomatis saat kamu mengoreksi kategori saran.</p> : (
          <ul className="divide-y divide-border/25">
            {rules.map((r) => {
              const c = lookup?.get(r.category_id);
              return (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="min-w-0 text-sm">“<strong>{r.pattern}</strong>” → {c ? `${c.name}${c.archived ? ' (arsip)' : ''}` : 'Kategori terhapus'}</span>
                  <PixelButton size="sm" variant="secondary" icon="trash" aria-label={`Hapus aturan ${r.pattern}`} onClick={() => void deleteRecord('merchant_category_rules', r.id)} />
                </li>
              );
            })}
          </ul>
        )}
      </PixelCard>
    </SettingsLayout>
  );
}

export function SyncPage() {
  const sync = useSyncStore();
  const outbox = useOutbox();
  const conflicts = useConflicts();
  const user = useAuthStore((s) => s.user);
  return (
    <SettingsLayout title="Sinkronisasi">
      <PixelCard>
        {user?.mode === 'local' ? (
          <p className="text-sm">Mode lokal: data hanya tersimpan di perangkat ini dan tidak disinkronkan. {isSupabaseConfigured ? 'Masuk dengan akun cloud untuk sinkronisasi Android ↔ Windows.' : 'Konfigurasi Supabase diperlukan untuk sinkronisasi.'}</p>
        ) : (
          <div className="space-y-2 text-sm">
            <p>Status: <strong>{{ idle: 'Siap', syncing: 'Menyinkronkan…', offline: 'Offline', error: 'Tertunda', 'local-only': 'Lokal' }[sync.phase]}</strong></p>
            <p>Terakhir tersinkron: {sync.lastSyncedAt ? `${formatDateId(toJakartaDate(sync.lastSyncedAt), { short: true })} ${jakartaTimeString(sync.lastSyncedAt)}` : 'belum pernah'}</p>
            <p>Perubahan tertunda: {sync.pending} · gagal: {sync.failed} · konflik: {sync.conflicts}</p>
            {sync.lastError ? <p className="text-danger" role="alert">{sync.lastError}</p> : null}
            <div className="flex flex-wrap gap-2 pt-2">
              <PixelButton icon="sync" onClick={() => void syncNow()} loading={sync.phase === 'syncing'}>Sinkronkan sekarang</PixelButton>
              {sync.failed ? <PixelButton variant="surface" onClick={() => void retryFailedSync()}>Coba ulang yang gagal</PixelButton> : null}
            </div>
          </div>
        )}
      </PixelCard>
      {conflicts && conflicts.length ? (
        <PixelCard title="Konflik perlu keputusan" icon="warning">
          <p className="mb-3 text-sm text-ink-muted">Data ini diubah di dua perangkat. Pilih versi yang ingin disimpan — VaneY tidak menimpa data keuangan tanpa persetujuanmu.</p>
          <ul className="space-y-3">
            {conflicts.map((c) => {
              const l = c.local as unknown as Record<string, unknown>;
              const r = c.remote as unknown as Record<string, unknown>;
              const label = String(l.title ?? l.name ?? l.pattern ?? c.table);
              const keys = Object.keys(l).filter((k) => !['updated_at', 'version', 'created_at', 'user_id'].includes(k) && JSON.stringify(l[k]) !== JSON.stringify(r[k]));
              return (
                <li key={c.id} className="space-y-2 rounded-2xl bg-surface-2/70 p-3 text-sm">
                  <p className="font-semibold">{label} <PixelBadge tone="muted">{c.table}</PixelBadge></p>
                  <table className="w-full text-xs"><thead><tr><th className="text-left">Kolom</th><th className="text-left">Perangkat ini</th><th className="text-left">Server</th></tr></thead>
                    <tbody>{keys.map((k) => <tr key={k}><td>{k}</td><td>{String(l[k] ?? '—')}</td><td>{String(r[k] ?? '—')}</td></tr>)}</tbody></table>
                  <div className="flex flex-wrap gap-2">
                    <PixelButton size="sm" onClick={async () => { await getEngine()?.resolveConflict(c.id!, 'local'); void syncNow(); }}>Pakai versi perangkat ini</PixelButton>
                    <PixelButton size="sm" variant="surface" onClick={async () => { await getEngine()?.resolveConflict(c.id!, 'remote'); void syncNow(); }}>Pakai versi server</PixelButton>
                  </div>
                </li>
              );
            })}
          </ul>
        </PixelCard>
      ) : null}
      {outbox && outbox.length ? (
        <PixelCard title="Antrean perubahan" icon="list">
          <ul className="space-y-1 text-sm">
            {outbox.slice(0, 30).map((o) => <li key={o.seq} className="flex justify-between gap-2"><span>{o.table}</span><span className="text-ink-muted">{o.status}{o.last_error ? ` · ${o.last_error}` : ''}</span></li>)}
          </ul>
        </PixelCard>
      ) : null}
    </SettingsLayout>
  );
}

export function DataAccountPage() {
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const deleteAccount = useAuthStore((s) => s.deleteAccount);
  const pending = useSyncStore((s) => s.pending);
  const txs = useAllTransactions();
  const lookup = useCategoryLookup();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'logout' | 'delete' | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const local = user?.mode === 'local';

  return (
    <SettingsLayout title="Data & Akun">
      <PixelCard title="Ekspor data" icon="download">
        <p className="mb-3 text-sm text-ink-muted">Unduh semua transaksi sebagai CSV (Excel/Sheets) atau cadangan lengkap JSON.</p>
        <div className="flex flex-wrap gap-2">
          <PixelButton variant="surface" icon="download" onClick={() => void exportCsv(txs ?? [], lookup, 'vaney-semua-transaksi.csv')}>CSV semua transaksi</PixelButton>
          <PixelButton variant="surface" icon="download" onClick={() => void exportJsonBackup()}>Backup JSON</PixelButton>
        </div>
      </PixelCard>
      <PixelCard title={local ? 'Akhiri mode lokal' : 'Keluar'} icon="logout">
        <p className="mb-3 text-sm text-ink-muted">
          {local ? 'Menghapus semua data VaneY dari perangkat ini. Ekspor data terlebih dahulu bila perlu.' : 'Data lokal di perangkat ini akan dihapus. Data yang sudah tersinkron tetap aman di akunmu.'}
        </p>
        <PixelButton variant="surface" icon="logout" onClick={() => setDialog('logout')}>{local ? 'Hapus data & keluar' : 'Keluar'}</PixelButton>
      </PixelCard>
      <PixelCard title="Hapus akun" icon="trash">
        <p className="mb-3 text-sm text-ink-muted">Menghapus akun dan seluruh data keuangan secara permanen{local ? ' dari perangkat ini' : ' dari server dan perangkat ini'}. Tindakan ini tidak dapat dibatalkan.</p>
        <PixelButton variant="danger" icon="trash" onClick={() => setDialog('delete')}>Hapus akun</PixelButton>
      </PixelCard>

      <PixelDialog
        open={dialog === 'logout'}
        title={local ? 'Hapus data lokal?' : 'Keluar dari VaneY?'}
        danger={local || pending > 0}
        confirmLabel={local ? 'Hapus & keluar' : pending > 0 ? 'Tetap keluar' : 'Keluar'}
        loading={busy}
        body={
          <div className="space-y-2">
            {pending > 0 && !local ? <p className="font-semibold text-danger">Ada {pending} perubahan yang belum tersinkron dan akan hilang jika kamu keluar sekarang. Sambungkan internet dan sinkronkan dulu.</p> : null}
            {local ? <p className="font-semibold text-danger">Semua data di mode lokal akan hilang permanen.</p> : <p>Data lokal di perangkat ini akan dibersihkan.</p>}
          </div>
        }
        onCancel={() => setDialog(null)}
        onConfirm={async () => { setBusy(true); await signOut(); navigate('/login', { replace: true }); }}
      />
      <PixelDialog
        open={dialog === 'delete'}
        title="Hapus akun permanen?"
        danger
        confirmLabel="Hapus permanen"
        loading={busy}
        body={
          <div className="space-y-3">
            <p>Semua periode, transaksi, tabungan, kategori, struk, dan pencapaian akan dihapus. Tidak dapat dibatalkan.</p>
            <PixelInput label='Ketik "HAPUS" untuk konfirmasi' value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
            {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
          </div>
        }
        onCancel={() => { setDialog(null); setConfirmText(''); setError(null); }}
        onConfirm={async () => {
          if (confirmText.trim().toUpperCase() !== 'HAPUS') { setError('Ketik HAPUS untuk melanjutkan.'); return; }
          setBusy(true);
          try { await deleteAccount(); navigate('/login', { replace: true }); } catch (e) { setError(authErrorMessage(e)); setBusy(false); }
        }}
      />
    </SettingsLayout>
  );
}

export function InstallPage() {
  const { canPrompt, installed, install } = usePwaInstall();
  const platform = detectPlatform();
  return (
    <SettingsLayout title="Pasang Aplikasi">
      <PixelCard>
        {installed ? (
          <p className="flex items-center gap-2"><PixelIcon name="check" size={16} /> VaneY sudah berjalan sebagai aplikasi terpasang.</p>
        ) : canPrompt ? (
          <div className="space-y-3">
            <p>Pasang VaneY agar terbuka di jendela sendiri, tampil di {platform === 'android' ? 'layar utama' : 'Start Menu'}, dan bisa dipakai offline.</p>
            <PixelButton variant="primary" icon="download" onClick={() => void install()}>Pasang VaneY</PixelButton>
          </div>
        ) : (
          <p className="text-sm">Tombol pasang otomatis belum tersedia di browser ini. Ikuti langkah manual di bawah.</p>
        )}
      </PixelCard>
      <PixelCard title="Android (Google Chrome)" icon="phone">
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>Buka alamat VaneY di Chrome.</li>
          <li>Ketuk menu ⋮ di kanan atas.</li>
          <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</li>
          <li>Buka VaneY dari layar utama / laci aplikasi.</li>
        </ol>
      </PixelCard>
      <PixelCard title="Windows 10/11 (Chrome atau Edge)" icon="laptop">
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>Buka alamat VaneY di Chrome atau Microsoft Edge.</li>
          <li>Klik ikon pasang di bilah alamat, atau menu ⋮ / … → <strong>Instal VaneY</strong> (Edge: Aplikasi → Instal situs ini sebagai aplikasi).</li>
          <li>Buka VaneY dari Start Menu atau pintasan desktop.</li>
        </ol>
      </PixelCard>
      <p className="text-xs text-ink-muted">Catatan: VaneY adalah Progressive Web App — dipasang lewat browser, bukan file APK/EXE dari Play Store atau Microsoft Store.</p>
    </SettingsLayout>
  );
}
