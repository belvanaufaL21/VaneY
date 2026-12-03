import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ActionKey, PixelBadge, PixelButton, PixelCard, PixelIcon } from '@/components/pixel';
import { Mascot } from '@/components/finance';
import { TransactionForm } from '@/features/transactions/TransactionForm';
import { useAfterSave } from '@/features/transactions/useAfterSave';
import { parseReceiptText, type FieldConfidence, type ParsedReceipt } from '@/domain/receipts/parser';
import { formatRupiah } from '@/domain/finance/money';
import { createRecord, updateRecord } from '@/data/repo';
import { getDb } from '@/data/db';
import { usePrefs } from '@/data/hooks';
import { useAuthStore } from '@/stores/authStore';
import { useMotionReduced } from '@/hooks/usePreferences';
import { uuid } from '@/lib/id';
import { canvasToBlob, loadBitmap, preprocessForOcr, sniffImage, transformImage, validateReceiptFile, type CropBox } from './image';
import { recognizeReceipt, type OcrProgress } from './ocr';
import { WebcamCapture } from './WebcamCapture';

type Stage = 'pick' | 'adjust' | 'scanning' | 'review' | 'failed';

const CONF_LABEL: Record<FieldConfidence, { label: string; tone: 'healthy' | 'attention' | 'warning' | 'over' }> = {
  high: { label: 'Yakin', tone: 'healthy' },
  medium: { label: 'Cek lagi', tone: 'attention' },
  low: { label: 'Tidak pasti', tone: 'warning' },
  missing: { label: 'Tidak terbaca', tone: 'over' },
};

function ConfidenceRow({ label, value, confidence }: { label: string; value: string | null; confidence: FieldConfidence }) {
  const c = CONF_LABEL[confidence];
  return (
    <li className="flex items-center justify-between gap-2 py-1 text-sm">
      <span className="text-ink-muted">{label}</span>
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate font-semibold tabular">{value ?? '—'}</span>
        <PixelBadge tone={c.tone}>{c.label}</PixelBadge>
      </span>
    </li>
  );
}

export function ScanPage() {
  const navigate = useNavigate();
  const reduced = useMotionReduced();
  const prefs = usePrefs();
  const mode = useAuthStore((s) => s.user?.mode);
  const afterSave = useAfterSave();
  const [stage, setStage] = useState<Stage>('pick');
  const [error, setError] = useState<string | null>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [crop, setCrop] = useState<CropBox>({ top: 0, right: 0, bottom: 0, left: 0 });
  const [progress, setProgress] = useState<OcrProgress>({ status: 'Menyiapkan', progress: 0 });
  const [parsed, setParsed] = useState<ParsedReceipt | null>(null);
  const [ocrText, setOcrText] = useState('');
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [webcam, setWebcam] = useState(false);
  const processedBlob = useRef<Blob | null>(null);
  const receiptId = useRef(uuid());
  const cameraInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Live preview of rotation/crop.
  useEffect(() => {
    if (!bitmap) return;
    const canvas = transformImage(bitmap, rotation, crop);
    let url: string | null = null;
    let cancelled = false;
    void canvasToBlob(canvas, 'image/jpeg', 0.7).then((b) => {
      if (cancelled) return;
      url = URL.createObjectURL(b);
      setPreviewUrl(url);
    });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [bitmap, rotation, crop]);

  const handleFile = useCallback(async (file: File | Blob | null | undefined) => {
    setError(null);
    if (!file) return;
    if (file instanceof File) {
      const v = validateReceiptFile(file);
      if (!v.ok) { setError(v.message); return; }
    }
    if (!(await sniffImage(file))) { setError('File bukan gambar yang valid.'); return; }
    try {
      const bmp = await loadBitmap(file);
      setBitmap(bmp);
      setRotation(0);
      setCrop({ top: 0, right: 0, bottom: 0, left: 0 });
      setStage('adjust');
    } catch {
      setError('Gambar tidak dapat dibuka. Coba foto ulang atau pilih gambar lain.');
    }
  }, []);

  const runOcr = async () => {
    if (!bitmap) return;
    setStage('scanning');
    setProgress({ status: 'Menyiapkan gambar', progress: 0 });
    try {
      const transformed = transformImage(bitmap, rotation, crop);
      processedBlob.current = await canvasToBlob(transformed, 'image/webp', 0.75);
      const prepared = await preprocessForOcr(transformed);
      const result = await recognizeReceipt(prepared, setProgress);
      setOcrText(result.text);
      setOcrConfidence(result.confidence);
      const p = parseReceiptText(result.text);
      setParsed(p);
      setStage('review');
    } catch (e) {
      console.error('OCR failed', e instanceof Error ? e.name : 'unknown');
      setError('OCR gagal membaca struk. Gambar tetap tersimpan — kamu bisa mengisi data secara manual.');
      setParsed(null);
      setStage('failed');
    }
  };

  const persistReceipt = async (txId: string, total: number | null, merchant: string | null) => {
    const storeImage = mode === 'cloud' && prefs?.store_receipt_images;
    const existing = await getDb().receipts.get(receiptId.current);
    const data = { transaction_id: txId, merchant, total, ocr_confidence: ocrConfidence, storage_path: null };
    if (existing) await updateRecord('receipts', receiptId.current, data);
    else await createRecord('receipts', { ...data, id: receiptId.current });
    if (storeImage && processedBlob.current) {
      await getDb().receipt_blobs.put({ receipt_id: receiptId.current, blob: processedBlob.current, uploaded: 0 });
    }
  };

  const reset = () => {
    setStage('pick');
    setBitmap(null);
    setPreviewUrl(null);
    setParsed(null);
    setOcrText('');
    setError(null);
    receiptId.current = uuid();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Scan Struk</h1>
        <PixelBadge tone="muted" icon="lock">Diproses di perangkat</PixelBadge>
      </div>

      {stage === 'pick' ? (
        <PixelCard>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); void handleFile(e.dataTransfer.files?.[0]); }}
            className={`flex flex-col items-center gap-4 rounded-2xl border-2 border-dashed p-6 text-center transition-[background-color,border-color] duration-150 ${dragOver ? 'border-primary-strong bg-primary-soft' : 'border-border bg-surface-2/60'}`}
          >
            <Mascot mood="idle" size={72} />
            <p className="max-w-md text-sm text-ink-muted">
              Foto struk dengan kamera, pilih dari galeri, atau seret gambar ke sini (JPG, PNG, WebP, maks 10 MB). Teks dibaca di perangkatmu — tidak dikirim ke layanan AI.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <PixelButton variant="primary" icon="camera" onClick={() => cameraInput.current?.click()}>Ambil foto</PixelButton>
              <PixelButton variant="surface" icon="upload" onClick={() => fileInput.current?.click()}>Pilih gambar</PixelButton>
              {'mediaDevices' in navigator ? (
                <PixelButton variant="secondary" icon="camera" className="hidden lg:inline-flex" onClick={() => setWebcam(true)}>Webcam</PixelButton>
              ) : null}
            </div>
            <p className="hidden text-xs text-ink-muted lg:block">Tips: seret & lepas file struk dari File Explorer.</p>
            {/* capture="environment" opens the rear camera on Android Chrome. */}
            <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          {error ? <p role="alert" className="mt-3 text-sm font-semibold text-danger">{error}</p> : null}
          <div className="mt-4 text-center">
            <PixelButton variant="secondary" size="sm" onClick={() => { setParsed(null); setStage('review'); }}>Isi manual tanpa scan</PixelButton>
          </div>
        </PixelCard>
      ) : null}

      {webcam ? <WebcamCapture onClose={() => setWebcam(false)} onCapture={(blob) => { setWebcam(false); void handleFile(blob); }} /> : null}

      {(stage === 'adjust' || stage === 'scanning' || stage === 'failed' || (stage === 'review' && previewUrl)) && previewUrl ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <PixelCard title="Gambar struk" icon="receipt">
            <div className="checker relative mx-auto flex max-h-[60vh] justify-center overflow-hidden">
              <img src={previewUrl} alt="Pratinjau struk" className="max-h-[60vh] object-contain" />
              {stage === 'scanning' && !reduced ? (
                <motion.div
                  className="absolute inset-x-0 h-1 bg-primary-strong shadow-[0_0_12px_4px_rgb(var(--primary)/0.8)]"
                  initial={{ top: '0%' }}
                  animate={{ top: `${Math.max(2, Math.round(progress.progress * 100))}%` }}
                  transition={{ duration: 0.3, ease: 'linear' }}
                  aria-hidden
                />
              ) : null}
            </div>
            {stage === 'adjust' ? (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <ActionKey size="sm" tone="neutral" icon="rotate" mirror label="Putar kiri" tooltip="top-start" onClick={() => setRotation((r) => r - 90)} />
                  <ActionKey size="sm" tone="neutral" icon="rotate" label="Putar kanan" onClick={() => setRotation((r) => r + 90)} />
                </div>
                <fieldset className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <legend className="mb-1 flex items-center gap-1 font-semibold"><PixelIcon name="crop" size={12} /> Potong tepi</legend>
                  {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
                    <label key={side} className="flex flex-col">
                      <span className="text-xs text-ink-muted">{{ top: 'Atas', bottom: 'Bawah', left: 'Kiri', right: 'Kanan' }[side]} {crop[side]}%</span>
                      <input type="range" min={0} max={45} value={crop[side]} onChange={(e) => setCrop((c) => ({ ...c, [side]: Number(e.target.value) }))} className="" />
                    </label>
                  ))}
                </fieldset>
                <div className="flex flex-wrap justify-between gap-2">
                  <PixelButton variant="secondary" onClick={reset}>Ganti gambar</PixelButton>
                  <PixelButton variant="primary" icon="search" onClick={runOcr}>Baca struk</PixelButton>
                </div>
              </div>
            ) : null}
            {stage === 'scanning' ? (
              <div className="mt-4 space-y-2" aria-live="polite">
                <p className="flex items-center gap-2 text-sm font-semibold"><Mascot mood="excited" size={28} bubble={false} /> {progress.status}… {Math.round(progress.progress * 100)}%</p>
                <div className="pixel-corners-sm h-3 bg-surface-2"><div className="h-full bg-bar-healthy transition-all" style={{ width: `${Math.round(progress.progress * 100)}%` }} /></div>
                <p className="text-xs text-ink-muted">Pemindaian pertama memuat mesin OCR (±8 MB) lalu disimpan untuk penggunaan offline.</p>
              </div>
            ) : null}
            {stage === 'failed' ? (
              <div className="mt-4 space-y-3">
                <p role="alert" className="text-sm font-semibold text-danger">{error}</p>
                <div className="flex flex-wrap gap-2">
                  <PixelButton variant="surface" icon="sync" onClick={() => setStage('adjust')}>Coba lagi</PixelButton>
                  <PixelButton variant="primary" onClick={() => setStage('review')}>Isi manual</PixelButton>
                </div>
              </div>
            ) : null}
          </PixelCard>

          {stage === 'review' ? <ReviewPanel parsed={parsed} ocrConfidence={ocrConfidence} ocrText={ocrText} /> : null}
        </div>
      ) : null}

      {stage === 'review' ? (
        <PixelCard title="Konfirmasi transaksi" icon="check">
          <p className="mb-4 text-sm text-ink-muted">Periksa dan perbaiki data sebelum menyimpan. Tidak ada yang disimpan tanpa konfirmasimu.</p>
          <TransactionForm
            initialType="expense"
            receiptId={previewUrl ? receiptId.current : null}
            prefill={{
              type: 'expense',
              title: parsed?.merchant.value ? `Belanja ${parsed.merchant.value}` : '',
              merchant: parsed?.merchant.value ?? null,
              amount: parsed?.total.value ?? undefined,
              date: parsed?.date.value ?? undefined,
              time: parsed?.time.value ?? undefined,
              notes: parsed?.items.length ? parsed.items.slice(0, 8).map((i) => `${i.name} ${formatRupiah(i.amount)}`).join('\n').slice(0, 480) : null,
              receiptText: ocrText,
            }}
            submitLabel="Simpan transaksi"
            onCancel={reset}
            onSaved={async (tx, prev) => {
              if (previewUrl) await persistReceipt(tx.id, tx.amount, tx.merchant);
              void afterSave(tx, prev);
              navigate('/transactions');
            }}
          />
        </PixelCard>
      ) : null}
    </div>
  );
}

function ReviewPanel({ parsed, ocrConfidence, ocrText }: { parsed: ParsedReceipt | null; ocrConfidence: number | null; ocrText: string }) {
  if (!parsed) return null;
  return (
    <PixelCard title="Hasil pembacaan" icon="magnifier">
      <ul className="divide-y divide-border/25">
        <ConfidenceRow label="Merchant" value={parsed.merchant.value} confidence={parsed.merchant.confidence} />
        <ConfidenceRow label="Tanggal" value={parsed.date.value} confidence={parsed.date.confidence} />
        <ConfidenceRow label="Jam" value={parsed.time.value} confidence={parsed.time.confidence} />
        <ConfidenceRow label="Total bayar" value={parsed.total.value != null ? formatRupiah(parsed.total.value) : null} confidence={parsed.total.confidence} />
        <ConfidenceRow label="Pajak (PPN)" value={parsed.tax.value != null ? formatRupiah(parsed.tax.value) : null} confidence={parsed.tax.confidence} />
        <ConfidenceRow label="Diskon" value={parsed.discount.value != null ? formatRupiah(parsed.discount.value) : null} confidence={parsed.discount.confidence} />
      </ul>
      {parsed.total.source ? <p className="mt-2 text-xs text-ink-muted">Total diambil dari baris: “{parsed.total.source}”</p> : null}
      {ocrConfidence != null ? <p className="mt-1 text-xs text-ink-muted">Keyakinan OCR keseluruhan: {ocrConfidence}%</p> : null}
      {parsed.items.length ? (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold">Item terdeteksi ({parsed.items.length})</summary>
          <ul className="mt-2 space-y-1 text-sm">
            {parsed.items.map((i, idx) => <li key={idx} className="flex justify-between gap-2"><span className="truncate">{i.name}</span><span className="tabular">{formatRupiah(i.amount)}</span></li>)}
          </ul>
        </details>
      ) : null}
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold">Teks mentah OCR</summary>
        <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap bg-surface-2 p-2 text-xs">{ocrText || '(kosong)'}</pre>
      </details>
    </PixelCard>
  );
}
