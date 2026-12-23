import React, {useState} from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  LogOut,
  Moon,
  Radio,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import {FIREBASE_CONFIG, signInWithGoogle, signOutUser} from '../lib/firebase';
import {getTranslator, type Lang} from '../lib/i18n';
import type {TeamMember} from '../types/ops';
import {PWAInstallButton} from './PWAInstallButton';

interface AuthGateProps {
  mode: 'login' | 'pending' | 'restricted';
  member?: TeamMember | null;
  lang: Lang;
  onToggleLang: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  mode,
  member,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
}) => {
  const t = getTranslator(lang);
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const currentDomain = typeof window !== 'undefined' ? window.location.hostname : '';

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorCode(null);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const e = err as {code?: string; message?: string};
      setErrorCode(e.code || 'auth/error');
      setErrorMsg(e.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyDomain = () => {
    navigator.clipboard.writeText(currentDomain);
    setCopiedDomain(true);
    setTimeout(() => setCopiedDomain(false), 1800);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--ops-bg)] text-[var(--ops-ink)]">
      {/* Clean Top Bar */}
      <header className="h-16 border-b border-[var(--ops-line)] bg-[var(--ops-surface)]/90 backdrop-blur-md">
        <div className="h-full max-w-[1360px] mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg" alt="DAY5" className="w-8 h-8 rounded-xl border border-[var(--ops-line)]" />
            <span className="font-display text-base font-bold tracking-tight">{t('appName')}</span>
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton label={t('installApp')} compact lang={lang} />
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--ops-line)] text-[12px] font-medium ops-muted hover:text-[var(--ops-ink)] hover:bg-[var(--ops-surface-variant)] transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'العربية' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-xl border border-[var(--ops-line)] ops-muted hover:text-[var(--ops-ink)] hover:bg-[var(--ops-surface-variant)] transition-colors cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Architectural Split Workspace Access */}
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 rounded-2xl border border-[var(--ops-line)] bg-[var(--ops-surface)] overflow-hidden">
          {/* Left Identity / Telemetry Summary Panel */}
          <div className="md:col-span-5 p-8 bg-[var(--ops-surface-variant)]/55 border-b md:border-b-0 md:border-e border-[var(--ops-line)] flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-[var(--ops-primary)]">
                <Radio className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'مركز عمليات الميدان' : 'FIELD COMMAND GRID'}</span>
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[var(--ops-ink)] leading-tight">
                {t('appName')}
              </h2>
              <p className="text-[13px] ops-muted leading-relaxed">
                {lang === 'ar'
                  ? 'لوحة قيادة موحدة لمتابعة نسب التوصيل، شيت الفولو أب، البورتال، وتتبع الأسطول المباشر.'
                  : 'Unified command grid for live FDDS & FDPS performance, follow-up operations, portal relay, and fleet telemetry.'}
              </p>
            </div>

            <div className="pt-4 border-t border-[var(--ops-line)] flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono ops-muted">
              <span>FDDS</span>
              <span>·</span>
              <span>FDPS</span>
              <span>·</span>
              <span>FOLLOW-UP</span>
              <span>·</span>
              <span>SMART MONITOR</span>
            </div>
          </div>

          {/* Right Action Card */}
          <div className="md:col-span-7 p-8 md:p-10 flex flex-col justify-center">
            {mode === 'login' && (
              <>
                <div className="mb-7">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ops-ink)] text-balance">
                    {t('signInTitle')}
                  </h1>
                  <p className="mt-2 text-[14px] ops-muted leading-relaxed">
                    {t('signInSubtitle')}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleSignIn}
                  className="w-full flex items-center justify-center gap-3 rounded-xl ops-primary-btn disabled:opacity-60 font-semibold px-5 py-3.5 text-[14px] cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                    />
                  </svg>
                  <span>{busy ? t('signingIn') : t('signInGoogle')}</span>
                </button>

                {errorCode === 'auth/unauthorized-domain' && (
                  <div className="mt-5 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs space-y-2.5">
                    <div className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{t('unauthorizedDomainTitle')}</span>
                    </div>
                    <p className="text-amber-700 dark:text-amber-200/90 leading-relaxed">
                      {t('unauthorizedDomainDesc')}
                    </p>
                    <p className="text-amber-700 dark:text-amber-200/90">{t('unauthorizedDomainSteps')}</p>
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--ops-surface)] border border-amber-200 dark:border-amber-800 px-2.5 py-2 font-mono text-[11px]">
                      <span className="break-all select-all">{currentDomain}</span>
                      <button
                        type="button"
                        onClick={handleCopyDomain}
                        className="inline-flex items-center gap-1 ops-accent-text hover:underline shrink-0 cursor-pointer"
                      >
                        {copiedDomain ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedDomain ? t('copied') : t('copy')}</span>
                      </button>
                    </div>
                    <a
                      href={`https://console.firebase.google.com/project/${FIREBASE_CONFIG.projectId}/authentication/settings`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 w-full rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-medium py-2 px-3 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'ar'
                          ? 'فتح إعدادات النطاقات في Firebase Console'
                          : 'Open Firebase Authorized Domains'}
                      </span>
                    </a>
                  </div>
                )}

                {errorCode && errorCode !== 'auth/unauthorized-domain' && (
                  <div className="mt-4 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
                    {errorMsg}
                  </div>
                )}
              </>
            )}

            {mode === 'pending' && (
              <div className="text-center space-y-4">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
                <h2 className="font-display text-xl font-bold">{t('waitingApprovalTitle')}</h2>
                <p className="text-[14px] ops-muted leading-relaxed">
                  {t('waitingApprovalDesc')}
                </p>
                {member?.email && (
                  <div className="rounded-xl bg-[var(--ops-surface-variant)] px-3 py-2 text-[12px] font-mono ops-muted">
                    {member.email} · {member.status.toUpperCase()}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--ops-line)] px-4 py-2 text-[13px] font-medium hover:bg-[var(--ops-surface-variant)] transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('signOut')}</span>
                </button>
              </div>
            )}

            {mode === 'restricted' && (
              <div className="text-center space-y-4">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h2 className="font-display text-xl font-bold">{t('restrictedTitle')}</h2>
                <p className="text-[14px] ops-muted leading-relaxed">
                  {t('restrictedDesc')} ({member?.status})
                </p>
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--ops-line)] px-4 py-2 text-[13px] font-medium hover:bg-[var(--ops-surface-variant)] transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('signOut')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
