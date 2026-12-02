import { useNotifications } from '@/data/hooks';
import { updateRecord } from '@/data/repo';
import { PixelButton, PixelCard, PixelEmptyState, PixelIcon, PixelSkeleton } from '@/components/pixel';
import { formatDateId, jakartaTimeString, toJakartaDate } from '@/domain/finance/dates';
import { cn } from '@/lib/cn';

export function NotificationsPage() {
  const notifs = useNotifications();
  if (!notifs) return <PixelSkeleton className="h-64" />;
  const unread = notifs.filter((n) => !n.read_at);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Notifikasi</h1>
        {unread.length ? (
          <PixelButton size="sm" variant="secondary" icon="check" onClick={async () => { const t = new Date().toISOString(); for (const n of unread) await updateRecord('notifications', n.id, { read_at: t }); }}>
            Tandai semua dibaca
          </PixelButton>
        ) : null}
      </div>
      <PixelCard>
        {notifs.length === 0 ? (
          <PixelEmptyState icon="bell" title="Belum ada notifikasi" body="Koin akan memberi tahu saat budget perlu perhatian." />
        ) : (
          <ul className="divide-y divide-border/25">
            {notifs.map((n) => (
              <li key={n.id}>
                <button
                  className={cn('flex w-full items-start gap-3 p-3 text-left hover:bg-surface-2', !n.read_at && 'bg-primary-soft/60')}
                  onClick={() => { if (!n.read_at) void updateRecord('notifications', n.id, { read_at: new Date().toISOString() }); }}
                >
                  <PixelIcon name={n.level === 'danger' || n.level === 'warning' ? 'warning' : 'info'} size={16} className={n.level === 'danger' ? 'mt-0.5 text-danger' : 'mt-0.5'} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{n.title}</span>
                    <span className="block text-sm text-ink-muted">{n.body}</span>
                    <span className="block text-xs text-ink-muted">{formatDateId(toJakartaDate(n.created_at), { short: true })} {jakartaTimeString(n.created_at)}</span>
                  </span>
                  {!n.read_at ? <span className="mt-1.5 h-2 w-2 shrink-0 bg-primary-strong" aria-label="Belum dibaca" /> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </PixelCard>
    </div>
  );
}
