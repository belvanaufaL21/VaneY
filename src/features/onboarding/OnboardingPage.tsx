import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { PixelButton, PixelIcon } from '@/components/pixel';
import { Mascot } from '@/components/finance';
import { useProfile } from '@/data/hooks';
import { updateRecord } from '@/data/repo';
import { useAuthStore } from '@/stores/authStore';
import type { MascotMood } from '@/domain/finance/alerts';
import { useMotionReduced } from '@/hooks/usePreferences';

const STEPS: { title: string; body: string; icon: string; mood: MascotMood }[] = [
  { title: 'Atur budget bulananmu', body: 'Tentukan saldo awal, budget pengeluaran, dan target tabungan untuk tiap bulan.', icon: 'target', mood: 'happy' },
  { title: 'Catat transaksi harian', body: 'Tambah manual dalam hitungan detik, atau scan struk belanja dengan kamera.', icon: 'receipt', mood: 'happy' },
  { title: 'Pantau kesehatan keuangan', body: 'Koin akan memberi tanda saat budget mulai menipis — tanpa menghakimi.', icon: 'chart', mood: 'concerned' },
  { title: 'Capai target tabunganmu', body: 'Isi peti harta sedikit demi sedikit dan rayakan setiap pencapaian.', icon: 'chest', mood: 'celebrate' },
];

export function OnboardingPage() {
  const [step, setStep] = useState(0);
  const profile = useProfile();
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const reduced = useMotionReduced();
  const s = STEPS[step]!;

  const finish = async () => {
    if (profile) await updateRecord('profiles', profile.id, { onboarding_completed: true });
    navigate('/periods/new?first=1', { replace: true });
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-bg px-4 py-10">
      <div className="pixel-box w-full max-w-md bg-surface p-6 text-center">
        <p className="mb-2 text-sm text-ink-muted">Halo, {profile?.display_name ?? user?.displayName}! Aku Koin.</p>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={reduced ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? undefined : { opacity: 0, x: -24 }}
            className="flex flex-col items-center gap-3"
          >
            <Mascot mood={s.mood} size={120} />
            <span className="flex items-center gap-2 font-pixel text-sm text-ink-muted"><PixelIcon name={s.icon} size={14} /> Langkah {step + 1} dari {STEPS.length}</span>
            <h1 className="font-pixel text-2xl font-bold">{s.title}</h1>
            <p className="text-ink-muted">{s.body}</p>
          </motion.div>
        </AnimatePresence>
        <div className="my-5 flex justify-center gap-2" aria-hidden>
          {STEPS.map((_, i) => <span key={i} className={i === step ? 'h-2 w-6 bg-coin' : 'h-2 w-2 bg-ink/25'} />)}
        </div>
        <div className="flex justify-between gap-3">
          <PixelButton variant="ghost" onClick={finish}>Lewati</PixelButton>
          {step < STEPS.length - 1 ? (
            <PixelButton variant="gold" icon="arrow-right" onClick={() => setStep(step + 1)}>Lanjut</PixelButton>
          ) : (
            <PixelButton variant="gold" icon="check" onClick={finish}>Mulai atur budget</PixelButton>
          )}
        </div>
      </div>
    </div>
  );
}
