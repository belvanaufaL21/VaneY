import { describe, expect, it } from 'vitest';
import { classifySupabaseKey, resolveBrowserKey } from '@/lib/supabaseKey';

const jwt = (payload: object) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify(payload)).replace(/=+$/, '')}.sig`;

describe('Supabase browser key', () => {
  it('classifies key formats', () => {
    expect(classifySupabaseKey('sb_publishable_abc123')).toBe('publishable');
    expect(classifySupabaseKey('sb_secret_abc123')).toBe('forbidden');
    expect(classifySupabaseKey(jwt({ role: 'anon' }))).toBe('legacy-anon');
    expect(classifySupabaseKey(jwt({ role: 'service_role' }))).toBe('forbidden');
    expect(classifySupabaseKey('')).toBe('missing');
    expect(classifySupabaseKey(undefined)).toBe('missing');
    expect(classifySupabaseKey('your-publishable-key')).toBe('missing');
    expect(classifySupabaseKey('random')).toBe('unknown');
  });

  it('prefers the publishable variable and falls back to the legacy anon variable', () => {
    expect(resolveBrowserKey({ publishable: 'sb_publishable_new', anon: jwt({ role: 'anon' }) })).toEqual({ key: 'sb_publishable_new', kind: 'publishable' });
    expect(resolveBrowserKey({ publishable: '', anon: 'sb_publishable_old_var' }).kind).toBe('publishable');
    expect(resolveBrowserKey({ anon: jwt({ role: 'anon' }) }).kind).toBe('legacy-anon');
  });

  it('never returns a secret or service-role key', () => {
    expect(resolveBrowserKey({ publishable: 'sb_secret_x' })).toEqual({ key: null, kind: 'forbidden' });
    expect(resolveBrowserKey({ anon: jwt({ role: 'service_role' }) })).toEqual({ key: null, kind: 'forbidden' });
    expect(resolveBrowserKey({}).key).toBeNull();
  });
});
