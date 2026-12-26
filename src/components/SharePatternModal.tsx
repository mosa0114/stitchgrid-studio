import React, { useEffect, useMemo, useState } from 'react';
import { X, Copy, Check, Share2, Download, QrCode, Link2 } from 'lucide-react';
import QRCode from 'qrcode';
import { useStudioStore } from '../store/useStudioStore';
import { buildShareableUrl } from '../utils/shareEngine';

export const SharePatternModal: React.FC = () => {
  const { lang, shareModalOpen, setShareModalOpen, projectTitle, pixelGrid } = useStudioStore();
  const isAr = lang === 'ar';

  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrTooLarge, setQrTooLarge] = useState(false);

  const shareUrl = useMemo(() => {
    if (!shareModalOpen) return '';
    return buildShareableUrl(projectTitle, pixelGrid);
  }, [shareModalOpen, projectTitle, pixelGrid]);

  useEffect(() => {
    if (!shareModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShareModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shareModalOpen, setShareModalOpen]);

  useEffect(() => {
    if (!shareModalOpen || !shareUrl) return;
    if (shareUrl.length > 2600) {
      setQrTooLarge(true);
      setQrDataUrl('');
      return;
    }
    setQrTooLarge(false);
    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#1A060A', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => {
        setQrTooLarge(true);
        setQrDataUrl('');
      });
  }, [shareModalOpen, shareUrl]);

  if (!shareModalOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${projectTitle} — E∞M`,
          text: isAr
            ? `افتح باترون "${projectTitle}" مباشرةً في تطبيق E∞M:`
            : `Open "${projectTitle}" directly in E∞M:`,
          url: shareUrl,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      handleCopy();
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.download = 'eim-pattern-qr.png';
    link.href = qrDataUrl;
    link.click();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'مشاركة الباترون برابط مباشر ورمز QR' : 'Share Pattern via Direct Link & QR'}
      data-testid="share-pattern-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
      onClick={() => setShareModalOpen(false)}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-[#D5DCE4] shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] flex items-center justify-center">
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#1E293B]">
                {isAr ? 'مشاركة الباترون برابط مباشر أو QR' : 'Share Pattern Link & QR Code'}
              </h2>
              <p className="text-[11px] text-[#52637A]">
                {isAr
                  ? 'بدون حساب وبدون خادم — يفتح الباترون فوراً على جهاز صديقك'
                  : 'Zero-server instant sharing — opens directly on any phone or PC'}
              </p>
            </div>
          </div>
          <button
            aria-label={isAr ? 'إغلاق' : 'Close'}
            onClick={() => setShareModalOpen(false)}
            className="p-1.5 rounded-full hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          {/* Local Offline QR Code */}
          <div className="flex flex-col items-center gap-2 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            {qrDataUrl ? (
              <>
                <img
                  src={qrDataUrl}
                  alt="Pattern QR Code"
                  data-testid="share-qr-image"
                  className="w-48 h-48 rounded-lg border border-[#CBD5E1] bg-white p-1.5 shadow-2xs"
                />
                <span className="text-[11px] text-[#475569] text-center">
                  {isAr
                    ? 'وجّه كاميرا أي هاتف نحو الرمز لفتح الباترون فوراً'
                    : 'Scan with any phone camera to open this pattern instantly'}
                </span>
                <button
                  onClick={handleDownloadQr}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-[11px] font-semibold text-[#334155] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حفظ صورة QR' : 'Save QR PNG'}</span>
                </button>
              </>
            ) : qrTooLarge ? (
              <div className="text-center text-xs text-[#64748B] py-4">
                {isAr
                  ? 'هذا الباترون مفصّل جداً لرمز QR، يمكنك مشاركته بالرابط المباشر أدناه أو بتصدير ملف مشروع (.json).'
                  : 'Pattern is too detailed for a QR image — share the direct link below or export .json.'}
              </div>
            ) : null}
          </div>

          {/* Direct Shareable URL */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-[#334155] flex items-center gap-1">
              <Link2 className="w-3.5 h-3.5 text-[#991B1B]" />
              <span>{isAr ? 'رابط الباترون المباشر (لواتساب وتليجرام)' : 'Direct Pattern Link'}</span>
            </label>
            <div className="flex gap-1.5" dir="ltr">
              <input
                type="text"
                readOnly
                value={shareUrl}
                data-testid="share-url-input"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] font-mono-num bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg text-[#334155]"
              />
              <button
                data-testid="copy-share-url-btn"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{isAr ? (copied ? 'نُسخ!' : 'نسخ') : copied ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <button
            onClick={handleNativeShare}
            className="w-full py-2.5 px-3 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>{isAr ? 'مشاركة مباشرة عبر تطبيقات الهاتف' : 'Share via Apps'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
