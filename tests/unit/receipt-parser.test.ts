import { parseDate, parseReceiptText, parseTime } from '@/domain/receipts/parser';
import { INDOMARET_RECEIPT, CAFE_RECEIPT, MESSY_RECEIPT, NO_KEYWORD_RECEIPT } from '../fixtures/receipts';

describe('parseReceiptText', () => {
  it('prefers the payable TOTAL over subtotal, cash and change', () => {
    const r = parseReceiptText(INDOMARET_RECEIPT);
    expect(r.total.value).toBe(46_200);
    expect(r.total.confidence).not.toBe('low');
    expect(r.merchant.value).toMatch(/INDOMARET/);
    expect(r.date.value).toBe('2026-12-01');
    expect(r.time.value).toBe('19:42');
    expect(r.tax.value).toBe(4_200);
    expect(r.items.length).toBeGreaterThanOrEqual(2);
  });
  it('handles GRAND TOTAL with PPN and discount', () => {
    const r = parseReceiptText(CAFE_RECEIPT);
    expect(r.total.value).toBe(87_450);
    expect(r.total.confidence).toBe('high');
    expect(r.discount.value).toBe(5_000);
    expect(r.date.value).toBe('2026-11-28');
  });
  it('fixes common OCR digit confusions', () => {
    const r = parseReceiptText(MESSY_RECEIPT);
    expect(r.total.value).toBe(25_000);
  });
  it('falls back to the largest amount with low confidence when no keyword exists', () => {
    const r = parseReceiptText(NO_KEYWORD_RECEIPT);
    expect(r.total.value).toBe(32_000);
    expect(r.total.confidence).toBe('low');
  });
  it('marks missing fields', () => {
    const r = parseReceiptText('hello world');
    expect(r.total.confidence).toBe('missing');
    expect(r.date.confidence).toBe('missing');
  });
});

describe('date/time parsing', () => {
  it.each([
    ['Tgl: 01/12/2026', '2026-12-01'],
    ['01-12-26 10:00', '2026-12-01'],
    ['1 Des 2026', '2026-12-01'],
    ['15 Agustus 2026', '2026-08-15'],
    ['2026-02-28', '2026-02-28'],
  ])('%s → %s', (text, iso) => {
    expect(parseDate(text).value).toBe(iso);
  });
  it('rejects impossible dates', () => {
    expect(parseDate('31/02/2026').value).toBeNull();
  });
  it('reads times', () => {
    expect(parseTime('Jam 09:05:33').value).toBe('09:05');
  });
});
