import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { PixelAvatar, PixelButton, PixelIcon } from '@/components/pixel';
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

const PILL_SPRING = { type: 'spring', stiffness: 600, damping: 44 } as const;

function NotificationBell() {
  const notifs = useNotifications();
  const unread = notifs?.filter((n) => !n.read_at).length ?? 0;
  return (
    <NavLink
      to="/notifications"
      className="group relative inline-flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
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
          className="absolute right-1 top-1 min-w-[18px] rounded-full bg-danger-bg px-1 text-center text-[10px] font-bold text-danger ring-2 ring-bg"
        >
          {unread > 9 ? '9+' : unread}
        </motion.span>
      ) : null}
    </NavLink>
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
    <div className="relative isolate min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[70] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-action-ink">Lewati ke konten</a>

      {/* Desktop sidebar (Windows): near-white panel, lavender active pill */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-1 border-r border-border bg-surface-2/60 px-4 py-5 lg:flex">
        <Logo className="mb-6 px-2" />
        <nav aria-label="Navigasi utama" className="flex flex-1 flex-col gap-0.5">
          {SIDEBAR.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium">
              {({ isActive }) => (
                <>
                  {isActive ? <motion.span layoutId="sidebar-pill" transition={pillTransition} className="absolute inset-0 rounded-xl bg-primary-soft ring-1 ring-primary/60" /> : null}
                  <span className={cn('relative inline-flex transition-transform duration-200 ease-spring group-hover:scale-110', isActive ? 'text-primary-strong' : 'text-ink-subtle group-hover:text-ink')}>
                    <PixelIcon name={item.icon} size={18} />
                  </span>
                  <span className={cn('relative transition-colors', isActive ? 'font-semibold text-ink' : 'text-ink-muted group-hover:text-ink')}>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <PixelButton block icon="plus" className="mb-2" onClick={() => openQuickAdd('expense')} title="Tambah transaksi (N)">
          Tambah Transaksi
        </PixelButton>
        <p className="mb-3 text-center text-[11px] text-ink-subtle">Pintasan: N tambah · S scan</p>
        <NavLink to="/settings/profile" className="flex items-center gap-2.5 rounded-xl p-1.5 pr-3 text-sm transition-colors hover:bg-surface-2">
          <PixelAvatar name={profile?.display_name ?? user?.displayName ?? '?'} size={32} />
          <span className="min-w-0 truncate font-medium">{profile?.display_name ?? user?.displayName}</span>
        </NavLink>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="safe-top sticky top-0 z-30 border-b border-border/70 bg-bg/90 backdrop-blur-md">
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
                <span className="mx-auto mb-2 flex max-w-2xl items-center justify-center gap-2 rounded-lg bg-warning-bg px-4 py-1.5 text-center text-xs font-semibold text-warning">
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
          className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-4 lg:px-8 lg:pb-10 lg:pt-6"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -4 }}
              transition={reduced ? { duration: 0 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </motion.main>
      </div>

      {/* Mobile bottom navigation (Android): white bar, lavender active pill, raised "+" */}
      <nav aria-label="Navigasi utama" className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-raised/95 backdrop-blur-md lg:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-5 items-end px-1">
          {BOTTOM.map((item, i) =>
            item ? (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => cn('flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors', isActive ? 'text-ink' : 'text-ink-subtle')}
                >
                  {({ isActive }) => (
                    <>
                      <span className="relative flex h-8 w-14 items-center justify-center">
                        {isActive ? <motion.span layoutId="dock-pill" transition={pillTransition} className="absolute inset-0 rounded-full bg-primary-soft" /> : null}
                        <motion.span
                          className={cn('relative inline-flex', isActive && 'text-primary-strong')}
                          animate={isActive && !reduced ? { y: [0, -2, 0] } : { y: 0 }}
                          transition={{ duration: 0.25 }}
                        >
                          <PixelIcon name={item.icon} size={18} />
                        </motion.span>
                      </span>
                      <span className={cn(isActive && 'font-semibold')}>{item.label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ) : (
              <li key={`fab-${i}`} className="flex justify-center">
                <motion.button
                  onClick={() => { playSfx('click'); openQuickAdd('expense'); }}
                  aria-label="Tambah transaksi"
                  whileTap={reduced ? undefined : { y: 3 }}
                  transition={{ duration: 0.1 }}
                  className="-mt-5 mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-action-ink shadow-pixel ring-4 ring-bg transition-colors duration-150 hover:bg-primary-hover active:shadow-none"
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
