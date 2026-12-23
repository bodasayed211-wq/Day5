import React, {useState} from 'react';
import {Check, Copy, Download, Laptop, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import type {Lang} from '../lib/i18n';

interface Props {
  label: string;
  compact?: boolean;
  lang?: Lang;
}

export const PWAInstallButton: React.FC<Props> = ({label, compact = false, lang}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) return null;

  const resolvedLang: Lang =
    lang ||
    (typeof document !== 'undefined' && document.documentElement.lang === 'ar' ? 'ar' : 'en');
  const isAr = resolvedLang === 'ar';

  const handleAction = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleCopyLink = () => {
    if (typeof window === 'undefined') return;
    navigator.clipboard.writeText(window.location.href).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <>
      <button
        onClick={handleAction}
        type="button"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/65 text-[var(--ops-ink)] font-semibold hover:bg-[var(--ops-surface-variant)] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2.5 py-1.5 text-[12px]' : 'px-4 py-2 text-[13px]'
        }`}
        title={label}
      >
        <Download className="w-3.5 h-3.5 shrink-0 text-[var(--ops-primary)]" />
        <span className={compact ? 'hidden sm:inline' : ''}>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[var(--ops-surface)] border border-[var(--ops-line)] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--ops-primary-container)] text-[var(--ops-primary)] flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-[15px] font-bold text-[var(--ops-ink)]">
                    {isAr ? 'تحميل وتثبيت برنامج DAY5' : 'Download & Install DAY5'}
                  </h3>
                  <p className="text-[12px] ops-muted">
                    {isAr
                      ? 'ثبّت البرنامج كأيقونة مستقلة على الويندوز أو الموبايل'
                      : 'Install DAY5 as a standalone app on Windows or Mobile'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-[var(--ops-muted)] hover:bg-[var(--ops-surface-variant)] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-[12.5px] leading-relaxed">
              {!isIOS && (
                <div className="rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/45 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--ops-ink)]">
                    <Laptop className="w-3.5 h-3.5 text-[var(--ops-primary)] shrink-0" />
                    <span>{isAr ? 'الكمبيوتر (Windows — Chrome / Edge)' : 'Desktop (Chrome / Edge)'}</span>
                  </div>
                  <p className="ops-muted">
                    {isAr
                      ? 'افتح الرابط في تبويب متصفح مستقل، ثم اضغط أيقونة التثبيت في شريط العنوان أو القائمة (⋮) ← تثبيت DAY5 لينزل على سطح المكتب.'
                      : 'Open the link in a standalone tab, then click the Install icon in the address bar or menu (⋮) → Install DAY5.'}
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/45 p-3 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--ops-ink)]">
                  <Smartphone className="w-3.5 h-3.5 text-[var(--ops-primary)] shrink-0" />
                  <span>
                    {isIOS
                      ? isAr
                        ? 'آيفون / آيباد (Safari)'
                        : 'iPhone / iPad (Safari)'
                      : isAr
                        ? 'الموبايل (Android Chrome / iPhone Safari)'
                        : 'Mobile (Android Chrome / iPhone Safari)'}
                  </span>
                </div>
                <p className="ops-muted">
                  {isIOS
                    ? isAr
                      ? 'اضغط زر المشاركة (Share) أسفل Safari ← اختر "إضافة إلى الشاشة الرئيسية".'
                      : 'Tap Share in Safari → Add to Home Screen.'
                    : isAr
                      ? 'في أندرويد Chrome اضغط (⋮) ← تثبيت التطبيق. وفي آيفون Safari اضغط مشاركة ← إضافة إلى الشاشة الرئيسية.'
                      : 'On Android Chrome tap (⋮) → Install app. On iPhone Safari tap Share → Add to Home Screen.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl ops-primary-btn py-2.5 px-3 text-[12.5px] font-semibold cursor-pointer"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copiedUrl
                    ? isAr
                      ? 'تم نسخ الرابط'
                      : 'Link copied'
                    : isAr
                      ? 'نسخ رابط البرنامج'
                      : 'Copy App Link'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-xl border border-[var(--ops-line)] py-2.5 px-4 text-[12.5px] font-medium hover:bg-[var(--ops-surface-variant)] transition-colors cursor-pointer"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
