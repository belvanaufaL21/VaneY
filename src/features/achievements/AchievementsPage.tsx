import { motion } from 'framer-motion';
import { useAchievements } from '@/data/hooks';
import { ACHIEVEMENTS } from '@/domain/achievements';
import { PixelCard, PixelIcon, PixelSkeleton } from '@/components/pixel';
import { formatDateId, toJakartaDate } from '@/domain/finance/dates';
import { useMotionReduced } from '@/hooks/usePreferences';
import { cn } from '@/lib/cn';

export function AchievementsPage() {
  const unlocked = useAchievements();
  const reduced = useMotionReduced();
  if (!unlocked) return <PixelSkeleton className="h-96" />;
  const map = new Map(unlocked.map((u) => [u.achievement_key, u]));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Pencapaian</h1>
      <p className="text-sm text-ink-muted">{map.size} dari {ACHIEVEMENTS.length} lencana terkumpul. Lencana dibuka dari kebiasaan keuangan sehat — tanpa pembelian atau undian.</p>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {ACHIEVEMENTS.map((a, i) => {
          const u = map.get(a.key);
          return (
            <motion.div key={a.key} initial={reduced ? false : { opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.05 }}>
              <PixelCard className={cn('h-full text-center', !u && 'opacity-70')} tone={u ? 'gold' : 'surface'}>
                <div className="flex flex-col items-center gap-2">
                  <span className={cn('pixel-corners flex h-14 w-14 items-center justify-center transition-transform duration-200 ease-spring hover:-translate-y-0.5', u ? 'bg-primary text-action-ink' : 'bg-surface-2 text-ink-subtle')}>
                    <PixelIcon name={u ? a.sprite : 'lock'} size={28} />
                  </span>
                  <p className="font-pixel text-lg font-bold leading-tight">{a.title}</p>
                  <p className="text-xs">{a.description}</p>
                  {u ? <p className="text-[11px] font-semibold">Terbuka {formatDateId(toJakartaDate(u.unlocked_at), { short: true })}</p> : <p className="text-[11px] text-ink-muted">Belum terbuka</p>}
                </div>
              </PixelCard>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
