import React from 'react';
import {AlertTriangle, ArrowUpRight, Radio} from 'lucide-react';
import type {Lang} from '../lib/i18n';
import type {OperationalException} from '../lib/opsIntelligence';

interface ExceptionStripProps {
  lang: Lang;
  exceptions: OperationalException[];
  canLocateOnMap?: boolean;
  onLocateDriver?: (driverName: string) => void;
  onOpenAlerts?: () => void;
}

export const ExceptionStrip: React.FC<ExceptionStripProps> = ({
  lang,
  exceptions,
  canLocateOnMap = false,
  onLocateDriver,
  onOpenAlerts,
}) => {
  if (exceptions.length === 0) return null;

  const isAr = lang === 'ar';
  const criticalCount = exceptions.filter((e) => e.severity === 'critical').length;
  const delayCount = exceptions.filter((e) => e.type === 'delay').length;
  const stopCount = exceptions.filter((e) => e.type === 'long_stop').length;
  const speedCount = exceptions.filter((e) => e.type === 'speeding').length;
  const backlogCount = exceptions.filter((e) => e.type === 'pending_backlog').length;
  const topException = exceptions[0];

  const parts: string[] = [];
  if (speedCount > 0) parts.push(isAr ? `${speedCount} سرعة عالية` : `${speedCount} speeding`);
  if (stopCount > 0) parts.push(isAr ? `${stopCount} توقف طويل` : `${stopCount} long stop`);
  if (delayCount > 0) parts.push(isAr ? `${delayCount} تأخير` : `${delayCount} delayed`);
  if (backlogCount > 0) parts.push(isAr ? `${backlogCount} تراكم معلق` : `${backlogCount} backlog`);

  const toneClass =
    criticalCount > 0
      ? 'border-rose-500/30 bg-rose-500/8 text-rose-700 dark:text-rose-300'
      : 'border-amber-500/30 bg-amber-500/8 text-amber-800 dark:text-amber-300';

  return (
    <div
      className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 ${toneClass}`}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
        <div className="min-w-0 text-[13px] leading-snug">
          <span className="font-semibold">
            {isAr ? `يحتاج تدخل الآن (${exceptions.length})` : `Needs Attention (${exceptions.length})`}
          </span>
          {parts.length > 0 && (
            <span className="opacity-85 ms-2 font-mono tabular-nums text-[12px]">
              {parts.join(' · ')}
            </span>
          )}
          {topException && (
            <div className="text-[12px] opacity-85 truncate mt-0.5">
              {topException.driverName} · {isAr ? topException.titleAr : topException.titleEn} ·{' '}
              <span className="font-mono tabular-nums font-semibold">{topException.metricLabel}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {canLocateOnMap && topException && onLocateDriver && (
          <button
            type="button"
            onClick={() => onLocateDriver(topException.driverName)}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-current/25 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 px-3 text-[12px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'تتبع الآن' : 'Locate'}</span>
          </button>
        )}
        {onOpenAlerts && (
          <button
            type="button"
            onClick={onOpenAlerts}
            className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-current/25 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 px-3 text-[12px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            <span>{isAr ? 'مركز التنبيهات' : 'Open Alerts'}</span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        )}
      </div>
    </div>
  );
};
