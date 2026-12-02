import type { Category, MerchantRule } from '@/types/models';

/**
 * Lightweight, offline, rule-based categorizer. No external AI.
 * Priority: user merchant rules (learned corrections) > built-in keyword rules.
 * Results are suggestions; low confidence means the UI asks the user to pick.
 */
export type CategorizeConfidence = 'high' | 'medium' | 'low';

export interface CategorySuggestion {
  categoryId: string | null;
  confidence: CategorizeConfidence;
  reason: string;
}

/** Built-in keyword → default category key. Order matters within ties: more specific first. */
export const KEYWORD_RULES: { key: string; words: string[] }[] = [
  { key: 'subscription', words: ['netflix', 'spotify', 'youtube premium', 'disney', 'vidio', 'icloud', 'google one', 'canva', 'chatgpt', 'apple.com', 'langganan', 'subscription', 'prime video', 'viu', 'wetv'] },
  { key: 'transport', words: ['grab', 'gojek', 'gocar', 'goride', 'maxim', 'indrive', 'pertamina', 'shell', 'bp akr', 'vivo energy', 'spbu', 'bensin', 'pertalite', 'pertamax', 'solar', 'parkir', 'parking', 'tol', 'e-toll', 'krl', 'mrt', 'lrt', 'transjakarta', 'kai', 'kereta', 'taxi', 'taksi', 'bluebird', 'fuel', 'damri'] },
  { key: 'food', words: ['kfc', "mcdonald", 'mcd', 'burger king', 'pizza', 'starbucks', 'kopi', 'coffee', 'cafe', 'kafe', 'resto', 'restaurant', 'restoran', 'warung', 'warteg', 'bakso', 'mie', 'nasi', 'ayam', 'sate', 'padang', 'bakery', 'roti', 'chatime', 'janji jiwa', 'kenangan', 'hokben', 'solaria', 'richeese', 'gofood', 'grabfood', 'shopeefood', 'es teh', 'boba', 'dimsum', 'seafood', 'minuman', 'makan'] },
  { key: 'daily', words: ['indomaret', 'alfamart', 'alfamidi', 'lawson', 'familymart', 'circle k', 'superindo', 'hypermart', 'transmart', 'carrefour', 'lotte mart', 'giant', 'hero', 'ranch market', 'supermarket', 'minimarket', 'pasar', 'sayur', 'galon', 'gas lpg', 'sembako', 'grocery'] },
  { key: 'health', words: ['apotek', 'apotik', 'pharmacy', 'kimia farma', 'guardian', 'century', 'k-24', 'k24', 'klinik', 'clinic', 'rumah sakit', 'rs ', 'hospital', 'dokter', 'halodoc', 'obat', 'bpjs kesehatan', 'lab'] },
  { key: 'shopping', words: ['tokopedia', 'shopee', 'lazada', 'blibli', 'bukalapak', 'tiktok shop', 'zalora', 'uniqlo', 'h&m', 'zara', 'matahari', 'ace hardware', 'informa', 'ikea', 'erafone', 'ibox', 'mall'] },
  { key: 'bills', words: ['pln', 'listrik', 'token', 'pdam', 'air ', 'indihome', 'biznet', 'first media', 'myrepublic', 'telkomsel', 'xl', 'indosat', 'im3', 'tri ', 'smartfren', 'pulsa', 'paket data', 'internet', 'wifi', 'tagihan', 'iuran', 'bpjs'] },
  { key: 'housing', words: ['kos', 'kost', 'sewa', 'kontrakan', 'apartemen', 'rent', 'ipl', 'maintenance fee'] },
  { key: 'education', words: ['gramedia', 'buku', 'book', 'kursus', 'course', 'udemy', 'coursera', 'sekolah', 'kampus', 'ukt', 'spp', 'les ', 'ruangguru', 'zenius', 'skill'] },
  { key: 'entertainment', words: ['cgv', 'xxi', 'cinepolis', 'bioskop', 'cinema', 'steam', 'playstation', 'nintendo', 'game', 'karaoke', 'konser', 'tiket', 'timezone', 'wisata', 'rekreasi'] },
  { key: 'selfcare', words: ['salon', 'barber', 'barbershop', 'spa', 'skincare', 'sociolla', 'watsons', 'kosmetik', 'gym', 'fitness', 'laundry'] },
  { key: 'gift', words: ['donasi', 'sedekah', 'zakat', 'infaq', 'kitabisa', 'hadiah', 'kado', 'gift', 'sumbangan'] },
  { key: 'family', words: ['keluarga', 'orang tua', 'ortu', 'anak', 'susu bayi', 'popok', 'arisan'] },
  // income
  { key: 'salary', words: ['gaji', 'salary', 'payroll'] },
  { key: 'freelance', words: ['freelance', 'proyek', 'project', 'fee', 'honor', 'upwork', 'fiverr', 'sribulancer'] },
  { key: 'bonus', words: ['bonus', 'thr', 'insentif', 'komisi'] },
  { key: 'allowance', words: ['tunjangan', 'uang saku', 'allowance'] },
];

export function normalizeText(s: string): string {
  return ` ${s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}&.\- ]/gu, ' ').replace(/\s+/g, ' ').trim()} `;
}

export function suggestCategory(
  input: { merchant?: string | null; title?: string | null; receiptText?: string | null },
  categories: Category[],
  rules: MerchantRule[] = [],
  kind: 'expense' | 'income' = 'expense',
): CategorySuggestion {
  const usable = categories.filter((c) => !c.deleted_at && !c.archived && c.kind === kind);
  const primary = normalizeText([input.merchant, input.title].filter(Boolean).join(' '));
  const secondary = input.receiptText ? normalizeText(input.receiptText.slice(0, 2000)) : '';

  // 1) Learned user rules (longest pattern wins → most specific).
  const userRules = rules
    .filter((r) => !r.deleted_at && usable.some((c) => c.id === r.category_id))
    .sort((a, b) => b.pattern.length - a.pattern.length);
  for (const r of userRules) {
    const p = normalizeText(r.pattern).trim();
    if (p && primary.includes(p)) return { categoryId: r.category_id, confidence: 'high', reason: `Aturan merchant: "${r.pattern}"` };
  }
  for (const r of userRules) {
    const p = normalizeText(r.pattern).trim();
    if (p && secondary.includes(p)) return { categoryId: r.category_id, confidence: 'medium', reason: `Aturan merchant: "${r.pattern}"` };
  }

  // 2) Built-in keywords scored over merchant/title (strong) and receipt body (weak).
  const byKey = new Map(usable.filter((c) => c.key).map((c) => [c.key!, c]));
  let best: { key: string; score: number; word: string } | null = null;
  for (const rule of KEYWORD_RULES) {
    if (!byKey.has(rule.key)) continue;
    let score = 0;
    let hit = '';
    for (const w of rule.words) {
      const needle = w.endsWith(' ') ? ` ${w}` : ` ${w}`;
      if (primary.includes(needle) || primary.includes(` ${w.trim()} `)) { score += 3; hit ||= w; }
      else if (secondary && (secondary.includes(needle) || secondary.includes(` ${w.trim()} `))) { score += 1; hit ||= w; }
    }
    if (score > 0 && (!best || score > best.score)) best = { key: rule.key, score, word: hit.trim() };
  }
  if (best) {
    const cat = byKey.get(best.key)!;
    const confidence: CategorizeConfidence = best.score >= 3 ? 'high' : best.score >= 2 ? 'medium' : 'low';
    return { categoryId: cat.id, confidence, reason: `Kata kunci "${best.word}"` };
  }
  return { categoryId: null, confidence: 'low', reason: 'Tidak ada kecocokan — pilih kategori' };
}

/** Derives a reusable merchant pattern from a merchant/title (used when remembering a correction). */
export function merchantPattern(merchant: string): string | null {
  const words = normalizeText(merchant)
    .trim()
    .split(' ')
    .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !['toko', 'pt', 'cv', 'tbk', 'the', 'store'].includes(w));
  if (!words.length) return null;
  return words.slice(0, 2).join(' ');
}
