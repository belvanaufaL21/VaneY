import { create } from 'zustand';
import { supabase, RECEIPT_BUCKET } from '@/lib/supabase';
import { destroyUserDb, openUserDb } from '@/data/db';
import { ensureUserSeed } from '@/data/repo';
import { startSync, stopSync, syncNow } from '@/data/syncController';
import { uuid } from '@/lib/id';

export interface AppUser {
  id: string;
  email: string | null;
  mode: 'cloud' | 'local';
  displayName: string;
}

type Status = 'loading' | 'signed_out' | 'signed_in';

interface AuthState {
  status: Status;
  user: AppUser | null;
  recovery: boolean;
  init: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ needsConfirmation: boolean }>;
  signInWithGoogle: () => Promise<void>;
  startLocal: (displayName: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const LOCAL_USER_KEY = 'vaney-local-user';

function readLocalUser(): AppUser | null {
  try {
    const raw = localStorage.getItem(LOCAL_USER_KEY);
    return raw ? (JSON.parse(raw) as AppUser) : null;
  } catch {
    return null;
  }
}

/** Maps Supabase auth errors to friendly Bahasa Indonesia messages without leaking details. */
export function authErrorMessage(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/invalid login credentials/i.test(msg)) return 'Email atau kata sandi salah.';
  if (/email not confirmed/i.test(msg)) return 'Email belum dikonfirmasi. Cek kotak masuk emailmu.';
  if (/already registered|already exists/i.test(msg)) return 'Email sudah terdaftar. Silakan masuk.';
  if (/rate limit|too many/i.test(msg)) return 'Terlalu banyak percobaan. Coba lagi beberapa saat.';
  if (/password/i.test(msg) && /weak|short|characters/i.test(msg)) return 'Kata sandi terlalu lemah.';
  if (/fetch|network/i.test(msg)) return 'Tidak dapat terhubung. Periksa koneksi internet.';
  return 'Terjadi kesalahan. Silakan coba lagi.';
}

let bootedFor: string | null = null;

async function bootUser(user: AppUser, onAuthLost: () => void) {
  if (bootedFor === user.id) return;
  bootedFor = user.id;
  const db = openUserDb(user.id);
  if (user.mode === 'cloud' && supabase) {
    startSync(db, supabase, onAuthLost);
    // Pull first on a fresh device so seeding doesn't race existing server data.
    if (navigator.onLine) await syncNow().catch(() => undefined);
  } else {
    startSync(db, null, onAuthLost);
  }
  await ensureUserSeed(user.displayName);
}

export const useAuthStore = create<AuthState>((set, get) => {
  const lost = () => set({ status: 'signed_out', user: null });

  const adoptSession = async (session: { user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } } | null) => {
    if (!session) {
      stopSync();
      bootedFor = null;
      set({ status: 'signed_out', user: null });
      return;
    }
    const u = session.user;
    const user: AppUser = {
      id: u.id,
      email: u.email ?? null,
      mode: 'cloud',
      displayName: (u.user_metadata?.display_name as string) || (u.user_metadata?.full_name as string) || (u.email?.split('@')[0] ?? 'Petualang'),
    };
    await bootUser(user, lost);
    set({ status: 'signed_in', user });
  };

  return {
    status: 'loading',
    user: null,
    recovery: false,

    init: async () => {
      const local = readLocalUser();
      if (local) {
        await bootUser(local, lost);
        set({ status: 'signed_in', user: local });
        return;
      }
      if (!supabase) { set({ status: 'signed_out' }); return; }
      supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') set({ recovery: true });
        if (event === 'SIGNED_OUT') void adoptSession(null);
        else if (session && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'USER_UPDATED')) {
          // Defer: never await Supabase calls inside the auth callback.
          setTimeout(() => void adoptSession(session), 0);
        }
      });
      const { data } = await supabase.auth.getSession();
      if (!data.session) set({ status: 'signed_out' });
    },

    signIn: async (email, password) => {
      if (!supabase) throw new Error('Supabase belum dikonfigurasi');
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await adoptSession(data.session);
    },

    signUp: async (email, password, displayName) => {
      if (!supabase) throw new Error('Supabase belum dikonfigurasi');
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName }, emailRedirectTo: `${window.location.origin}/login` },
      });
      if (error) throw error;
      if (data.session) {
        await adoptSession(data.session);
        return { needsConfirmation: false };
      }
      return { needsConfirmation: true };
    },

    signInWithGoogle: async () => {
      if (!supabase) return;
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/` } });
      if (error) throw error;
    },

    startLocal: async (displayName) => {
      const user: AppUser = { id: uuid(), email: null, mode: 'local', displayName: displayName || 'Petualang' };
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(user));
      await bootUser(user, lost);
      set({ status: 'signed_in', user });
    },

    requestPasswordReset: async (email) => {
      if (!supabase) throw new Error('Supabase belum dikonfigurasi');
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) throw error;
    },

    updatePassword: async (password) => {
      if (!supabase) throw new Error('Supabase belum dikonfigurasi');
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      set({ recovery: false });
    },

    /** Clears this account's local data. Callers must warn about unsynced changes first. */
    signOut: async () => {
      const user = get().user;
      stopSync();
      bootedFor = null;
      if (user) await destroyUserDb(user.id);
      if (user?.mode === 'local') localStorage.removeItem(LOCAL_USER_KEY);
      if (user?.mode === 'cloud' && supabase) await supabase.auth.signOut().catch(() => undefined);
      set({ status: 'signed_out', user: null });
    },

    deleteAccount: async () => {
      const user = get().user;
      if (!user) return;
      if (user.mode === 'cloud' && supabase) {
        // Remove private receipt images first (storage is not cascaded by SQL).
        const { data: files } = await supabase.storage.from(RECEIPT_BUCKET).list(user.id, { limit: 1000 });
        if (files?.length) await supabase.storage.from(RECEIPT_BUCKET).remove(files.map((f) => `${user.id}/${f.name}`));
        const { error } = await supabase.rpc('delete_my_account');
        if (error) throw error;
      }
      await get().signOut();
    },
  };
});
