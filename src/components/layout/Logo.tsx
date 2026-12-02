import { Link } from 'react-router-dom';
import { PixelSprite } from '@/components/pixel';
import { MASCOT_PALETTE, mascotGrid } from '@/assets/sprites/mascot';
import { cn } from '@/lib/cn';

const LOGO_GRID = mascotGrid('happy');

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <Link to="/" className={cn('group inline-flex items-center gap-2 rounded-lg', className)} aria-label="Vaney beranda">
      <span className="inline-flex transition-transform duration-200 ease-spring group-hover:-translate-y-0.5 group-hover:rotate-[-6deg]">
        <PixelSprite grid={LOGO_GRID} palette={MASCOT_PALETTE} size={compact ? 26 : 32} />
      </span>
      <span className={cn('font-pixel font-bold leading-none text-ink', compact ? 'hidden text-xl min-[400px]:inline' : 'text-2xl')}>Vaney</span>
    </Link>
  );
}
