/**
 * Resolves the browser-safe Supabase API key.
 *
 * Supabase now issues publishable keys (`sb_publishable_…`). Legacy projects use the `anon` JWT.
 * Both are safe in a browser bundle; secret keys (`sb_secret_…`) and the legacy `service_role` JWT are not.
 * `VITE_SUPABASE_PUBLISHABLE_KEY` is preferred; `VITE_SUPABASE_ANON_KEY` is kept as a fallback.
 */
export type KeyKind = 'publishable' | 'legacy-anon' | 'forbidden' | 'missing' | 'unknown';

export function classifySupabaseKey(key: string | undefined | null): KeyKind {
  const k = (key ?? '').trim();
  if (!k || k.startsWith('your-')) return 'missing';
  if (k.startsWith('sb_publishable_')) return 'publishable';
  if (k.startsWith('sb_secret_')) return 'forbidden';
  const parts = k.split('.');
  if (parts.length === 3) {
    try {
      const b64 = parts[1]!.replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='))) as { role?: unknown };
      if (payload.role === 'anon') return 'legacy-anon';
      if (payload.role === 'service_role') return 'forbidden';
    } catch {
      return 'unknown';
    }
  }
  return 'unknown';
}

export function resolveBrowserKey(env: { publishable?: string; anon?: string }): { key: string | null; kind: KeyKind } {
  const candidate = env.publishable?.trim() ? env.publishable : env.anon;
  const kind = classifySupabaseKey(candidate);
  // Only keys we positively recognise as public are used. A secret key is never passed to the client.
  if (kind === 'publishable' || kind === 'legacy-anon') return { key: candidate!.trim(), kind };
  return { key: null, kind };
}
