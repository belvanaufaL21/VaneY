import { Link } from 'react-router-dom';
import { CoinSprite } from '@/components/pixel';
import { cn } from '@/lib/cn';

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <Link to="/" className={cn('group inline-flex items-center gap-2 rounded-full', className)} aria-label="Vaney beranda">
      <span className="inline-flex transition-transform duration-500 ease-spring group-hover:-translate-y-1 group-hover:rotate-[20deg]">
        <CoinSprite size={compact ? 22 : 28} />
      </span>
      <span className={cn('candy-text font-pixel font-bold leading-none', compact ? 'hidden text-xl min-[400px]:inline' : 'text-2xl')}>Vaney</span>
    </Link>
  );
}
