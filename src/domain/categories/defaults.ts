import type { CategoryKind } from '@/types/models';

export interface DefaultCategory {
  key: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
}

/** Default categories. `icon` refers to a sprite id in src/assets/sprites/icons.ts. Pastel "Cotton Candy" colours, distinguishable from each other; the plum icon on each keeps ≥ 3:1 contrast; chips also show an icon + text so color is never the only signal. */
export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { key: 'food', name: 'Makanan & Minuman', kind: 'expense', icon: 'food', color: '#F7C59F' },
  { key: 'transport', name: 'Transportasi', kind: 'expense', icon: 'transport', color: '#A9CCF0' },
  { key: 'shopping', name: 'Belanja', kind: 'expense', icon: 'bag', color: '#E3B5E8' },
  { key: 'daily', name: 'Kebutuhan Harian', kind: 'expense', icon: 'basket', color: '#BFE3C6' },
  { key: 'housing', name: 'Tempat Tinggal', kind: 'expense', icon: 'house', color: '#E8CBB0' },
  { key: 'bills', name: 'Tagihan & Utilitas', kind: 'expense', icon: 'bolt', color: '#F5E1A4' },
  { key: 'health', name: 'Kesehatan', kind: 'expense', icon: 'heart', color: '#F3B3C0' },
  { key: 'education', name: 'Pendidikan', kind: 'expense', icon: 'book', color: '#C3C3F2' },
  { key: 'entertainment', name: 'Hiburan', kind: 'expense', icon: 'game', color: '#F6B8D9' },
  { key: 'subscription', name: 'Langganan', kind: 'expense', icon: 'repeat', color: '#A8DDD8' },
  { key: 'family', name: 'Keluarga', kind: 'expense', icon: 'people', color: '#D3BCEB' },
  { key: 'gift', name: 'Hadiah & Donasi', kind: 'expense', icon: 'gift', color: '#F5C1B4' },
  { key: 'selfcare', name: 'Perawatan Diri', kind: 'expense', icon: 'sparkle', color: '#BBDFF2' },
  { key: 'other_expense', name: 'Lainnya', kind: 'expense', icon: 'dots', color: '#DCD3E0' },
  { key: 'salary', name: 'Gaji', kind: 'income', icon: 'coin', color: '#F5DDA0' },
  { key: 'freelance', name: 'Freelance', kind: 'income', icon: 'laptop', color: '#B5E2C9' },
  { key: 'bonus', name: 'Bonus', kind: 'income', icon: 'star', color: '#F8E3A6' },
  { key: 'allowance', name: 'Tunjangan', kind: 'income', icon: 'envelope', color: '#B9D3EE' },
  { key: 'gift_income', name: 'Hadiah', kind: 'income', icon: 'gift', color: '#F2C2D7' },
  { key: 'other_income', name: 'Penghasilan Lainnya', kind: 'income', icon: 'dots', color: '#CFE3CF' },
];

export const CATEGORY_ICON_CHOICES = [
  'food', 'transport', 'bag', 'basket', 'house', 'bolt', 'heart', 'book', 'game', 'repeat', 'people', 'gift',
  'sparkle', 'dots', 'coin', 'laptop', 'star', 'envelope', 'paw', 'plane', 'shirt', 'phone',
] as const;

export const CATEGORY_COLOR_CHOICES = [
  '#E0A458', '#5B8DB8', '#C77DBA', '#7FA86A', '#A47551', '#E3C04B', '#D97070', '#6C7BD1',
  '#E07FA0', '#4FA3A5', '#B58BD9', '#D9826B', '#8FC1D4', '#9A9A8A', '#C9A227', '#5FA37B',
];
