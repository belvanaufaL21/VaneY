import {
  addDays, daysInMonth, elapsedDaysInPeriod, formatDateId, isLeapYear, jakartaToUtcIso, nextMonth, prevMonth,
  jakartaGreeting, remainingDaysInPeriod, toJakartaDate, weekStart,
} from '@/domain/finance/dates';

describe('Asia/Jakarta date handling', () => {
  it('maps UTC instants to the Jakarta calendar date across midnight', () => {
    // 2026-11-30 17:30 UTC = 2026-12-01 00:30 WIB
    expect(toJakartaDate('2026-11-30T17:30:00Z')).toBe('2026-12-01');
    expect(toJakartaDate('2026-11-30T16:59:59Z')).toBe('2026-11-30');
  });
  it('round-trips wall-clock time', () => {
    const iso = jakartaToUtcIso('2026-12-01', '00:30');
    expect(iso).toBe('2026-11-30T17:30:00.000Z');
    expect(toJakartaDate(iso)).toBe('2026-12-01');
  });
  it('handles month lengths and leap years', () => {
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
  });
  it('computes month transitions', () => {
    expect(nextMonth(2026, 12)).toEqual({ year: 2027, month: 1 });
    expect(prevMonth(2027, 1)).toEqual({ year: 2026, month: 12 });
  });
  it('counts remaining days including today', () => {
    expect(remainingDaysInPeriod(2026, 12, '2026-12-01')).toBe(31);
    expect(remainingDaysInPeriod(2026, 12, '2026-12-31')).toBe(1);
    expect(remainingDaysInPeriod(2026, 12, '2027-01-01')).toBe(0);
    expect(remainingDaysInPeriod(2026, 12, '2026-11-15')).toBe(31);
    expect(elapsedDaysInPeriod(2026, 12, '2026-12-10')).toBe(9);
    expect(remainingDaysInPeriod(2028, 2, '2028-02-29')).toBe(1);
  });
  it('formats dates in Bahasa Indonesia', () => {
    expect(formatDateId('2026-12-01', { withWeekday: true })).toBe('Selasa, 1 Desember 2026');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(weekStart('2026-12-06')).toBe('2026-11-30'); // Sunday → previous Monday
  });
});

describe('jakartaGreeting', () => {
  it.each([
    ['2026-12-01T21:00:00Z', 'Selamat pagi'], // 04:00 WIB
    ['2026-12-02T03:59:00Z', 'Selamat pagi'], // 10:59 WIB
    ['2026-12-02T04:00:00Z', 'Selamat siang'], // 11:00 WIB
    ['2026-12-02T08:00:00Z', 'Selamat sore'], // 15:00 WIB
    ['2026-12-02T11:00:00Z', 'Selamat malam'], // 18:00 WIB
    ['2026-12-02T20:30:00Z', 'Selamat malam'], // 03:30 WIB
  ])('%s -> %s', (iso, expected) => {
    expect(jakartaGreeting(iso)).toBe(expected);
  });
});
