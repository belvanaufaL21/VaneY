import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** True only when real Supabase credentials are provided at build time. */
export const isSupabaseConfigured = Boolean(url && anonKey && !url.includes('your-project-ref'));

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'vaney-auth' },
    })
  : null;

export const allowLocalMode = !isSupabaseConfigured || import.meta.env.VITE_ALLOW_LOCAL_MODE === 'true';
export const googleAuthEnabled = isSupabaseConfigured && import.meta.env.VITE_ENABLE_GOOGLE_AUTH === 'true';

export const RECEIPT_BUCKET = 'receipts';
