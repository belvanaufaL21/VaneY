import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { PixelIcon, PixelAvatar } from '@/components/pixel';
import { useUiStore } from '@/stores/uiStore';
import { useAuthStore } from '@/stores/authStore';
import { useNotifications, useProfile } from '@/data/hooks';
import { useMotionReduced, useOnline } from '@/hooks/usePreferences';
import { cn } from '@/lib/cn';
import { playSfx } from '@/lib/sfx';
import { SyncIndicator } from './SyncIndicator';
import { PeriodSwitcher } from './PeriodSwitcher';
import { QuickAddModal } from '@/features/transactions/QuickAddModal';
import { useAlertWatcher } from '@/features/budgets/useAlertWatcher';
import { useAchievementWatcher } from '@/features/achievements/useAchievementWatcher';
import { Logo } from './Logo';

const SIDEBAR = [
  { to: '/', label: 'Dashboard', icon: 'home', end: true },
  { to: '/transactions', label: 'Transaksi', icon: 'list' },
  { to: '/budget', label: 'Budget', icon: 'target' },
  { to: '/savings', label: 'Tabungan', icon: 'chest' },
  { to: '/reports', label: 'Laporan', icon: 'chart' },
  { to: '/achievements', label: 'Pencapaian', icon: 'trophy' },
  { to: '/settings', label: 'Pengaturan', icon: 'gear' },
];

const BOTTOM = [
  { to: '/', label: 'Beranda', icon: 'home', end: true },
  { to: '/transactions', label: 'Transaksi', icon: 'list' },
  null,
  { to: '/reports', label: 'Laporan', icon: 'chart' },
  { to: '/profile', label: 'Profil', icon: 'user' },
];

const PILL_SPRING = { type: 'spring', stiffness: 520, damping: 38 } as const;

function NotificationBell() {
  const notifs = useNotifications();
  const unread = notifs?.filter((n) => !n.read_at).length ?? 0;
  return (
    <NavLink
      to="/notifications"
      className="group relative inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-surface-2"
      aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}
    >
      <span className={cn('inline-flex group-hover:animate-wiggle', unread > 0 && 'animate-wiggle')}>
        <PixelIcon name="bell" size={18} />
      </span>
      {unread ? (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 600, damping: 18 }}
          className="on-pastel absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-rose px-1 text-center text-[10px] font-bold ring-2 ring-bg"
        >
          {unread > 9 ? '9+' : unread}
        </motion.span>
      ) : null}
    </NavLink>
  );
}

/** Slow-drifting pastel blobs behind everything: gives depth without adding boxes. */
function Ambient() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <span className="ambient-blob animate-drift left-[-10%] top-[-8%] h-[42vmax] w-[42vmax] bg-lavender" />
      <span className="ambient-blob animate-float right-[-12%] top-[25%] h-[34vmax] w-[34vmax] bg-sky [animation-delay:-3s]" />
      <span className="ambient-blob animate-drift bottom-[-15%] left-[20%] h-[36vmax] w-[36vmax] bg-rose [animation-delay:-9s]" />
    </div>
  );
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const reduced = useMotionReduced();
  const online = useOnline();
  const shake = useUiStore((s) => s.shake);
  const openQuickAdd = useUiStore((s) => s.openQuickAdd);
  const user = useAuthStore((s) => s.user);
  const profile = useProfile();
  useAlertWatcher();
  useAchievementWatcher();

  // Global keyboard shortcuts (desktop): N = new transaction, S = scan receipt.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(target.tagName) || target.isContentEditable) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); openQuickAdd('expense'); }
      if (e.key === 's' || e.key === 'S') { e.preventDefault(); navigate('/scan'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openQuickAdd, navigate]);

  const pillTransition = reduced ? { duration: 0 } : PILL_SPRING;

  return (
    <div className="relative isolate min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <Ambient />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[70] focus:rounded-full focus:bg-lavender focus:px-4 focus:py-2 focus:text-plum">Lewati ke konten</a>

      {/* Desktop sidebar (Windows): a floating glass panel */}
      <aside className="sticky top-0 hidden h-dvh p-3 lg:block">
        <div className="flex h-full flex-col gap-1 rounded-[2rem] bg-raised/60 p-4 shadow-soft ring-1 ring-border/40 backdrop-blur-xl">
          <Logo className="mb-5 px-2 pt-1" />
          <nav aria-label="Navigasi utama" className="flex flex-1 flex-col gap-1">
            {SIDEBAR.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className="group relative flex min-h-11 items-center gap-3 rounded-full px-4 font-semibold">
                {({ isActive }) => (
                  <>
                    {isActive ? <motion.span layoutId="sidebar-pill" transition={pillTransition} className="candy-gradient absolute inset-0 rounded-full shadow-glow" /> : null}
                    <span className={cn('relative inline-flex transition-transform duration-300 ease-spring group-hover:scale-110', isActive ? 'text-plum' : 'text-ink-muted group-hover:text-ink')}>
                      <PixelIcon name={item.icon} size={18} />
                    </span>
                    <span className={cn('relative transition-colors', isActive ? 'text-plum' : 'text-ink-muted group-hover:text-ink')}>{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <button
            onClick={() => { playSfx('click'); openQuickAdd('expense'); }}
            className="candy-gradient-warm on-pastel sheen group mb-3 flex min-h-12 items-center justify-center gap-2 rounded-full font-bold shadow-glow transition-transform duration-300 ease-spring hover:-translate-y-0.5 active:scale-95"
            title="Tambah transaksi (N)"
          >
            <span className="inline-flex transition-transform duration-300 ease-spring group-hover:rotate-90">
              <PixelIcon name="plus" size={16} />
            </span>
            <span className="relative">Tambah Transaksi</span>
          </button>
          <NavLink to="/settings/profile" className="flex items-center gap-2 rounded-full p-1.5 pr-3 text-sm transition-colors hover:bg-surface/70">
            <PixelAvatar name={profile?.display_name ?? user?.displayName ?? '?'} size={34} />
            <span className="min-w-0 truncate font-semibold">{profile?.display_name ?? user?.displayName}</span>
          </NavLink>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="safe-top sticky top-0 z-30 bg-bg/70 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 lg:px-6">
            <Logo className="lg:hidden" compact />
            <PeriodSwitcher />
            <div className="ml-auto flex items-center gap-1">
              <SyncIndicator compact />
              <NotificationBell />
            </div>
          </div>
          <AnimatePresence initial={false}>
            {!online ? (
              <motion.p
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden px-4"
                role="status"
              >
                <span className="on-pastel mx-auto mb-2 flex max-w-2xl items-center justify-center gap-2 rounded-full bg-peach px-4 py-1.5 text-center text-xs font-semibold">
                  <PixelIcon name="cloud-off" size={12} />
                  Kamu sedang offline. Transaksi tetap tersimpan di perangkat dan akan disinkronkan nanti.
                </span>
              </motion.p>
            ) : null}
          </AnimatePresence>
        </header>

        <motion.main
          id="main"
          key={shake}
          animate={shake && !reduced ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
          transition={{ duration: 0.35 }}
          className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32 pt-3 lg:px-6 lg:pb-10"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={reduced ? false : { opacity: 0, y: 14, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? undefined : { opacity: 0, y: -8, scale: 0.99 }}
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 32, mass: 0.8 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </motion.main>
      </div>

      {/* Mobile bottom navigation (Android): a floating glass dock */}
      <nav aria-label="Navigasi utama" className="safe-bottom fixed inset-x-0 bottom-0 z-40 px-3 pb-3 lg:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-5 items-end rounded-[1.75rem] bg-raised/80 px-1 shadow-lift ring-1 ring-border/40 backdrop-blur-xl">
          {BOTTOM.map((item, i) =>
            item ? (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => cn('flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors', isActive ? 'text-ink' : 'text-ink-muted')}
                >
                  {({ isActive }) => (
                    <>
                      <span className="relative flex h-8 w-12 items-center justify-center">
                        {isActive ? <motion.span layoutId="dock-pill" transition={pillTransition} className="candy-gradient absolute inset-0 rounded-full" /> : null}
                        <motion.span
                          className={cn('relative inline-flex', isActive && 'text-plum')}
                          animate={isActive && !reduced ? { y: [0, -3, 0] } : { y: 0 }}
                          transition={{ duration: 0.35 }}
                        >
                          <PixelIcon name={item.icon} size={18} />
                        </motion.span>
                      </span>
                      {item.label}
                    </>
                  )}
                </NavLink>
              </li>
            ) : (
              <li key={`fab-${i}`} className="flex justify-center">
                <motion.button
                  onClick={() => { playSfx('click'); openQuickAdd('expense'); }}
                  aria-label="Tambah transaksi"
                  whileTap={reduced ? undefined : { scale: 0.88, rotate: 90 }}
                  whileHover={reduced ? undefined : { scale: 1.06 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                  className="candy-gradient-warm on-pastel -mt-7 mb-2 flex h-14 w-14 items-center justify-center rounded-full shadow-glow ring-4 ring-bg"
                >
                  <PixelIcon name="plus" size={22} />
                </motion.button>
              </li>
            ),
          )}
        </ul>
      </nav>

      <QuickAddModal />
    </div>
  );
}
