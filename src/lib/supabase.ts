import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { resolveBrowserKey } from './supabaseKey';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const { key, kind } = resolveBrowserKey({
  publishable: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  anon: import.meta.env.VITE_SUPABASE_ANON_KEY,
});

if (kind === 'forbidden') {
  // Never log the key itself.
  console.error('[Vaney] A Supabase SECRET/service-role key was configured for the browser. It is ignored; use the publishable key.');
}

/** True only when a real URL and a browser-safe key (publishable or legacy anon) are provided at build time. */
export const isSupabaseConfigured = Boolean(url && key && !url.includes('your-project-ref'));

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, key!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'vaney-auth' },
    })
  : null;

export const allowLocalMode = !isSupabaseConfigured || import.meta.env.VITE_ALLOW_LOCAL_MODE === 'true';
export const googleAuthEnabled = isSupabaseConfigured && import.meta.env.VITE_ENABLE_GOOGLE_AUTH === 'true';

export const RECEIPT_BUCKET = 'receipts';
