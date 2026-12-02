// Generates Vaney's original pixel-art app icon (Koin, the lavender heart mascot) as PNG and SVG.
// Pure Node (zlib) PNG encoder — no image dependencies. Output: public/icons/*
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const fromHex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const C = {
  // "Elegant White & Pastel Pixel": soft lavender tile with Koin, the lavender heart mascot.
  bg: fromHex('#F0E9FC'),
};
// Mirrors MASCOT_PALETTE in src/assets/sprites/mascot.ts.
const PALETTE = {
  o: fromHex('#5C536C'), l: fromHex('#CDB7F6'), h: fromHex('#F0E9FC'), d: fromHex('#B79CEB'), e: fromHex('#3F3F4A'),
  p: fromHex('#F4B6CC'), g: fromHex('#C8EBCF'), G: fromHex('#8DC79C'), w: fromHex('#FFFFFF'),
};
// mascotGrid('happy') rows 1–16 (the blank top row and ground shadow are dropped to fit 16×16).
const KOIN = [
  '..oooo....oooo..', '.ohhllo..ollllo.', 'ohhlllloollllllo', 'ohlllllllllllldo',
  'ollllllllllllldo', 'ollllellllellldo', 'olllelellelelldo', 'ollppllllllppldo',
  'olllllellelllldo', '.ollllleelllldo.', '..ollllllllldo..', '.ggollllllldogg.',
  '.GG.ollllldo.GG.', '.....ollldo.....', '......oldo......', '.......oo.......',
];

/** 32×32 content grid (null = transparent): the 16×16 mascot at 2×. */
function drawContent() {
  const g = Array.from({ length: 32 }, () => Array(32).fill(null));
  KOIN.forEach((row, y) => [...row].forEach((ch, x) => {
    const c = PALETTE[ch];
    if (!c) return;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) g[y * 2 + dy][x * 2 + dx] = c;
  }));
  return g;
}

/** Composes an RGBA pixel buffer of `size`×`size`. */
function render(size, { maskable }) {
  const px = new Uint8Array(size * size * 4);
  const content = drawContent();
  const put = (x, y, c) => { const i = (y * size + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = c[3]; };
  // Background: maskable = full bleed; any = stepped-corner tile.
  const step = Math.max(1, Math.round(size / 32));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!maskable) {
      const cxp = Math.min(x, size - 1 - x), cyp = Math.min(y, size - 1 - y);
      if ((cxp < step && cyp < step * 3) || (cxp < step * 2 && cyp < step * 2) || (cxp < step * 3 && cyp < step)) continue;
    }
    put(x, y, C.bg);
  }
  // Content area: any = 26/32 of icon; maskable = inside 60% safe zone.
  const area = maskable ? Math.floor(size * 0.6) : Math.floor((size * 26) / 32);
  const scale = Math.max(1, Math.floor(area / 32));
  const off = Math.floor((size - scale * 32) / 2);
  for (let gy = 0; gy < 32; gy++) for (let gx = 0; gx < 32; gx++) {
    const c = content[gy][gx];
    if (!c) continue;
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) put(off + gx * scale + dx, off + gy * scale + dy, c);
  }
  return px;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, px) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; Buffer.from(px.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

for (const [name, size, maskable] of [['icon-192', 192, false], ['icon-512', 512, false], ['maskable-192', 192, true], ['maskable-512', 512, true], ['favicon-48', 48, false]]) {
  writeFileSync(join(outDir, `${name}.png`), png(size, render(size, { maskable })));
}

// SVG favicon (crisp at any size)
const content = drawContent();
const hex = (c) => `#${c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`;
let rects = '';
for (let y = 0; y < 32; y++) {
  let x = 0;
  while (x < 32) {
    const c = content[y][x];
    if (!c) { x++; continue; }
    let e = x + 1;
    while (e < 32 && content[y][e] === c) e++;
    rects += `<rect x="${x + 2}" y="${y + 2}" width="${e - x}" height="1" fill="${hex(c)}"/>`;
    x = e;
  }
}
writeFileSync(
  join(outDir, 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" shape-rendering="crispEdges"><path d="M2 0h32v2h2v32h-2v2H2v-2H0V2h2z" fill="${hex(C.bg)}"/>${rects}</svg>`,
);
console.warn('[generate-icons] wrote public/icons');
