import React, {useEffect, useState} from 'react';
import {Check, Copy, ExternalLink, Image as ImageIcon, Package, X} from 'lucide-react';
import {getTranslator, type Lang} from '../lib/i18n';

interface ItemDescriptionModalProps {
  description: string | null;
  trackingId?: string;
  lang: Lang;
  onClose: () => void;
}

export const ItemDescriptionModal: React.FC<ItemDescriptionModalProps> = ({
  description,
  trackingId,
  lang,
  onClose,
}) => {
  const t = getTranslator(lang);
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [failedIdx, setFailedIdx] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (!description) return;
    let active = true;
    setLoading(true);
    setImages([]);
    setFailedIdx({});

    fetch(`/api/product-images?q=${encodeURIComponent(description)}`)
      .then((res) => (res.ok ? res.json() : {images: []}))
      .then((data: {images?: string[]}) => {
        if (active) {
          setImages(Array.isArray(data.images) ? data.images.slice(0, 3) : []);
        }
      })
      .catch(() => {
        if (active) setImages([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [description]);

  if (!description) return null;

  const googleImagesUrl = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(description)}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(description);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[var(--ops-line)] bg-[var(--ops-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--ops-line)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Package className="w-4 h-4 ops-accent-text shrink-0" />
            <h3 className="text-base font-semibold text-[var(--ops-ink)] truncate">
              {t('itemPhotosTitle')}
            </h3>
            {trackingId && (
              <span className="font-mono text-xs ops-muted shrink-0">
                · {trackingId}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label={t('close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {description}
              </p>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t('copied') : t('copy')}</span>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Google Images (Top 3)
              </span>
              <a
                href={googleImagesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl ops-primary-btn px-3 py-1.5 text-xs font-medium transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{t('openGoogleImages')}</span>
              </a>
            </div>

            {loading ? (
              <div className="grid grid-cols-3 gap-3">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="aspect-square rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/60 animate-pulse"
                  />
                ))}
              </div>
            ) : images.length > 0 ? (
              <div className="grid grid-cols-3 gap-3">
                {images.map((src, idx) => (
                  <a
                    key={src}
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative aspect-square rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 overflow-hidden flex items-center justify-center"
                  >
                    {!failedIdx[idx] ? (
                      <img
                        src={src}
                        alt={`${description} preview ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedIdx((prev) => ({...prev, [idx]: true}))}
                        className="w-full h-full object-contain p-1 group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center p-3 text-center text-slate-400">
                        <ImageIcon className="w-6 h-6 mb-1" />
                        <span className="text-[11px] line-clamp-2">{description}</span>
                      </div>
                    )}
                  </a>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {t('noPhotosFound')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
