import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/** Legend text in theme ink (recharts otherwise tints it with the series colour, unreadable for pastels). */
const legendLabel = (value: string) => <span style={{ color: 'rgb(var(--ink-muted))' }}>{value}</span>;
import type { Category } from '@/types/models';
import type { CategorySpending } from '@/domain/finance/calculations';
import { formatRupiah, formatRupiahCompact } from '@/domain/finance/money';
import { useMotionReduced } from '@/hooks/usePreferences';
import { CHART } from '@/styles/palette';

const AXIS = { fontSize: 11, fill: 'rgb(var(--ink-muted))', fontFamily: 'Inter, sans-serif' };
const tooltipStyle = {
  contentStyle: { background: 'rgb(var(--raised))', border: '1px solid rgb(var(--border))', borderRadius: 12, boxShadow: '0 12px 28px -12px rgb(var(--shadow) / 0.25)', fontSize: 12, color: 'rgb(var(--ink))' },
  labelStyle: { fontWeight: 700 },
};
const money = (v: unknown) => formatRupiah(Number(v));

export function CategoryDonut({ data, lookup, height = 220 }: { data: CategorySpending[]; lookup?: Map<string, Category>; height?: number }) {
  const reduced = useMotionReduced();
  const rows = data
    .filter((d) => d.spent > 0)
    .map((d) => {
      const c = d.categoryId ? lookup?.get(d.categoryId) : undefined;
      return { name: c?.name ?? 'Tanpa kategori', value: d.spent, color: c?.color ?? CHART.neutral };
    });
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <figure className="relative" aria-label={`Diagram donat pengeluaran per kategori, total ${formatRupiah(total)}`}>
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={rows} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="88%" stroke="rgb(var(--surface))" strokeWidth={2} paddingAngle={2} cornerRadius={3} isAnimationActive={!reduced}>
            {rows.map((r) => <Cell key={r.name} fill={r.color} />)}
          </Pie>
          <Tooltip formatter={money} {...tooltipStyle} />
        </PieChart>
      </ResponsiveContainer>
      <figcaption className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xs text-ink-muted">Total</span>
        <span className="text-sm font-bold tabular">{formatRupiahCompact(total)}</span>
      </figcaption>
    </figure>
  );
}

export function IncomeExpenseBars({ data, height = 260 }: { data: { label: string; income: number; expense: number; savings?: number }[]; height?: number }) {
  const reduced = useMotionReduced();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="rgb(var(--ink) / 0.12)" vertical={false} />
        <XAxis dataKey="label" tick={AXIS} interval="preserveStartEnd" />
        <YAxis tick={AXIS} tickFormatter={(v) => formatRupiahCompact(v)} width={64} />
        <Tooltip formatter={money} {...tooltipStyle} cursor={{ fill: 'rgb(var(--surface-2))' }} />
        <Legend wrapperStyle={{ fontSize: 12 }} formatter={legendLabel} />
        <Bar dataKey="income" name="Pemasukan" fill={CHART.income} stroke={CHART.stroke} strokeWidth={1} radius={[4, 4, 0, 0]} isAnimationActive={!reduced} />
        <Bar dataKey="expense" name="Pengeluaran" fill={CHART.expense} stroke={CHART.stroke} strokeWidth={1} radius={[4, 4, 0, 0]} isAnimationActive={!reduced} />
        {data.some((d) => d.savings) ? <Bar dataKey="savings" name="Tabungan" fill={CHART.savings} stroke={CHART.stroke} strokeWidth={1} radius={[4, 4, 0, 0]} isAnimationActive={!reduced} /> : null}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SpendingPaceLine({ data, height = 260 }: { data: { label: string; actual: number | null; ideal: number }[]; height?: number }) {
  const reduced = useMotionReduced();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="rgb(var(--ink) / 0.12)" vertical={false} />
        <XAxis dataKey="label" tick={AXIS} interval="preserveStartEnd" />
        <YAxis tick={AXIS} tickFormatter={(v) => formatRupiahCompact(v)} width={64} />
        <Tooltip formatter={money} {...tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} formatter={legendLabel} />
        <Line type="monotone" dataKey="ideal" name="Batas ideal" stroke={CHART.ideal} strokeDasharray="6 4" strokeWidth={2} dot={false} isAnimationActive={!reduced} />
        <Line type="monotone" dataKey="actual" name="Pengeluaran kumulatif" stroke={CHART.actual} strokeWidth={3} dot={false} connectNulls={false} isAnimationActive={!reduced} />
      </LineChart>
    </ResponsiveContainer>
  );
}
