/**
 * "Koin" — Vaney's original mascot: a small gold-coin creature with little feet.
 * Multi-color pixel grid; each char maps to a palette color. Faces are overlays on one body.
 */
import type { MascotMood } from '@/domain/finance/alerts';

export const MASCOT_PALETTE: Record<string, string> = {
  o: '#5A3A12',
  g: '#F4D17A',
  y: '#FFF1B8',
  d: '#D9A93F',
  e: '#182820',
  p: '#E59A8B',
  m: '#B4473F',
  b: '#7FB7E0',
  w: '#FFFFFF',
};

const BODY = [
  '....oooooooo....',
  '..oogggggggyoo..',
  '.ogggggggggyyyo.',
  '.oggggggggggyyo.',
  'oggggggggggggyyo',
  'oggggggggggggggo',
  'oggggggggggggggo',
  'oggggggggggggggo',
  'oggggggggggggggo',
  'oggggggggggggggo',
  'odggggggggggggdo',
  'odggggggggggggdo',
  '.oddggggggggddo.',
  '.odddggggggdddo.',
  '..ooddddddddoo..',
  '....oooooooo....',
  '....oo....oo....',
  '...ooo....ooo...',
];

type Px = [row: number, col: number, ch: string];

const FACES: Record<MascotMood, Px[]> = {
  happy: [
    [6, 5, 'e'], [7, 5, 'e'], [6, 10, 'e'], [7, 10, 'e'], [6, 4, 'w'],
    [10, 6, 'e'], [11, 7, 'e'], [11, 8, 'e'], [10, 9, 'e'],
    [9, 3, 'p'], [9, 12, 'p'],
  ],
  concerned: [
    [6, 5, 'e'], [7, 5, 'e'], [6, 10, 'e'], [7, 10, 'e'],
    [5, 4, 'e'], [4, 5, 'e'], [4, 10, 'e'], [5, 11, 'e'],
    [11, 6, 'e'], [10, 7, 'e'], [11, 8, 'e'], [10, 9, 'e'],
  ],
  serious: [
    [7, 4, 'e'], [7, 5, 'e'], [7, 10, 'e'], [7, 11, 'e'],
    [5, 4, 'e'], [5, 5, 'e'], [5, 10, 'e'], [5, 11, 'e'],
    [11, 6, 'e'], [11, 7, 'e'], [11, 8, 'e'], [11, 9, 'e'],
    [5, 13, 'b'], [6, 13, 'b'],
  ],
  celebrate: [
    [7, 4, 'e'], [6, 5, 'e'], [7, 6, 'e'], [7, 9, 'e'], [6, 10, 'e'], [7, 11, 'e'],
    [10, 6, 'e'], [10, 7, 'e'], [10, 8, 'e'], [10, 9, 'e'], [11, 6, 'e'], [11, 7, 'm'], [11, 8, 'm'], [11, 9, 'e'], [12, 7, 'e'], [12, 8, 'e'],
    [9, 3, 'p'], [9, 12, 'p'],
  ],
};

export function mascotGrid(mood: MascotMood): string[] {
  const rows = BODY.map((r) => r.split(''));
  for (const [r, c, ch] of FACES[mood]) rows[r]![c] = ch;
  return rows.map((r) => r.join(''));
}

export const CHEST_PALETTE: Record<string, string> = {
  o: '#3B2414', w: '#A0632F', l: '#C98A4B', m: '#F4D17A', k: '#182820', c: '#F4D17A', y: '#FFF1B8',
};

const CHEST_BODY = [
  'ommmmmmmmmmmmmmo',
  'owwwwwwmmwwwwwwo',
  'owllllmkkmllllwo',
  'owwwwwmkkmwwwwwo',
  'owlllllmmlllllwo',
  'owwwwwwwwwwwwwwo',
  'owllllllllllllwo',
  'ommmmmmmmmmmmmmo',
  '.oooooooooooooo.',
];

export const CHEST_CLOSED = ['..oooooooooooo..', '.owwwwwwwwwwwwo.', 'owllllllllllllwo', 'owwwwwwwwwwwwwwo', ...CHEST_BODY];
export const CHEST_OPEN = [
  '..oooooooooooo..',
  '.owwwwwwwwwwwwo.',
  'owllllllllllllwo',
  'ommmmmmmmmmmmmmo',
  '.occycccyccycco.',
  'occcycccccycccco',
  ...CHEST_BODY.slice(1),
];

export const COIN_PALETTE: Record<string, string> = { o: '#8A5A12', y: '#FFF1B8', g: '#F4D17A', d: '#D9A93F' };
export const COIN = ['..oooo..', '.oyyggo.', 'oyggggdo', 'oygddgdo', 'oggddgdo', 'oggggddo', '.oggddo.', '..oooo..'];
