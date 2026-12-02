import type { CategoryKind } from '@/types/models';

export interface DefaultCategory {
  key: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
}

/** Default categories. `icon` refers to a sprite id in src/assets/sprites/icons.ts. Colors chosen to be distinguishable; chips also show an icon + text so color is never the only signal. */
export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { key: 'food', name: 'Makanan & Minuman', kind: 'expense', icon: 'food', color: '#E0A458' },
  { key: 'transport', name: 'Transportasi', kind: 'expense', icon: 'transport', color: '#5B8DB8' },
  { key: 'shopping', name: 'Belanja', kind: 'expense', icon: 'bag', color: '#C77DBA' },
  { key: 'daily', name: 'Kebutuhan Harian', kind: 'expense', icon: 'basket', color: '#7FA86A' },
  { key: 'housing', name: 'Tempat Tinggal', kind: 'expense', icon: 'house', color: '#A47551' },
  { key: 'bills', name: 'Tagihan & Utilitas', kind: 'expense', icon: 'bolt', color: '#E3C04B' },
  { key: 'health', name: 'Kesehatan', kind: 'expense', icon: 'heart', color: '#D97070' },
  { key: 'education', name: 'Pendidikan', kind: 'expense', icon: 'book', color: '#6C7BD1' },
  { key: 'entertainment', name: 'Hiburan', kind: 'expense', icon: 'game', color: '#E07FA0' },
  { key: 'subscription', name: 'Langganan', kind: 'expense', icon: 'repeat', color: '#4FA3A5' },
  { key: 'family', name: 'Keluarga', kind: 'expense', icon: 'people', color: '#B58BD9' },
  { key: 'gift', name: 'Hadiah & Donasi', kind: 'expense', icon: 'gift', color: '#D9826B' },
  { key: 'selfcare', name: 'Perawatan Diri', kind: 'expense', icon: 'sparkle', color: '#8FC1D4' },
  { key: 'other_expense', name: 'Lainnya', kind: 'expense', icon: 'dots', color: '#9A9A8A' },
  { key: 'salary', name: 'Gaji', kind: 'income', icon: 'coin', color: '#C9A227' },
  { key: 'freelance', name: 'Freelance', kind: 'income', icon: 'laptop', color: '#5FA37B' },
  { key: 'bonus', name: 'Bonus', kind: 'income', icon: 'star', color: '#E6B84F' },
  { key: 'allowance', name: 'Tunjangan', kind: 'income', icon: 'envelope', color: '#7DA0C4' },
  { key: 'gift_income', name: 'Hadiah', kind: 'income', icon: 'gift', color: '#D98BA6' },
  { key: 'other_income', name: 'Penghasilan Lainnya', kind: 'income', icon: 'dots', color: '#8FAF8F' },
];

export const CATEGORY_ICON_CHOICES = [
  'food', 'transport', 'bag', 'basket', 'house', 'bolt', 'heart', 'book', 'game', 'repeat', 'people', 'gift',
  'sparkle', 'dots', 'coin', 'laptop', 'star', 'envelope', 'paw', 'plane', 'shirt', 'phone',
] as const;

export const CATEGORY_COLOR_CHOICES = [
  '#E0A458', '#5B8DB8', '#C77DBA', '#7FA86A', '#A47551', '#E3C04B', '#D97070', '#6C7BD1',
  '#E07FA0', '#4FA3A5', '#B58BD9', '#D9826B', '#8FC1D4', '#9A9A8A', '#C9A227', '#5FA37B',
];
