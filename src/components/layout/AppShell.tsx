import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { PixelIcon, PixelAvatar } from '@/components/pixel';
import { useUiStore } from '@/stores/uiStore';
import { useAuthStore } from '@/stores/authStore';
import { useNotifications, useProfile } from '@/data/hooks';
import { useMotionReduced, useOnline } from '@/hooks/usePreferences';
import { cn } from '@/lib/cn';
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

function NotificationBell() {
  const notifs = useNotifications();
  const unread = notifs?.filter((n) => !n.read_at).length ?? 0;
  return (
    <NavLink to="/notifications" className="relative inline-flex h-11 w-11 items-center justify-center hover:bg-surface-2" aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}>
      <PixelIcon name="bell" size={18} />
      {unread ? <span className="absolute right-1.5 top-1.5 min-w-[18px] bg-alert px-1 text-center text-[10px] font-bold text-forest">{unread > 9 ? '9+' : unread}</span> : null}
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

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[70] focus:bg-coin focus:p-2 focus:text-forest">Lewati ke konten</a>

      {/* Desktop sidebar (Windows) */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-1 border-r-[3px] border-border bg-forest p-4 text-cream lg:flex">
        <Logo className="mb-4" />
        <nav aria-label="Navigasi utama" className="flex flex-1 flex-col gap-1">
          {SIDEBAR.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn('flex min-h-11 items-center gap-3 px-3 font-semibold transition-colors', isActive ? 'pixel-box-thin bg-coin text-forest [--pb:rgb(244_209_122)]' : 'text-cream/85 hover:bg-moss')
              }
            >
              <PixelIcon name={item.icon} size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <button onClick={() => openQuickAdd('expense')} className="pixel-box mb-2 flex min-h-12 items-center justify-center gap-2 bg-coin font-bold text-forest [--pb:rgb(24_40_32)] [--ps:rgb(6_12_9)] active:translate-y-[3px]" title="Tambah transaksi (N)">
          <PixelIcon name="plus" size={16} /> Tambah Transaksi
        </button>
        <NavLink to="/settings/profile" className="flex items-center gap-2 px-1 py-2 text-sm hover:bg-moss">
          <PixelAvatar name={profile?.display_name ?? user?.displayName ?? '?'} size={32} />
          <span className="min-w-0 truncate">{profile?.display_name ?? user?.displayName}</span>
        </NavLink>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="safe-top sticky top-0 z-30 border-b-[3px] border-border bg-bg/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-1.5 lg:px-6">
            <Logo className="lg:hidden" compact />
            <PeriodSwitcher />
            <div className="ml-auto flex items-center">
              <SyncIndicator compact />
              <NotificationBell />
            </div>
          </div>
          {!online ? (
            <p className="bg-coin px-3 py-1 text-center text-xs font-semibold text-forest" role="status">
              Kamu sedang offline. Transaksi tetap tersimpan di perangkat dan akan disinkronkan nanti.
            </p>
          ) : null}
        </header>

        <motion.main
          id="main"
          key={shake}
          animate={shake && !reduced ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
          transition={{ duration: 0.35 }}
          className="mx-auto w-full max-w-6xl flex-1 px-3 pb-28 pt-4 lg:px-6 lg:pb-10"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </motion.main>
      </div>

      {/* Mobile bottom navigation (Android) */}
      <nav aria-label="Navigasi utama" className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-border bg-surface lg:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-5 items-end">
          {BOTTOM.map((item, i) =>
            item ? (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => cn('flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold', isActive ? 'text-ink' : 'text-ink-muted')}
                >
                  {({ isActive }) => (
                    <>
                      <span className={cn('flex h-7 w-10 items-center justify-center', isActive && 'bg-coin text-forest')}>
                        <PixelIcon name={item.icon} size={18} />
                      </span>
                      {item.label}
                    </>
                  )}
                </NavLink>
              </li>
            ) : (
              <li key={`fab-${i}`} className="flex justify-center">
                <button
                  onClick={() => openQuickAdd('expense')}
                  aria-label="Tambah transaksi"
                  className="pixel-box -mt-6 mb-1 flex h-14 w-14 items-center justify-center bg-coin text-forest [--pb:rgb(24_40_32)] active:translate-y-[3px]"
                >
                  <PixelIcon name="plus" size={22} />
                </button>
              </li>
            ),
          )}
        </ul>
      </nav>

      <QuickAddModal />
    </div>
  );
}
