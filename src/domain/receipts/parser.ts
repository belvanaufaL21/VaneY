import type { ISODate } from '@/types/models';
import { parseRupiah, MAX_AMOUNT } from '../finance/money';

/**
 * Rule-based parser for Indonesian receipts (struk). Works on raw OCR text and never
 * guesses silently: every field carries a confidence level so the review form can flag
 * uncertain values. Results are always shown to the user before anything is saved.
 */
export type FieldConfidence = 'high' | 'medium' | 'low' | 'missing';

export interface ParsedField<T> {
  value: T | null;
  confidence: FieldConfidence;
  source?: string; // the line the value came from (for user verification)
}

export interface ReceiptItem {
  name: string;
  amount: number;
}

export interface ParsedReceipt {
  merchant: ParsedField<string>;
  date: ParsedField<ISODate>;
  time: ParsedField<string>;
  total: ParsedField<number>;
  tax: ParsedField<number>;
  discount: ParsedField<number>;
  items: ReceiptItem[];
}

// Ordered by priority: the first matching keyword family wins for the payable total.
const TOTAL_KEYWORDS: { re: RegExp; confidence: FieldConfidence }[] = [
  { re: /\b(grand\s*total|total\s*bayar|total\s*belanja|total\s*pembayaran|jumlah\s*bayar|total\s*tagihan|total\s*harga)\b/i, confidence: 'high' },
  { re: /\b(total|jumlah|jml|amount\s*due|ttl)\b/i, confidence: 'medium' },
];

/** Lines that contain amounts which must never be taken as the payable total. */
const NON_TOTAL = /\b(sub\s*-?\s*total|subtotal|tunai|cash|kembali(an)?|change|diskon|discount|potongan|hemat|ppn|pajak|tax|dpp|service|kartu|debit|credit|kredit|qris|ovo|gopay|dana|shopeepay|item|qty|poin|point|saldo|voucher|bayar\s*:?\s*$)\b/i;

const TAX_RE = /\b(ppn|pajak|tax|pb1)\b/i;
const DISCOUNT_RE = /\b(diskon|discount|potongan|hemat|promo)\b/i;

const AMOUNT_RE = /-?\(?\s*(?:rp\.?\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?\)?|-?(?:rp\.?\s*)?\d{3,9}(?:[.,]\d{1,2})?/gi;

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2, peb: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, agustus: 8, aug: 8, august: 8, ags: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oct: 10, oktober: 10, october: 10,
  nov: 11, nopember: 11, november: 11,
  des: 12, dec: 12, desember: 12, december: 12,
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Normalizes common OCR confusions inside numeric tokens (O→0, l/I→1, S→5). */
export function normalizeOcrLine(line: string): string {
  return line
    .replace(/(?<=\d)[oO](?=\d|\b)/g, '0')
    .replace(/(?<=\d[.,]?)[oO]{2,3}\b/g, (m) => '0'.repeat(m.length))
    .replace(/(?<=\d)[lI](?=\d)/g, '1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractAmounts(line: string): number[] {
  const out: number[] = [];
  const matches = line.match(AMOUNT_RE) ?? [];
  for (const m of matches) {
    // Skip things that look like dates/times/phone numbers.
    if (/^\d{1,2}[.:]\d{2}$/.test(m.trim())) continue;
    // Sign is dropped: receipts print discounts as "-5.000"; the label decides meaning.
    const v = Math.abs(parseRupiah(m) ?? 0);
    if (v > 0 && v <= MAX_AMOUNT) out.push(v);
  }
  return out;
}

function validDate(y: number, m: number, d: number): ISODate | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null; // e.g. 31/02
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function parseDate(text: string): ParsedField<ISODate> {
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    // ISO: 2026-12-01
    let m = line.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    if (m) {
      const v = validDate(+m[1]!, +m[2]!, +m[3]!);
      if (v) return { value: v, confidence: 'high', source: line.trim() };
    }
    // Indonesian numeric: 01/12/2026, 01-12-26, 1.12.2026 (day first)
    m = line.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
    if (m) {
      const v = validDate(+m[3]!, +m[2]!, +m[1]!);
      if (v) return { value: v, confidence: m[3]!.length === 4 ? 'high' : 'medium', source: line.trim() };
    }
    // Textual: 1 Des 2026, 01-Dec-2026
    m = line.match(/\b(\d{1,2})[\s\-/.]*([a-zA-Z]{3,9})[\s\-/.,]*(\d{2,4})\b/);
    if (m) {
      const month = MONTHS[m[2]!.toLowerCase()];
      if (month) {
        const v = validDate(+m[3]!, month, +m[1]!);
        if (v) return { value: v, confidence: 'high', source: line.trim() };
      }
    }
  }
  return { value: null, confidence: 'missing' };
}

export function parseTime(text: string): ParsedField<string> {
  const m = text.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)(?:[:.]([0-5]\d))?\b(?!\s*[.,]?\d{3})/);
  if (!m) return { value: null, confidence: 'missing' };
  // Avoid confusing "12.500" money with time: require ':' or explicit seconds for '.' separators.
  const usesColon = m[0].includes(':');
  return { value: `${pad(+m[1]!)}:${m[2]}`, confidence: usesColon ? 'high' : 'low', source: m[0] };
}

const MERCHANT_SKIP = /^(struk|receipt|nota|invoice|faktur|kasir|cashier|npwp|telp|tel|phone|jl\.?|jalan|alamat|no\.?|www\.|http|selamat|terima\s*kasih|thank)/i;

export function parseMerchant(lines: string[]): ParsedField<string> {
  for (const raw of lines.slice(0, 6)) {
    const line = raw.trim();
    if (line.length < 3) continue;
    if (MERCHANT_SKIP.test(line)) continue;
    const letters = line.replace(/[^a-zA-Z]/g, '');
    if (letters.length < 3) continue;
    if (/\d{4,}/.test(line)) continue; // phone numbers, NPWP, dates
    const cleaned = line.replace(/[^\p{L}\p{N}&'.\- ]/gu, '').replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    const ratio = letters.length / line.replace(/\s/g, '').length;
    return { value: cleaned.slice(0, 60), confidence: ratio > 0.8 ? 'medium' : 'low', source: line };
  }
  return { value: null, confidence: 'missing' };
}

export function parseTotal(lines: string[]): ParsedField<number> {
  for (const { re, confidence } of TOTAL_KEYWORDS) {
    // Search from the bottom: the final payable total usually appears after subtotals.
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i]!;
      if (!re.test(line)) continue;
      if (/sub\s*-?\s*total/i.test(line)) continue;
      if (confidence === 'medium' && NON_TOTAL.test(line.replace(re, ''))) continue;
      let amounts = extractAmounts(line);
      // Amount may be on the next line ("TOTAL\nRp 25.000").
      if (!amounts.length && lines[i + 1]) amounts = extractAmounts(lines[i + 1]!);
      if (amounts.length) return { value: amounts[amounts.length - 1]!, confidence, source: line.trim() };
    }
  }
  // Fallback: largest amount not on a cash/change/subtotal/tax line — low confidence.
  let best: { v: number; line: string } | null = null;
  for (const line of lines) {
    if (NON_TOTAL.test(line)) continue;
    for (const v of extractAmounts(line)) if (!best || v > best.v) best = { v, line };
  }
  return best ? { value: best.v, confidence: 'low', source: best.line.trim() } : { value: null, confidence: 'missing' };
}

function parseLabeledAmount(lines: string[], re: RegExp): ParsedField<number> {
  for (const line of lines) {
    if (!re.test(line)) continue;
    const amounts = extractAmounts(line);
    if (amounts.length) return { value: amounts[amounts.length - 1]!, confidence: 'medium', source: line.trim() };
  }
  return { value: null, confidence: 'missing' };
}

export function parseItems(lines: string[], totalSource?: string): ReceiptItem[] {
  const items: ReceiptItem[] = [];
  const endIdx = totalSource ? lines.findIndex((l) => l.trim() === totalSource) : -1;
  const scope = endIdx > 0 ? lines.slice(0, endIdx) : lines;
  for (const line of scope) {
    if (NON_TOTAL.test(line) || /\b(total|jumlah)\b/i.test(line)) continue;
    const amounts = extractAmounts(line);
    if (!amounts.length) continue;
    const name = line
      .replace(AMOUNT_RE, '')
      .replace(/\b\d+\s*[xX@]\s*/g, '')
      .replace(/[^\p{L}\p{N}&'.\- ]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const letters = name.replace(/[^a-zA-Z]/g, '');
    if (letters.length < 3 || /\d{1,2}[/-]\d{1,2}/.test(line)) continue;
    items.push({ name: name.slice(0, 50), amount: amounts[amounts.length - 1]! });
  }
  return items.slice(0, 30);
}

export function parseReceiptText(text: string): ParsedReceipt {
  const lines = text
    .split(/\r?\n/)
    .map(normalizeOcrLine)
    .filter((l) => l.length > 0);
  const total = parseTotal(lines);
  const items = parseItems(lines, total.source);
  return {
    merchant: parseMerchant(lines),
    date: parseDate(lines.join('\n')),
    time: parseTime(lines.join('\n')),
    total,
    tax: parseLabeledAmount(lines, TAX_RE),
    discount: parseLabeledAmount(lines, DISCOUNT_RE),
    items,
  };
}
