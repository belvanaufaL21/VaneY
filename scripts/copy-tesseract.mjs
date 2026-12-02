// Copies the OCR engine (worker + WASM core) and Indonesian/English language data from
// node_modules into public/tesseract so OCR is fully self-hosted: no third-party CDN,
// receipt images never leave the device, and everything can be cached for offline use.
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'tesseract');
const files = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz', 'lang/ind.traineddata.gz'],
  ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'lang/eng.traineddata.gz'],
];

let copied = 0;
for (const [src, dest] of files) {
  const from = join(root, src);
  const to = join(out, dest);
  if (!existsSync(from)) {
    console.error(`[copy-tesseract] missing ${src} — run npm install`);
    process.exitCode = 1;
    continue;
  }
  if (existsSync(to) && statSync(to).size === statSync(from).size) continue;
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  copied++;
}
console.warn(`[copy-tesseract] ${copied} file(s) updated in public/tesseract`);
