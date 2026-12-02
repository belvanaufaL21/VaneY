import type { Rupiah } from '@/types/models';

/** Largest amount accepted for a single value (Rp 1 triliun) — guards against typos and overflow. */
export const MAX_AMOUNT: Rupiah = 1_000_000_000_000;

const idr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

/** Formats an integer Rupiah amount as "Rp25.000" / "-Rp25.000". */
export function formatRupiah(amount: Rupiah, opts: { signed?: boolean; hidden?: boolean } = {}): string {
  if (opts.hidden) return 'Rp•••••';
  const n = Math.round(amount);
  const abs = idr.format(Math.abs(n));
  if (n < 0) return `-Rp${abs}`;
  if (opts.signed && n > 0) return `+Rp${abs}`;
  return `Rp${abs}`;
}

/** Compact form for chart axes: Rp1,2jt / Rp850rb */
export function formatRupiahCompact(amount: Rupiah): string {
  const n = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  const fmt = (v: number) => v.toLocaleString('id-ID', { maximumFractionDigits: 1 });
  if (n >= 1_000_000_000) return `${sign}Rp${fmt(n / 1_000_000_000)}M`;
  if (n >= 1_000_000) return `${sign}Rp${fmt(n / 1_000_000)}jt`;
  if (n >= 1_000) return `${sign}Rp${fmt(n / 1_000)}rb`;
  return `${sign}Rp${n}`;
}

/**
 * Parses user-typed or OCR'd Indonesian money strings into integer Rupiah.
 * Indonesian convention: "." is the thousands separator and "," the decimal separator.
 *   "Rp25.000" → 25000, "25.000,00" → 25000, "1.250.000" → 1250000, "25,000" → 25000 (OCR/English style),
 *   "12,5" → 13 (rounded), "15000" → 15000.
 * Returns null when no number can be read.
 */
export function parseRupiah(input: string | null | undefined): Rupiah | null {
  if (input == null) return null;
  let s = String(input).trim();
  if (!s) return null;
  const negative = /^-|\(.*\)$/.test(s) || /^-\s*rp/i.test(s);
  s = s.replace(/rp\.?|idr/gi, '').replace(/[\s()]/g, '').replace(/^-/, '');
  if (!/\d/.test(s)) return null;
  s = s.replace(/[^\d.,]/g, '');

  let integerPart = s;
  let fraction = '';
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');

  if (lastComma >= 0 && lastDot >= 0) {
    // Both present: the later one is the decimal separator.
    const decIdx = Math.max(lastComma, lastDot);
    integerPart = s.slice(0, decIdx);
    fraction = s.slice(decIdx + 1);
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? ',' : '.';
    const parts = s.split(sep);
    const tail = parts[parts.length - 1] ?? '';
    // A single separator followed by exactly 3 digits is a thousands separator ("25.000", "25,000").
    // Multiple groups are always thousands ("1.250.000"). Otherwise it is a decimal ("12,5", "12.50").
    if (parts.length > 2 || tail.length === 3) {
      integerPart = parts.join('');
    } else {
      integerPart = parts.slice(0, -1).join('');
      fraction = tail;
    }
  }
  integerPart = integerPart.replace(/[.,]/g, '');
  if (!integerPart && !fraction) return null;
  const value = Number(`${integerPart || '0'}.${fraction || '0'}`);
  if (!Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return negative ? -rounded : rounded;
}

export function isValidAmount(n: unknown, { allowZero = false } = {}): n is Rupiah {
  return (
    typeof n === 'number' &&
    Number.isInteger(n) &&
    (allowZero ? n >= 0 : n > 0) &&
    n <= MAX_AMOUNT
  );
}

/** Integer-safe percentage (one decimal). Returns null when the denominator is zero (undefined ratio). */
export function percent(part: Rupiah, whole: Rupiah): number | null {
  if (!whole) return null;
  return Math.round((part / whole) * 1000) / 10;
}

export function sum(values: Rupiah[]): Rupiah {
  let total = 0;
  for (const v of values) total += v;
  return total;
}
