import { Link } from 'react-router-dom';
import { useSyncStore } from '@/stores/syncStore';
import { PixelIcon } from '@/components/pixel';
import { cn } from '@/lib/cn';

export function SyncIndicator({ compact }: { compact?: boolean }) {
  const { phase, pending, failed, conflicts } = useSyncStore();
  let icon = 'cloud';
  let label = 'Tersinkron';
  let tone = 'text-ink-muted';
  if (phase === 'local-only') { icon = 'lock'; label = 'Mode lokal'; }
  else if (conflicts > 0) { icon = 'warning'; label = `${conflicts} konflik`; tone = 'text-danger'; }
  else if (failed > 0) { icon = 'warning'; label = 'Gagal sinkron'; tone = 'text-danger'; }
  else if (phase === 'offline') { icon = 'cloud-off'; label = pending ? `Offline · ${pending} tertunda` : 'Offline'; tone = 'text-warning'; }
  else if (phase === 'syncing') { icon = 'sync'; label = 'Menyinkronkan…'; }
  else if (phase === 'error') { icon = 'warning'; label = 'Sinkron tertunda'; tone = 'text-warning'; }
  else if (pending > 0) { icon = 'sync'; label = `${pending} tertunda`; }
  return (
    <Link to="/settings/sync" className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors hover:bg-surface-2', tone)} title={label} aria-label={`Status sinkronisasi: ${label}`}>
      <PixelIcon name={icon} size={14} className={phase === 'syncing' ? 'animate-pulse' : undefined} />
      {compact ? null : <span>{label}</span>}
    </Link>
  );
}
