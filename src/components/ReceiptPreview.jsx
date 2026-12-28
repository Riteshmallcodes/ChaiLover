import { useEffect } from 'react';

// The finished receipt card, shown right after the camera (or after the
// camera is closed without a photo). Share and Download work exactly like
// the buttons in the receipt section.
export default function ReceiptPreview({ imageUrl, onShare, onDownload, onClose }) {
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

  if (!imageUrl) return null;
  return (
    <div className="chai-camera-backdrop" role="dialog" aria-modal="true" aria-label="Your receipt card">
      <div className="chai-receipt-card-wrap">
        <button
          type="button"
          className="chai-camera-close"
          onClick={onClose}
          aria-label="Close receipt"
        >
          ×
        </button>
        <img src={imageUrl} alt="Your Chai Lover receipt card" className="chai-receipt-img" />
        <div className="chai-receipt-actions">
          <button type="button" className="btn-primary min-h-[52px] flex-1 px-5" onClick={onShare}>
            Share image
          </button>
          <button type="button" className="btn-ghost min-h-[52px] flex-1 px-5" onClick={onDownload}>
            Download PNG
          </button>
        </div>
      </div>
    </div>
  );
}
