import { useEffect, useState } from 'react';
import { toJakartaDate } from '@/domain/finance/dates';

/** Current Asia/Jakarta date; updates when the day rolls over while the app stays open. */
export function useToday(): string {
  const [today, setToday] = useState(() => toJakartaDate(new Date()));
  useEffect(() => {
    const t = setInterval(() => {
      const d = toJakartaDate(new Date());
      setToday((prev) => (prev === d ? prev : d));
    }, 60_000);
    return () => clearInterval(t);
  }, []);
  return today;
}
