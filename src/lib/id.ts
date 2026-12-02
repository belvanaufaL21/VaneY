/** RFC 4122 v4 UUID (crypto-random). Client-generated IDs make offline creation idempotent. */
export function uuid(): string {
  const c: Crypto = globalThis.crypto;
  if (typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Deterministic UUID derived from (userId, key) via SHA-256. Used for default categories and the
 * per-user singleton rows so two devices seeding offline produce the SAME ids (no duplicates on sync).
 */
export async function deterministicUuid(userId: string, key: string): Promise<string> {
  const data = new TextEncoder().encode(`vaney:${userId}:${key}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  digest[6] = (digest[6]! & 0x0f) | 0x80; // version 8 (custom)
  digest[8] = (digest[8]! & 0x3f) | 0x80;
  const h = [...digest.slice(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
