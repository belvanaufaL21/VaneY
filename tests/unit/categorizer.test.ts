import { merchantPattern, suggestCategory } from '@/domain/categories/categorizer';
import { DEFAULT_CATEGORIES } from '@/domain/categories/defaults';
import type { Category, MerchantRule } from '@/types/models';
import { makeCategory } from '../fixtures/factories';

const cats: Category[] = DEFAULT_CATEGORIES.map((d) => makeCategory({ key: d.key, name: d.name, kind: d.kind }));
const id = (key: string) => cats.find((c) => c.key === key)!.id;

describe('suggestCategory', () => {
  it.each([
    ['KFC Sudirman', 'food'],
    ["McDonald's", 'food'],
    ['Grab Car', 'transport'],
    ['GOJEK', 'transport'],
    ['SPBU Pertamina', 'transport'],
    ['INDOMARET', 'daily'],
    ['Alfamart', 'daily'],
    ['Netflix', 'subscription'],
    ['Spotify Premium', 'subscription'],
    ['Apotek K-24', 'health'],
    ['Tokopedia', 'shopping'],
    ['Shopee', 'shopping'],
  ])('%s → %s', (merchant, key) => {
    const s = suggestCategory({ merchant }, cats);
    expect(s.categoryId).toBe(id(key));
    expect(s.confidence).toBe('high');
  });

  it('returns low confidence with no category when unknown', () => {
    const s = suggestCategory({ merchant: 'Zzyx Corp' }, cats);
    expect(s.categoryId).toBeNull();
    expect(s.confidence).toBe('low');
  });

  it('prefers user merchant rules over built-in keywords', () => {
    const rule: MerchantRule = { id: 'r1', user_id: 'u', version: 1, created_at: '', updated_at: '', deleted_at: null, pattern: 'shopee', category_id: id('daily') };
    expect(suggestCategory({ merchant: 'Shopee' }, cats, [rule]).categoryId).toBe(id('daily'));
  });

  it('ignores rules pointing to archived categories', () => {
    const archived = cats.map((c) => (c.key === 'daily' ? { ...c, archived: true } : c));
    const rule: MerchantRule = { id: 'r1', user_id: 'u', version: 1, created_at: '', updated_at: '', deleted_at: null, pattern: 'shopee', category_id: id('daily') };
    expect(suggestCategory({ merchant: 'Shopee' }, archived, [rule]).categoryId).toBe(id('shopping'));
  });

  it('uses receipt text as weaker evidence', () => {
    const s = suggestCategory({ merchant: 'PT ABC', receiptText: 'Struk pembelian\nbensin pertalite 10 L' }, cats);
    expect(s.categoryId).toBe(id('transport'));
    expect(s.confidence).not.toBe('high');
  });

  it('categorizes income separately', () => {
    expect(suggestCategory({ title: 'Gaji Desember' }, cats, [], 'income').categoryId).toBe(id('salary'));
  });
});

describe('merchantPattern', () => {
  it('derives a stable pattern', () => {
    expect(merchantPattern('TOKO Maju Jaya 123')).toBe('maju jaya');
    expect(merchantPattern('PT')).toBeNull();
  });
});
