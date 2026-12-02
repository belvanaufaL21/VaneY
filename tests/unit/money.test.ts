import { formatRupiah, formatRupiahCompact, isValidAmount, parseRupiah, percent } from '@/domain/finance/money';

describe('formatRupiah', () => {
  it('formats Indonesian thousands separators', () => {
    expect(formatRupiah(25000)).toBe('Rp25.000');
    expect(formatRupiah(5_000_000)).toBe('Rp5.000.000');
    expect(formatRupiah(0)).toBe('Rp0');
  });
  it('shows negatives without hiding them', () => {
    expect(formatRupiah(-150_000)).toBe('-Rp150.000');
  });
  it('supports signed and hidden modes', () => {
    expect(formatRupiah(1000, { signed: true })).toBe('+Rp1.000');
    expect(formatRupiah(1000, { hidden: true })).toBe('Rp•••••');
  });
  it('compacts for charts', () => {
    expect(formatRupiahCompact(1_250_000)).toBe('Rp1,3jt');
    expect(formatRupiahCompact(850_000)).toBe('Rp850rb');
    expect(formatRupiahCompact(500)).toBe('Rp500');
  });
});

describe('parseRupiah', () => {
  it.each([
    ['Rp25.000', 25000],
    ['Rp 25.000', 25000],
    ['25.000,00', 25000],
    ['1.250.000', 1250000],
    ['25,000', 25000],
    ['1,250,000.00', 1250000],
    ['15000', 15000],
    ['IDR 7.500', 7500],
    ['12,5', 13],
    ['-Rp5.000', -5000],
    ['(5.000)', -5000],
  ])('%s → %d', (input, expected) => {
    expect(parseRupiah(input)).toBe(expected);
  });
  it('returns null for non-numbers', () => {
    expect(parseRupiah('')).toBeNull();
    expect(parseRupiah('abc')).toBeNull();
    expect(parseRupiah(null)).toBeNull();
  });
});

describe('isValidAmount / percent', () => {
  it('validates integer positive amounts', () => {
    expect(isValidAmount(1)).toBe(true);
    expect(isValidAmount(0)).toBe(false);
    expect(isValidAmount(0, { allowZero: true })).toBe(true);
    expect(isValidAmount(1.5)).toBe(false);
    expect(isValidAmount(-1)).toBe(false);
    expect(isValidAmount(2e12)).toBe(false);
  });
  it('returns null for zero denominators instead of dividing by zero', () => {
    expect(percent(10, 0)).toBeNull();
    expect(percent(700, 1000)).toBe(70);
    expect(percent(1, 3)).toBe(33.3);
  });
});
