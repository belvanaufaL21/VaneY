import { useNavigate } from 'react-router-dom';
import { useActivePeriod } from '@/data/hooks';
import { useUiStore } from '@/stores/uiStore';
import { periodLabel } from '@/domain/finance/dates';
import { PixelIcon } from '@/components/pixel';

/** Compact period selector in the header: review and reopen previous months. */
export function PeriodSwitcher() {
  const { period, periods } = useActivePeriod();
  const setSelected = useUiStore((s) => s.setSelectedPeriod);
  const navigate = useNavigate();
  if (!periods?.length || !period) return null;
  return (
    <label className="flex min-w-0 items-center gap-1.5 rounded-full bg-surface/70 pl-3 pr-1 text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-[rgb(var(--focus))] hover:bg-surface">
      <PixelIcon name="calendar" size={14} className="shrink-0" />
      <span className="sr-only">Periode keuangan</span>
      <select
        className="min-h-11 min-w-0 max-w-[11rem] truncate bg-transparent pr-1 font-semibold focus:outline-none"
        value={period.id}
        onChange={(e) => {
          if (e.target.value === '__new') navigate('/periods/new');
          else setSelected(e.target.value);
        }}
      >
        {periods.map((p) => (
          <option key={p.id} value={p.id}>{periodLabel(p.year, p.month)}</option>
        ))}
        <option value="__new">+ Periode baru…</option>
      </select>
    </label>
  );
}
