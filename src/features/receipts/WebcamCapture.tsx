import { useEffect, useRef, useState } from 'react';
import { PixelButton, PixelModal } from '@/components/pixel';

/** Optional webcam capture for Windows laptops. Falls back gracefully when no camera or permission is denied. */
export function WebcamCapture({ onCapture, onClose }: { onCapture: (b: Blob) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = s;
        if (video.current) { video.current.srcObject = s; void video.current.play(); }
      })
      .catch((e: Error) => setError(e.name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera di pengaturan situs browser, atau unggah gambar.' : 'Kamera tidak tersedia di perangkat ini.'));
    return () => { cancelled = true; streamRef.current?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const capture = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    c.toBlob((b) => b && onCapture(b), 'image/jpeg', 0.92);
  };

  return (
    <PixelModal open onClose={onClose} title="Ambil dari webcam" wide footer={<><PixelButton variant="secondary" onClick={onClose}>Batal</PixelButton><PixelButton variant="primary" icon="camera" onClick={capture} disabled={!!error}>Ambil</PixelButton></>}>
      {error ? <p role="alert" className="text-danger">{error}</p> : <video ref={video} playsInline muted className="w-full rounded-2xl bg-charcoal" aria-label="Pratinjau kamera" />}
    </PixelModal>
  );
}
