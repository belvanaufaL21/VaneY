import { useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { authErrorMessage, useAuthStore } from '@/stores/authStore';
import { allowLocalMode, googleAuthEnabled, isSupabaseConfigured } from '@/lib/supabase';
import { credentialsSchema, registerSchema } from '@/domain/validation';
import { PixelButton, PixelCard, PixelInput, PixelIcon } from '@/components/pixel';
import { Mascot } from '@/components/finance';
import { Logo } from '@/components/layout/Logo';

function AuthLayout({ title, children, mood = 'happy' }: { title: string; children: ReactNode; mood?: 'happy' | 'concerned' }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-4 py-8">
      <div className="grid w-full max-w-4xl items-center gap-8 lg:grid-cols-2">
        <div className="hidden flex-col items-center gap-4 text-center lg:flex">
          <Mascot mood={mood} size={160} />
          <p className="font-pixel text-3xl font-bold">Small coins, big dreams.</p>
          <p className="max-w-xs text-ink-muted">Catat, rencanakan, dan capai target keuanganmu bersama Koin.</p>
        </div>
        <div className="w-full">
          <div className="mb-4 flex items-center justify-between">
            <Logo />
            <span className="lg:hidden"><Mascot mood={mood} size={48} /></span>
          </div>
          <PixelCard>
            <h1 className="mb-4 text-2xl font-bold tracking-tight">{title}</h1>
            {children}
          </PixelCard>
        </div>
      </div>
    </div>
  );
}

function ConfigNotice() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="mb-4 flex gap-2 rounded-xl bg-info-bg p-3 text-sm text-info" role="note">
      <PixelIcon name="info" size={14} className="mt-0.5 shrink-0" />
      <p>
        <strong>Supabase belum dikonfigurasi.</strong> Login cloud & sinkronisasi antar perangkat tidak tersedia. Gunakan
        <strong> Mode Lokal</strong> (data hanya di perangkat ini — khusus pengembangan/uji coba).
      </p>
    </div>
  );
}

function LocalModeForm() {
  const startLocal = useAuthStore((s) => s.startLocal);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  if (!allowLocalMode) return null;
  return (
    <form
      className="mt-6 space-y-3 border-t-2 border-dashed border-border/40 pt-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await startLocal(name.trim());
      }}
    >
      <p className="text-sm font-semibold">Mode Lokal (tanpa akun cloud)</p>
      <PixelInput label="Nama panggilan" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="mis. Rani" />
      <PixelButton type="submit" variant="surface" block loading={busy} icon="lock">Mulai di perangkat ini</PixelButton>
      <p className="text-xs text-ink-muted">Data tidak tersinkron ke perangkat lain dan akan hilang bila data browser dihapus.</p>
    </form>
  );
}

export function LoginPage() {
  const status = useAuthStore((s) => s.status);
  const signIn = useAuthStore((s) => s.signIn);
  const google = useAuthStore((s) => s.signInWithGoogle);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof credentialsSchema>>({ resolver: zodResolver(credentialsSchema) });
  if (status === 'signed_in') return <Navigate to="/" replace />;
  return (
    <AuthLayout title="Masuk">
      <ConfigNotice />
      {isSupabaseConfigured ? (
        <form
          noValidate
          className="space-y-4"
          onSubmit={handleSubmit(async (v) => {
            setError(null);
            try { await signIn(v.email, v.password); } catch (e) { setError(authErrorMessage(e)); }
          })}
        >
          <PixelInput label="Email" type="email" autoComplete="email" inputMode="email" error={errors.email?.message} {...register('email')} />
          <PixelInput label="Kata sandi" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
          {error ? <p role="alert" className="text-sm font-semibold text-danger">{error}</p> : null}
          <PixelButton type="submit" variant="primary" block loading={isSubmitting}>Masuk</PixelButton>
          {googleAuthEnabled ? (
            <PixelButton variant="surface" block onClick={() => google().catch((e) => setError(authErrorMessage(e)))}>Masuk dengan Google</PixelButton>
          ) : null}
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <Link to="/forgot-password" className="font-semibold underline">Lupa kata sandi?</Link>
            <Link to="/register" className="font-semibold underline">Buat akun baru</Link>
          </div>
        </form>
      ) : null}
      <LocalModeForm />
    </AuthLayout>
  );
}

export function RegisterPage() {
  const status = useAuthStore((s) => s.status);
  const signUp = useAuthStore((s) => s.signUp);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema) });
  if (status === 'signed_in') return <Navigate to="/" replace />;
  if (!isSupabaseConfigured) return <Navigate to="/login" replace />;
  return (
    <AuthLayout title="Buat Akun">
      {sent ? (
        <div className="space-y-3">
          <p>Kami telah mengirim email konfirmasi. Buka tautan di email, lalu kembali untuk masuk.</p>
          <Link to="/login" className="font-semibold underline">Kembali ke halaman masuk</Link>
        </div>
      ) : (
        <form
          noValidate
          className="space-y-4"
          onSubmit={handleSubmit(async (v) => {
            setError(null);
            try {
              const r = await signUp(v.email, v.password, v.display_name);
              if (r.needsConfirmation) setSent(true);
            } catch (e) { setError(authErrorMessage(e)); }
          })}
        >
          <PixelInput label="Nama panggilan" autoComplete="nickname" error={errors.display_name?.message} {...register('display_name')} />
          <PixelInput label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <PixelInput label="Kata sandi" type="password" autoComplete="new-password" hint="Minimal 8 karakter" error={errors.password?.message} {...register('password')} />
          <PixelInput label="Ulangi kata sandi" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
          {error ? <p role="alert" className="text-sm font-semibold text-danger">{error}</p> : null}
          <PixelButton type="submit" variant="primary" block loading={isSubmitting}>Daftar</PixelButton>
          <p className="text-sm">Sudah punya akun? <Link to="/login" className="font-semibold underline">Masuk</Link></p>
        </form>
      )}
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const request = useAuthStore((s) => s.requestPasswordReset);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string }>({ resolver: zodResolver(credentialsSchema.pick({ email: true })) });
  if (!isSupabaseConfigured) return <Navigate to="/login" replace />;
  return (
    <AuthLayout title="Lupa Kata Sandi" mood="concerned">
      {done ? (
        <p>Jika email terdaftar, tautan untuk mengatur ulang kata sandi telah dikirim. <Link to="/login" className="font-semibold underline">Kembali</Link></p>
      ) : (
        <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
          setError(null);
          try { await request(v.email); setDone(true); } catch (e) { setError(authErrorMessage(e)); }
        })}>
          <PixelInput label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          {error ? <p role="alert" className="text-sm font-semibold text-danger">{error}</p> : null}
          <PixelButton type="submit" variant="primary" block loading={isSubmitting}>Kirim tautan</PixelButton>
          <Link to="/login" className="text-sm font-semibold underline">Kembali ke halaman masuk</Link>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const update = useAuthStore((s) => s.updatePassword);
  const status = useAuthStore((s) => s.status);
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const schema = z.object({ password: credentialsSchema.shape.password, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Kata sandi tidak sama' });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  return (
    <AuthLayout title="Atur Ulang Kata Sandi">
      {status !== 'signed_in' ? (
        <p className="text-sm text-ink-muted">Membuka sesi pemulihan… Jika halaman ini tidak berubah, buka kembali tautan dari email.</p>
      ) : (
        <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
          setError(null);
          try { await update(v.password); navigate('/', { replace: true }); } catch (e) { setError(authErrorMessage(e)); }
        })}>
          <PixelInput label="Kata sandi baru" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
          <PixelInput label="Ulangi kata sandi" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
          {error ? <p role="alert" className="text-sm font-semibold text-danger">{error}</p> : null}
          <PixelButton type="submit" variant="primary" block loading={isSubmitting}>Simpan kata sandi</PixelButton>
        </form>
      )}
    </AuthLayout>
  );
}
