import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Category } from '@/types/models';
import type { CategorySpending } from '@/domain/finance/calculations';
import { formatRupiah, formatRupiahCompact } from '@/domain/finance/money';
import { useMotionReduced } from '@/hooks/usePreferences';

const AXIS = { fontSize: 11, fill: 'rgb(var(--ink-muted))', fontFamily: 'Inter, sans-serif' };
const tooltipStyle = {
  contentStyle: { background: 'rgb(var(--raised))', border: 'none', borderRadius: 16, boxShadow: '0 12px 28px -12px rgb(var(--shadow) / 0.35)', fontSize: 12, color: 'rgb(var(--ink))' },
  labelStyle: { fontWeight: 700 },
};
const money = (v: unknown) => formatRupiah(Number(v));

export function CategoryDonut({ data, lookup, height = 220 }: { data: CategorySpending[]; lookup?: Map<string, Category>; height?: number }) {
  const reduced = useMotionReduced();
  const rows = data
    .filter((d) => d.spent > 0)
    .map((d) => {
      const c = d.categoryId ? lookup?.get(d.categoryId) : undefined;
      return { name: c?.name ?? 'Tanpa kategori', value: d.spent, color: c?.color ?? '#DCD3E0' };
    });
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <figure className="relative" aria-label={`Diagram donat pengeluaran per kategori, total ${formatRupiah(total)}`}>
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={rows} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="88%" stroke="rgb(var(--bg))" strokeWidth={3} paddingAngle={2} cornerRadius={6} isAnimationActive={!reduced}>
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
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="income" name="Pemasukan" fill="#BBDFF2" stroke="#594760" strokeWidth={1} radius={[8, 8, 0, 0]} isAnimationActive={!reduced} />
        <Bar dataKey="expense" name="Pengeluaran" fill="#F3BCC6" stroke="#594760" strokeWidth={1} radius={[8, 8, 0, 0]} isAnimationActive={!reduced} />
        {data.some((d) => d.savings) ? <Bar dataKey="savings" name="Tabungan" fill="#D3BCEB" stroke="#594760" strokeWidth={1} radius={[8, 8, 0, 0]} isAnimationActive={!reduced} /> : null}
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
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line type="monotone" dataKey="ideal" name="Batas ideal" stroke="#8C74A3" strokeDasharray="6 4" strokeWidth={2} dot={false} isAnimationActive={!reduced} />
        <Line type="monotone" dataKey="actual" name="Pengeluaran kumulatif" stroke="#C2577A" strokeWidth={3} dot={false} connectNulls={false} isAnimationActive={!reduced} />
      </LineChart>
    </ResponsiveContainer>
  );
}
