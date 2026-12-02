import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { peekDb } from '@/data/db';
import { RECEIPT_BUCKET, supabase } from '@/lib/supabase';
import { formatRupiah } from '@/domain/finance/money';

/** Shows receipt metadata and, when stored, the image via a short-lived signed URL (private bucket). */
export function ReceiptPreview({ receiptId }: { receiptId: string }) {
  const receipt = useLiveQuery(async () => peekDb()?.receipts.get(receiptId), [receiptId]);
  const localBlob = useLiveQuery(async () => peekDb()?.receipt_blobs.get(receiptId), [receiptId]);
  const [url, setUrl] = useState<string | null>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!show) return;
    let objectUrl: string | null = null;
    if (localBlob?.blob) {
      objectUrl = URL.createObjectURL(localBlob.blob);
      setUrl(objectUrl);
    } else if (receipt?.storage_path && supabase) {
      void supabase.storage.from(RECEIPT_BUCKET).createSignedUrl(receipt.storage_path, 60).then(({ data }) => setUrl(data?.signedUrl ?? null));
    }
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [show, localBlob, receipt?.storage_path]);

  if (!receipt) return null;
  const hasImage = !!localBlob || !!receipt.storage_path;
  return (
    <div className="space-y-1">
      <p>Dari struk{receipt.merchant ? ` ${receipt.merchant}` : ''}{receipt.total != null ? ` · ${formatRupiah(receipt.total)}` : ''}{receipt.ocr_confidence != null ? ` · OCR ${receipt.ocr_confidence}%` : ''}</p>
      {hasImage ? (
        show ? (url ? <img src={url} alt="Gambar struk" className="max-h-64 border-2 border-border" /> : <p>Memuat gambar…</p>) : (
          <button type="button" className="font-semibold underline" onClick={() => setShow(true)}>Lihat gambar struk</button>
        )
      ) : <p>Gambar tidak disimpan (privasi bawaan).</p>}
    </div>
  );
}
