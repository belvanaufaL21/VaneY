import type { CategoryKind } from '@/types/models';

export interface DefaultCategory {
  key: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
}

/** Default categories. `icon` refers to a sprite id in src/assets/sprites/icons.ts. Pastel "Lavender Bliss" colours (food peach, transport baby blue, shopping pink, entertainment lavender, bills butter, health coral; the rest harmonised variants). The charcoal icon on each keeps ≥ 3:1 contrast; chips also show an icon + text so color is never the only signal. */
export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { key: 'food', name: 'Makanan & Minuman', kind: 'expense', icon: 'food', color: '#F8D8C6' },
  { key: 'transport', name: 'Transportasi', kind: 'expense', icon: 'transport', color: '#CFE3F8' },
  { key: 'shopping', name: 'Belanja', kind: 'expense', icon: 'bag', color: '#F4D2E1' },
  { key: 'daily', name: 'Kebutuhan Harian', kind: 'expense', icon: 'basket', color: '#D5EFD9' },
  { key: 'housing', name: 'Tempat Tinggal', kind: 'expense', icon: 'house', color: '#EFE0D0' },
  { key: 'bills', name: 'Tagihan & Utilitas', kind: 'expense', icon: 'bolt', color: '#F7E7A8' },
  { key: 'health', name: 'Kesehatan', kind: 'expense', icon: 'heart', color: '#F3BFC2' },
  { key: 'education', name: 'Pendidikan', kind: 'expense', icon: 'book', color: '#DCD3F7' },
  { key: 'entertainment', name: 'Hiburan', kind: 'expense', icon: 'game', color: '#CDB7F6' },
  { key: 'subscription', name: 'Langganan', kind: 'expense', icon: 'repeat', color: '#CFEDEA' },
  { key: 'family', name: 'Keluarga', kind: 'expense', icon: 'people', color: '#E9DDFB' },
  { key: 'gift', name: 'Hadiah & Donasi', kind: 'expense', icon: 'gift', color: '#F9E0D3' },
  { key: 'selfcare', name: 'Perawatan Diri', kind: 'expense', icon: 'sparkle', color: '#F7DDEA' },
  { key: 'other_expense', name: 'Lainnya', kind: 'expense', icon: 'dots', color: '#E8E4F0' },
  { key: 'salary', name: 'Gaji', kind: 'income', icon: 'coin', color: '#F7E7A8' },
  { key: 'freelance', name: 'Freelance', kind: 'income', icon: 'laptop', color: '#D5EFD9' },
  { key: 'bonus', name: 'Bonus', kind: 'income', icon: 'star', color: '#FBEFC4' },
  { key: 'allowance', name: 'Tunjangan', kind: 'income', icon: 'envelope', color: '#CFE3F8' },
  { key: 'gift_income', name: 'Hadiah', kind: 'income', icon: 'gift', color: '#F4D2E1' },
  { key: 'other_income', name: 'Penghasilan Lainnya', kind: 'income', icon: 'dots', color: '#E2F2E4' },
];

export const CATEGORY_ICON_CHOICES = [
  'food', 'transport', 'bag', 'basket', 'house', 'bolt', 'heart', 'book', 'game', 'repeat', 'people', 'gift',
  'sparkle', 'dots', 'coin', 'laptop', 'star', 'envelope', 'paw', 'plane', 'shirt', 'phone',
] as const;

export const CATEGORY_COLOR_CHOICES = [
  '#E0A458', '#5B8DB8', '#C77DBA', '#7FA86A', '#A47551', '#E3C04B', '#D97070', '#6C7BD1',
  '#E07FA0', '#4FA3A5', '#B58BD9', '#D9826B', '#8FC1D4', '#9A9A8A', '#C9A227', '#5FA37B',
];
