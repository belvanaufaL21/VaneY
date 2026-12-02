/**
 * OCR runs entirely on-device with Tesseract.js (WASM). The engine and language data are
 * self-hosted under /tesseract (see scripts/copy-tesseract.mjs) and only loaded when the
 * user opens the scanner — never on the dashboard.
 */
export interface OcrProgress {
  status: string;
  progress: number; // 0..1
}

export interface OcrResult {
  text: string;
  confidence: number; // 0..100
}

const STATUS_ID: Record<string, string> = {
  'loading tesseract core': 'Memuat mesin OCR',
  'initializing tesseract': 'Menyiapkan OCR',
  'loading language traineddata': 'Memuat data bahasa',
  'initializing api': 'Menyiapkan OCR',
  'recognizing text': 'Membaca teks struk',
};

export async function recognizeReceipt(image: HTMLCanvasElement | Blob, onProgress: (p: OcrProgress) => void): Promise<OcrResult> {
  const { createWorker } = await import('tesseract.js');
  const base = `${window.location.origin}/tesseract`;
  const worker = await createWorker(['ind', 'eng'], 1, {
    workerPath: `${base}/worker.min.js`,
    corePath: base,
    langPath: `${base}/lang`,
    gzip: true,
    logger: (m: { status: string; progress: number }) => onProgress({ status: STATUS_ID[m.status] ?? 'Memproses', progress: m.progress ?? 0 }),
  });
  try {
    const { data } = await worker.recognize(image);
    return { text: data.text ?? '', confidence: Math.round(data.confidence ?? 0) };
  } finally {
    await worker.terminate();
  }
}
