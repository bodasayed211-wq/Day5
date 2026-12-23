import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowDownUp,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Radio,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {doc, onSnapshot, serverTimestamp, setDoc} from 'firebase/firestore';
import {db} from '../lib/firebase';
import {getTranslator, type Lang} from '../lib/i18n';
import type {OperationalException} from '../lib/opsIntelligence';
import {formatTimeAgo, logActivity, normalizeDriverKey} from '../lib/utils';
import type {LiveDashboardDoc, LiveDriverMetric} from '../types/ops';
import {ExceptionStrip} from './ExceptionStrip';

interface LiveBoardViewProps {
  boardType: 'fdds' | 'fdps';
  lang: Lang;
  canUploadRateSheet: boolean;
  defaultTargetRate: number;
  actorUid: string;
  actorName: string;
  actorEmail?: string;
  driverFollowUpCounts: Record<string, number>;
  onJumpToFollowUp: (driverName: string) => void;
  exceptions?: OperationalException[];
  canLocateOnMap?: boolean;
  onLocateDriver?: (driverName: string) => void;
  onOpenAlerts?: () => void;
}

type SortKey = 'driverName' | 'routeCode' | 'totalShipments' | 'delivered' | 'pending' | 'failed' | 'rate';

function parseNumeric(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[%,\s]/g, '');
    const num = parseFloat(cleaned);
    return Number.isFinite(num) ? num : 0;
  }
  return 0;
}

function normalizeRate(val: unknown, delivered: number, total: number): number {
  const raw = parseNumeric(val);
  if (raw > 0 && raw <= 1 && typeof val === 'number') {
    return Number((raw * 100).toFixed(2));
  }
  if (raw > 0) return Number(raw.toFixed(2));
  if (total > 0) return Number(((delivered / total) * 100).toFixed(2));
  return 0;
}

function pickField(row: Record<string, unknown>, candidates: string[]): unknown {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const exact = keys.find((k) => k.trim().toLowerCase() === cand.toLowerCase());
    if (exact !== undefined) return row[exact];
  }
  for (const cand of candidates) {
    const partial = keys.find((k) => k.trim().toLowerCase().includes(cand.toLowerCase()));
    if (partial !== undefined) return row[partial];
  }
  return undefined;
}

export const LiveBoardView: React.FC<LiveBoardViewProps> = ({
  boardType,
  lang,
  canUploadRateSheet,
  defaultTargetRate,
  actorUid,
  actorName,
  actorEmail = '',
  driverFollowUpCounts,
  onJumpToFollowUp,
  exceptions = [],
  canLocateOnMap = false,
  onLocateDriver,
  onOpenAlerts,
}) => {
  const t = getTranslator(lang);
  const [boardDoc, setBoardDoc] = useState<LiveDashboardDoc | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [targetFilter, setTargetFilter] = useState<'all' | 'above' | 'below'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('rate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [copiedReport, setCopiedReport] = useState(false);

  // Rate Sheet Upload State
  const [showUploader, setShowUploader] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [parsedDrivers, setParsedDrivers] = useState<LiveDriverMetric[]>([]);
  const [uploadTargetRate, setUploadTargetRate] = useState<number>(defaultTargetRate);
  const [uploadStationName, setUploadStationName] = useState<string>('');
  const [uploadFileName, setUploadFileName] = useState<string>('');
  const [publishing, setPublishing] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLoading(true);
    setBoardError(null);
    const ref = doc(db, 'liveDashboard', boardType);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        setBoardError(null);
        if (snap.exists()) {
          const data = snap.data() as LiveDashboardDoc;
          setBoardDoc(data);
          if (typeof data.targetRatePct === 'number') {
            setUploadTargetRate(data.targetRatePct);
          } else if (typeof data.targetRate === 'number') {
            setUploadTargetRate(data.targetRate);
          }
          if (data.sourceLabel || data.stationName) {
            setUploadStationName(data.sourceLabel || data.stationName || '');
          }
        } else {
          setBoardDoc(null);
        }
        setLoading(false);
      },
      (err) => {
        setBoardError(err.message || 'Failed to load live dashboard');
        setLoading(false);
      },
    );
    return () => unsub();
  }, [boardType]);

  const effectiveTarget = boardDoc?.targetRatePct ?? boardDoc?.targetRate ?? defaultTargetRate;

  const drivers = useMemo(() => {
    const rawDoc = boardDoc as Record<string, unknown> | null;
    const rawDriversField = rawDoc?.drivers ?? rawDoc?.rows ?? rawDoc?.items ?? rawDoc?.list;
    let rawList: Array<Record<string, unknown>> = [];
    if (Array.isArray(rawDriversField)) {
      rawList = rawDriversField as Array<Record<string, unknown>>;
    } else if (rawDriversField && typeof rawDriversField === 'object') {
      rawList = Object.entries(rawDriversField as Record<string, Record<string, unknown>>).map(
        ([k, v]) => ({
          driverName: k,
          ...(typeof v === 'object' && v ? v : {}),
        }),
      );
    }

    return rawList.map((d) => {
      const total = parseNumeric(
        d.totalShipments ?? d.total ?? d.attempted ?? d.dispatched ?? d.totalCount ?? d.shipments,
      );
      const delivered = parseNumeric(
        d.delivered ?? d.closedCount ?? d.deliveredCount ?? d.success ?? d.completed,
      );
      const pending = parseNumeric(
        d.inStreet ?? d.inStreetCount ?? d.pending ?? d.pendingCount ?? d.remaining ?? d.ofd,
      );
      const failed = parseNumeric(
        d.failedOrRejected ??
          d.pickupFailedCount ??
          d.failed ??
          d.failedCount ??
          d.returned ??
          d.undelivered ??
          d.rto,
      );
      const rawRate =
        d.deliveryPct ??
        d.ratePct ??
        d.rate ??
        (boardType === 'fdds' ? d.fddsRate ?? d.fdds : d.fdpsRate ?? d.fdps) ??
        d.deliveryRate ??
        d.percentage;
      const computedTotal = total || delivered + pending + failed;
      const rate = normalizeRate(rawRate, delivered, computedTotal);
      return {
        ...d,
        driverName: String(
          d.driverName || d.name || d.driver || d.daName || d.transporterName || d.username || 'Unknown',
        ).trim(),
        username: String(d.username || d.daId || d.driverId || '').trim(),
        routeCode: String(d.routeCode || d.route || '').trim(),
        totalShipments: computedTotal,
        delivered,
        pending,
        failed,
        rate,
      };
    });
  }, [boardDoc, boardType]);

  const summary = useMemo(() => {
    const totalVolume =
      boardDoc?.totalAll ??
      boardDoc?.totalShipments ??
      drivers.reduce((acc, d) => acc + d.totalShipments, 0);
    const totalDelivered =
      boardDoc?.totalDelivered ??
      boardDoc?.numerator ??
      drivers.reduce((acc, d) => acc + d.delivered, 0);
    const totalPending =
      boardDoc?.totalInStreet ??
      boardDoc?.inStreet ??
      boardDoc?.totalPending ??
      drivers.reduce((acc, d) => acc + d.pending, 0);
    const totalFailed =
      boardDoc?.totalFailedOrRejected ??
      boardDoc?.pickupFailed ??
      boardDoc?.totalFailed ??
      drivers.reduce((acc, d) => acc + d.failed, 0);
    const overallRate =
      typeof boardDoc?.overallPct === 'number'
        ? boardDoc.overallPct
        : typeof boardDoc?.pct === 'number'
          ? boardDoc.pct
          : typeof boardDoc?.overallRate === 'number'
            ? boardDoc.overallRate
            : totalVolume > 0
              ? Number(((totalDelivered / totalVolume) * 100).toFixed(2))
              : 0;
    return {totalVolume, totalDelivered, totalPending, totalFailed, overallRate};
  }, [boardDoc, drivers]);

  const filteredDrivers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drivers
      .filter((d) => {
        if (q) {
          const hay = `${d.driverName} ${d.username || ''} ${d.routeCode || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (targetFilter === 'above' && d.rate < effectiveTarget) return false;
        if (targetFilter === 'below' && d.rate >= effectiveTarget) return false;
        return true;
      })
      .sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        let cmp = 0;
        if (typeof av === 'number' && typeof bv === 'number') {
          cmp = av - bv;
        } else {
          cmp = String(av || '').localeCompare(String(bv || ''));
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [drivers, search, targetFilter, effectiveTarget, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'driverName' || key === 'routeCode' ? 'asc' : 'desc');
    }
  };

  const handleRateFile = async (file: File) => {
    setPublishNotice(null);
    setBoardError(null);
    setUploadFileName(file.name);
    let rows: Record<string, unknown>[] = [];
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, {type: 'array'});
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {defval: ''});
    } catch (err) {
      const e = err as {message?: string};
      setBoardError(`Excel import: ${e?.message || 'Could not read file'}`);
      return;
    }

    const parsed: LiveDriverMetric[] = [];
    for (const row of rows) {
      const driverName = String(
        pickField(row, ['drivername', 'driver name', 'driver', 'transporter', 'da name', 'courier', 'المندوب', 'اسم المندوب']) ||
          '',
      ).trim();
      if (!driverName) continue;

      const username = String(pickField(row, ['username', 'user', 'da id', 'driver id', 'transporter id']) || '').trim();
      const routeCode = String(pickField(row, ['routecode', 'route code', 'route', 'cycle', 'الروت']) || '').trim();
      const total = parseNumeric(
        pickField(row, ['totalshipments', 'total shipments', 'total', 'dispatched', 'assigned', 'attempted', 'الاجمالي', 'إجمالي']),
      );
      const delivered = parseNumeric(
        pickField(row, ['delivered', 'success', 'completed', 'del', 'تم التسليم', 'مسلم']),
      );
      const pending = parseNumeric(
        pickField(row, ['pending', 'open', 'on road', 'ofd', 'قيد التسليم', 'متبقي']),
      );
      const failed = parseNumeric(
        pickField(row, ['failed', 'undelivered', 'returned', 'rto', 'fail', 'مرتجع', 'فشل']),
      );

      const rateCandidates =
        boardType === 'fdds'
          ? ['fdds', 'fdds %', 'fdds rate', 'rate', 'delivery rate', 'success %', 'النسبة']
          : ['fdps', 'fdps %', 'fdps rate', 'rate', 'delivery rate', 'success %', 'النسبة'];
      const rawRate = pickField(row, rateCandidates);
      const computedTotal = total || delivered + pending + failed;
      const rate = normalizeRate(rawRate, delivered, computedTotal);

      parsed.push({
        driverName,
        username,
        routeCode,
        totalShipments: computedTotal,
        delivered,
        pending,
        failed,
        rate,
      });
    }

    setParsedDrivers(parsed);
    setShowUploader(true);
  };

  const handlePublishLive = async () => {
    if (parsedDrivers.length === 0) return;
    setPublishing(true);
    setPublishNotice(null);
    try {
      const totalShipments = parsedDrivers.reduce((acc, d) => acc + d.totalShipments, 0);
      const totalDelivered = parsedDrivers.reduce((acc, d) => acc + d.delivered, 0);
      const totalPending = parsedDrivers.reduce((acc, d) => acc + d.pending, 0);
      const totalFailed = parsedDrivers.reduce((acc, d) => acc + d.failed, 0);
      const overallRate =
        totalShipments > 0 ? Number(((totalDelivered / totalShipments) * 100).toFixed(2)) : 0;

      if (boardType === 'fdds') {
        const fddsPayload = {
          boardId: 'fdds',
          hasData: true,
          totalDelivered,
          totalFailedOrRejected: totalFailed,
          totalDeliveryFailed: totalFailed,
          totalDeliveryRejected: 0,
          totalInStreet: totalPending,
          totalAll: totalShipments,
          overallPct: overallRate,
          driversCount: parsedDrivers.length,
          targetRatePct: uploadTargetRate,
          drivers: parsedDrivers.map((d) => ({
            name: d.driverName,
            delivered: d.delivered,
            inStreet: d.pending,
            failedOrRejected: d.failed,
            total: d.totalShipments,
            deliveryPct: d.rate,
          })),
          updatedByName: actorName,
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'liveDashboard', 'fdds'), fddsPayload);
      } else {
        const closedDriversCount = parsedDrivers.filter((d) => d.pending === 0 && d.totalShipments > 0).length;
        const denominator = totalDelivered + totalFailed || totalShipments;
        const fdpsPayload = {
          boardId: 'fdps',
          hasData: true,
          numerator: totalDelivered,
          denominator,
          pct: denominator > 0 ? Number(((totalDelivered / denominator) * 100).toFixed(2)) : overallRate,
          inStreet: totalPending,
          pickupFailed: totalFailed,
          totalAll: totalShipments,
          closedDriversCount,
          sourceLabel: uploadStationName.trim() || boardDoc?.sourceLabel || boardDoc?.stationName || 'Web Upload',
          drivers: parsedDrivers.map((d) => ({
            driverName: d.driverName,
            totalShipments: d.totalShipments,
            closedCount: d.delivered,
            inStreetCount: d.pending,
            pickupFailedCount: d.failed,
            ratePct: d.rate,
          })),
          updatedByName: actorName,
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'liveDashboard', 'fdps'), fdpsPayload);
      }

      await logActivity(
        actorUid,
        actorName,
        'EDIT',
        `liveDashboard/${boardType}`,
        `Published ${boardType.toUpperCase()}: ${parsedDrivers.length} drivers · Overall ${overallRate}%`,
        actorEmail,
      );
      setParsedDrivers([]);
      setShowUploader(false);
      setPublishNotice(lang === 'ar' ? 'تم نشر اللوحة بنجاح' : 'Published live successfully');
      setTimeout(() => setPublishNotice(null), 3000);
    } catch (err) {
      const e = err as {message?: string};
      setBoardError(`liveDashboard/${boardType}: ${e?.message || 'Failed to publish live board'}`);
    } finally {
      setPublishing(false);
    }
  };

  const handleExportExcel = () => {
    const exportRows = filteredDrivers.map((d, idx) => ({
      '#': idx + 1,
      Driver: d.driverName,
      Username: d.username || '',
      Route: d.routeCode || '',
      Total: d.totalShipments,
      Delivered: d.delivered,
      Pending: d.pending,
      Failed: d.failed,
      [`${boardType.toUpperCase()} %`]: d.rate,
      Status: d.rate >= effectiveTarget ? 'Above Target' : 'Below Target',
    }));
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, boardType.toUpperCase());
    XLSX.writeFile(wb, `${boardType.toUpperCase()}_Board_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleCopyReport = () => {
    const lines = [
      `📊 ${boardType.toUpperCase()} Report — ${boardDoc?.sourceLabel || boardDoc?.stationName || 'Station'}`,
      `Overall: ${summary.overallRate.toFixed(2)}% (Target: ${effectiveTarget}%)`,
      `Total: ${summary.totalVolume} | Delivered: ${summary.totalDelivered} | Pending: ${summary.totalPending} | Failed: ${summary.totalFailed}`,
      '---',
      ...filteredDrivers.map(
        (d) =>
          `${d.rate >= effectiveTarget ? '✅' : '⚠️'} ${d.driverName}${d.routeCode ? ` (${d.routeCode})` : ''}: ${d.rate.toFixed(1)}% (${d.delivered}/${d.totalShipments})`,
      ),
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 1800);
  };

  const targetDelta = Number((summary.overallRate - effectiveTarget).toFixed(2));
  const rateBarPct = Math.max(0, Math.min(100, summary.overallRate));
  const targetMarkerPct = Math.max(0, Math.min(100, effectiveTarget));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ops-ink)] text-balance">
            {boardType === 'fdds' ? t('fddsTitle') : t('fdpsTitle')}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] ops-muted">
            <span>{boardDoc?.sourceLabel || boardDoc?.stationName || 'Live Sync'}</span>
            <span aria-hidden="true">·</span>
            <span>
              {t('updated')} {formatTimeAgo(boardDoc?.updatedAt, lang)}
            </span>
            {boardDoc?.updatedByName && (
              <>
                <span aria-hidden="true">·</span>
                <span>{boardDoc.updatedByName}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {publishNotice && (
            <span className="text-[12px] font-medium text-emerald-600 dark:text-emerald-400 px-2">
              {publishNotice}
            </span>
          )}
          <button
            type="button"
            onClick={handleCopyReport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface)] hover:bg-[var(--ops-surface-variant)] px-3.5 py-2 text-[13px] font-medium text-[var(--ops-ink)] transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedReport ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 ops-muted" />}
            <span>{copiedReport ? t('copied') : t('copyReport')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface)] hover:bg-[var(--ops-surface-variant)] px-3.5 py-2 text-[13px] font-medium text-[var(--ops-ink)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 ops-muted" />
            <span>{t('exportExcel')}</span>
          </button>
          {canUploadRateSheet && (
            <button
              type="button"
              onClick={() => setShowUploader((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl ops-primary-btn px-4 py-2 text-[13px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t('uploadRateSheet')}</span>
            </button>
          )}
        </div>
      </div>

      {boardError && (
        <div className="rounded-lg border border-red-500/25 bg-red-500/10 px-4 py-3 text-[13px] text-red-700 dark:text-red-300">
          {boardError}
        </div>
      )}

      {exceptions.length > 0 && (
        <ExceptionStrip
          lang={lang}
          exceptions={exceptions}
          canLocateOnMap={canLocateOnMap}
          onLocateDriver={onLocateDriver}
          onOpenAlerts={onOpenAlerts}
        />
      )}

      {/* Unified Single-Elevation Hairline KPI Strip */}
      <div className="ops-panel overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-[var(--ops-line)] lg:divide-x lg:rtl:divide-x-reverse">
          <div className="p-5">
            <div className="flex items-center justify-between gap-2 text-[12px] font-medium ops-muted">
              <span>{t('overallRate')}</span>
              <span className="font-mono tabular-nums">
                {targetDelta >= 0 ? `+${targetDelta}` : targetDelta}%
              </span>
            </div>
            <div
              className={`mt-2 text-3xl font-semibold font-mono tabular-nums tracking-tight ${
                summary.overallRate >= effectiveTarget
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {summary.overallRate.toFixed(2)}%
            </div>
            <div className="mt-3 relative h-1.5 rounded-full bg-[var(--ops-track)] overflow-visible">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  summary.overallRate >= effectiveTarget ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
                style={{width: `${rateBarPct}%`}}
              />
              <span
                className="absolute top-1/2 -translate-y-1/2 w-[2px] h-3 bg-[var(--ops-ink)]/70 rounded-full"
                style={{insetInlineStart: `${targetMarkerPct}%`}}
                title={`${t('targetRate')}: ${effectiveTarget}%`}
              />
            </div>
            <div className="mt-1.5 text-[11px] font-mono tabular-nums ops-muted">
              {t('targetRate')}: {effectiveTarget}%
            </div>
          </div>

          <div className="p-5 border-s lg:border-s-0 border-[var(--ops-line)]">
            <div className="text-[12px] font-medium ops-muted">{t('totalVolume')}</div>
            <div className="mt-2 text-3xl font-semibold font-mono tabular-nums tracking-tight text-[var(--ops-ink)]">
              {summary.totalVolume.toLocaleString()}
            </div>
            <div className="mt-3 text-[12px] ops-muted font-mono tabular-nums">
              {drivers.length} {t('activeDrivers')}
            </div>
          </div>

          <div className="p-5">
            <div className="text-[12px] font-medium ops-muted">{t('deliveredCount')}</div>
            <div className="mt-2 text-3xl font-semibold font-mono tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">
              {summary.totalDelivered.toLocaleString()}
            </div>
            <div className="mt-3 text-[12px] ops-muted font-mono tabular-nums">
              {t('pendingCount')}: {summary.totalPending.toLocaleString()}
            </div>
          </div>

          <div className="p-5 border-s lg:border-s-0 border-[var(--ops-line)]">
            <div className="text-[12px] font-medium ops-muted">{t('failedCount')}</div>
            <div className="mt-2 text-3xl font-semibold font-mono tabular-nums tracking-tight text-rose-600 dark:text-rose-400">
              {summary.totalFailed.toLocaleString()}
            </div>
            <div className="mt-3 text-[12px] ops-muted font-mono tabular-nums">
              {summary.totalVolume > 0
                ? `${((summary.totalFailed / summary.totalVolume) * 100).toFixed(1)}%`
                : '0.0%'}
            </div>
          </div>
        </div>
      </div>

      {/* Rate Sheet Drag & Drop Uploader */}
      {canUploadRateSheet && showUploader && (
        <div className="rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="w-4 h-4 text-[var(--ops-primary)]" />
              <h2 className="text-[14px] font-semibold text-[var(--ops-ink)]">
                {t('uploadRateSheet')} · {boardType.toUpperCase()}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowUploader(false)}
              className="p-1.5 rounded-lg ops-muted hover:text-[var(--ops-ink)] hover:bg-[var(--ops-surface-variant)] cursor-pointer"
              aria-label="Close uploader"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleRateFile(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-xl border border-dashed p-8 text-center cursor-pointer transition-colors ${
              dragActive
                ? 'border-[var(--ops-primary)] bg-[var(--ops-primary-container)]'
                : 'border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/40 hover:border-[var(--ops-primary)]/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleRateFile(f);
              }}
            />
            <p className="text-[13px] font-medium text-[var(--ops-ink)]">
              {uploadFileName ? `${uploadFileName} (${parsedDrivers.length} rows)` : t('dropRateSheet')}
            </p>
          </div>

          {parsedDrivers.length > 0 && (
            <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-4">
                <label className="text-[12px] space-y-1.5">
                  <span className="block ops-muted font-medium">{t('stationName')}</span>
                  <input
                    type="text"
                    value={uploadStationName}
                    onChange={(e) => setUploadStationName(e.target.value)}
                    placeholder="Cairo / Station"
                    className="rounded-lg border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/50 px-3 py-2 text-[13px] text-[var(--ops-ink)]"
                  />
                </label>
                <label className="text-[12px] space-y-1.5">
                  <span className="block ops-muted font-medium">{t('targetRate')} (%)</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    value={uploadTargetRate}
                    onChange={(e) => setUploadTargetRate(Number(e.target.value) || 0)}
                    className="w-28 rounded-lg border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/50 px-3 py-2 text-[13px] font-mono tabular-nums text-[var(--ops-ink)]"
                  />
                </label>
              </div>
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublishLive}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-4 py-2 text-[13px] font-medium text-white cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{publishing ? t('publishing') : `${t('publishLive')} (${parsedDrivers.length})`}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Search, Filter & Clean High-Density Driver Ledger */}
      <div className="ops-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--ops-line)]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 ops-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('search')}
              className="w-full ops-input ps-9 pe-3 py-2 text-[13px] placeholder:text-[var(--ops-muted)]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]">
            {(['all', 'above', 'below'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTargetFilter(mode)}
                className={`px-3 py-1.5 text-[12px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  targetFilter === mode
                    ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold'
                    : 'ops-muted hover:text-[var(--ops-ink)]'
                }`}
              >
                {mode === 'all' ? t('all') : mode === 'above' ? t('aboveTarget') : t('belowTarget')}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-[var(--ops-line)] text-[12px] font-medium ops-muted">
                <th className="text-start px-5 py-3 whitespace-nowrap font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('driverName')}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--ops-ink)] transition-colors cursor-pointer"
                  >
                    <span>{t('driver')}</span>
                    <ArrowDownUp className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="text-start px-3 py-3 whitespace-nowrap font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('routeCode')}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--ops-ink)] transition-colors cursor-pointer"
                  >
                    <span>{t('route')}</span>
                    <ArrowDownUp className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="text-end px-3 py-3 whitespace-nowrap font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('totalShipments')}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--ops-ink)] transition-colors cursor-pointer"
                  >
                    <span>{t('totalVolume')}</span>
                    <ArrowDownUp className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="text-end px-3 py-3 whitespace-nowrap font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('delivered')}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--ops-ink)] transition-colors cursor-pointer"
                  >
                    <span>{t('deliveredCount')}</span>
                    <ArrowDownUp className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="text-end px-3 py-3 whitespace-nowrap font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('pending')}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--ops-ink)] transition-colors cursor-pointer"
                  >
                    <span>{t('pendingCount')}</span>
                    <ArrowDownUp className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="text-end px-3 py-3 whitespace-nowrap font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('failed')}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--ops-ink)] transition-colors cursor-pointer"
                  >
                    <span>{t('failedCount')}</span>
                    <ArrowDownUp className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="text-end px-5 py-3 whitespace-nowrap font-medium min-w-[160px]">
                  <button
                    type="button"
                    onClick={() => handleSort('rate')}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--ops-ink)] transition-colors cursor-pointer"
                  >
                    <span>{boardType.toUpperCase()} %</span>
                    <ArrowDownUp className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="text-start px-5 py-3 whitespace-nowrap font-medium">{t('status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ops-line)]">
              {loading ? (
                Array.from({length: 6}).map((_, i) => (
                  <tr key={i} className="h-12">
                    <td colSpan={8} className="px-5 py-2.5">
                      <div className="h-4 rounded bg-[var(--ops-surface-variant)] animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filteredDrivers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-16 text-center text-[13px] ops-muted">
                    {t('noData')}
                  </td>
                </tr>
              ) : (
                filteredDrivers.map((d, idx) => {
                  const activeCount = driverFollowUpCounts[normalizeDriverKey(d.driverName)] || 0;
                  const meetsTarget = d.rate >= effectiveTarget;
                  const barWidth = Math.max(0, Math.min(100, d.rate));
                  return (
                    <tr
                      key={`${d.driverName}-${idx}`}
                      className="h-12 hover:bg-[var(--ops-surface-variant)]/45 transition-colors"
                    >
                      <td className="px-5 py-3 font-medium text-[var(--ops-ink)]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{d.driverName}</span>
                          {d.username && (
                            <span className="text-[12px] font-mono ops-muted">{d.username}</span>
                          )}
                          {activeCount > 0 && (
                            <>
                              <span className="ops-muted" aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => onJumpToFollowUp(d.driverName)}
                                className="text-[12px] font-medium text-[var(--ops-primary)] hover:underline cursor-pointer whitespace-nowrap"
                                title={t('followUpBadge')}
                              >
                                {t('followUpBadge')} <span className="font-mono tabular-nums">{activeCount}</span>
                              </button>
                            </>
                          )}
                          {canLocateOnMap && onLocateDriver && (
                            <>
                              <span className="ops-muted" aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => onLocateDriver(d.driverName)}
                                className="inline-flex items-center gap-1 text-[11.5px] font-medium ops-muted hover:text-[var(--ops-primary)] cursor-pointer whitespace-nowrap"
                                title={lang === 'ar' ? 'تتبع على الخريطة 3D' : 'Locate on 3D map'}
                              >
                                <Radio className="w-3 h-3" />
                                <span>{lang === 'ar' ? 'تتبع' : 'Locate'}</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[12px] ops-muted">
                        {d.routeCode || '—'}
                      </td>
                      <td className="px-3 py-3 text-end font-mono tabular-nums text-[var(--ops-ink)]">
                        {d.totalShipments}
                      </td>
                      <td className="px-3 py-3 text-end font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {d.delivered}
                      </td>
                      <td className="px-3 py-3 text-end font-mono tabular-nums text-amber-600 dark:text-amber-400">
                        {d.pending}
                      </td>
                      <td className="px-3 py-3 text-end font-mono tabular-nums text-rose-600 dark:text-rose-400">
                        {d.failed}
                      </td>
                      <td className="px-5 py-3 text-end">
                        <div className="inline-flex items-center justify-end gap-3 w-full">
                          <div className="hidden sm:block w-16 h-1.5 rounded-full bg-[var(--ops-track)] overflow-hidden shrink-0">
                            <div
                              className={`h-full rounded-full ${meetsTarget ? 'bg-emerald-500' : 'bg-rose-500'}`}
                              style={{width: `${barWidth}%`}}
                            />
                          </div>
                          <span
                            className={`font-mono tabular-nums font-semibold w-14 text-end ${
                              meetsTarget
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {d.rate.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-[12px] whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            meetsTarget
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {meetsTarget ? t('aboveTarget') : t('belowTarget')}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
