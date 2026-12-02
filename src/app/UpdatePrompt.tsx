import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { PixelButton } from '@/components/pixel';

/** Informational "offline ready" notice auto-hides so it never keeps covering controls on small screens. */
export const OFFLINE_READY_DISMISS_MS = 4000;

/** Shows a banner when a new version is available; the user decides when to reload. */
export function UpdatePrompt() {
  const { needRefresh: [needRefresh, setNeedRefresh], offlineReady: [offlineReady, setOfflineReady], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Check for updates hourly while the app stays open.
      if (reg) setInterval(() => void reg.update(), 60 * 60 * 1000);
    },
  });
  useEffect(() => {
    if (!offlineReady || needRefresh) return;
    const t = setTimeout(() => setOfflineReady(false), OFFLINE_READY_DISMISS_MS);
    return () => clearTimeout(t);
  }, [offlineReady, needRefresh, setOfflineReady]);
  if (!needRefresh && !offlineReady) return null;
  return (
    <div className="fixed inset-x-3 bottom-24 z-[58] mx-auto max-w-md lg:bottom-6 lg:right-6 lg:left-auto" role="status">
      <div className="pixel-box flex flex-wrap items-center gap-3 p-3 pl-5">
        <p className="flex-1 text-sm font-semibold">{needRefresh ? 'Versi baru Vaney tersedia.' : 'Vaney siap digunakan offline.'}</p>
        {needRefresh ? <PixelButton size="sm" variant="primary" onClick={() => void updateServiceWorker(true)}>Perbarui</PixelButton> : null}
        <PixelButton size="sm" variant="secondary" onClick={() => { setNeedRefresh(false); setOfflineReady(false); }}>Nanti</PixelButton>
      </div>
    </div>
  );
}
