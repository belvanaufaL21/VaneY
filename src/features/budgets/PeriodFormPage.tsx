import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { periodSchema, type PeriodInput } from '@/domain/validation';
import { MoneyInput, PixelButton, PixelCard, PixelIcon, PixelInput, PixelSelect, PixelTextarea, PixelSkeleton } from '@/components/pixel';
import { useBudgets, useCategories, usePeriods, usePeriodTransactions } from '@/data/hooks';
import { createPeriod, DuplicatePeriodError, setCategoryBudgets, updateRecord } from '@/data/repo';
import { MONTH_NAMES_ID, jakartaParts, nextMonth, periodLabel } from '@/domain/finance/dates';
import { summarizePeriod } from '@/domain/finance/calculations';
import { carryOverAmount } from '@/domain/finance/recap';
import { formatRupiah } from '@/domain/finance/money';
import { useUiStore } from '@/stores/uiStore';
import { useToday } from '@/hooks/useToday';
import type { FinancialPeriod } from '@/types/models';

/** Create (/periods/new) or edit (/periods/:id/edit) a monthly financial period. */
export function PeriodFormPage() {
  const { id } = useParams();
  const periods = usePeriods();
  if (!periods) return <PixelSkeleton className="h-96" />;
  const existing = id ? periods.find((p) => p.id === id) ?? null : null;
  if (id && !existing) return <PixelCard>Periode tidak ditemukan. <Link to="/budget" className="underline">Kembali</Link></PixelCard>;
  return <PeriodForm key={id ?? 'new'} existing={existing} periods={periods} />;
}

function PeriodForm({ existing, periods }: { existing: FinancialPeriod | null; periods: FinancialPeriod[] }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useUiStore((s) => s.toast);
  const setSelected = useUiStore((s) => s.setSelectedPeriod);
  const categories = useCategories();
  const existingBudgets = useBudgets(existing?.id);
  const today = useToday();
  const [error, setError] = useState<string | null>(null);

  // Carry-over source: ?from=<periodId> (from monthly recap) — user must confirm explicitly.
  const fromId = params.get('from');
  const fromPeriod = fromId ? periods.find((p) => p.id === fromId) ?? null : null;
  const fromTx = usePeriodTransactions(fromPeriod?.id);
  const fromBudgets = useBudgets(fromPeriod?.id ?? (!existing ? periods[0]?.id : undefined));
  const carryAmount = fromPeriod && fromTx ? carryOverAmount(summarizePeriod(fromPeriod, fromTx, today)) : null;
  const alreadyCarried = fromPeriod ? periods.some((p) => p.carried_over_from_period_id === fromPeriod.id) : false;
  const [useCarry, setUseCarry] = useState(false);
  const [reuseBudgets, setReuseBudgets] = useState(true);

  const now = jakartaParts(new Date());
  const defaultYM = (() => {
    const y = Number(params.get('year')) || 0;
    const m = Number(params.get('month')) || 0;
    if (y && m) return { year: y, month: m };
    if (fromPeriod) return nextMonth(fromPeriod.year, fromPeriod.month);
    return { year: now.year, month: now.month };
  })();

  const { control, register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<PeriodInput>({
    resolver: zodResolver(periodSchema),
    defaultValues: existing
      ? { year: existing.year, month: existing.month, starting_balance: existing.starting_balance, spending_budget: existing.spending_budget, expected_income: existing.expected_income, savings_target: existing.savings_target, daily_limit: existing.daily_limit, notes: existing.notes }
      : { ...defaultYM, starting_balance: undefined as unknown as number, spending_budget: undefined as unknown as number, expected_income: null, savings_target: null, daily_limit: null, notes: null },
  });

  // Category budgets keyed by category id.
  const [catBudgets, setCatBudgets] = useState<Record<string, number | null>>({});
  const [budgetsInit, setBudgetsInit] = useState(false);
  useEffect(() => {
    if (budgetsInit) return;
    const source = existing ? existingBudgets : reuseBudgets ? fromBudgets : [];
    if (!source) return;
    setCatBudgets(Object.fromEntries(source.map((b) => [b.category_id, b.amount])));
    setBudgetsInit(true);
  }, [existing, existingBudgets, fromBudgets, reuseBudgets, budgetsInit]);

  useEffect(() => {
    if (useCarry && carryAmount != null) setValue('starting_balance', carryAmount, { shouldValidate: true });
  }, [useCarry, carryAmount, setValue]);

  const year = watch('year');
  const month = watch('month');
  const spending = watch('spending_budget') ?? 0;
  const duplicate = !existing && periods.some((p) => p.year === Number(year) && p.month === Number(month));
  const catTotal = useMemo(() => Object.values(catBudgets).reduce<number>((s, v) => s + (v ?? 0), 0), [catBudgets]);
  const expenseCats = (categories ?? []).filter((c) => c.kind === 'expense');

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    const budgets = Object.entries(catBudgets).map(([category_id, amount]) => ({ category_id, amount: amount ?? 0 }));
    try {
      if (existing) {
        // Editing the plan never touches transactions.
        await updateRecord('financial_periods', existing.id, { ...v, notes: v.notes?.trim() || null });
        await setCategoryBudgets(existing.id, budgets);
        toast({ level: 'success', title: 'Rencana bulanan diperbarui' });
        navigate('/budget');
      } else {
        const p = await createPeriod(
          { ...v, notes: v.notes?.trim() || null, carried_over_from_period_id: useCarry && fromPeriod ? fromPeriod.id : null, closed_at: null },
          budgets.filter((b) => b.amount > 0),
        );
        setSelected(p.id);
        toast({ level: 'success', title: `Periode ${periodLabel(p.year, p.month)} siap!` });
        navigate('/');
      }
    } catch (e) {
      setError(e instanceof DuplicatePeriodError || e instanceof Error ? e.message : 'Gagal menyimpan');
    }
  });

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="flex items-center gap-2 font-pixel text-2xl font-bold">
        <PixelIcon name="scroll" size={22} /> {existing ? `Ubah Rencana ${periodLabel(existing.year, existing.month)}` : 'Rencana Bulan Baru'}
      </h1>
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <PixelCard title="Periode" icon="calendar">
          <div className="grid grid-cols-2 gap-3">
            <PixelSelect label="Bulan" required disabled={!!existing} {...register('month', { valueAsNumber: true })}>
              {MONTH_NAMES_ID.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </PixelSelect>
            <PixelInput label="Tahun" type="number" inputMode="numeric" required disabled={!!existing} error={errors.year?.message} {...register('year', { valueAsNumber: true })} />
          </div>
          {duplicate ? (
            <p role="alert" className="mt-2 text-sm font-semibold text-danger">
              Periode {periodLabel(Number(year), Number(month))} sudah ada. <Link className="underline" to={`/periods/${periods.find((p) => p.year === Number(year) && p.month === Number(month))?.id}/edit`}>Ubah periode itu</Link>
            </p>
          ) : null}
        </PixelCard>

        <PixelCard title="Uang & Budget" icon="wallet">
          <div className="space-y-4">
            {fromPeriod && carryAmount != null ? (
              <div className="bg-surface-2 p-3 text-sm">
                {alreadyCarried ? (
                  <p>Saldo {periodLabel(fromPeriod.year, fromPeriod.month)} sudah pernah dibawa ke periode lain.</p>
                ) : (
                  <label className="flex items-start gap-2">
                    <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[#8C74A3]" checked={useCarry} onChange={(e) => setUseCarry(e.target.checked)} />
                    <span>Bawa sisa saldo {periodLabel(fromPeriod.year, fromPeriod.month)} sebesar <strong>{formatRupiah(carryAmount)}</strong> sebagai saldo awal. (Tidak dipindahkan otomatis tanpa persetujuanmu.)</span>
                  </label>
                )}
              </div>
            ) : null}
            <Controller control={control} name="starting_balance" render={({ field }) => (
              <MoneyInput label="Saldo awal" required value={field.value} onChange={(v) => { setUseCarry(false); field.onChange(v ?? undefined); }} error={errors.starting_balance?.message} hint="Uang yang kamu miliki di awal bulan." />
            )} />
            <Controller control={control} name="spending_budget" render={({ field }) => (
              <MoneyInput label="Budget pengeluaran bulanan" required value={field.value} onChange={(v) => field.onChange(v ?? undefined)} error={errors.spending_budget?.message} />
            )} />
            <Controller control={control} name="savings_target" render={({ field }) => (
              <MoneyInput label="Target tabungan (opsional)" value={field.value} onChange={field.onChange} error={errors.savings_target?.message} hint="Target ini rencana — bukan uang yang sudah ditabung." />
            )} />
            <Controller control={control} name="expected_income" render={({ field }) => (
              <MoneyInput label="Perkiraan pemasukan tambahan (opsional)" value={field.value} onChange={field.onChange} hint="Hanya untuk perencanaan; saldo bertambah saat pemasukan dicatat." />
            )} />
            <Controller control={control} name="daily_limit" render={({ field }) => (
              <MoneyInput label="Batas pengeluaran harian (opsional)" value={field.value} onChange={field.onChange} error={errors.daily_limit?.message} />
            )} />
            <PixelTextarea label="Catatan bulan ini (opsional)" maxLength={500} {...register('notes', { setValueAs: (v) => v || null })} />
          </div>
        </PixelCard>

        <PixelCard title="Budget per Kategori (opsional)" icon="target">
          {!existing && periods.length > 0 ? (
            <label className="mb-3 flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[#8C74A3]" checked={reuseBudgets} onChange={(e) => { setReuseBudgets(e.target.checked); setBudgetsInit(false); if (!e.target.checked) setCatBudgets({}); }} />
              Gunakan budget kategori dari periode sebelumnya
            </label>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            {expenseCats.map((c) => (
              <MoneyInput key={c.id} label={c.name} value={catBudgets[c.id] ?? null} onChange={(v) => setCatBudgets((s) => ({ ...s, [c.id]: v }))} />
            ))}
          </div>
          <p className={`mt-3 text-sm ${spending && catTotal > spending ? 'font-semibold text-danger' : 'text-ink-muted'}`}>
            Total budget kategori: {formatRupiah(catTotal)}{spending ? ` dari ${formatRupiah(spending)}` : ''}
            {spending && catTotal > spending ? ' — melebihi budget bulanan.' : ''}
          </p>
        </PixelCard>

        {error ? <p role="alert" className="font-semibold text-danger">{error}</p> : null}
        <div className="flex justify-end gap-3">
          <PixelButton variant="ghost" onClick={() => navigate(-1)}>Batal</PixelButton>
          <PixelButton type="submit" variant="gold" icon="check" loading={isSubmitting} disabled={duplicate}>
            {existing ? 'Simpan rencana' : 'Buat periode'}
          </PixelButton>
        </div>
      </form>
    </div>
  );
}
