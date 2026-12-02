import { z } from 'zod';
import { MAX_AMOUNT } from './finance/money';

const amount = (label: string, { allowZero = false } = {}) =>
  z
    .number({ invalid_type_error: `${label} wajib diisi`, required_error: `${label} wajib diisi` })
    .int(`${label} harus bilangan bulat Rupiah`)
    .min(allowZero ? 0 : 1, allowZero ? `${label} tidak boleh negatif` : `${label} harus lebih dari 0`)
    .max(MAX_AMOUNT, `${label} terlalu besar`);

const optionalAmount = (label: string) => amount(label, { allowZero: true }).nullable();

export const periodSchema = z
  .object({
    year: z.number().int().min(2000, 'Tahun tidak valid').max(2100, 'Tahun tidak valid'),
    month: z.number().int().min(1).max(12),
    starting_balance: amount('Saldo awal', { allowZero: true }),
    spending_budget: amount('Budget pengeluaran', { allowZero: true }),
    expected_income: optionalAmount('Pemasukan tambahan'),
    savings_target: optionalAmount('Target tabungan'),
    daily_limit: optionalAmount('Batas harian'),
    notes: z.string().trim().max(500, 'Catatan maksimal 500 karakter').nullable(),
  })
  .refine((v) => v.daily_limit == null || v.spending_budget === 0 || v.daily_limit <= v.spending_budget, {
    path: ['daily_limit'],
    message: 'Batas harian tidak boleh melebihi budget bulanan',
  });

export type PeriodInput = z.infer<typeof periodSchema>;

export const transactionTypeSchema = z.enum(['income', 'expense', 'savings_allocation', 'savings_withdrawal']);

export const transactionSchema = z
  .object({
    type: transactionTypeSchema,
    title: z.string().trim().min(1, 'Nama transaksi wajib diisi').max(80, 'Maksimal 80 karakter'),
    amount: amount('Nominal'),
    category_id: z.string().uuid().nullable(),
    savings_goal_id: z.string().uuid().nullable(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid'),
    time: z.string().regex(/^\d{2}:\d{2}$/, 'Jam tidak valid'),
    notes: z.string().trim().max(500, 'Catatan maksimal 500 karakter').nullable(),
    payment_method: z.string().trim().max(40).nullable(),
    merchant: z.string().trim().max(80).nullable(),
  })
  .refine((v) => (v.type === 'income' || v.type === 'expense' ? !!v.category_id : true), {
    path: ['category_id'],
    message: 'Pilih kategori',
  });

export type TransactionInput = z.infer<typeof transactionSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Nama kategori wajib diisi').max(40, 'Maksimal 40 karakter'),
  kind: z.enum(['income', 'expense']),
  icon: z.string().min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Warna tidak valid'),
});

export const savingsGoalSchema = z.object({
  name: z.string().trim().min(1, 'Nama target wajib diisi').max(60),
  target_amount: amount('Target'),
  icon: z.string().min(1),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

export const credentialsSchema = z.object({
  email: z.string().trim().email('Email tidak valid'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(72),
});

export const registerSchema = credentialsSchema
  .extend({
    display_name: z.string().trim().min(1, 'Nama wajib diisi').max(40),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Kata sandi tidak sama' });

export const PAYMENT_METHODS = ['Tunai', 'Debit', 'Kartu Kredit', 'QRIS', 'Transfer', 'E-Wallet'] as const;
