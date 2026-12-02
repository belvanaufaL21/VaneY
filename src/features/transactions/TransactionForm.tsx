import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import type { Transaction, TransactionType } from '@/types/models';
import { PAYMENT_METHODS, transactionSchema, type TransactionInput } from '@/domain/validation';
import { CategoryChip, MoneyInput, PixelBadge, PixelButton, PixelInput, PixelSelect, PixelTextarea } from '@/components/pixel';
import { useAllTransactions, useCategories, useGoals, useMerchantRules, usePeriods, usePrefs } from '@/data/hooks';
import { merchantPattern, suggestCategory, type CategorySuggestion } from '@/domain/categories/categorizer';
import { jakartaToUtcIso, jakartaTimeString, periodLabel, toJakartaDate } from '@/domain/finance/dates';
import { formatRupiah } from '@/domain/finance/money';
import { validateWithdrawal } from '@/domain/finance/calculations';
import { createRecord, rememberMerchantRule, updateRecord } from '@/data/repo';
import { uuid } from '@/lib/id';
import { cn } from '@/lib/cn';

export const TYPE_TABS: { type: TransactionType; label: string; icon: string }[] = [
  { type: 'expense', label: 'Keluar', icon: 'minus' },
  { type: 'income', label: 'Masuk', icon: 'plus' },
  { type: 'savings_allocation', label: 'Tabung', icon: 'chest' },
  { type: 'savings_withdrawal', label: 'Ambil', icon: 'chest' },
];

export interface TransactionFormProps {
  existing?: Transaction | null;
  initialType?: TransactionType;
  prefill?: Partial<TransactionInput> & { receiptText?: string };
  receiptId?: string | null;
  submitLabel?: string;
  onSaved: (tx: Transaction, prev: Transaction | null) => void;
  onCancel?: () => void;
  /** Called when the user wants to save but no period exists for that month. */
  extraFields?: React.ReactNode;
}

export function TransactionForm({ existing, initialType = 'expense', prefill, receiptId, submitLabel, onSaved, onCancel, extraFields }: TransactionFormProps) {
  const categories = useCategories(true);
  const periods = usePeriods();
  const goals = useGoals();
  const rules = useMerchantRules();
  const prefs = usePrefs();
  const allTx = useAllTransactions();
  const idRef = useRef(existing?.id ?? uuid()); // stable id → double submit cannot create duplicates
  const [categoryTouched, setCategoryTouched] = useState(!!existing || !!prefill?.category_id);
  const [suggestion, setSuggestion] = useState<CategorySuggestion | null>(null);
  const [remember, setRemember] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const now = new Date();
  const { control, register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<TransactionInput>({
    resolver: zodResolver(transactionSchema),
    defaultValues: existing
      ? {
          type: existing.type, title: existing.title, amount: existing.amount, category_id: existing.category_id,
          savings_goal_id: existing.savings_goal_id, date: existing.occurred_on, time: jakartaTimeString(existing.occurred_at),
          notes: existing.notes, payment_method: existing.payment_method, merchant: existing.merchant,
        }
      : {
          type: prefill?.type ?? initialType, title: prefill?.title ?? '', amount: prefill?.amount ?? (undefined as unknown as number),
          category_id: prefill?.category_id ?? null, savings_goal_id: null, date: prefill?.date ?? toJakartaDate(now),
          time: prefill?.time ?? jakartaTimeString(now), notes: prefill?.notes ?? null, payment_method: prefill?.payment_method ?? null,
          merchant: prefill?.merchant ?? null,
        },
  });

  const type = watch('type');
  const title = watch('title');
  const merchant = watch('merchant');
  const date = watch('date');
  const categoryId = watch('category_id');
  const isSavings = type === 'savings_allocation' || type === 'savings_withdrawal';
  const kind = type === 'income' ? 'income' : 'expense';

  const visibleCats = useMemo(
    () => (categories ?? []).filter((c) => c.kind === kind && (!c.archived || c.id === categoryId)),
    [categories, kind, categoryId],
  );

  // Auto-categorize from title/merchant/receipt text until the user picks manually.
  useEffect(() => {
    if (isSavings || !categories) return;
    const s = suggestCategory({ title, merchant, receiptText: prefill?.receiptText }, categories, rules ?? [], kind);
    setSuggestion(s);
    if (!categoryTouched && s.categoryId && s.confidence !== 'low') setValue('category_id', s.categoryId, { shouldValidate: false });
  }, [title, merchant, kind, categories, rules, isSavings, categoryTouched, setValue, prefill?.receiptText]);

  const targetPeriod = useMemo(() => {
    if (!periods || !date) return undefined;
    const [y, m] = date.split('-').map(Number);
    return periods.find((p) => p.year === y && p.month === m) ?? null;
  }, [periods, date]);

  const userCorrected = !!suggestion?.categoryId && !!categoryId && categoryId !== suggestion.categoryId && categoryTouched;
  const merchantSource = merchant || title;

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    if (!targetPeriod) {
      setFormError('no-period');
      return;
    }
    if (v.type === 'savings_withdrawal') {
      const check = validateWithdrawal(v.amount, allTx ?? [], v.savings_goal_id, existing?.id);
      if (!check.ok) {
        setFormError(`Tabungan tersedia hanya ${formatRupiah(check.available)}. Penarikan tidak boleh melebihi saldo tabungan.`);
        return;
      }
    }
    const data = {
      period_id: targetPeriod.id,
      type: v.type,
      title: v.title.trim(),
      amount: v.amount,
      category_id: v.type === 'income' || v.type === 'expense' ? v.category_id : null,
      savings_goal_id: v.type === 'savings_allocation' || v.type === 'savings_withdrawal' ? v.savings_goal_id : null,
      occurred_at: jakartaToUtcIso(v.date, v.time),
      occurred_on: v.date,
      notes: v.notes?.trim() || null,
      payment_method: v.payment_method || null,
      merchant: v.merchant?.trim() || null,
      receipt_id: existing?.receipt_id ?? receiptId ?? null,
    };
    const tx = existing ? await updateRecord('transactions', existing.id, data) : await createRecord('transactions', { ...data, id: idRef.current });
    if (userCorrected && remember && prefs?.remember_merchant_rules !== false && v.category_id && merchantSource) {
      await rememberMerchantRule(merchantSource, v.category_id, merchantPattern(merchantSource));
    }
    onSaved(tx as Transaction, existing ?? null);
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div role="radiogroup" aria-label="Jenis transaksi" className="grid grid-cols-4 gap-2">
        {TYPE_TABS.map((t) => (
          <button
            key={t.type}
            type="button"
            role="radio"
            aria-checked={type === t.type}
            onClick={() => { setValue('type', t.type); setValue('category_id', null); setCategoryTouched(false); }}
            className={cn('min-h-11 rounded-full px-1 text-xs font-bold transition-[background-color,transform,box-shadow] duration-300 ease-spring active:scale-95 sm:text-sm', type === t.type ? 'candy-gradient on-pastel shadow-glow' : 'bg-surface hover:bg-surface-2')}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Controller
        control={control}
        name="amount"
        render={({ field }) => <MoneyInput label="Nominal" required value={field.value} onChange={field.onChange} error={errors.amount?.message} autoFocus={!existing && !prefill?.amount} />}
      />

      <PixelInput label="Nama transaksi" required placeholder={isSavings ? 'mis. Tabungan darurat' : 'mis. Makan siang'} maxLength={80} error={errors.title?.message} {...register('title')} />

      {!isSavings ? (
        <fieldset>
          <legend className="mb-1.5 flex flex-wrap items-center gap-2 text-sm font-semibold">
            Kategori <span className="text-danger" aria-hidden>*</span>
            {suggestion?.categoryId && suggestion.categoryId === categoryId && !categoryTouched ? (
              <PixelBadge tone={suggestion.confidence === 'high' ? 'healthy' : 'attention'} icon="sparkle">
                Saran otomatis · {suggestion.reason}
              </PixelBadge>
            ) : null}
            {suggestion && !suggestion.categoryId && !categoryId ? <PixelBadge tone="muted">Pilih kategori</PixelBadge> : null}
          </legend>
          <div role="radiogroup" aria-label="Kategori" className="flex flex-wrap gap-2">
            {visibleCats.map((c) => (
              <CategoryChip
                key={c.id}
                name={c.name}
                icon={c.icon}
                color={c.color}
                archived={c.archived}
                selected={categoryId === c.id}
                onClick={() => { setValue('category_id', c.id, { shouldValidate: true }); setCategoryTouched(true); }}
              />
            ))}
          </div>
          {errors.category_id ? <p role="alert" className="mt-1 text-sm text-danger">{errors.category_id.message}</p> : null}
          {userCorrected && prefs?.remember_merchant_rules !== false && merchantSource ? (
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[#8C74A3]" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Ingat kategori ini untuk “{merchantPattern(merchantSource) ?? merchantSource}”
            </label>
          ) : null}
        </fieldset>
      ) : (
        <PixelSelect label="Target tabungan (opsional)" {...register('savings_goal_id', { setValueAs: (v) => v || null })}>
          <option value="">Tabungan umum</option>
          {(goals ?? []).filter((g) => !g.archived).map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </PixelSelect>
      )}

      <div className="grid grid-cols-2 gap-3">
        <PixelInput label="Tanggal" type="date" required error={errors.date?.message} {...register('date')} />
        <PixelInput label="Jam" type="time" required error={errors.time?.message} {...register('time')} />
      </div>
      {targetPeriod === null ? (
        <p className="text-sm text-danger" role="alert">
          Belum ada periode untuk {date ? periodLabel(Number(date.slice(0, 4)), Number(date.slice(5, 7))) : 'bulan ini'}.{' '}
          <Link className="font-bold underline" to={`/periods/new?year=${date?.slice(0, 4)}&month=${Number(date?.slice(5, 7))}`}>Buat periode</Link>
        </p>
      ) : null}

      <details className="group">
        <summary className="cursor-pointer select-none text-sm font-semibold text-ink-muted">Detail tambahan (opsional)</summary>
        <div className="mt-3 space-y-3">
          <PixelInput label="Merchant / toko" maxLength={80} {...register('merchant', { setValueAs: (v) => v || null })} />
          <PixelSelect label="Metode pembayaran" {...register('payment_method', { setValueAs: (v) => v || null })}>
            <option value="">—</option>
            {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </PixelSelect>
          <PixelTextarea label="Catatan" maxLength={500} {...register('notes', { setValueAs: (v) => v || null })} />
        </div>
      </details>

      {extraFields}

      {formError && formError !== 'no-period' ? <p role="alert" className="text-sm font-semibold text-danger">{formError}</p> : null}

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        {onCancel ? <PixelButton variant="ghost" onClick={onCancel}>Batal</PixelButton> : null}
        <PixelButton type="submit" variant="gold" icon="check" loading={isSubmitting} disabled={targetPeriod === null}>
          {submitLabel ?? (existing ? 'Simpan perubahan' : 'Simpan')}
        </PixelButton>
      </div>
    </form>
  );
}
