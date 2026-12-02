/** Local receipt image handling: validation, rotation/crop, and OCR-oriented preprocessing. */

export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_DIMENSION = 1800;

export type ImageValidation = { ok: true } | { ok: false; message: string };

export function validateReceiptFile(file: File): ImageValidation {
  if (!ACCEPTED_TYPES.includes(file.type)) return { ok: false, message: 'Format tidak didukung. Gunakan JPG, PNG, atau WebP.' };
  if (file.size > MAX_FILE_BYTES) return { ok: false, message: 'Ukuran gambar maksimal 10 MB.' };
  if (file.size === 0) return { ok: false, message: 'File kosong atau rusak.' };
  return { ok: true };
}

/** Checks magic bytes so a renamed non-image file is rejected even if its MIME type claims otherwise. */
export async function sniffImage(file: Blob): Promise<boolean> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const webp = b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
  return jpg || png || webp;
}

export async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  return createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
}

export interface CropBox { top: number; right: number; bottom: number; left: number } // percentages 0..45

/** Applies rotation (multiples of 90°) and crop, downscaling to a sensible OCR resolution. */
export function transformImage(bitmap: ImageBitmap, rotation: number, crop: CropBox): HTMLCanvasElement {
  const rot = ((rotation % 360) + 360) % 360;
  const sx = Math.round((bitmap.width * crop.left) / 100);
  const sy = Math.round((bitmap.height * crop.top) / 100);
  const sw = Math.max(1, bitmap.width - sx - Math.round((bitmap.width * crop.right) / 100));
  const sh = Math.max(1, bitmap.height - sy - Math.round((bitmap.height * crop.bottom) / 100));
  const scale = Math.min(1, MAX_DIMENSION / Math.max(sw, sh));
  const w = Math.round(sw * scale);
  const h = Math.round(sh * scale);
  const canvas = document.createElement('canvas');
  const swap = rot === 90 || rot === 270;
  canvas.width = swap ? h : w;
  canvas.height = swap ? w : h;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.drawImage(bitmap, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
  return canvas;
}

/**
 * Grayscale + contrast stretch (2nd–98th percentile). Improves OCR on faded thermal receipts
 * without heavy thresholding that would destroy thin digits. Runs in chunks to stay responsive.
 */
/**
 * Contrast-stretch bounds from a grayscale histogram (2% clipping on each side).
 * Sparse receipts (text < 2% of pixels) would put both bounds on the paper white and turn the
 * whole image black, so when the clipped range collapses we fall back to the true min/max.
 */
export function contrastBounds(hist: ArrayLike<number>): { lo: number; hi: number } {
  let total = 0;
  for (let v = 0; v < 256; v++) total += hist[v] ?? 0;
  let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v] ?? 0; if (acc > total * 0.02) { lo = v; break; } }
  acc = 0;
  for (let v = 255; v >= 0; v--) { acc += hist[v] ?? 0; if (acc > total * 0.02) { hi = v; break; } }
  if (hi - lo < 64) {
    let min = 0, max = 255;
    while (min < 255 && !(hist[min] ?? 0)) min++;
    while (max > 0 && !(hist[max] ?? 0)) max--;
    if (max - min < 64) return { lo: 0, hi: 255 }; // flat image: leave as is
    return { lo: min, hi: max };
  }
  return { lo, hi };
}

export async function preprocessForOcr(source: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const g = (d[i]! * 299 + d[i + 1]! * 587 + d[i + 2]! * 114) / 1000;
    d[i] = g;
    hist[g | 0]!++;
  }
  const { lo, hi } = contrastBounds(hist);
  const range = Math.max(1, hi - lo);
  const CHUNK = 4 * 250_000;
  for (let start = 0; start < d.length; start += CHUNK) {
    const end = Math.min(d.length, start + CHUNK);
    for (let i = start; i < end; i += 4) {
      const v = Math.max(0, Math.min(255, ((d[i]! - lo) * 255) / range));
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
    await new Promise((r) => setTimeout(r, 0)); // yield to keep the UI smooth on low-end Android
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/webp', quality = 0.8): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal memproses gambar'))), type, quality));
}
