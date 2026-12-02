import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/authStore';
import { usePrefs, useProfile } from '@/data/hooks';
import { useApplyTheme, useMotionReduced } from '@/hooks/usePreferences';
import { setSfxEnabled } from '@/lib/sfx';
import { AppShell } from '@/components/layout/AppShell';
import { CelebrationLayer, Toasts } from '@/components/layout/Overlays';
import { Mascot } from '@/components/finance';
import { PixelButton, PixelEmptyState } from '@/components/pixel';
import { UpdatePrompt } from './UpdatePrompt';
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage } from '@/features/auth/AuthPages';
import { DashboardPage } from '@/features/dashboard/DashboardPage';

// Route-based code splitting: heavy pages (charts, OCR) load on demand.
const TransactionsPage = lazy(() => import('@/features/transactions/TransactionsPage').then((m) => ({ default: m.TransactionsPage })));
const ScanPage = lazy(() => import('@/features/receipts/ScanPage').then((m) => ({ default: m.ScanPage })));
const BudgetPage = lazy(() => import('@/features/budgets/BudgetPage').then((m) => ({ default: m.BudgetPage })));
const PeriodFormPage = lazy(() => import('@/features/budgets/PeriodFormPage').then((m) => ({ default: m.PeriodFormPage })));
const SavingsPage = lazy(() => import('@/features/savings/SavingsPage').then((m) => ({ default: m.SavingsPage })));
const ReportsPage = lazy(() => import('@/features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const RecapPage = lazy(() => import('@/features/reports/RecapPage').then((m) => ({ default: m.RecapPage })));
const AchievementsPage = lazy(() => import('@/features/achievements/AchievementsPage').then((m) => ({ default: m.AchievementsPage })));
const NotificationsPage = lazy(() => import('@/features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const OnboardingPage = lazy(() => import('@/features/onboarding/OnboardingPage').then((m) => ({ default: m.OnboardingPage })));
const settings = () => import('@/features/settings/SettingsPages');
const SettingsHubPage = lazy(() => settings().then((m) => ({ default: m.SettingsHubPage })));
const ProfileSettingsPage = lazy(() => settings().then((m) => ({ default: m.ProfileSettingsPage })));
const PreferencesPage = lazy(() => settings().then((m) => ({ default: m.PreferencesPage })));
const CategoriesPage = lazy(() => settings().then((m) => ({ default: m.CategoriesPage })));
const MerchantRulesPage = lazy(() => settings().then((m) => ({ default: m.MerchantRulesPage })));
const SyncPage = lazy(() => settings().then((m) => ({ default: m.SyncPage })));
const DataAccountPage = lazy(() => settings().then((m) => ({ default: m.DataAccountPage })));
const InstallPage = lazy(() => settings().then((m) => ({ default: m.InstallPage })));

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, networkMode: 'offlineFirst' } } });

function FullScreenLoader({ label = 'Memuat Vaney…' }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-bg" role="status">
      <Mascot mood="idle" size={72} />
      <p className="font-pixel text-lg">{label}</p>
    </div>
  );
}

function PageFallback() {
  return <div className="flex justify-center py-16" role="status"><Mascot mood="idle" size={48} /></div>;
}

/** Redirects unauthenticated users to /login; first-time users to onboarding. */
function RequireAuth({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const profile = useProfile();
  const location = useLocation();
  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'signed_out') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (profile === undefined) return <FullScreenLoader />;
  if (profile && !profile.onboarding_completed && location.pathname !== '/onboarding' && !location.pathname.startsWith('/periods/new')) {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
}

function Root() {
  useApplyTheme();
  const prefs = usePrefs();
  const reduced = useMotionReduced();
  useEffect(() => { setSfxEnabled(!!prefs?.sound_enabled); }, [prefs?.sound_enabled]);
  useEffect(() => { document.documentElement.dataset.motion = reduced ? 'reduced' : 'full'; }, [reduced]);
  return (
    <>
      <Outlet />
      <Toasts />
      <CelebrationLayer />
      <UpdatePrompt />
    </>
  );
}

function NotFound() {
  return <PixelEmptyState icon="search" title="Halaman tidak ditemukan" body="Mungkin tautannya salah." action={<a href="/"><PixelButton variant="primary">Ke beranda</PixelButton></a>} />;
}

function RouteError() {
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <PixelEmptyState icon="warning" title="Ups, terjadi kesalahan" body="Halaman gagal dimuat. Jika kamu offline, bagian ini mungkin belum tersimpan untuk offline." action={<PixelButton variant="primary" onClick={() => window.location.reload()}>Muat ulang</PixelButton>} />
    </div>
  );
}

const S = (el: ReactNode) => <Suspense fallback={<PageFallback />}>{el}</Suspense>;

const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/onboarding', element: <RequireAuth>{S(<OnboardingPage />)}</RequireAuth> },
      {
        element: <RequireAuth><AppShell /></RequireAuth>,
        children: [
          { path: '/', element: <DashboardPage /> },
          { path: '/transactions', element: S(<TransactionsPage />) },
          { path: '/scan', element: S(<ScanPage />) },
          { path: '/budget', element: S(<BudgetPage />) },
          { path: '/periods/new', element: S(<PeriodFormPage />) },
          { path: '/periods/:id/edit', element: S(<PeriodFormPage />) },
          { path: '/recap/:id', element: S(<RecapPage />) },
          { path: '/savings', element: S(<SavingsPage />) },
          { path: '/reports', element: S(<ReportsPage />) },
          { path: '/achievements', element: S(<AchievementsPage />) },
          { path: '/notifications', element: S(<NotificationsPage />) },
          { path: '/profile', element: S(<SettingsHubPage />) },
          { path: '/settings', element: S(<SettingsHubPage />) },
          { path: '/settings/profile', element: S(<ProfileSettingsPage />) },
          { path: '/settings/preferences', element: S(<PreferencesPage />) },
          { path: '/settings/categories', element: S(<CategoriesPage />) },
          { path: '/settings/rules', element: S(<MerchantRulesPage />) },
          { path: '/settings/sync', element: S(<SyncPage />) },
          { path: '/settings/data', element: S(<DataAccountPage />) },
          { path: '/settings/install', element: S(<InstallPage />) },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export function App() {
  const init = useAuthStore((s) => s.init);
  useEffect(() => { void init(); }, [init]);
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
