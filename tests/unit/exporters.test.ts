import { describe, expect, it } from 'vitest';
import { csvCell, transactionsToCsv } from '@/features/settings/exporters';
import { makeCategory, makePeriod, makeTx } from '../fixtures/factories';

describe('csvCell', () => {
  it('escapes quotes, commas and newlines', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"');
    expect(csvCell(null)).toBe('');
  });

  it('neutralizes spreadsheet formula injection', () => {
    expect(csvCell('=HYPERLINK("x")')).toMatch(/^"'=/);
    expect(csvCell('+1+2')).toBe("'+1+2");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
  });

  it('keeps plain integers (including negatives) as numbers', () => {
    expect(csvCell(25000)).toBe('25000');
    expect(csvCell('-5000')).toBe('-5000');
  });
});

describe('transactionsToCsv', () => {
  it('writes a BOM, header, Jakarta time and sorted, non-deleted rows', () => {
    const p = makePeriod();
    const cat = makeCategory({ name: 'Makan' });
    const a = makeTx(p, 'expense', 25_000, { title: 'Kopi', category_id: cat.id, occurred_at: '2026-12-05T02:30:00Z', occurred_on: '2026-12-05' });
    const b = makeTx(p, 'income', 1_000_000, { title: 'Gaji', occurred_at: '2026-12-01T01:00:00Z', occurred_on: '2026-12-01' });
    const gone = makeTx(p, 'expense', 1, { deleted_at: '2026-12-06T00:00:00Z' });
    const csv = transactionsToCsv([a, b, gone], new Map([[cat.id, cat]]));
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.slice(1).split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('Tanggal,Jam,Jenis');
    expect(lines[1]).toContain('Gaji');
    expect(lines[2]).toContain('2026-12-05,09:30');
    expect(lines[2]).toContain('Makan');
    expect(lines[2]).toContain('25000');
  });
});
