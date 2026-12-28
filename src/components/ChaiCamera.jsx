import { useCallback, useEffect, useRef, useState } from 'react';
import { loadPhotoFile, processPhotoImage } from '../lib/photoCutout.js';

// Small, beautiful camera that opens after the pour animation. One line of
// text only. The photo never leaves the phone: it is processed in the
// browser and placed on today's receipt card. If the camera is refused or
// missing, the gallery button is the way in; the × always closes cleanly
// and the receipt is made without a photo.
export default function ChaiCamera({ onPhoto, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileRef = useRef(null);
  const [facing, setFacing] = useState('user');
  const [ready, setReady] = useState(false);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(false);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    const start = async () => {
      stopStream();
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) setDenied(true);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1080 }, height: { ideal: 1350 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setDenied(false);
        setReady(true);
      } catch {
        if (!cancelled) setDenied(true);
      }
    };
    start();
    return () => { cancelled = true; };
  }, [facing, stopStream]);

  useEffect(() => stopStream, [stopStream]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !ready || busy) return;
    setBusy(true);
    setFlash(true);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 900;
    const ctx = canvas.getContext('2d');
    if (facing === 'user') {
      // Match the mirrored preview, like every selfie camera.
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const img = new Image();
    img.onload = () => {
      stopStream();
      onPhoto(processPhotoImage(img));
    };
    img.onerror = () => { setBusy(false); setFlash(false); };
    img.src = canvas.toDataURL('image/png');
  };

  const pickFromGallery = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy) return;
    setBusy(true);
    try {
      const photo = await loadPhotoFile(file);
      stopStream();
      onPhoto(photo);
    } catch {
      setBusy(false);
    }
  };

  return (
    <div className="chai-camera-backdrop" role="dialog" aria-modal="true" aria-label="Add your photo to the receipt">
      <div className="chai-camera-card">
        <button
          type="button"
          className="chai-camera-close"
          onClick={() => { stopStream(); onClose(); }}
          aria-label="Close camera"
        >
          ×
        </button>

        <div className="chai-camera-view">
          {!denied && (
            <video
              ref={videoRef}
              className="chai-camera-video"
              style={{ transform: facing === 'user' ? 'scaleX(-1)' : 'none' }}
              playsInline
              muted
              autoPlay
            />
          )}
          {denied && (
            <div className="chai-camera-denied" aria-hidden="true">
              <span className="chai-camera-denied-kulhad">☕</span>
            </div>
          )}
          <div className="chai-camera-frame" aria-hidden="true" />
          {flash && <div className="chai-camera-flash" aria-hidden="true" />}
        </div>

        <p className="chai-camera-note">
          Your photo goes on today&apos;s receipt. It stays on your phone.
        </p>

        <div className="chai-camera-controls">
          <button
            type="button"
            className="chai-camera-side"
            onClick={() => fileRef.current?.click()}
            aria-label="Choose a photo from your gallery"
            disabled={busy}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="m5 17 4.5-4.5 3 3L16 12l3 3" />
            </svg>
          </button>

          <button
            type="button"
            className="chai-camera-shutter"
            onClick={denied ? () => fileRef.current?.click() : capture}
            aria-label={denied ? 'Choose a photo from your gallery' : 'Take photo'}
            disabled={busy || (!denied && !ready)}
          >
            <span aria-hidden="true" />
          </button>

          <button
            type="button"
            className="chai-camera-side"
            onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
            aria-label="Switch front and back camera"
            disabled={busy || denied}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-2.3-5.6" />
              <path d="M20 3v4h-4" />
            </svg>
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={pickFromGallery}
          aria-label="Choose a photo from your gallery"
        />
      </div>
    </div>
  );
}
