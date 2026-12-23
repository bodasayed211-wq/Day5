import React, {useEffect, useMemo, useState} from 'react';
import {
  Activity,
  AlertTriangle,
  CarFront,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  Clock,
  Columns2,
  Compass,
  Download,
  FileJson,
  Flame,
  Gauge,
  HardDrive,
  History,
  MapPin,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Trash2,
  Trophy,
  Truck,
  User,
  Volume2,
  X,
} from 'lucide-react';
import {
  NORTH_COAST_PLACES,
  NORTH_COAST_SECTORS,
  SECTOR_COLOR_BY_ID,
  normalizeArabicQuery,
  type NorthCoastPlace,
  type NorthCoastSectorId,
} from '../data/northCoastGeo';
import {
  OFFLINE_MAP_LABELS,
  type OfflineLabelKind,
  type OfflineMapLabel,
} from '../data/offlineEgyptMapGeo';
import type {Lang} from '../lib/i18n';
import {
  formatClockTime,
  formatDistanceMeters,
  formatDurationMinutes,
  speedBandColor,
  type FleetUnit,
  type MemberWorkSnapshot,
  type MonitorEvent,
  type SmartMonitorSettings,
  type StopSession,
  type UnitAvatarType,
} from '../lib/smartMonitor';
import {
  clearOfflineTileCache,
  exportOfflineGeoJsonBundle,
  getTileCacheStats,
  type OfflineDownloadProgress,
  type OfflineTileCacheStats,
} from '../lib/offlineTileManager';
import {toMillis} from '../lib/utils';
import type {MemberTrailPoint} from '../types/ops';

function formatShortDateAndTime(ms: number, lang: Lang): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return formatClockTime(ms, lang);
  }
}

// =====================================
// 1. SpeedProfileSparkline SVG Chart
// =====================================
export const SpeedProfileSparkline: React.FC<{
  points: MemberTrailPoint[];
  speedLimitKmh: number;
  isAr: boolean;
}> = ({points, speedLimitKmh, isAr}) => {
  const w = 520;
  const h = 116;
  const padX = 10;
  const padY = 14;

  const {pathD, areaD, limitY, maxKmh, avgKmh} = useMemo(() => {
    if (points.length === 0) {
      return {pathD: '', areaD: '', limitY: h / 2, maxKmh: 0, avgKmh: 0};
    }
    const speeds = points.map((p) => Math.max(0, Math.round(p.speedMps * 3.6)));
    const peak = Math.max(speedLimitKmh + 10, ...speeds, 20);
    const avg = Math.round(speeds.reduce((a, b) => a + b, 0) / speeds.length);
    const innerW = w - padX * 2;
    const innerH = h - padY * 2;

    const coords = speeds.map((spd, i) => {
      const x = padX + (speeds.length === 1 ? innerW / 2 : (i / (speeds.length - 1)) * innerW);
      const y = padY + innerH - (spd / peak) * innerH;
      return [x, y] as const;
    });

    const line = coords
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L${coords[coords.length - 1][0].toFixed(1)},${(h - padY).toFixed(1)} L${coords[0][0].toFixed(1)},${(h - padY).toFixed(1)} Z`;
    const ly = padY + innerH - (speedLimitKmh / peak) * innerH;

    return {pathD: line, areaD: area, limitY: ly, maxKmh: Math.max(...speeds), avgKmh: avg};
  }, [points, speedLimitKmh]);

  if (points.length < 2) {
    return (
      <div className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-slate-400">
        {isAr ? 'لا توجد نقاط سرعة كافية للرسم البياني بعد' : 'Not enough points for speed curve yet'}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#070D17] p-3.5 space-y-2">
      <div className="flex items-center justify-between text-[11px] text-slate-300">
        <span className="font-semibold flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-sky-400" />
          {isAr ? 'منحنى السرعة اليومي' : 'Daily Speed Profile'}
        </span>
        <span className="font-mono tabular-nums text-slate-200">
          {isAr ? `المتوسط ${avgKmh} · الأقصى ${maxKmh} كم/س` : `Avg ${avgKmh} · Max ${maxKmh} km/h`}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28 overflow-visible">
        <defs>
          <linearGradient id="speedSparkFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line
          x1={padX}
          y1={limitY}
          x2={w - padX}
          y2={limitY}
          stroke="#EF4444"
          strokeWidth="1.4"
          strokeDasharray="5 4"
          opacity="0.85"
        />
        <text x={w - padX} y={limitY - 4} fill="#FCA5A5" fontSize="9" textAnchor="end" fontFamily="monospace">
          {speedLimitKmh} km/h
        </text>
        <path d={areaD} fill="url(#speedSparkFill)" />
        <path
          d={pathD}
          fill="none"
          stroke={maxKmh > speedLimitKmh ? '#F59E0B' : '#38BDF8'}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

// =====================================
// 2. SmartMonitorSettingsDialog
// =====================================
export const SmartMonitorSettingsDialog: React.FC<{
  lang: Lang;
  settings: SmartMonitorSettings;
  onChange: (next: SmartMonitorSettings) => void;
  onDownloadCurrentRegion?: () => void;
  offlineDownloadProgress?: OfflineDownloadProgress | null;
  onClose: () => void;
}> = ({
  lang,
  settings,
  onChange,
  onDownloadCurrentRegion,
  offlineDownloadProgress,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const [cacheStats, setCacheStats] = useState<OfflineTileCacheStats | null>(null);
  const [clearingCache, setClearingCache] = useState(false);

  const refreshStats = () => {
    void getTileCacheStats().then((s) => setCacheStats(s));
  };

  useEffect(() => {
    refreshStats();
  }, [offlineDownloadProgress?.done, offlineDownloadProgress?.completed]);
  return (
    <div
      className="fixed inset-0 z-[700] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0B1220] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-white">
            <Settings className="w-4 h-4 text-sky-400" />
            <span>{isAr ? 'إعدادات سمارت مونيتور' : 'Smart Monitor Settings'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-white/10 text-slate-300 hover:bg-white/10 hover:text-white flex items-center justify-center cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
          <div className="divide-y divide-white/8 border-y border-white/10">
            <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
              <div>
                <div className="font-medium text-white">
                  {isAr ? 'إظهار سرعات وسلوك المناديب' : 'Show driver speeds & telemetry'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isAr ? 'يعرض السرعة والتنبيهات للمناديب على الخريطة والتقارير' : 'Displays driver speed bands and alerts'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.showDriverSpeeds}
                onChange={(e) => onChange({...settings, showDriverSpeeds: e.target.checked})}
                className="w-4 h-4 accent-sky-500 cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
              <div>
                <div className="font-medium text-white">
                  {isAr ? 'الأوبريشن: الموقع فقط' : 'Operations: Location only'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isAr ? 'إخفاء السرعة والمخالفات عن فريق الأوبريشن' : 'Hides speed, G-force & alerts for ops team'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.operationsLocationOnly}
                onChange={(e) => onChange({...settings, operationsLocationOnly: e.target.checked})}
                className="w-4 h-4 accent-sky-500 cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
              <div>
                <div className="font-medium text-white">
                  {isAr ? 'عزل مسار المحدد فقط (Solo Trace)' : 'Isolate selected trace (Solo)'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isAr ? 'إظهار مسار العضو المختار فقط على الخريطة' : 'Renders trail only for selected unit'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.isolateSelectedTrace}
                onChange={(e) => onChange({...settings, isolateSelectedTrace: e.target.checked})}
                className="w-4 h-4 accent-sky-500 cursor-pointer shrink-0"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="font-semibold text-slate-300">
              {isAr ? 'حد السرعة للتنبيه (كم/س)' : 'Speed Alert Limit (km/h)'}
            </div>
            <div className="grid grid-cols-4 gap-1.5 bg-white/5 p-1 rounded-xl">
              {[80, 90, 100, 110].map((lim) => (
                <button
                  key={lim}
                  type="button"
                  onClick={() => onChange({...settings, speedLimitKmh: lim})}
                  className={`rounded-lg py-2 font-mono font-semibold cursor-pointer transition-colors ${
                    settings.speedLimitKmh === lim
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {lim}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1 pt-2 border-t border-white/10">
            <div className="font-semibold text-slate-300 mb-2">
              {isAr ? 'خيارات غرفة العمليات والطبقات' : 'Display & Layer Preferences'}
            </div>

            <label className="flex items-center justify-between gap-2 cursor-pointer py-2.5 border-b border-white/8">
              <span className="inline-flex items-center gap-2 font-medium text-slate-200">
                <Columns2 className="w-3.5 h-3.5 text-sky-400" />
                {isAr ? 'وضع تقسيم الشاشة (خريطة + لوحة)' : 'Split-Screen (Map + Side Panel)'}
              </span>
              <input
                type="checkbox"
                checked={settings.splitScreenMode}
                onChange={(e) => onChange({...settings, splitScreenMode: e.target.checked})}
                className="w-4 h-4 accent-sky-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-2 cursor-pointer py-2.5 border-b border-white/8">
              <span className="inline-flex items-center gap-2 font-medium text-slate-200">
                <Flame className="w-3.5 h-3.5 text-rose-400" />
                {isAr ? 'طبقة الحرارة للنقاط الخطرة' : 'Danger Hotspots Heatmap'}
              </span>
              <input
                type="checkbox"
                checked={settings.showHeatmap}
                onChange={(e) => onChange({...settings, showHeatmap: e.target.checked})}
                className="w-4 h-4 accent-sky-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-2 cursor-pointer py-2.5 border-b border-white/8">
              <span className="inline-flex items-center gap-2 font-medium text-slate-200">
                <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                {isAr ? 'تنبيه صوتي للحوادث الحرجة' : 'Audio Chime for Critical Alerts'}
              </span>
              <input
                type="checkbox"
                checked={settings.soundAlertsEnabled}
                onChange={(e) => onChange({...settings, soundAlertsEnabled: e.target.checked})}
                className="w-4 h-4 accent-sky-500 cursor-pointer"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            {(
              [
                {k: 'showLandmarks', label: isAr ? 'الأماكن والقرى (120)' : 'Places & Villages (120)'},
                {k: 'showGeofences', label: isAr ? 'نطاق المحطة' : 'Station Zone'},
              ] as const
            ).map((item) => {
              const active = settings[item.k];
              return (
                <button
                  key={item.k}
                  type="button"
                  onClick={() => onChange({...settings, [item.k]: !active})}
                  className={`px-3 py-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                      : 'border-white/10 text-slate-400 hover:bg-white/5'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5 pt-3 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                <HardDrive className="w-3.5 h-3.5 text-sky-400" />
                <span>{isAr ? 'خريطة الأوفلاين والكاش المحلي' : 'Offline Tile Cache (512 MB)'}</span>
              </div>
              <span className="font-mono text-[11px] text-sky-300">
                {cacheStats ? `${cacheStats.totalTiles} tiles · ${cacheStats.approxMb} MB` : '…'}
              </span>
            </div>

            {offlineDownloadProgress && !offlineDownloadProgress.done && (
              <div className="rounded-lg bg-sky-500/15 border border-sky-500/35 px-3 py-2 text-[11px] text-sky-200 font-mono">
                {isAr
                  ? `جاري الحفظ أوفلاين: ${offlineDownloadProgress.completed} / ${offlineDownloadProgress.total} تايل`
                  : `Caching offline: ${offlineDownloadProgress.completed} / ${offlineDownloadProgress.total} tiles`}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {onDownloadCurrentRegion && (
                <button
                  type="button"
                  onClick={onDownloadCurrentRegion}
                  className="col-span-2 px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {offlineDownloadProgress && !offlineDownloadProgress.done
                      ? isAr
                        ? 'إيقاف التحميل الحالي'
                        : 'Stop Region Download'
                      : isAr
                        ? 'حفظ المنطقة الظاهرة أوفلاين (حتى 320 تايل)'
                        : 'Download Visible Region Offline (Max 320 tiles)'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => exportOfflineGeoJsonBundle('egypt')}
                className="px-2.5 py-2 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/10 text-slate-200 font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">offline_map_geo.json</span>
              </button>

              <button
                type="button"
                onClick={() => exportOfflineGeoJsonBundle('north_coast')}
                className="px-2.5 py-2 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/10 text-slate-200 font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">north_coast_places.json</span>
              </button>

              <button
                type="button"
                disabled={clearingCache}
                onClick={async () => {
                  setClearingCache(true);
                  await clearOfflineTileCache();
                  refreshStats();
                  setClearingCache(false);
                }}
                className="col-span-2 px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'مسح كاش التايلز المحفوظة' : 'Clear Cached Map Tiles'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// =====================================
// 3. SmartMonitorLeaderboardDialog
// =====================================
export const SmartMonitorLeaderboardDialog: React.FC<{
  lang: Lang;
  units: FleetUnit[];
  onSelectUnit: (uid: string) => void;
  onClose: () => void;
}> = ({lang, units, onSelectUnit, onClose}) => {
  const isAr = lang === 'ar';
  // Exclude Admin & Operations per mobile spec; sort: distance -> safety -> shipmentsCount
  const ranked = useMemo(
    () =>
      units
        .filter((u) => u.role === 'driver' && !u.isAdminMember)
        .sort(
          (a, b) =>
            b.distanceKm - a.distanceKm ||
            b.safetyScorePct - a.safetyScorePct ||
            b.shipmentsCount - a.shipmentsCount,
        ),
    [units],
  );

  return (
    <div
      className="fixed inset-0 z-[700] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0B1220] text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-semibold text-sm text-white">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>{isAr ? 'ترتيب أداء وأمان المناديب' : 'Driver Performance Leaderboard'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-white/10 text-slate-300 hover:bg-white/10 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2 overflow-y-auto">
          <div className="text-[11px] text-slate-400 mb-2">
            {isAr
              ? 'يستثني الأدمن والأوبريشن · الترتيب: المسافة ← الأمان ← عدد الشحنات'
              : 'Excludes Admin & Ops · Ranked by Distance → Safety → Shipments'}
          </div>
          {ranked.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-white/10 rounded-xl">
              {isAr ? 'لا يوجد مناديب مسجلون حالياً' : 'No drivers recorded yet'}
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-[#070D17] divide-y divide-white/8 overflow-hidden">
              {ranked.map((u, idx) => (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => {
                    onSelectUnit(u.uid);
                    onClose();
                  }}
                  className="w-full text-start flex items-center justify-between gap-3 px-4 py-3 hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                        idx === 0
                          ? 'bg-amber-400 text-slate-950'
                          : idx === 1
                            ? 'bg-slate-300 text-slate-950'
                            : idx === 2
                              ? 'bg-orange-400 text-slate-950'
                              : 'bg-white/8 text-slate-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{u.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                        {u.distanceKm.toFixed(1)} km · {u.shipmentsCount}{' '}
                        {isAr ? 'شحنة' : 'pkg'} ·{' '}
                        {formatDurationMinutes(u.idleMinutes, isAr)} {isAr ? 'وقوف' : 'idle'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono font-bold tabular-nums text-sm shrink-0 ${
                      u.safetyScorePct >= 90
                        ? 'text-emerald-400'
                        : u.safetyScorePct >= 75
                          ? 'text-amber-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {u.safetyScorePct}%
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =====================================
// 4. NorthCoastDirectoryDialog (Full Offline Egypt + North Coast Address Directory)
// =====================================
const DIRECTORY_EGYPT_LABELS: OfflineMapLabel[] = OFFLINE_MAP_LABELS.filter(
  (l) => l.kind !== 'sea' && l.kind !== 'region',
);

function offlineKindLabel(kind: OfflineLabelKind, isAr: boolean): string {
  switch (kind) {
    case 'city':
      return isAr ? 'مدينة رئيسية' : 'City';
    case 'town':
      return isAr ? 'مدينة / مركز' : 'Town';
    case 'district':
      return isAr ? 'حي / منطقة' : 'District';
    case 'suburb':
      return isAr ? 'منطقة / امتداد' : 'Area';
    case 'street':
      return isAr ? 'شارع / طريق' : 'Street';
    case 'highway':
      return isAr ? 'محور / طريق سريع' : 'Highway';
    case 'airport':
      return isAr ? 'مطار' : 'Airport';
    case 'gate':
      return isAr ? 'بوابة / كمين' : 'Gate';
    case 'hub':
      return isAr ? 'معلم / محور' : 'Hub';
    case 'lake':
      return isAr ? 'بحيرة' : 'Lake';
    default:
      return isAr ? 'موقع' : 'Location';
  }
}

function offlineKindColor(kind: OfflineLabelKind): string {
  switch (kind) {
    case 'city':
      return '#38BDF8';
    case 'airport':
      return '#0EA5E9';
    case 'gate':
      return '#F59E0B';
    case 'street':
    case 'highway':
      return '#60A5FA';
    case 'district':
    case 'town':
      return '#34D399';
    case 'lake':
      return '#0284C7';
    default:
      return '#94A3B8';
  }
}

export const NorthCoastDirectoryDialog: React.FC<{
  lang: Lang;
  onJumpToPlace: (place: NorthCoastPlace) => void;
  onJumpToOfflineAddress?: (item: OfflineMapLabel) => void;
  onClose: () => void;
}> = ({lang, onJumpToPlace, onJumpToOfflineAddress, onClose}) => {
  const isAr = lang === 'ar';
  const [query, setQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState<
    'ALL_ADDRESSES' | 'EGYPT' | 'ALL_COAST' | NorthCoastSectorId
  >('ALL_ADDRESSES');

  const filteredCoast = useMemo(() => {
    if (sectorFilter === 'EGYPT') return [];
    const q = normalizeArabicQuery(query);
    return NORTH_COAST_PLACES.filter((p) => {
      if (
        sectorFilter !== 'ALL_ADDRESSES' &&
        sectorFilter !== 'ALL_COAST' &&
        p.sectorId !== sectorFilter
      ) {
        return false;
      }
      if (q) {
        const hay = normalizeArabicQuery(
          `${p.nameAr} ${p.nameEn} ${p.kmLabel} ${p.km} ${p.coastSide === 'BAHARI' ? 'بحري' : 'قبلي'} الساحل الشمالي`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, sectorFilter]);

  const filteredEgypt = useMemo(() => {
    if (sectorFilter !== 'ALL_ADDRESSES' && sectorFilter !== 'EGYPT') return [];
    const q = normalizeArabicQuery(query);
    return DIRECTORY_EGYPT_LABELS.filter((lbl) => {
      if (!q) return true;
      const hay = normalizeArabicQuery(
        `${lbl.nameAr} ${lbl.nameEn} ${lbl.governorateAr} ${lbl.governorateEn} ${offlineKindLabel(lbl.kind, true)}`,
      );
      return hay.includes(q);
    });
  }, [query, sectorFilter]);

  const countBySector = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of NORTH_COAST_PLACES) {
      map[p.sectorId] = (map[p.sectorId] || 0) + 1;
    }
    return map;
  }, []);

  const totalAddressesCount = NORTH_COAST_PLACES.length + DIRECTORY_EGYPT_LABELS.length;
  const totalFilteredCount = filteredEgypt.length + filteredCoast.length;

  return (
    <div
      className="fixed inset-0 z-[700] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0B1220] text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-semibold text-sm text-white">
            <Compass className="w-4 h-4 text-sky-400" />
            <span>
              {isAr
                ? `دليل العناوين الكامل الأوفلاين (${totalAddressesCount} عنوان بمصر والساحل)`
                : `Complete Offline Address Directory (${totalAddressesCount} Egypt & Coast locations)`}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-white/10 text-slate-300 hover:bg-white/10 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-white/10 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isAr
                  ? 'ابحث بأي عنوان، محافظة، حي، شارع، بوابة، أو قرية بالساحل...'
                  : 'Search any Egypt city, district, street, gate, or village...'
              }
              className="w-full rounded-xl border border-white/10 bg-[#070D17] text-slate-100 placeholder:text-slate-500 ps-9 pe-3 py-2 text-xs focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSectorFilter('ALL_ADDRESSES')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer transition-colors ${
                sectorFilter === 'ALL_ADDRESSES'
                  ? 'bg-white text-slate-950 border-white'
                  : 'border-white/10 text-slate-300 hover:bg-white/5'
              }`}
            >
              {isAr ? 'كل العناوين' : 'All'} ({totalAddressesCount})
            </button>
            <button
              type="button"
              onClick={() => setSectorFilter('EGYPT')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer transition-colors ${
                sectorFilter === 'EGYPT'
                  ? 'bg-sky-500 text-white border-sky-400'
                  : 'border-white/10 text-slate-300 hover:bg-white/5'
              }`}
            >
              {isAr ? 'محافظات وأحياء مصر' : 'Egypt Cities & Streets'} ({DIRECTORY_EGYPT_LABELS.length})
            </button>
            <button
              type="button"
              onClick={() => setSectorFilter('ALL_COAST')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer transition-colors ${
                sectorFilter === 'ALL_COAST'
                  ? 'bg-emerald-500 text-white border-emerald-400'
                  : 'border-white/10 text-slate-300 hover:bg-white/5'
              }`}
            >
              {isAr ? 'قرى الساحل' : 'North Coast'} ({NORTH_COAST_PLACES.length})
            </button>
            {NORTH_COAST_SECTORS.map((s) => {
              const active = sectorFilter === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSectorFilter(s.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer flex items-center gap-1.5 transition-colors ${
                    active
                      ? 'text-white border-white/50'
                      : 'border-white/10 text-slate-300 hover:bg-white/5'
                  }`}
                  style={active ? {backgroundColor: s.color} : undefined}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{backgroundColor: s.color}} />
                  <span>{isAr ? s.nameAr : s.nameEn}</span>
                  <span className="font-mono opacity-80">({countBySector[s.id] || 0})</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
          {totalFilteredCount === 0 && (
            <div className="col-span-full py-10 text-center text-xs text-slate-400">
              {isAr ? 'لا توجد عناوين مطابقة للبحث' : 'No matching offline addresses found'}
            </div>
          )}

          {filteredEgypt.map((lbl) => {
            const col = offlineKindColor(lbl.kind);
            return (
              <button
                key={`dir-eg-${lbl.id}`}
                type="button"
                onClick={() => {
                  onJumpToOfflineAddress?.(lbl);
                  onClose();
                }}
                className="text-start rounded-xl border border-white/10 bg-[#070D17] hover:border-sky-500/70 p-3 flex items-center justify-between gap-2 cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{backgroundColor: col}} />
                    <span className="text-xs font-semibold text-white truncate">
                      {isAr ? lbl.nameAr : lbl.nameEn}
                    </span>
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 shrink-0"
                      style={{color: col}}
                    >
                      {offlineKindLabel(lbl.kind, isAr)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 truncate">
                    {isAr ? lbl.governorateAr : lbl.governorateEn}
                  </div>
                </div>
                <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              </button>
            );
          })}

          {filteredCoast.map((p) => {
            const col = SECTOR_COLOR_BY_ID[p.sectorId];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onJumpToPlace(p);
                  onClose();
                }}
                className="text-start rounded-xl border border-white/10 bg-[#070D17] hover:border-sky-500/70 p-3 flex items-center justify-between gap-2 cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{backgroundColor: col}} />
                    <span className="text-xs font-semibold text-white truncate">
                      {isAr ? p.nameAr : p.nameEn}
                    </span>
                    {p.isMajorHub && (
                      <span
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 shrink-0"
                        style={{color: col}}
                      >
                        {isAr ? 'رئيسي' : 'Hub'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {p.kmLabel} · {p.coastSide === 'BAHARI' ? (isAr ? 'بحري' : 'Seaward') : isAr ? 'قبلي' : 'Inland'}
                  </div>
                </div>
                <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// =====================================
// 5. DriverFullActivityDossierDialog (360° Profile — 3 Tabs + Full Road/Work/Logs + 60fps Playback)
// =====================================
export type DossierTab = 'ROAD' | 'WORK' | 'LOGS';

export const DriverFullActivityDossierDialog: React.FC<{
  lang: Lang;
  unit: FleetUnit | null;
  trail: MemberTrailPoint[];
  stops: StopSession[];
  events: MonitorEvent[];
  workSnapshot: MemberWorkSnapshot;
  usingCalibration: boolean;
  replayShowSpeed: boolean;
  replayMapRef: React.RefObject<HTMLDivElement | null>;
  replayState: {
    speedKmh: number;
    lateralG: number;
    decelMs2: number;
    bearing: number;
    segmentIndex: number;
    timestampMillis: number;
  } | null;
  replayPlaying: boolean;
  replayProgress: number;
  replaySpeed: 1 | 2 | 5 | 10;
  speedLimitKmh: number;
  onTogglePlay: () => void;
  onResetReplay: () => void;
  onScrub: (progress: number) => void;
  onChangeReplaySpeed: (spd: 1 | 2 | 5 | 10) => void;
  onSoloTrace: () => void;
  onOnMapReplay?: () => void;
  avatarType?: UnitAvatarType;
  onChangeAvatarType?: (type: UnitAvatarType) => void;
  onJumpMap: (lat: number, lng: number, uid?: string) => void;
  onShareReport: () => void;
  onShareWhatsApp: () => void;
  onClose: () => void;
}> = ({
  lang,
  unit,
  trail,
  stops,
  events,
  workSnapshot,
  usingCalibration,
  replayShowSpeed,
  replayMapRef,
  replayState,
  replayPlaying,
  replayProgress,
  replaySpeed,
  speedLimitKmh,
  onTogglePlay,
  onResetReplay,
  onScrub,
  onChangeReplaySpeed,
  onSoloTrace,
  onOnMapReplay,
  avatarType,
  onChangeAvatarType,
  onJumpMap,
  onShareReport,
  onShareWhatsApp,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<DossierTab>('ROAD');

  const visibleEvents = useMemo(
    () =>
      events.filter((ev) => {
        if (!replayShowSpeed && (ev.type === 'speeding' || ev.type === 'braking' || ev.type === 'swerving')) {
          return false;
        }
        return true;
      }),
    [events, replayShowSpeed],
  );

  // Event-marked timeline ticks (0..1 position along trail)
  const timelineMarkers = useMemo(() => {
    if (trail.length < 2) return [];
    const startTs = trail[0].timestampMillis;
    const endTs = trail[trail.length - 1].timestampMillis;
    const span = Math.max(1, endTs - startTs);
    return visibleEvents
      .filter((e) => e.type !== 'geofence_in' && e.type !== 'gps_off')
      .slice(0, 40)
      .map((ev) => {
        const pos = Math.max(0, Math.min(1, (ev.timestampMs - startTs) / span));
        const color =
          ev.type === 'speeding'
            ? '#EF4444'
            : ev.type === 'braking'
              ? '#F59E0B'
              : ev.type === 'swerving'
                ? '#8B5CF6'
                : '#0EA5E9';
        return {id: ev.id, pos, color, label: isAr ? ev.messageAr : ev.messageEn};
      });
  }, [trail, visibleEvents, isAr]);

  const unifiedLogs = useMemo(() => {
    type UnifiedEntry =
      | {
          kind: 'road';
          id: string;
          timestampMs: number;
          title: string;
          subtitle: string;
          lat: number;
          lng: number;
          uid: string;
          priority: MonitorEvent['priority'];
        }
      | {
          kind: 'app';
          id: string;
          timestampMs: number;
          title: string;
          subtitle: string;
          trackingId?: string;
        };

    const items: UnifiedEntry[] = [];
    for (const ev of visibleEvents) {
      items.push({
        kind: 'road',
        id: `road-${ev.id}`,
        timestampMs: ev.timestampMs,
        title: isAr ? ev.messageAr : ev.messageEn,
        subtitle: ev.addressLabel || `${ev.lat.toFixed(4)}, ${ev.lng.toFixed(4)}`,
        lat: ev.lat,
        lng: ev.lng,
        uid: ev.uid,
        priority: ev.priority,
      });
    }
    for (const l of workSnapshot.logs) {
      items.push({
        kind: 'app',
        id: `app-${l.id}`,
        timestampMs: toMillis(l.createdAt),
        title: l.action,
        subtitle: l.details || l.target || '—',
        trackingId: l.trackingId,
      });
    }
    return items.sort((a, b) => b.timestampMs - a.timestampMs);
  }, [visibleEvents, workSnapshot.logs, isAr]);

  const tasksDoneCount = useMemo(
    () => workSnapshot.tasks.filter((t) => t.status === 'completed').length,
    [workSnapshot.tasks],
  );
  const tasksCompletionPct =
    workSnapshot.tasks.length > 0 ? Math.round((tasksDoneCount / workSnapshot.tasks.length) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-[680] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[93vh] rounded-2xl border border-white/10 bg-[#0B1220] text-slate-100 overflow-hidden flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {unit?.name || (isAr ? 'معاينة المسار' : 'Corridor Replay')} —{' '}
              {isAr ? 'ملف 360° الكامل' : 'Full 360° Activity Dossier'}
            </div>
            <div className="text-[11px] text-slate-400 truncate mt-0.5">
              {usingCalibration
                ? isAr
                  ? 'مسار معاينة الضبعة النووية ← رأس الحكمة ← فوكة'
                  : 'Calibration replay: El-Dabaa → Ras El-Hekma → Fuka'
                : unit?.role === 'ops' && !replayShowSpeed
                  ? isAr
                    ? `أوبريشن — الموقع والوقفات والشغل فقط · GPS ${unit.signalHealth} (±${Math.round(unit.accuracyMeters)}م)`
                    : `Operations — Location, stops & work only · GPS ${unit.signalHealth} (±${Math.round(unit.accuracyMeters)}m)`
                  : isAr
                    ? `السلامة ${unit?.safetyScorePct ?? 100}% (${unit?.safetyStatus ?? 'SAFE'}) · ${unit?.shipmentsCount ?? 0} شحنة · ${unit?.headingAr ?? ''}`
                    : `Safety ${unit?.safetyScorePct ?? 100}% (${unit?.safetyStatus ?? 'SAFE'}) · ${unit?.shipmentsCount ?? 0} shipments · ${unit?.headingEn ?? ''}`}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {unit && onChangeAvatarType && avatarType && (
              <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#070D17] p-0.5 gap-0.5">
                {(
                  [
                    {id: 'suzuki', label: isAr ? 'سوزوكي' : 'Van', icon: <CarFront className="w-3.5 h-3.5" />},
                    {id: 'truck', label: isAr ? 'نقل' : 'Truck', icon: <Truck className="w-3.5 h-3.5" />},
                    {id: 'person', label: isAr ? 'بني آدم' : 'Person', icon: <User className="w-3.5 h-3.5" />},
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeAvatarType(opt.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      avatarType === opt.id
                        ? 'bg-white text-slate-950'
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
            {unit && (
              <>
                {onOnMapReplay && (
                  <button
                    type="button"
                    onClick={() => {
                      onOnMapReplay();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isAr ? 'إعادة المسار' : 'Replay'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSoloTrace}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 text-slate-200 hover:bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5 text-sky-400" />
                  <span className="hidden sm:inline">{isAr ? 'عزل المسار' : 'Solo Trace'}</span>
                </button>
                <button
                  type="button"
                  onClick={onShareWhatsApp}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                  title="WhatsApp"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onShareReport}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-white px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isAr ? 'تقرير الشفت' : 'Report'}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg border border-white/10 text-slate-300 hover:bg-white/10 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3 Exact Mobile Dossier Tabs */}
        <div className="grid grid-cols-3 border-b border-white/10 bg-[#070D17] shrink-0">
          {(
            [
              {id: 'ROAD', label: isAr ? 'حركات الطريق' : 'Road', icon: <Compass className="w-3.5 h-3.5" />},
              {
                id: 'WORK',
                label: isAr
                  ? `الشغل والتاسكات (${workSnapshot.totalShipmentsCount + workSnapshot.tasks.length})`
                  : `Work (${workSnapshot.totalShipmentsCount + workSnapshot.tasks.length})`,
                icon: <ClipboardList className="w-3.5 h-3.5" />,
              },
              {
                id: 'LOGS',
                label: isAr ? `سجل كل حركاته (${unifiedLogs.length})` : `All Logs (${unifiedLogs.length})`,
                icon: <History className="w-3.5 h-3.5" />,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === t.id ? 'text-white bg-[#0B1220]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {tab === t.id && <span className="absolute bottom-0 inset-x-0 h-0.5 bg-sky-500" />}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {/* TAB 1: ROAD (Keep replay map mounted so Leaflet instance stays alive smoothly) */}
          <div className={tab === 'ROAD' ? 'block' : 'hidden'}>
            <div ref={replayMapRef} className="w-full h-[260px] bg-[#070D17]" />

            {replayState && (
              <div className="p-3 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-xl bg-[#070D17] border border-white/10 p-2.5 flex items-center gap-2">
                  <Gauge
                    className="w-4 h-4 shrink-0"
                    style={{color: replayShowSpeed ? speedBandColor(replayState.speedKmh, speedLimitKmh) : '#64748B'}}
                  />
                  <div>
                    <div className="text-[10px] text-slate-400">{isAr ? 'السرعة' : 'Speed'}</div>
                    <div className="font-mono font-bold tabular-nums text-white">
                      {replayShowSpeed ? `${replayState.speedKmh} km/h` : isAr ? 'مخفي' : 'Hidden'}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-[#070D17] border border-white/10 p-2.5 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-400">Lateral G</div>
                    <div className="font-mono font-bold tabular-nums text-white">
                      {replayShowSpeed ? `${replayState.lateralG} G` : '—'}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-[#070D17] border border-white/10 p-2.5 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-400">{isAr ? 'فرملة' : 'Braking'}</div>
                    <div className="font-mono font-bold tabular-nums text-white">
                      {replayShowSpeed ? `${replayState.decelMs2} m/s²` : '—'}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-[#070D17] border border-white/10 p-2.5 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-400">{isAr ? 'التوقيت' : 'Timestamp'}</div>
                    <div className="font-mono font-bold tabular-nums text-white">
                      {formatClockTime(replayState.timestampMillis, lang)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Playback Bar with Event-Marked Timeline Ticks */}
            <div className="px-4 py-3 border-t border-white/10 space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {replayPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{replayPlaying ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تشغيل' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={onResetReplay}
                  className="p-2 rounded-xl border border-white/10 text-slate-300 hover:bg-white/10 cursor-pointer"
                  title={isAr ? 'إعادة' : 'Reset'}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <div className="relative flex-1 min-w-[160px] flex flex-col justify-center">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.002}
                    value={replayProgress}
                    onChange={(e) => onScrub(Number(e.target.value))}
                    className="w-full accent-sky-500 relative z-10"
                  />
                  {timelineMarkers.length > 0 && (
                    <div className="relative h-2.5 mt-0.5">
                      {timelineMarkers.map((mk) => (
                        <button
                          key={mk.id}
                          type="button"
                          onClick={() => onScrub(mk.pos)}
                          title={mk.label}
                          style={{left: `${mk.pos * 100}%`, backgroundColor: mk.color}}
                          className="absolute -translate-x-1/2 w-2.5 h-2.5 rounded-full border border-white/80 hover:scale-125 transition-transform cursor-pointer"
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="inline-flex rounded-xl border border-white/10 bg-[#070D17] overflow-hidden">
                  {([1, 2, 5, 10] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onChangeReplaySpeed(spd)}
                      className={`px-2.5 py-1.5 text-[11px] font-mono font-bold cursor-pointer transition-colors ${
                        replaySpeed === spd ? 'bg-white text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
                {replayShowSpeed && (
                  <>
                    <span>
                      <i className="inline-block w-2 h-2 rounded-full bg-[#EF4444] me-1" />
                      {isAr ? 'سرعة زائدة' : 'Speeding'}
                    </span>
                    <span>
                      <i className="inline-block w-2 h-2 rounded-full bg-[#F59E0B] me-1" />
                      {isAr ? 'فرملة حادة' : 'Harsh Brake'}
                    </span>
                    <span>
                      <i className="inline-block w-2 h-2 rounded-full bg-[#8B5CF6] me-1" />
                      {isAr ? 'غرز / انحراف' : 'Swerve'}
                    </span>
                  </>
                )}
                <span>
                  <i className="inline-block w-2 h-2 rounded-full bg-[#0EA5E9] me-1" />
                  {isAr ? 'وقفة' : 'Stop'}
                </span>
              </div>
            </div>

            {/* Live Status Banner + Jump to Map */}
            {unit && (
              <div className="px-4 pt-3">
                <div
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs ${
                    !unit.trackingEnabled
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                      : unit.status === 'moving'
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                        : unit.status === 'stopped'
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                          : 'border-white/15 bg-white/5 text-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      {!unit.trackingEnabled
                        ? isAr
                          ? 'مشاركة GPS متوقفة من الجهاز'
                          : 'GPS sharing paused on device'
                        : unit.status === 'moving'
                          ? isAr
                            ? `يتحرك الآن باتجاه ${unit.headingAr} (${Math.round(unit.bearing)}°)`
                            : `Moving ${unit.headingEn} (${Math.round(unit.bearing)}°)`
                          : unit.status === 'stopped'
                            ? unit.activeStopMin
                              ? isAr
                                ? `متوقف منذ ${unit.activeStopMin} دقيقة`
                                : `Stopped for ${unit.activeStopMin}m`
                              : isAr
                                ? 'متوقف حالياً'
                                : 'Currently stopped'
                            : isAr
                              ? 'غير متصل (أوفلاين)'
                              : 'Offline'}
                    </div>
                    <div className="text-[11px] opacity-80 truncate mt-0.5">
                      {isAr ? 'بداية الشفت' : 'Shift Start'}:{' '}
                      {formatClockTime(trail[0]?.timestampMillis || unit.updatedAtMs, lang)} ·{' '}
                      {isAr ? 'آخر حركة' : 'Last Move'}: {formatClockTime(unit.updatedAtMs, lang)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onJumpMap(unit.lat, unit.lng, unit.uid);
                      onClose();
                    }}
                    className="shrink-0 rounded-lg bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{isAr ? 'على الخريطة' : 'Jump to Map'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Unit Trip Summary & Signal Strip */}
            {unit && (
              <div className="px-4 py-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-white/10 bg-[#070D17] p-3 text-xs tabular-nums">
                  <div>
                    <div className="text-[10px] text-slate-400">{isAr ? 'المسافة اليومية' : 'Trip Distance'}</div>
                    <div className="font-mono font-semibold text-white mt-0.5">{unit.distanceKm.toFixed(1)} km</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">
                      {isAr ? 'القيادة / الوقوف' : 'Drive / Idle'}
                    </div>
                    <div className="font-mono font-semibold text-white mt-0.5">
                      {formatDurationMinutes(unit.driveMinutes, isAr)} / {formatDurationMinutes(unit.idleMinutes, isAr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">{isAr ? 'المسافة عن المحطة' : 'From Station'}</div>
                    <div className="font-mono font-semibold text-white mt-0.5">
                      {formatDistanceMeters(unit.distanceFromStationM, isAr)} ·{' '}
                      <span className={unit.insideZone ? 'text-emerald-400' : 'text-amber-400'}>
                        {unit.insideZone ? (isAr ? 'داخل' : 'In') : isAr ? 'خارج' : 'Out'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">{isAr ? 'جودة الإشارة' : 'GPS Signal'}</div>
                    <div className="font-mono font-semibold text-white mt-0.5">
                      {unit.signalHealth} · ±{Math.round(unit.accuracyMeters)}m ({unit.provider})
                    </div>
                  </div>
                  {replayShowSpeed && (
                    <>
                      <div>
                        <div className="text-[10px] text-slate-400">{isAr ? 'المتوسط / الأقصى' : 'Avg / Max'}</div>
                        <div className="font-mono font-semibold text-white mt-0.5">
                          {unit.avgSpeedKmh} / {unit.maxSpeedKmh} km/h
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">Max Lateral G</div>
                        <div className="font-mono font-semibold text-white mt-0.5">{unit.maxLateralG.toFixed(2)} G</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">{isAr ? 'أقصى فرملة' : 'Max Brake'}</div>
                        <div className="font-mono font-semibold text-white mt-0.5">{unit.maxDecelMs2.toFixed(1)} m/s²</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400">{isAr ? 'التقييم / التسارع' : 'Safety / Accel'}</div>
                        <div className="font-mono font-semibold text-emerald-400 mt-0.5">
                          {unit.safetyScorePct}% · +{unit.rapidAccelCount}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {replayShowSpeed && (
              <div className="px-4 pb-3">
                <SpeedProfileSparkline points={trail} speedLimitKmh={speedLimitKmh} isAr={isAr} />
              </div>
            )}

            {/* Stop Sessions Timeline */}
            <div className="px-4 py-3 border-t border-white/10 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Clock className="w-4 h-4 text-sky-400" />
                <span>{isAr ? `سجل الوقفات اليوم (${stops.length})` : `Daily Stop Sessions (${stops.length})`}</span>
              </div>
              {stops.length === 0 ? (
                <div className="text-xs text-slate-400 py-2">
                  {isAr ? 'لا توجد وقفات مسجلة بعد' : 'No stop sessions yet'}
                </div>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {stops.map((s) => {
                    const isLongStop = s.durationMin > 5;
                    return (
                      <div
                        key={s.id}
                        className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                          s.isActive && isLongStop
                            ? 'border-orange-500/55 bg-orange-500/15'
                            : s.isActive
                              ? 'border-amber-500/45 bg-amber-500/10'
                              : isLongStop
                                ? 'border-orange-500/35 bg-orange-500/8'
                                : 'border-white/10 bg-[#070D17]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-white tabular-nums">
                            {isLongStop && (
                              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold bg-orange-500 text-slate-950">
                                ⏳ {isAr ? `توقف طويل: ${s.durationMin} د` : `Long Stop: ${s.durationMin}m`}
                              </span>
                            )}
                            <span>
                              {s.isActive
                                ? isAr
                                  ? `من ${formatClockTime(s.startMs, 'ar')} إلى الآن (+${s.durationMin} د)`
                                  : `From ${formatClockTime(s.startMs, 'en')} to Now (+${s.durationMin}m)`
                                : isAr
                                  ? `من ${formatClockTime(s.startMs, 'ar')} إلى ${formatClockTime(s.endMs, 'ar')} (${s.durationMin} د)`
                                  : `From ${formatClockTime(s.startMs, 'en')} to ${formatClockTime(s.endMs, 'en')} (${s.durationMin}m)`}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                            {s.addressLabel ? `${s.addressLabel} · ` : ''}
                            {s.lat.toFixed(5)}, {s.lng.toFixed(5)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onJumpMap(s.lat, s.lng, s.uid);
                            onClose();
                          }}
                          className="shrink-0 rounded-lg border border-white/10 hover:bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-sky-400 cursor-pointer"
                        >
                          {isAr ? 'خريطة' : 'Map'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Member Road Events & Violations */}
            <div className="px-4 py-3 border-t border-white/10 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>
                  {isAr ? `أحداث الطريق والتنبيهات (${visibleEvents.length})` : `Road Events (${visibleEvents.length})`}
                </span>
              </div>
              {visibleEvents.length === 0 ? (
                <div className="text-xs text-slate-400 py-2">
                  {isAr ? 'لا توجد أحداث طريق مسجلة' : 'No road events recorded'}
                </div>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto">
                  {visibleEvents.slice(0, 40).map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-white/10 bg-[#070D17] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-white truncate">{isAr ? ev.messageAr : ev.messageEn}</div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {formatClockTime(ev.timestampMs, lang)}
                          {ev.addressLabel ? ` · ${ev.addressLabel}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onJumpMap(ev.lat, ev.lng, ev.uid);
                          onClose();
                        }}
                        className="shrink-0 rounded-lg border border-white/10 hover:bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-sky-400 cursor-pointer"
                      >
                        {isAr ? 'خريطة' : 'Map'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* TAB 2: WORK (Shipments + Team Tasks + Checklist Items) */}
          {tab === 'WORK' && (
            <div className="p-4 space-y-5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 rounded-xl border border-white/10 bg-[#070D17] divide-x rtl:divide-x-reverse divide-white/10 text-center">
                <div className="p-3.5">
                  <div className="text-[11px] text-slate-400">{isAr ? 'إجمالي الشحنات' : 'Total Shipments'}</div>
                  <div className="text-xl font-mono font-bold tabular-nums text-white mt-1">
                    {workSnapshot.totalShipmentsCount}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[11px] text-slate-400">{isAr ? 'فولو أب الحالية' : 'Follow-Up'}</div>
                  <div className="text-xl font-mono font-bold tabular-nums text-sky-400 mt-1">
                    {workSnapshot.shipments.length}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[11px] text-slate-400">{isAr ? 'المؤرشفة' : 'Archived'}</div>
                  <div className="text-xl font-mono font-bold tabular-nums text-emerald-400 mt-1">
                    {workSnapshot.archivedShipmentsCount}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[11px] text-slate-400">{isAr ? 'إنجاز التاسكات' : 'Tasks Progress'}</div>
                  <div className="text-xl font-mono font-bold tabular-nums text-amber-400 mt-1">
                    {tasksDoneCount}/{workSnapshot.tasks.length}{' '}
                    <span className="text-xs opacity-80">({tasksCompletionPct}%)</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-amber-400" />
                  <span>{isAr ? 'المهام والتاسكات (teamTasks)' : 'Assigned Tasks (teamTasks)'}</span>
                </div>
                {workSnapshot.tasks.length === 0 ? (
                  <div className="text-slate-400 py-3">{isAr ? 'لا توجد مهام مسندة حالياً' : 'No assigned tasks'}</div>
                ) : (
                  <div className="space-y-2">
                    {workSnapshot.tasks.slice(0, 25).map((t) => {
                      const checklist = Array.isArray(t.items) ? t.items : [];
                      return (
                        <div key={t.id} className="rounded-xl border border-white/10 bg-[#070D17] p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold text-white truncate">{t.title}</div>
                              {(t.notes || t.description) && (
                                <div className="text-[11px] text-slate-400 mt-0.5">{t.notes || t.description}</div>
                              )}
                            </div>
                            <span
                              className={`text-[11px] font-mono font-semibold shrink-0 ${
                                t.status === 'completed'
                                  ? 'text-emerald-400'
                                  : t.status === 'acknowledged'
                                    ? 'text-sky-400'
                                    : 'text-amber-400'
                              }`}
                            >
                              {t.status}
                            </span>
                          </div>
                          {checklist.length > 0 && (
                            <div className="pt-2 border-t border-white/8 space-y-1">
                              {checklist.map((item) => (
                                <div key={item.id} className="flex items-center gap-2 text-[11px] text-slate-300">
                                  {item.done ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  ) : (
                                    <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                  )}
                                  <span className={item.done ? 'line-through text-slate-500' : ''}>{item.text}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-sky-400" />
                  <span>{isAr ? 'الشحنات المرتبطة (shipments)' : 'Linked Shipments'}</span>
                </div>
                {workSnapshot.shipments.length === 0 ? (
                  <div className="text-slate-400 py-3">
                    {isAr ? 'لا توجد شحنات مرتبطة بهذا العضو' : 'No linked shipments'}
                  </div>
                ) : (
                  <div className="rounded-xl border border-white/10 bg-[#070D17] divide-y divide-white/8 overflow-hidden">
                    {workSnapshot.shipments.slice(0, 30).map((s) => (
                      <div key={s.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-white truncate">
                            {s.trackingId}
                            {s.routeCode ? ` · ${s.routeCode}` : ''}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {[s.driverName, s.customerName, s.customerAddress].filter(Boolean).join(' · ') || '—'}
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-sky-300 shrink-0">{s.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: LOGS (Unified Road Events + Activity Logs sorted newest first) */}
          {tab === 'LOGS' && (
            <div className="p-4 text-xs">
              {unifiedLogs.length === 0 ? (
                <div className="text-slate-400 py-10 text-center border border-dashed border-white/10 rounded-xl">
                  {isAr ? 'لا توجد حركات طريق أو نشاطات مسجلة بعد' : 'No road events or activity logs recorded yet'}
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-[#070D17] divide-y divide-white/8 overflow-hidden">
                  {unifiedLogs.slice(0, 120).map((entry) => (
                    <div key={entry.id} className="px-4 py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 font-semibold text-white">
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                              entry.kind === 'road'
                                ? entry.priority === 'CRITICAL'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : entry.priority === 'WARNING'
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-sky-500/20 text-sky-300'
                                : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {entry.kind === 'road' ? (isAr ? 'طريق' : 'ROAD') : isAr ? 'نظام' : 'APP'}
                          </span>
                          <span className="truncate">{entry.title}</span>
                          {entry.kind === 'app' && entry.trackingId ? (
                            <span className="font-mono text-sky-400 shrink-0">{entry.trackingId}</span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">{entry.subtitle}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono tabular-nums text-slate-400">
                          {formatShortDateAndTime(entry.timestampMs, lang)}
                        </span>
                        {entry.kind === 'road' && (
                          <button
                            type="button"
                            onClick={() => {
                              onJumpMap(entry.lat, entry.lng, entry.uid);
                              onClose();
                            }}
                            className="rounded-lg border border-white/10 hover:bg-white/10 px-2 py-1 text-[10px] font-semibold text-sky-400 cursor-pointer"
                          >
                            {isAr ? 'خريطة' : 'Map'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
