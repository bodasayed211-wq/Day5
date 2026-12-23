import React, {useDeferredValue, useMemo, useState} from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Info,
  Printer,
  Radio,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import type {Lang} from '../lib/i18n';
import {
  DEFAULT_ALERT_RULES,
  exportShiftReportExcel,
  formatShiftSummaryText,
  isExceptionActive,
  playGentleAlertChime,
  type AlertRules,
  type AlertStateMap,
  type ExceptionSeverity,
  type ExceptionType,
  type OperationalException,
  type RankedDriverRow,
} from '../lib/opsIntelligence';
import type {LiveDashboardDoc} from '../types/ops';

interface OpsAlertsAndReportsViewProps {
  lang: Lang;
  fddsDoc: LiveDashboardDoc | null;
  fdpsDoc: LiveDashboardDoc | null;
  defaultTargetRate: number;
  activeFollowUpCount: number;
  exceptions: OperationalException[];
  leaderboard: RankedDriverRow[];
  alertRules: AlertRules;
  onChangeAlertRules: (next: AlertRules) => void;
  alertStates: AlertStateMap;
  onAcknowledgeAlert: (id: string) => void;
  onSnoozeAlert: (id: string, minutes: number) => void;
  onRestoreAlert: (id: string) => void;
  onClearAllAlertStates: () => void;
  canLocateOnMap: boolean;
  onLocateDriver: (driverName: string) => void;
  onJumpToFollowUp: (driverName: string) => void;
}

export const OpsAlertsAndReportsView: React.FC<OpsAlertsAndReportsViewProps> = ({
  lang,
  fddsDoc,
  fdpsDoc,
  defaultTargetRate,
  activeFollowUpCount,
  exceptions,
  leaderboard,
  alertRules,
  onChangeAlertRules,
  alertStates,
  onAcknowledgeAlert,
  onSnoozeAlert,
  onRestoreAlert,
  onClearAllAlertStates,
  canLocateOnMap,
  onLocateDriver,
  onJumpToFollowUp,
}) => {
  const isAr = lang === 'ar';
  const [subTab, setSubTab] = useState<'alerts' | 'leaderboard'>('alerts');
  const [showRulesDrawer, setShowRulesDrawer] = useState(false);

  // Alerts filters
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [severityFilter, setSeverityFilter] = useState<'all' | ExceptionSeverity>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ExceptionType>('all');
  const [showHandled, setShowHandled] = useState(false);

  // Leaderboard filters
  const [boardSearch, setBoardSearch] = useState('');
  const deferredBoardSearch = useDeferredValue(boardSearch);
  const [boardFilter, setBoardFilter] = useState<'all' | 'attention' | 'gps'>('all');

  const [copiedSummary, setCopiedSummary] = useState(false);

  const nowMs = Date.now();
  const activeExceptions = useMemo(
    () => exceptions.filter((e) => isExceptionActive(e, alertStates, nowMs)),
    [exceptions, alertStates, nowMs],
  );
  const handledCount = exceptions.length - activeExceptions.length;

  const filteredAlerts = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return exceptions.filter((e) => {
      const isActive = isExceptionActive(e, alertStates, nowMs);
      if (!showHandled && !isActive) return false;
      if (severityFilter !== 'all' && e.severity !== severityFilter) return false;
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      if (q) {
        const hay = `${e.driverName} ${e.titleAr} ${e.titleEn} ${e.detailAr} ${e.detailEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exceptions, alertStates, nowMs, showHandled, severityFilter, typeFilter, deferredSearch]);

  const filteredLeaderboard = useMemo(() => {
    const q = deferredBoardSearch.trim().toLowerCase();
    return leaderboard.filter((r) => {
      if (boardFilter === 'attention' && r.status !== 'attention') return false;
      if (boardFilter === 'gps' && !r.hasGps) return false;
      if (q && !`${r.driverName} ${r.routeCode}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [leaderboard, deferredBoardSearch, boardFilter]);

  const counts = useMemo(() => {
    return {
      critical: activeExceptions.filter((e) => e.severity === 'critical').length,
      warning: activeExceptions.filter((e) => e.severity === 'warning').length,
      delay: activeExceptions.filter((e) => e.type === 'delay').length,
      stop: activeExceptions.filter((e) => e.type === 'long_stop').length,
      speed: activeExceptions.filter((e) => e.type === 'speeding').length,
    };
  }, [activeExceptions]);

  const handleCopySummary = () => {
    const text = formatShiftSummaryText({
      lang,
      fddsDoc,
      fdpsDoc,
      defaultTargetRate,
      activeFollowUpCount,
      exceptions: activeExceptions,
      leaderboard,
    });
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 1800);
  };

  const handleExportExcel = () => {
    exportShiftReportExcel({leaderboard, exceptions, lang});
  };

  const handleToggleBrowserNotify = async () => {
    if (!alertRules.browserNotifyEnabled) {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        try {
          await Notification.requestPermission();
        } catch {
          // ignore
        }
      }
    }
    onChangeAlertRules({...alertRules, browserNotifyEnabled: !alertRules.browserNotifyEnabled});
  };

  const hasAnyGpsRow = leaderboard.some((r) => r.hasGps);

  const severityLabel = (s: ExceptionSeverity) => {
    if (s === 'critical') return isAr ? 'حرج' : 'Critical';
    if (s === 'warning') return isAr ? 'تحذير' : 'Warning';
    return isAr ? 'معلومة' : 'Info';
  };

  const typeLabel = (tp: ExceptionType) => {
    switch (tp) {
      case 'speeding':
        return isAr ? 'سرعة' : 'Speeding';
      case 'long_stop':
        return isAr ? 'توقف طويل' : 'Long stop';
      case 'delay':
        return isAr ? 'تأخير' : 'Delay';
      case 'pending_backlog':
        return isAr ? 'تراكم معلق' : 'Backlog';
      case 'out_of_station':
        return isAr ? 'خارج المحطة' : 'Out of zone';
      case 'stale_gps':
        return isAr ? 'إشارة GPS' : 'Stale GPS';
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ops-ink)]">
            {isAr ? 'التنبيهات والتقارير' : 'Alerts & Shift Reports'}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] ops-muted tabular-nums">
            <span>
              {isAr ? `${activeExceptions.length} تنبيه نشط` : `${activeExceptions.length} active alerts`}
            </span>
            <span aria-hidden="true">·</span>
            <span className={counts.critical > 0 ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>
              {isAr ? `${counts.critical} حرج` : `${counts.critical} critical`}
            </span>
            <span aria-hidden="true">·</span>
            <span>{isAr ? `${leaderboard.length} مندوب` : `${leaderboard.length} drivers`}</span>
            {handledCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{isAr ? `${handledCount} تمت معالجته` : `${handledCount} handled`}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopySummary}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface)] hover:bg-[var(--ops-surface-variant)] px-3.5 py-2 text-[13px] font-medium text-[var(--ops-ink)] transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedSummary ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5 ops-muted" />
            )}
            <span>
              {copiedSummary
                ? isAr ? 'تم نسخ الملخص' : 'Summary Copied'
                : isAr ? 'ملخص واتساب' : 'Shift Summary'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface)] hover:bg-[var(--ops-surface-variant)] px-3.5 py-2 text-[13px] font-medium text-[var(--ops-ink)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 ops-muted" />
            <span>{isAr ? 'تصدير Excel' : 'Export Excel'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface)] hover:bg-[var(--ops-surface-variant)] px-3.5 py-2 text-[13px] font-medium text-[var(--ops-ink)] transition-colors whitespace-nowrap cursor-pointer print:hidden"
          >
            <Printer className="w-3.5 h-3.5 ops-muted" />
            <span>{isAr ? 'طباعة' : 'Print'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRulesDrawer(true)}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl ops-primary-btn px-4 py-2 text-[13px] font-semibold whitespace-nowrap cursor-pointer print:hidden"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{isAr ? 'قواعد التنبيه' : 'Alert Rules'}</span>
          </button>
        </div>
      </div>

      {/* Single-Elevation Summary Strip */}
      <div className="ops-panel overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-[var(--ops-line)] lg:divide-x lg:rtl:divide-x-reverse">
          <div className="p-4 sm:p-5">
            <div className="text-[12px] font-medium ops-muted">{isAr ? 'حالات حرجة' : 'Critical'}</div>
            <div className={`mt-1.5 text-2xl sm:text-3xl font-mono font-semibold tabular-nums ${counts.critical > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--ops-ink)]'}`}>
              {counts.critical}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-[12px] font-medium ops-muted">{isAr ? 'توقف طويل' : 'Long Stops'}</div>
            <div className={`mt-1.5 text-2xl sm:text-3xl font-mono font-semibold tabular-nums ${counts.stop > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-[var(--ops-ink)]'}`}>
              {counts.stop}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-[12px] font-medium ops-muted">{isAr ? 'تأخر توصيل' : 'Delayed Drivers'}</div>
            <div className={`mt-1.5 text-2xl sm:text-3xl font-mono font-semibold tabular-nums ${counts.delay > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--ops-ink)]'}`}>
              {counts.delay}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-[12px] font-medium ops-muted">{isAr ? 'تجاوز سرعة' : 'Speeding'}</div>
            <div className={`mt-1.5 text-2xl sm:text-3xl font-mono font-semibold tabular-nums ${counts.speed > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--ops-ink)]'}`}>
              {counts.speed}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Segmented Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/60">
          <button
            type="button"
            onClick={() => setSubTab('alerts')}
            className={`min-h-[38px] inline-flex items-center gap-2 rounded-lg px-4 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'alerts'
                ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold'
                : 'text-[var(--ops-muted)] hover:text-[var(--ops-ink)]'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{isAr ? 'التنبيهات الذكية' : 'Smart Alerts'}</span>
            <span className="font-mono tabular-nums text-[11px] opacity-80">{activeExceptions.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('leaderboard')}
            className={`min-h-[38px] inline-flex items-center gap-2 rounded-lg px-4 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'leaderboard'
                ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold'
                : 'text-[var(--ops-muted)] hover:text-[var(--ops-ink)]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{isAr ? 'ترتيب الفريق والتقارير' : 'Leaderboard & Reports'}</span>
          </button>
        </div>

        {subTab === 'alerts' && handledCount > 0 && (
          <div className="flex items-center gap-3 text-[12px]">
            <button
              type="button"
              onClick={() => setShowHandled((v) => !v)}
              className="min-h-[36px] text-[var(--ops-primary)] font-medium hover:underline cursor-pointer"
            >
              {showHandled
                ? isAr ? 'إخفاء المعالَج' : 'Hide handled'
                : isAr ? `إظهار المعالَج (${handledCount})` : `Show handled (${handledCount})`}
            </button>
            <button
              type="button"
              onClick={onClearAllAlertStates}
              className="min-h-[36px] inline-flex items-center gap-1 ops-muted hover:text-[var(--ops-ink)] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{isAr ? 'استعادة الكل' : 'Reset'}</span>
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: SMART ALERTS */}
      {subTab === 'alerts' && (
        <div className="ops-panel overflow-hidden">
          {/* Toolbar */}
          <div className="p-4 border-b border-[var(--ops-line)] flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 ops-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? 'ابحث باسم المندوب أو نوع التنبيه...' : 'Search driver or alert...'}
                className="w-full min-h-[42px] rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] ps-9 pe-3 text-[13px] text-[var(--ops-ink)] placeholder:text-[var(--ops-muted)] focus:outline-none focus:border-[var(--ops-primary)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as 'all' | ExceptionSeverity)}
                aria-label={isAr ? 'تصفية حسب الخطورة' : 'Filter by severity'}
                className="min-h-[42px] rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] px-3 text-[12.5px] text-[var(--ops-ink)] cursor-pointer"
              >
                <option value="all">{isAr ? 'كل المستويات' : 'All severities'}</option>
                <option value="critical">{isAr ? 'حرج فقط' : 'Critical only'}</option>
                <option value="warning">{isAr ? 'تحذير فقط' : 'Warning only'}</option>
                <option value="info">{isAr ? 'معلومة فقط' : 'Info only'}</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | ExceptionType)}
                aria-label={isAr ? 'تصفية حسب النوع' : 'Filter by type'}
                className="min-h-[42px] rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] px-3 text-[12.5px] text-[var(--ops-ink)] cursor-pointer"
              >
                <option value="all">{isAr ? 'كل الأنواع' : 'All types'}</option>
                <option value="speeding">{isAr ? 'تجاوز سرعة' : 'Speeding'}</option>
                <option value="long_stop">{isAr ? 'توقف طويل' : 'Long stop'}</option>
                <option value="delay">{isAr ? 'تأخير تسليم' : 'Delivery delay'}</option>
                <option value="pending_backlog">{isAr ? 'تراكم معلق' : 'Pending backlog'}</option>
                <option value="out_of_station">{isAr ? 'خارج المحطة' : 'Out of station'}</option>
                <option value="stale_gps">{isAr ? 'إشارة GPS' : 'Stale GPS'}</option>
              </select>
            </div>
          </div>

          {/* Alerts List */}
          {filteredAlerts.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
              <div className="text-[15px] font-semibold text-[var(--ops-ink)]">
                {isAr ? 'لا توجد تنبيهات نشطة حالياً' : 'No active alerts right now'}
              </div>
              <p className="text-[13px] ops-muted max-w-md mx-auto">
                {isAr
                  ? 'كل المندوبين داخل الحدود الآمنة حسب قواعد التنبيه الحالية. يمكنك تعديل الحدود من زر "قواعد التنبيه".'
                  : 'All drivers are currently within your alert thresholds. Adjust rules anytime using "Alert Rules".'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--ops-line)]">
              {filteredAlerts.map((ex) => {
                const state = alertStates[ex.id];
                const active = isExceptionActive(ex, alertStates, nowMs);
                const sevClass =
                  ex.severity === 'critical'
                    ? 'text-rose-600 dark:text-rose-400'
                    : ex.severity === 'warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'ops-muted';
                return (
                  <div
                    key={ex.id}
                    className={`p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors hover:bg-[var(--ops-surface-variant)]/35 ${
                      active ? '' : 'opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className={`mt-0.5 shrink-0 ${sevClass}`}>
                        {ex.severity === 'info' ? (
                          <Info className="w-4 h-4" />
                        ) : (
                          <AlertTriangle className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14px]">
                          <span className="font-semibold text-[var(--ops-ink)]">{ex.driverName}</span>
                          <span className="ops-muted" aria-hidden="true">·</span>
                          <span className={`text-[12.5px] font-medium ${sevClass}`}>
                            {severityLabel(ex.severity)}
                          </span>
                          <span className="ops-muted" aria-hidden="true">·</span>
                          <span className="text-[12.5px] ops-muted">{typeLabel(ex.type)}</span>
                          <span className="ops-muted" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-[12.5px] font-semibold text-[var(--ops-ink)]">
                            {ex.metricLabel}
                          </span>
                        </div>
                        <div className="mt-1 text-[12.5px] ops-muted">
                          {isAr ? ex.detailAr : ex.detailEn}
                          {!active && state?.acknowledgedAtMs && (
                            <span className="ms-2 text-emerald-600 dark:text-emerald-400 font-medium">
                              · {isAr ? 'تم تأكيد الاستلام' : 'Acknowledged'}
                            </span>
                          )}
                          {!active && state?.snoozedUntilMs && state.snoozedUntilMs > nowMs && (
                            <span className="ms-2 text-amber-600 dark:text-amber-400 font-medium">
                              · {isAr ? 'مكتوم مؤقتاً' : 'Snoozed'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canLocateOnMap && (
                        <button
                          type="button"
                          onClick={() => onLocateDriver(ex.driverName)}
                          className="min-h-[40px] lg:min-h-[34px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] hover:bg-[var(--ops-surface-variant)] px-3 text-[12px] font-medium text-[var(--ops-ink)] cursor-pointer whitespace-nowrap"
                        >
                          <Radio className="w-3.5 h-3.5 text-[var(--ops-primary)]" />
                          <span>{isAr ? 'تتبع' : 'Locate'}</span>
                        </button>
                      )}
                      {ex.source === 'delivery' && (
                        <button
                          type="button"
                          onClick={() => onJumpToFollowUp(ex.driverName)}
                          className="min-h-[40px] lg:min-h-[34px] inline-flex items-center gap-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] hover:bg-[var(--ops-surface-variant)] px-3 text-[12px] font-medium text-[var(--ops-ink)] cursor-pointer whitespace-nowrap"
                        >
                          <span>{isAr ? 'المتابعة' : 'Follow-Up'}</span>
                        </button>
                      )}
                      {active ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onSnoozeAlert(ex.id, 15)}
                            className="min-h-[40px] lg:min-h-[34px] inline-flex items-center gap-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] hover:bg-[var(--ops-surface-variant)] px-3 text-[12px] ops-muted hover:text-[var(--ops-ink)] cursor-pointer whitespace-nowrap"
                            title={isAr ? 'كتم لمدة 15 دقيقة' : 'Snooze for 15 minutes'}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>15m</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onAcknowledgeAlert(ex.id)}
                            className="min-h-[40px] lg:min-h-[34px] inline-flex items-center gap-1 rounded-xl ops-primary-btn px-3 text-[12px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تم التعامل' : 'Acknowledge'}</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onRestoreAlert(ex.id)}
                          className="min-h-[40px] lg:min-h-[34px] inline-flex items-center gap-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] hover:bg-[var(--ops-surface-variant)] px-3 text-[12px] font-medium text-[var(--ops-ink)] cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isAr ? 'إعادة فتح' : 'Reopen'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TRANSPARENT TEAM LEADERBOARD & REPORTS */}
      {subTab === 'leaderboard' && (
        <div className="ops-panel overflow-hidden">
          <div className="p-4 border-b border-[var(--ops-line)] space-y-3">
            <div className="text-[12.5px] ops-muted">
              {isAr
                ? hasAnyGpsRow
                  ? 'معادلة التقييم (مع GPS): نسبة التسليم 45% · تصفية المعلقات 20% · سلامة القيادة 25% · انضباط التوقفات 10% (بدون GPS تُحسب 70% تسليم و30% تصفية معلقات).'
                  : 'معادلة التقييم الحالية (بدون بيانات GPS مفعّلة): نسبة التسليم 70% · تصفية المعلقات 30%.'
                : hasAnyGpsRow
                  ? 'Score formula (with GPS): Delivery rate 45% · Pending clearance 20% · Driving safety 25% · Stop discipline 10% (without GPS: 70% delivery / 30% clearance).'
                  : 'Current formula (no live GPS data): Delivery rate 70% · Pending clearance 30%.'}
            </div>

            <div className="flex flex-col md:flex-row md:items-center gap-3 print:hidden">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 ops-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="search"
                  value={boardSearch}
                  onChange={(e) => setBoardSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث عن مندوب أو خط...' : 'Search driver or route...'}
                  className="w-full min-h-[42px] rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] ps-9 pe-3 text-[13px] text-[var(--ops-ink)] placeholder:text-[var(--ops-muted)] focus:outline-none focus:border-[var(--ops-primary)]"
                />
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/60 shrink-0">
                {(['all', 'attention', 'gps'] as const).map((key) => {
                  const label =
                    key === 'all'
                      ? isAr ? 'الكل' : 'All'
                      : key === 'attention'
                        ? isAr ? 'يحتاج متابعة' : 'Attention'
                        : isAr ? 'متصل GPS' : 'Has GPS';
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setBoardFilter(key)}
                      className={`min-h-[34px] px-3 rounded-lg text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        boardFilter === key
                          ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold'
                          : 'ops-muted hover:text-[var(--ops-ink)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {filteredLeaderboard.length === 0 ? (
            <div className="p-10 text-center text-[13px] ops-muted">
              {isAr
                ? 'لا توجد بيانات ترتيب مطابقة حالياً. ارفع شيت FDDS أو FDPS لعرض الترتيب الكامل.'
                : 'No leaderboard rows match your filters. Upload an FDDS or FDPS sheet to populate rankings.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--ops-line)] text-[11.5px] font-medium ops-muted bg-[var(--ops-surface-variant)]/35">
                    <th className="px-4 py-3 text-start">#</th>
                    <th className="px-3 py-3 text-start">{isAr ? 'المندوب' : 'Driver'}</th>
                    <th className="px-3 py-3 text-end">{isAr ? 'التسليم' : 'Delivered'}</th>
                    <th className="px-3 py-3 text-end">{isAr ? 'معلق' : 'Pending'}</th>
                    <th className="px-3 py-3 text-end">{isAr ? 'النسبة' : 'Rate'}</th>
                    <th className="px-3 py-3 text-end">{isAr ? 'السلامة' : 'Safety'}</th>
                    <th className="px-4 py-3 text-end">{isAr ? 'الدرجة' : 'Score'}</th>
                    <th className="px-4 py-3 text-end print:hidden">{isAr ? 'إجراء' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ops-line)]">
                  {filteredLeaderboard.map((r) => (
                    <tr
                      key={r.normalizedKey}
                      className="h-12 hover:bg-[var(--ops-surface-variant)]/35 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono tabular-nums font-semibold ops-muted">
                        {r.rank}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-[var(--ops-ink)]">{r.driverName}</div>
                        <div className="text-[11.5px] ops-muted font-mono">
                          {r.routeCode}
                          {r.followUpOpen > 0 && ` · ${isAr ? `متابعة ${r.followUpOpen}` : `FU ${r.followUpOpen}`}`}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-end font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {r.delivered}/{r.totalShipments}
                      </td>
                      <td className="px-3 py-3 text-end font-mono tabular-nums text-amber-600 dark:text-amber-400">
                        {r.pending}
                      </td>
                      <td className="px-3 py-3 text-end font-mono tabular-nums font-semibold">
                        <span
                          className={
                            r.deliveryRatePct >= defaultTargetRate
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {r.deliveryRatePct.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-3 py-3 text-end font-mono tabular-nums ops-muted">
                        {r.safetyScorePct !== null ? `${r.safetyScorePct}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <span
                          className={`font-mono tabular-nums font-bold ${
                            r.status === 'excellent'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : r.status === 'attention'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-[var(--ops-ink)]'
                          }`}
                        >
                          {r.overallScore}
                        </span>
                        <span className="text-[11px] ops-muted ms-0.5">/100</span>
                      </td>
                      <td className="px-4 py-3 text-end print:hidden">
                        <div className="inline-flex items-center gap-2">
                          {canLocateOnMap && (
                            <button
                              type="button"
                              onClick={() => onLocateDriver(r.driverName)}
                              className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-[var(--ops-line)] px-2.5 text-[11.5px] font-medium hover:bg-[var(--ops-surface-variant)] cursor-pointer whitespace-nowrap"
                            >
                              <Radio className="w-3 h-3 text-[var(--ops-primary)]" />
                              <span>{isAr ? 'تتبع' : 'Locate'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onJumpToFollowUp(r.driverName)}
                            className="min-h-[34px] inline-flex items-center rounded-lg border border-[var(--ops-line)] px-2.5 text-[11.5px] font-medium hover:bg-[var(--ops-surface-variant)] cursor-pointer whitespace-nowrap"
                          >
                            {isAr ? 'شحنات' : 'Shipments'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Alert Rules Drawer / Mobile Bottom Sheet */}
      {showRulesDrawer && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setShowRulesDrawer(false)}
          />
          <div className="relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-[var(--ops-line)] bg-[var(--ops-surface)] p-5 shadow-2xl space-y-5 max-h-[88vh] overflow-y-auto">
            <div className="sm:hidden w-10 h-1.5 bg-[var(--ops-line)] rounded-full mx-auto -mt-1 mb-2" />
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--ops-ink)]">
                  {isAr ? 'قواعد التنبيه الذكية' : 'Smart Alert Rules'}
                </h2>
                <p className="text-[12px] ops-muted mt-0.5">
                  {isAr
                    ? 'تُحفظ محلياً على جهازك وتعمل فوراً بدون تكلفة إضافية.'
                    : 'Saved locally on your device and evaluated instantly.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRulesDrawer(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[var(--ops-surface-variant)] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-[12.5px]">
                <span className="font-medium text-[var(--ops-ink)]">
                  {isAr ? 'حد التوقف الطويل (دقيقة)' : 'Long stop limit (min)'}
                </span>
                <input
                  type="number"
                  min={2}
                  max={120}
                  value={alertRules.stopMinutesThreshold}
                  onChange={(e) =>
                    onChangeAlertRules({
                      ...alertRules,
                      stopMinutesThreshold: Math.max(2, Math.min(120, Number(e.target.value) || 5)),
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] px-3 font-mono tabular-nums text-[var(--ops-ink)]"
                />
              </label>

              <label className="space-y-1.5 text-[12.5px]">
                <span className="font-medium text-[var(--ops-ink)]">
                  {isAr ? 'حد السرعة (كم/س)' : 'Speed limit (km/h)'}
                </span>
                <input
                  type="number"
                  min={40}
                  max={160}
                  value={alertRules.speedLimitKmh}
                  onChange={(e) =>
                    onChangeAlertRules({
                      ...alertRules,
                      speedLimitKmh: Math.max(40, Math.min(160, Number(e.target.value) || 90)),
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] px-3 font-mono tabular-nums text-[var(--ops-ink)]"
                />
              </label>

              <label className="space-y-1.5 text-[12.5px]">
                <span className="font-medium text-[var(--ops-ink)]">
                  {isAr ? 'تأخر إشارة GPS (دقيقة)' : 'Stale GPS limit (min)'}
                </span>
                <input
                  type="number"
                  min={2}
                  max={60}
                  value={alertRules.staleGpsMinutes}
                  onChange={(e) =>
                    onChangeAlertRules({
                      ...alertRules,
                      staleGpsMinutes: Math.max(2, Math.min(60, Number(e.target.value) || 5)),
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] px-3 font-mono tabular-nums text-[var(--ops-ink)]"
                />
              </label>

              <label className="space-y-1.5 text-[12.5px]">
                <span className="font-medium text-[var(--ops-ink)]">
                  {isAr ? 'حد تراكم المعلقات (شحنة)' : 'Pending backlog limit'}
                </span>
                <input
                  type="number"
                  min={2}
                  max={100}
                  value={alertRules.pendingBacklogThreshold}
                  onChange={(e) =>
                    onChangeAlertRules({
                      ...alertRules,
                      pendingBacklogThreshold: Math.max(2, Math.min(100, Number(e.target.value) || 8)),
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[var(--ops-line)] bg-[var(--ops-bg)] px-3 font-mono tabular-nums text-[var(--ops-ink)]"
                />
              </label>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[var(--ops-line)]">
              <button
                type="button"
                onClick={() => {
                  const next = !alertRules.soundEnabled;
                  onChangeAlertRules({...alertRules, soundEnabled: next});
                  if (next) playGentleAlertChime();
                }}
                className="w-full min-h-[48px] flex items-center justify-between gap-3 rounded-xl border border-[var(--ops-line)] px-4 hover:bg-[var(--ops-surface-variant)]/40 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-[13px] font-medium text-[var(--ops-ink)]">
                  <Volume2 className="w-4 h-4 text-[var(--ops-primary)]" />
                  <span>{isAr ? 'نغمة تنبيه هادئة للحالات الحرجة' : 'Gentle sound for critical alerts'}</span>
                </span>
                <span className={`text-[12px] font-semibold ${alertRules.soundEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'ops-muted'}`}>
                  {alertRules.soundEnabled ? (isAr ? 'مفعّل' : 'On') : isAr ? 'مغلق' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleToggleBrowserNotify}
                className="w-full min-h-[48px] flex items-center justify-between gap-3 rounded-xl border border-[var(--ops-line)] px-4 hover:bg-[var(--ops-surface-variant)]/40 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-[13px] font-medium text-[var(--ops-ink)]">
                  {alertRules.browserNotifyEnabled ? (
                    <Bell className="w-4 h-4 text-[var(--ops-primary)]" />
                  ) : (
                    <BellOff className="w-4 h-4 ops-muted" />
                  )}
                  <span>{isAr ? 'إشعارات المتصفح الفورية' : 'Browser push notifications'}</span>
                </span>
                <span className={`text-[12px] font-semibold ${alertRules.browserNotifyEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'ops-muted'}`}>
                  {alertRules.browserNotifyEnabled ? (isAr ? 'مفعّل' : 'On') : isAr ? 'مغلق' : 'Off'}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--ops-line)]">
              <button
                type="button"
                onClick={() => onChangeAlertRules({...DEFAULT_ALERT_RULES})}
                className="min-h-[44px] px-3 text-[12.5px] font-medium ops-muted hover:text-[var(--ops-ink)] cursor-pointer"
              >
                {isAr ? 'استعادة الافتراضي' : 'Reset defaults'}
              </button>
              <button
                type="button"
                onClick={() => setShowRulesDrawer(false)}
                className="min-h-[44px] rounded-xl ops-primary-btn px-5 text-[13px] font-semibold cursor-pointer"
              >
                {isAr ? 'تم' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
