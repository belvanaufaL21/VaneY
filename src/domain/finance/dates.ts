import type { ISODate } from '@/types/models';

/**
 * Asia/Jakarta (WIB) is a fixed UTC+7 offset with no daylight saving, so calendar math can
 * be done exactly by shifting UTC milliseconds. All grouping uses the Jakarta calendar date.
 */
export const APP_TIMEZONE = 'Asia/Jakarta';
const OFFSET_MS = 7 * 60 * 60 * 1000;

export const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
] as const;

export const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

/** Jakarta calendar date (YYYY-MM-DD) for a moment in time. */
export function toJakartaDate(d: Date | string | number): ISODate {
  const t = new Date(d).getTime() + OFFSET_MS;
  const j = new Date(t);
  return `${j.getUTCFullYear()}-${pad(j.getUTCMonth() + 1)}-${pad(j.getUTCDate())}`;
}

/** Jakarta wall-clock parts for display/forms. */
export function jakartaParts(d: Date | string | number) {
  const j = new Date(new Date(d).getTime() + OFFSET_MS);
  return {
    year: j.getUTCFullYear(),
    month: j.getUTCMonth() + 1,
    day: j.getUTCDate(),
    hour: j.getUTCHours(),
    minute: j.getUTCMinutes(),
    weekday: j.getUTCDay(),
  };
}

/** Converts a Jakarta wall-clock date + time ("2026-12-01", "21:30") to a UTC ISO timestamp. */
export function jakartaToUtcIso(date: ISODate, time = '12:00'): string {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const utc = Date.UTC(y!, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0) - OFFSET_MS;
  return new Date(utc).toISOString();
}

export function jakartaTimeString(d: Date | string): string {
  const p = jakartaParts(d);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function periodLabel(year: number, month: number): string {
  return `${MONTH_NAMES_ID[month - 1]} ${year}`;
}

export function periodBounds(year: number, month: number): { start: ISODate; end: ISODate } {
  return { start: `${year}-${pad(month)}-01`, end: `${year}-${pad(month)}-${pad(daysInMonth(year, month))}` };
}

export function nextMonth(year: number, month: number): { year: number; month: number } {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}

export function prevMonth(year: number, month: number): { year: number; month: number } {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export function isDateInPeriod(date: ISODate, year: number, month: number): boolean {
  const { start, end } = periodBounds(year, month);
  return date >= start && date <= end;
}

/**
 * Days remaining in the period including today, as seen from `today` (Jakarta date).
 * - Before the period starts: the full month length.
 * - After it ends: 0.
 */
export function remainingDaysInPeriod(year: number, month: number, today: ISODate): number {
  const { start, end } = periodBounds(year, month);
  const total = daysInMonth(year, month);
  if (today < start) return total;
  if (today > end) return 0;
  const day = Number(today.slice(8, 10));
  return total - day + 1;
}

/** Days elapsed in the period including today (0 before start, full length after end). */
export function elapsedDaysInPeriod(year: number, month: number, today: ISODate): number {
  return daysInMonth(year, month) - remainingDaysInPeriod(year, month, today);
}

export function formatDateId(date: ISODate, opts: { withWeekday?: boolean; short?: boolean } = {}): string {
  const [y, m, d] = date.split('-').map(Number);
  const wd = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()];
  const monthName = opts.short ? MONTH_SHORT_ID[m! - 1] : MONTH_NAMES_ID[m! - 1];
  const base = `${d} ${monthName} ${y}`;
  return opts.withWeekday ? `${wd}, ${base}` : base;
}

export function addDays(date: ISODate, n: number): ISODate {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y!, m! - 1, d! + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** ISO week bucket start (Monday) for a date. */
export function weekStart(date: ISODate): ISODate {
  const [y, m, d] = date.split('-').map(Number);
  const wd = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay(); // 0 = Sunday
  const diff = wd === 0 ? -6 : 1 - wd;
  return addDays(date, diff);
}

/** Time-of-day greeting for the Jakarta wall clock (pagi 04–10, siang 11–14, sore 15–17, malam otherwise). */
export function jakartaGreeting(d: Date | string | number = Date.now()): 'Selamat pagi' | 'Selamat siang' | 'Selamat sore' | 'Selamat malam' {
  const { hour } = jakartaParts(d);
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}
