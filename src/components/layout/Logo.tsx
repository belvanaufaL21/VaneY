import { Link } from 'react-router-dom';
import { CoinSprite } from '@/components/pixel';
import { cn } from '@/lib/cn';

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <Link to="/" className={cn('inline-flex items-center gap-2', className)} aria-label="Vaney beranda">
      <CoinSprite size={compact ? 22 : 28} />
      <span className={cn('font-pixel font-bold leading-none', compact ? 'text-xl' : 'text-2xl')}>Vaney</span>
    </Link>
  );
}
