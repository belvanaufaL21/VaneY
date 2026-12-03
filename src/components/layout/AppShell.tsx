import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { ActionKey, PixelAvatar, PixelIcon } from '@/components/pixel';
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
import { Mascot } from '@/components/finance';

/** Each item owns a pastel: its icon tile fills with it on hover and while active. */
const TONE = {
  lavender: 'bg-lavender', baby: 'bg-baby', pink: 'bg-pink', mint: 'bg-mint', peach: 'bg-peach', butter: 'bg-butter', coral: 'bg-coral',
} as const;
const TONE_HOVER: Record<keyof typeof TONE, string> = {
  lavender: 'group-hover:bg-lavender', baby: 'group-hover:bg-baby', pink: 'group-hover:bg-pink', mint: 'group-hover:bg-mint',
  peach: 'group-hover:bg-peach', butter: 'group-hover:bg-butter', coral: 'group-hover:bg-coral',
};
type NavItem = { to: string; label: string; icon: string; tone: keyof typeof TONE; end?: boolean };
const SIDEBAR_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Menu',
    items: [
      { to: '/', label: 'Dashboard', icon: 'home', tone: 'lavender', end: true },
      { to: '/transactions', label: 'Transaksi', icon: 'list', tone: 'baby' },
      { to: '/budget', label: 'Budget', icon: 'target', tone: 'pink' },
      { to: '/savings', label: 'Tabungan', icon: 'chest', tone: 'mint' },
      { to: '/reports', label: 'Laporan', icon: 'chart', tone: 'peach' },
    ],
  },
  {
    title: 'Lainnya',
    items: [
      { to: '/achievements', label: 'Pencapaian', icon: 'trophy', tone: 'butter' },
      { to: '/settings', label: 'Pengaturan', icon: 'gear', tone: 'coral' },
    ],
  },
];

/** Pixel chevron (▸) drawn on a 3×5 grid. */
function PixelChevron() {
  return (
    <svg width="6" height="10" viewBox="0 0 3 5" shapeRendering="crispEdges" aria-hidden>
      <path d="M0 0h1v1H0zM1 1h1v1H1zM2 2h1v1H2zM1 3h1v1H1zM0 4h1v1H0z" fill="currentColor" />
    </svg>
  );
}

/** Label shown to the right of an icon-rail item on hover/focus (the item keeps its own accessible name). */
function RailTooltip({ label }: { label: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-lg bg-charcoal px-2.5 py-1 text-xs font-medium text-white opacity-0 ring-1 ring-white/10 shadow-card transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
    >
      {label}
    </span>
  );
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-border bg-raised px-1 font-sans text-[10px] font-bold text-ink shadow-key-soft">
      {children}
    </kbd>
  );
}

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
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const user = useAuthStore((s) => s.user);
  const profile = useProfile();
  useAlertWatcher();
  useAchievementWatcher();

  // Global keyboard shortcuts (desktop): N = new transaction, S = scan receipt, [ = collapse/expand sidebar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(target.tagName) || target.isContentEditable) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); openQuickAdd('expense'); }
      if (e.key === 's' || e.key === 'S') { e.preventDefault(); navigate('/scan'); }
      if (e.key === '[' && window.matchMedia('(min-width: 1024px)').matches) { e.preventDefault(); toggleSidebar(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openQuickAdd, navigate, toggleSidebar]);

  const pillTransition = reduced ? { duration: 0 } : PILL_SPRING;

  return (
    <div className={cn('relative isolate min-h-dvh lg:grid lg:transition-[grid-template-columns] lg:duration-200 lg:ease-out', collapsed ? 'lg:grid-cols-[92px_1fr]' : 'lg:grid-cols-[272px_1fr]')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[70] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-action-ink">Lewati ke konten</a>

      {/* Desktop sidebar (Windows): floating white panel; collapses to an icon rail ([ or the toggle). */}
      <aside id="app-sidebar" className="sticky top-0 hidden h-dvh p-3 pr-0 lg:block">
        <div className={cn('relative flex h-full flex-col rounded-3xl border border-border bg-surface shadow-card', collapsed ? 'overflow-visible' : 'overflow-hidden')}>
          <span className="pixel-dots pointer-events-none absolute inset-x-0 top-0 h-28 rounded-t-3xl [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
          <div className={cn('relative flex items-center pb-3 pt-5', collapsed ? 'flex-col gap-3 px-2' : 'justify-between px-5')}>
            <Logo iconOnly={collapsed} />
            <ActionKey
              size="sm"
              tone="neutral"
              icon={collapsed ? 'panel-open' : 'panel-close'}
              label={collapsed ? 'Buka sidebar' : 'Tutup sidebar'}
              shortcut="["
              tooltip={collapsed ? 'right' : 'bottom-end'}
              onClick={toggleSidebar}
            />
          </div>

          <nav aria-label="Navigasi utama" className={cn('relative flex-1 py-2', collapsed ? 'overflow-visible px-2' : 'overflow-y-auto px-3')}>
            {SIDEBAR_SECTIONS.map((section, si) => (
              <div key={section.title} className={cn(si > 0 && 'mt-4')}>
                {collapsed ? (
                  si > 0 ? <span className="mx-auto mb-3 block h-[2px] w-6 bg-border" aria-hidden /> : null
                ) : (
                  <p className="mb-1 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                    <span className="h-1 w-1 bg-primary-strong/60" aria-hidden />
                    {section.title}
                  </p>
                )}
                <ul className="flex flex-col gap-0.5">
                  {section.items.map((item) => (
                    <li key={item.to}>
                      <NavLink to={item.to} end={item.end} className={cn('group relative flex min-h-11 items-center rounded-2xl py-1 text-[15px] font-medium', collapsed ? 'justify-center px-1' : 'px-2')}>
                        {({ isActive }) => (
                          <>
                            {isActive ? <motion.span layoutId="sidebar-pill" transition={pillTransition} className="absolute inset-0 rounded-2xl bg-primary-soft ring-1 ring-primary/50" /> : null}
                            <span className={cn('relative flex items-center gap-3 transition-transform duration-200 ease-out', !collapsed && 'flex-1 group-hover:translate-x-0.5')}>
                              <span
                                className={cn(
                                  'pixel-corners-sm flex h-9 w-9 shrink-0 items-center justify-center transition-[background-color,transform] duration-200 ease-spring',
                                  isActive ? cn('on-pastel', TONE[item.tone]) : cn('text-ink-subtle group-hover:-rotate-6 group-hover:text-charcoal', TONE_HOVER[item.tone]),
                                )}
                              >
                                <PixelIcon name={item.icon} size={16} />
                              </span>
                              <span className={cn(collapsed ? 'sr-only' : 'transition-colors', !collapsed && (isActive ? 'font-semibold text-ink' : 'text-ink-muted group-hover:text-ink'))}>{item.label}</span>
                              {isActive && !collapsed ? (
                                <motion.span
                                  className="ml-auto mr-1.5 text-primary-strong"
                                  initial={reduced ? false : { opacity: 0, x: -4 }}
                                  animate={reduced ? undefined : { opacity: 1, x: [0, 2, 0] }}
                                  transition={reduced ? { duration: 0 } : { opacity: { duration: 0.15 }, x: { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } }}
                                >
                                  <PixelChevron />
                                </motion.span>
                              ) : null}
                            </span>
                            {collapsed ? <RailTooltip label={item.label} /> : null}
                          </>
                        )}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          {collapsed ? (
            <div className="relative flex flex-col items-center gap-3 p-3">
              <ActionKey icon="plus" label="Tambah transaksi" shortcut="N" tooltip="right" onClick={() => openQuickAdd('expense')} />
              <NavLink to="/settings/profile" aria-label="Profil & akun" className="group relative rounded-2xl p-1 transition-colors hover:bg-surface-2">
                <PixelAvatar name={profile?.display_name ?? user?.displayName ?? '?'} size={34} />
                <RailTooltip label="Profil & akun" />
              </NavLink>
            </div>
          ) : (
            <div className="relative space-y-2.5 p-3">
              <div className="relative overflow-hidden rounded-2xl border border-primary/40 bg-primary-soft p-3">
                <span className="pixel-dots pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_70%)]" aria-hidden />
                <div className="relative flex items-center gap-2.5">
                  <Mascot mood="happy" size={34} bubble={false} />
                  <p className="min-w-0 flex-1 font-pixel text-sm leading-tight text-primary-strong">Ada jajan baru?<br />Catat yuk!</p>
                  <ActionKey icon="plus" label="Tambah transaksi" shortcut="N" tooltip="left" onClick={() => openQuickAdd('expense')} />
                </div>
                <p className="relative mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink">
                  <Kbd>N</Kbd> tambah <span className="mx-0.5 h-1 w-1 bg-ink/30" aria-hidden /> <Kbd>S</Kbd> scan <span className="mx-0.5 h-1 w-1 bg-ink/30" aria-hidden /> <Kbd>[</Kbd> sidebar
                </p>
              </div>
              <NavLink to="/settings/profile" className="group flex items-center gap-2.5 rounded-2xl p-1.5 pr-3 transition-colors hover:bg-surface-2">
                <PixelAvatar name={profile?.display_name ?? user?.displayName ?? '?'} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{profile?.display_name ?? user?.displayName}</span>
                  <span className="block truncate text-xs text-ink-muted">Profil & akun</span>
                </span>
                <span className="text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink">
                  <PixelChevron />
                </span>
              </NavLink>
            </div>
          )}
        </div>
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
