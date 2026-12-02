/**
 * "Koin" — Vaney's original mascot: a small lavender pixel heart with soft pink cheeks,
 * little mint hands and a purple-grey outline. Multi-colour pixel grid: each char maps to a
 * palette colour, '.' is transparent. Faces are overlays on one shared 16×18 body.
 */
import type { MascotMood } from '@/domain/finance/alerts';

/** Every face the mascot can make. `MascotMood` (from the finance domain) is a subset. */
export type MascotExpression = MascotMood | 'idle' | 'excited' | 'encouraging' | 'sleeping';
export const MASCOT_EXPRESSIONS: MascotExpression[] = ['idle', 'happy', 'excited', 'concerned', 'encouraging', 'celebrate', 'sleeping'];

export const MASCOT_PALETTE: Record<string, string> = {
  o: '#5C536C', // pixel outline
  l: '#CDB7F6', // lavender body
  h: '#F0E9FC', // highlight
  d: '#B79CEB', // body shade
  e: '#3F3F4A', // eyes / mouth line
  w: '#FFFFFF', // eye glint
  p: '#F4B6CC', // cheeks
  m: '#E8879F', // open mouth
  g: '#C8EBCF', // mint hands
  G: '#8DC79C', // mint hand shade
  s: '#ECE8F4', // ground shadow
  y: '#F7D774', // sparkle
  z: '#7959AD', // sleep "z"
  b: '#9CC5EE', // sweat drop
};

const BODY = [
  '................',
  '..oooo....oooo..',
  '.ohhllo..ollllo.',
  'ohhlllloollllllo',
  'ohlllllllllllldo',
  'ollllllllllllldo',
  'ollllllllllllldo',
  'ollllllllllllldo',
  'ollllllllllllldo',
  'ollllllllllllldo',
  '.ollllllllllldo.',
  '..ollllllllldo..',
  '.ggollllllldogg.',
  '.GG.ollllldo.GG.',
  '.....ollldo.....',
  '......oldo......',
  '.......oo.......',
  '....ssssssss....',
];

type Px = [row: number, col: number, ch: string];

const CHEEKS: Px[] = [[8, 3, 'p'], [8, 4, 'p'], [8, 11, 'p'], [8, 12, 'p']];
const DOT_EYES: Px[] = [[6, 5, 'e'], [7, 5, 'e'], [6, 10, 'e'], [7, 10, 'e']];
const ARC_EYES: Px[] = [[7, 4, 'e'], [6, 5, 'e'], [7, 6, 'e'], [7, 9, 'e'], [6, 10, 'e'], [7, 11, 'e']];
const SMILE: Px[] = [[9, 6, 'e'], [10, 7, 'e'], [10, 8, 'e'], [9, 9, 'e']];

const FACES: Record<MascotExpression, Px[]> = {
  idle: [...DOT_EYES, [9, 7, 'e'], [9, 8, 'e'], ...CHEEKS],
  happy: [...ARC_EYES, ...SMILE, ...CHEEKS],
  excited: [
    [6, 5, 'w'], [6, 6, 'e'], [7, 5, 'e'], [7, 6, 'e'], [6, 9, 'w'], [6, 10, 'e'], [7, 9, 'e'], [7, 10, 'e'],
    [9, 7, 'e'], [9, 8, 'e'], [10, 7, 'm'], [10, 8, 'm'],
    ...CHEEKS, [0, 1, 'y'], [0, 14, 'y'],
  ],
  concerned: [...DOT_EYES, [5, 4, 'e'], [4, 5, 'e'], [4, 10, 'e'], [5, 11, 'e'], [10, 6, 'e'], [9, 7, 'e'], [9, 8, 'e'], [10, 9, 'e'], ...CHEEKS],
  // Over budget: determined and supportive, never shaming.
  encouraging: [...DOT_EYES, [5, 4, 'e'], [5, 5, 'e'], [5, 10, 'e'], [5, 11, 'e'], ...SMILE, ...CHEEKS, [3, 14, 'b'], [4, 14, 'b']],
  serious: [...DOT_EYES, [5, 4, 'e'], [5, 5, 'e'], [5, 10, 'e'], [5, 11, 'e'], ...SMILE, ...CHEEKS, [3, 14, 'b'], [4, 14, 'b']],
  celebrate: [
    ...ARC_EYES, [9, 6, 'e'], [9, 7, 'e'], [9, 8, 'e'], [9, 9, 'e'], [10, 6, 'e'], [10, 7, 'm'], [10, 8, 'm'], [10, 9, 'e'], [11, 7, 'e'], [11, 8, 'e'],
    ...CHEEKS, [0, 0, 'y'], [0, 15, 'y'], [1, 15, 'y'],
  ],
  sleeping: [[7, 4, 'e'], [7, 5, 'e'], [7, 10, 'e'], [7, 11, 'e'], [9, 7, 'e'], [9, 8, 'e'], ...CHEEKS, [0, 12, 'z'], [0, 13, 'z'], [0, 14, 'z']],
};

/** Returns the sprite grid for an expression. `blink` closes open eyes for an idle blink frame. */
export function mascotGrid(mood: MascotExpression, opts: { blink?: boolean } = {}): string[] {
  const rows = BODY.map((r) => r.split(''));
  for (const [r, c, ch] of FACES[mood]) rows[r]![c] = ch;
  if (opts.blink) {
    // Close open eyes: the top eye pixel (row 6) clears and the eye becomes a 2px line on row 7.
    for (let c = 0; c < 16; c++) {
      if (rows[6]![c] !== 'e' && rows[6]![c] !== 'w') continue;
      rows[6]![c] = 'l';
      rows[7]![c] = 'e';
      rows[7]![c < 8 ? c - 1 : c + 1] = 'e';
    }
  }
  return rows.map((r) => r.join(''));
}

/** Whether an expression has open eyes (and therefore can blink). */
export const canBlink = (mood: MascotExpression) => mood === 'idle' || mood === 'concerned' || mood === 'encouraging' || mood === 'serious';

/** Small speech bubble with a pixel heart, shown next to the mascot for warm moments. */
export const BUBBLE_PALETTE: Record<string, string> = { o: '#5C536C', w: '#FFFFFF', r: '#F08FAA' };
export const HEART_BUBBLE = [
  '.ooooooo.',
  'owwwwwwwo',
  'owrrwrrwo',
  'owrrrrrwo',
  'owwrrrwwo',
  'owwwrwwwo',
  '.ooooooo.',
  '..oo.....',
];

export const CHEST_PALETTE: Record<string, string> = {
  o: '#5C536C', w: '#B79CEB', l: '#CDB7F6', m: '#F7E7A8', k: '#5C536C', c: '#F7D774', y: '#FFF8D6',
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

export const COIN_PALETTE: Record<string, string> = { o: '#8F7330', y: '#FFF8D6', g: '#F7E7A8', d: '#E3C566' };
export const COIN = ['..oooo..', '.oyyggo.', 'oyggggdo', 'oygddgdo', 'oggddgdo', 'oggggddo', '.oggddo.', '..oooo..'];
