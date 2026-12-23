import React, {useMemo, useState} from 'react';
import {
  Activity,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  ExternalLink,
  History,
  Info,
  MapPin,
  Search,
  Share2,
  WifiOff,
} from 'lucide-react';
import {
  exportFleetCsv,
  formatClockTime,
  formatDistanceMeters,
  formatDurationMinutes,
  isInsideStationZone,
  type FleetUnit,
  type MemberWorkSnapshot,
  type SmartMonitorSettings,
  type StopSession,
} from '../lib/smartMonitor';
import {formatTimeAgo, toMillis} from '../lib/utils';
import type {ActivityLog, StationZone, TeamMember, TeamTask} from '../types/ops';

type DetailSubTab = 'MATRIX' | 'STOPS' | 'ACTIVITY' | 'WATCHLIST';
type MatrixSort =
  | 'RECENT'
  | 'SPEED'
  | 'DISTANCE'
  | 'ALERTS'
  | 'SAFETY_ASC'
  | 'ACTIVE_STOP';
type StopFilter = 'ALL' | 'ACTIVE' | 'LONG' | 'OUTSIDE';

interface SmartMonitorDetailsViewProps {
  lang: 'en' | 'ar';
  fleetUnits: FleetUnit[];
  unlocatedMembers: TeamMember[];
  stopsByUid: Record<string, StopSession[]>;
  workSnapshotsByUid: Record<string, MemberWorkSnapshot>;
  activityLogs: ActivityLog[];
  tasksList: TeamTask[];
  membersByUid: Record<string, TeamMember>;
  effectiveZone: StationZone | null;
  settings: SmartMonitorSettings;
  targetUidSet: Set<string> | null;
  nowMs: number;
  onJumpToMap: (lat: number, lng: number, uid: string, zoom?: number) => void;
  onReplay: (uid: string) => void;
  onOpenProfile: (uid: string) => void;
  onCopyReport: (unit: FleetUnit) => void;
  onShareWhatsApp: (unit: FleetUnit) => void;
  onToast: (msg: string) => void;
}

function formatAgeShort(updatedAtMs: number, nowMs: number, isAr: boolean): string {
  if (!updatedAtMs) return '—';
  const diffSec = Math.max(0, Math.floor((nowMs - updatedAtMs) / 1000));
  if (diffSec < 60) return isAr ? `${diffSec} ث` : `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return isAr ? `${diffMin} د` : `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isAr ? `${diffHr} س` : `${diffHr}h`;
  return isAr ? `${Math.floor(diffHr / 24)} ي` : `${Math.floor(diffHr / 24)}d`;
}

export const SmartMonitorDetailsView: React.FC<SmartMonitorDetailsViewProps> = ({
  lang,
  fleetUnits,
  unlocatedMembers,
  stopsByUid,
  workSnapshotsByUid,
  activityLogs,
  tasksList,
  membersByUid,
  effectiveZone,
  settings,
  targetUidSet,
  nowMs,
  onJumpToMap,
  onReplay,
  onOpenProfile,
  onCopyReport,
  onShareWhatsApp,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const [subTab, setSubTab] = useState<DetailSubTab>('MATRIX');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'driver' | 'ops'>('ALL');
  const [sortBy, setSortBy] = useState<MatrixSort>('RECENT');
  const [stopFilter, setStopFilter] = useState<StopFilter>('ALL');

  const kpis = useMemo(() => {
    const liveNow = fleetUnits.filter((u) => u.isLiveNow).length;
    const moving = fleetUnits.filter((u) => u.status === 'moving').length;
    const stopped = fleetUnits.filter((u) => u.status === 'stopped').length;
    const offline = fleetUnits.filter((u) => u.status === 'offline').length;
    const activeStops = fleetUnits.filter((u) => (u.activeStopMin ?? 0) > 0).length;
    const outsideStation = fleetUnits.filter((u) => !u.insideZone).length;
    const weakGps = fleetUnits.filter(
      (u) => !u.trackingEnabled || u.signalHealth === 'WEAK',
    ).length;
    const totalViolations = fleetUnits.reduce(
      (sum, u) => sum + u.speedingCount + u.brakingCount + u.swervingCount,
      0,
    );
    return {
      total: fleetUnits.length,
      liveNow,
      moving,
      stopped,
      offline,
      activeStops,
      outsideStation,
      weakGps,
      totalViolations,
    };
  }, [fleetUnits]);

  const sortedMatrix = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = fleetUnits.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (
        q &&
        !`${u.name} ${u.email || ''} ${u.addressLabel || ''} ${u.provider || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'SPEED') return (b.speedKmh ?? -1) - (a.speedKmh ?? -1);
      if (sortBy === 'DISTANCE') return b.distanceKm - a.distanceKm;
      if (sortBy === 'ALERTS') return b.alertCount - a.alertCount;
      if (sortBy === 'SAFETY_ASC') return a.safetyScorePct - b.safetyScorePct;
      if (sortBy === 'ACTIVE_STOP') return (b.activeStopMin ?? -1) - (a.activeStopMin ?? -1);
      return b.updatedAtMs - a.updatedAtMs;
    });
  }, [fleetUnits, roleFilter, search, sortBy]);

  const allStops = useMemo(() => {
    const q = search.trim().toLowerCase();
    const unitIds = new Set(fleetUnits.map((u) => u.uid));
    const list: Array<StopSession & {insideZone: boolean; role: string}> = [];
    Object.entries(stopsByUid).forEach(([uid, stops]) => {
      if (!unitIds.has(uid)) return;
      const unit = fleetUnits.find((u) => u.uid === uid);
      stops.forEach((s) => {
        const inside = isInsideStationZone(s.lat, s.lng, effectiveZone);
        if (stopFilter === 'ACTIVE' && !s.isActive) return;
        if (stopFilter === 'LONG' && s.durationMin < 5) return;
        if (stopFilter === 'OUTSIDE' && inside) return;
        if (
          q &&
          !`${s.name} ${s.addressLabel || ''}`.toLowerCase().includes(q)
        ) {
          return;
        }
        list.push({
          ...s,
          insideZone: inside,
          role: unit?.role || 'driver',
        });
      });
    });

    return list.sort((a, b) => {
      if (a.isActive && !b.isActive) return -1;
      if (!a.isActive && b.isActive) return 1;
      return b.startMs - a.startMs;
    });
  }, [fleetUnits, stopsByUid, effectiveZone, stopFilter, search]);

  const scopedLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...activityLogs]
      .filter((log) => {
        if (targetUidSet && log.actorUid && !targetUidSet.has(log.actorUid)) {
          return false;
        }
        if (
          q &&
          !`${log.actorName || ''} ${log.action || ''} ${log.trackingId || ''} ${log.details || ''}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
      .slice(0, 80);
  }, [activityLogs, targetUidSet, search]);

  const scopedTasks = useMemo(() => {
    return [...tasksList]
      .filter((t) => {
        if (!targetUidSet) return true;
        const assignee = t.assigneeUid || t.assignedToUid || '';
        return assignee === 'all' || targetUidSet.has(assignee);
      })
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
      .slice(0, 30);
  }, [tasksList, targetUidSet]);

  const watchlistUnits = useMemo(
    () =>
      fleetUnits.filter(
        (u) => !u.trackingEnabled || u.status === 'offline' || u.signalHealth === 'WEAK',
      ),
    [fleetUnits],
  );

  const handleCopyCoords = async (lat: number, lng: number) => {
    const txt = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(txt);
      onToast(isAr ? `تم نسخ الإحداثيات: ${txt}` : `Copied coords: ${txt}`);
    } catch {
      onToast(isAr ? 'تعذر نسخ الإحداثيات' : 'Failed to copy coordinates');
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 min-[840px]:px-6 py-5 space-y-5 pb-24 min-[840px]:pb-8">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 rounded-2xl border border-white/10 bg-[#0B1220] divide-y sm:divide-y-0 sm:divide-x sm:rtl:divide-x-reverse divide-white/10 overflow-hidden">
        <div className="p-3.5">
          <div className="text-[11px] text-slate-400">{isAr ? 'متصل الآن' : 'Live now'}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-emerald-400 mt-1">
            {kpis.liveNow}
            <span className="text-xs font-normal text-slate-500 ms-1">/ {kpis.total}</span>
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-slate-400">{isAr ? 'يتحرك / متوقف' : 'Moving / Idle'}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-white mt-1">
            <span className="text-sky-400">{kpis.moving}</span>
            <span className="text-slate-600 mx-1">/</span>
            <span className="text-amber-400">{kpis.stopped}</span>
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-slate-400">{isAr ? 'وقفات نشطة' : 'Active stops'}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-amber-300 mt-1">
            {kpis.activeStops}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-slate-400">{isAr ? 'خارج المحطة' : 'Out of station'}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-orange-400 mt-1">
            {kpis.outsideStation}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-slate-400">{isAr ? 'GPS ضعيف/متوقف' : 'GPS issues'}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-rose-400 mt-1">
            {kpis.weakGps}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-slate-400">{isAr ? 'إجمالي المخالفات' : 'Violations'}</div>
          <div className="text-xl font-mono font-bold tabular-nums text-rose-300 mt-1">
            {kpis.totalViolations}
          </div>
        </div>
      </div>

      {/* Sub-navigation + Search + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B1220] p-1">
          {(
            [
              {
                id: 'MATRIX' as const,
                label: isAr ? `الجدول الشامل (${fleetUnits.length})` : `Matrix (${fleetUnits.length})`,
                icon: <Activity className="w-3.5 h-3.5" />,
              },
              {
                id: 'STOPS' as const,
                label: isAr ? `سجل الوقفات (${allStops.length})` : `Stops (${allStops.length})`,
                icon: <Clock className="w-3.5 h-3.5" />,
              },
              {
                id: 'ACTIVITY' as const,
                label: isAr ? `النشاط والمهام (${scopedLogs.length})` : `Activity (${scopedLogs.length})`,
                icon: <ClipboardList className="w-3.5 h-3.5" />,
              },
              {
                id: 'WATCHLIST' as const,
                label: isAr
                  ? `تنبيهات الاتصال (${unlocatedMembers.length + watchlistUnits.length})`
                  : `Offline (${unlocatedMembers.length + watchlistUnits.length})`,
                icon: <WifiOff className="w-3.5 h-3.5" />,
              },
            ]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`h-8 px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                subTab === item.id
                  ? 'bg-sky-500 text-white font-semibold'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم أو المكان أو الإيميل...' : 'Search unit, place, log...'}
              className="h-8 w-56 rounded-lg border border-white/10 bg-[#0B1220] ps-8 pe-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          {subTab === 'MATRIX' && (
            <>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'ALL' | 'driver' | 'ops')}
                className="h-8 rounded-lg border border-white/10 bg-[#0B1220] px-2.5 text-xs text-slate-200"
              >
                <option value="ALL">{isAr ? 'كل الأدوار' : 'All roles'}</option>
                <option value="driver">{isAr ? 'مناديب' : 'Drivers'}</option>
                <option value="ops">{isAr ? 'أوبريشن' : 'Operations'}</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as MatrixSort)}
                className="h-8 rounded-lg border border-white/10 bg-[#0B1220] px-2.5 text-xs text-slate-200"
              >
                <option value="RECENT">{isAr ? 'الأحدث بثاً' : 'Most recent'}</option>
                <option value="SPEED">{isAr ? 'الأعلى سرعة' : 'Highest speed'}</option>
                <option value="DISTANCE">{isAr ? 'الأطول مسافة' : 'Longest distance'}</option>
                <option value="ALERTS">{isAr ? 'الأكثر مخالفات' : 'Most violations'}</option>
                <option value="SAFETY_ASC">{isAr ? 'الأقل سلامة' : 'Lowest safety'}</option>
                <option value="ACTIVE_STOP">{isAr ? 'أطول وقفة حالية' : 'Longest active stop'}</option>
              </select>
              <button
                type="button"
                onClick={() => exportFleetCsv(sortedMatrix, 'smart-monitor-details.csv')}
                className="h-8 px-3 rounded-lg border border-white/10 bg-[#0B1220] hover:bg-white/10 inline-flex items-center gap-1.5 text-xs font-medium text-slate-100 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </>
          )}

          {subTab === 'STOPS' && (
            <div className="flex items-center gap-1">
              {(
                [
                  {id: 'ALL', label: isAr ? 'الكل' : 'All'},
                  {id: 'ACTIVE', label: isAr ? 'نشطة الآن' : 'Active'},
                  {id: 'LONG', label: isAr ? '+5 دقائق' : '≥5m'},
                  {id: 'OUTSIDE', label: isAr ? 'خارج المحطة' : 'Outside'},
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStopFilter(f.id)}
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                    stopFilter === f.id
                      ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                      : 'border-white/10 bg-[#0B1220] text-slate-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SUBTAB 1: Full Fleet Telemetry Matrix */}
      {subTab === 'MATRIX' && (
        <div className="rounded-2xl border border-white/10 bg-[#0B1220] overflow-hidden">
          {sortedMatrix.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-400">
              {isAr ? 'لا توجد وحدات مطابقة حالياً' : 'No matching units found'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] leading-snug">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-slate-400 font-semibold">
                    <th className="text-start px-3.5 py-2.5 whitespace-nowrap">{isAr ? 'الوحدة / آخر تحديث' : 'Unit / Last Seen'}</th>
                    <th className="text-start px-3 py-2.5 whitespace-nowrap">{isAr ? 'المكان والنطاق' : 'Location / Zone'}</th>
                    <th className="text-start px-3 py-2.5 whitespace-nowrap">{isAr ? 'السرعة / الاتجاه' : 'Speed / Heading'}</th>
                    <th className="text-start px-3 py-2.5 whitespace-nowrap">{isAr ? 'المسافة / الوقت' : 'Distance / Time'}</th>
                    <th className="text-start px-3 py-2.5 whitespace-nowrap">{isAr ? 'الوقفة الحالية' : 'Active Stop'}</th>
                    <th className="text-start px-3 py-2.5 whitespace-nowrap">{isAr ? 'السلامة والمخالفات' : 'Safety / Alerts'}</th>
                    <th className="text-start px-3 py-2.5 whitespace-nowrap">{isAr ? 'إشارة GPS' : 'GPS Signal'}</th>
                    <th className="text-start px-3 py-2.5 whitespace-nowrap">{isAr ? 'الشغل / الشحنات' : 'Work'}</th>
                    <th className="text-end px-3.5 py-2.5 whitespace-nowrap">{isAr ? 'إجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {sortedMatrix.map((u) => {
                    const showSpeed =
                      u.role === 'driver'
                        ? settings.showDriverSpeeds
                        : !settings.operationsLocationOnly;
                    const snap = workSnapshotsByUid[u.uid];
                    const coordsStr = `${u.lat.toFixed(5)}, ${u.lng.toFixed(5)}`;
                    const gmapsUrl = `https://www.google.com/maps?q=${u.lat},${u.lng}`;

                    return (
                      <tr key={u.uid} className="hover:bg-white/[0.03] align-top">
                        {/* Unit + Status + Age */}
                        <td className="px-3.5 py-3 min-w-[180px]">
                          <div className="flex items-start gap-2">
                            <span
                              className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                                u.isLiveNow
                                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                                  : u.isRecent
                                    ? 'bg-amber-400'
                                    : 'bg-slate-500'
                              }`}
                            />
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => onOpenProfile(u.uid)}
                                className="font-semibold text-white hover:text-sky-300 text-start truncate block max-w-[155px] cursor-pointer"
                              >
                                {u.name}
                              </button>
                              <div className="text-[10px] text-slate-400 font-mono truncate max-w-[155px]">
                                {u.role === 'driver'
                                  ? isAr ? 'مندوب' : 'Driver'
                                  : isAr ? 'أوبريشن' : 'Ops'}
                                {' · '}
                                {formatClockTime(u.updatedAtMs, lang)} ({formatAgeShort(u.updatedAtMs, nowMs, isAr)})
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Location + Zone + Coords */}
                        <td className="px-3 py-3 min-w-[200px] max-w-[240px]">
                          <div className="text-slate-100 truncate">{u.addressLabel || '—'}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                u.insideZone
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-orange-500/15 text-orange-300'
                              }`}
                            >
                              {u.insideZone
                                ? isAr ? 'داخل المحطة' : 'In Zone'
                                : isAr ? 'خارج المحطة' : 'Outside'}
                            </span>
                            {u.distanceFromStationM !== null && (
                              <span className="text-slate-400">
                                {formatDistanceMeters(u.distanceFromStationM, isAr)}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-mono text-slate-500">
                            <span>{coordsStr}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyCoords(u.lat, u.lng)}
                              className="hover:text-sky-300 cursor-pointer"
                              title={isAr ? 'نسخ الإحداثيات' : 'Copy coordinates'}
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                            <a
                              href={gmapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:text-sky-300"
                              title={isAr ? 'فتح في خرائط جوجل' : 'Open in Google Maps'}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </td>

                        {/* Speed & Heading */}
                        <td className="px-3 py-3 whitespace-nowrap font-mono tabular-nums">
                          {showSpeed && u.speedKmh !== null ? (
                            <div>
                              <div
                                className={`text-xs font-bold ${
                                  u.speedKmh > settings.speedLimitKmh
                                    ? 'text-rose-400'
                                    : u.status === 'moving'
                                      ? 'text-sky-300'
                                      : 'text-slate-200'
                                }`}
                              >
                                {u.speedKmh} km/h
                              </div>
                              <div className="text-[10px] text-slate-400">
                                avg {u.avgSpeedKmh} · max {u.maxSpeedKmh}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {isAr ? u.headingAr : u.headingEn} ({Math.round(u.bearing)}°)
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-500">{isAr ? 'موقع فقط' : 'Loc only'}</span>
                          )}
                        </td>

                        {/* Distance & Drive/Idle */}
                        <td className="px-3 py-3 whitespace-nowrap font-mono tabular-nums">
                          <div className="text-white font-semibold">{u.distanceKm.toFixed(1)} km</div>
                          <div className="text-[10px] text-slate-400">
                            {isAr ? 'قيادة' : 'Drv'}: {formatDurationMinutes(u.driveMinutes, isAr)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {isAr ? 'وقوف' : 'Idle'}: {formatDurationMinutes(u.idleMinutes, isAr)} ({u.stopsCount})
                          </div>
                        </td>

                        {/* Active Stop */}
                        <td className="px-3 py-3 whitespace-nowrap font-mono tabular-nums">
                          {u.activeStopMin !== null && u.activeStopMin > 0 ? (
                            <div>
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  u.activeStopMin >= 5
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-sky-500/15 text-sky-300'
                                }`}
                              >
                                {formatDurationMinutes(u.activeStopMin, isAr)}
                              </span>
                              {u.activeStopStartMs && (
                                <div className="text-[10px] text-slate-500 mt-0.5">
                                  {isAr ? 'من' : 'since'} {formatClockTime(u.activeStopStartMs, lang)}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>

                        {/* Safety & Violations Breakdown */}
                        <td className="px-3 py-3 whitespace-nowrap font-mono tabular-nums">
                          {showSpeed ? (
                            <div>
                              <span
                                className={`font-bold ${
                                  u.safetyScorePct >= 85
                                    ? 'text-emerald-400'
                                    : u.safetyScorePct >= 65
                                      ? 'text-amber-400'
                                      : 'text-rose-400'
                                }`}
                              >
                                {u.safetyScorePct}%
                              </span>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                ⚡{u.speedingCount} · 🛑{u.brakingCount} · ↪{u.swervingCount}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {u.maxLateralG.toFixed(2)}G · {u.maxDecelMs2.toFixed(1)} m/s²
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>

                        {/* GPS Signal */}
                        <td className="px-3 py-3 whitespace-nowrap font-mono tabular-nums">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              !u.trackingEnabled
                                ? 'bg-rose-500/20 text-rose-300'
                                : u.signalHealth === 'EXCELLENT'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : u.signalHealth === 'GOOD'
                                    ? 'bg-sky-500/15 text-sky-300'
                                    : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {!u.trackingEnabled
                              ? isAr ? 'GPS مغلق' : 'GPS OFF'
                              : u.signalHealth}
                          </span>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            ±{Math.round(u.accuracyMeters)}m · {u.provider}
                          </div>
                        </td>

                        {/* Work Snapshot */}
                        <td className="px-3 py-3 whitespace-nowrap font-mono tabular-nums">
                          <div className="text-slate-200">
                            {isAr ? 'شحنات' : 'Pkg'}: {u.shipmentsCount}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {isAr ? 'أرشيف' : 'Arch'}: {u.archivedShipmentsCount}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {isAr ? 'مهام' : 'Tasks'}: {snap?.tasks.length ?? 0}
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="px-3.5 py-3 whitespace-nowrap text-end">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onJumpToMap(u.lat, u.lng, u.uid, 16)}
                              className="w-7 h-7 rounded-lg bg-sky-500/20 text-sky-300 hover:bg-sky-500 hover:text-white flex items-center justify-center cursor-pointer"
                              title={isAr ? 'تتبع على الخريطة' : 'Track on Map'}
                            >
                              <MapPin className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onReplay(u.uid)}
                              className="w-7 h-7 rounded-lg bg-white/5 text-slate-300 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                              title={isAr ? 'إعادة المسار' : 'Replay Trail'}
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenProfile(u.uid)}
                              className="w-7 h-7 rounded-lg bg-white/5 text-slate-300 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                              title={isAr ? 'ملف 360°' : '360° Dossier'}
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onCopyReport(u)}
                              className="w-7 h-7 rounded-lg bg-white/5 text-slate-300 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                              title={isAr ? 'نسخ تقرير الوردية' : 'Copy Shift Report'}
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onShareWhatsApp(u)}
                              className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500 hover:text-white flex items-center justify-center cursor-pointer"
                              title="WhatsApp"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: All-Fleet Stop Sessions Log */}
      {subTab === 'STOPS' && (
        <div className="rounded-2xl border border-white/10 bg-[#0B1220] overflow-hidden">
          {allStops.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-400">
              {isAr ? 'لا توجد وقفات مسجلة مطابقة حالياً' : 'No matching stop sessions yet'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-slate-400 font-semibold">
                    <th className="text-start px-4 py-2.5">{isAr ? 'الوحدة' : 'Unit'}</th>
                    <th className="text-start px-3 py-2.5">{isAr ? 'الحالة' : 'State'}</th>
                    <th className="text-start px-3 py-2.5">{isAr ? 'من ← إلى' : 'Window'}</th>
                    <th className="text-start px-3 py-2.5">{isAr ? 'المدة' : 'Duration'}</th>
                    <th className="text-start px-3 py-2.5">{isAr ? 'المكان / النطاق' : 'Location / Zone'}</th>
                    <th className="text-end px-4 py-2.5">{isAr ? 'خريطة' : 'Map'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {allStops.slice(0, 120).map((s) => (
                    <tr key={s.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-2.5 font-semibold text-white whitespace-nowrap">{s.name}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            s.isActive
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {s.isActive
                            ? isAr ? 'واقف الآن' : 'Active'
                            : isAr ? 'انتهت' : 'Ended'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                        {formatClockTime(s.startMs, lang)} → {s.isActive ? (isAr ? 'الآن' : 'now') : formatClockTime(s.endMs, lang)}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-bold tabular-nums whitespace-nowrap">
                        <span className={s.durationMin >= 5 ? 'text-amber-300' : 'text-sky-300'}>
                          {formatDurationMinutes(s.durationMin, isAr)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 min-w-[200px]">
                        <div className="text-slate-200 truncate">{s.addressLabel || '—'}</div>
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono ${
                            s.insideZone
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-orange-500/15 text-orange-300'
                          }`}
                        >
                          {s.insideZone ? (isAr ? 'داخل المحطة' : 'In Zone') : isAr ? 'خارج المحطة' : 'Outside'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-end whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onJumpToMap(s.lat, s.lng, s.uid, 16)}
                          className="h-7 px-2.5 rounded-lg bg-sky-500/20 text-sky-300 hover:bg-sky-500 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>{isAr ? 'عرض' : 'Show'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: Live Activity Logs & Tasks */}
      {subTab === 'ACTIVITY' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0B1220] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 text-xs font-semibold text-white">
              {isAr ? `سجل النشاط المباشر (${scopedLogs.length})` : `Live Activity Feed (${scopedLogs.length})`}
            </div>
            {scopedLogs.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                {isAr ? 'لا توجد تحركات مسجلة' : 'No activity logs yet'}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] max-h-[540px] overflow-y-auto">
                {scopedLogs.map((log) => (
                  <div key={log.id} className="px-4 py-2.5 text-xs flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-white">{log.actorName || 'User'}</span>
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 font-mono text-[10px]">
                          {log.action}
                        </span>
                        {log.trackingId && (
                          <span className="font-mono text-[10px] text-slate-400">{log.trackingId}</span>
                        )}
                      </div>
                      {log.details && (
                        <div className="text-[11px] text-slate-400 mt-0.5 break-words">{log.details}</div>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap shrink-0">
                      {formatTimeAgo(log.createdAt, lang)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0B1220] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 text-xs font-semibold text-white">
              {isAr ? `المهام المسندة (${scopedTasks.length})` : `Team Tasks (${scopedTasks.length})`}
            </div>
            {scopedTasks.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                {isAr ? 'لا توجد مهام حالياً' : 'No tasks right now'}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] max-h-[540px] overflow-y-auto">
                {scopedTasks.map((task) => {
                  const doneCount = Array.isArray(task.items)
                    ? task.items.filter((i) => i.done).length
                    : 0;
                  const totalCount = Array.isArray(task.items) ? task.items.length : 0;
                  return (
                    <div key={task.id} className="px-4 py-3 text-xs space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-white">{task.title}</div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono shrink-0 ${
                            task.status === 'completed'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : task.acknowledged
                                ? 'bg-sky-500/20 text-sky-300'
                                : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {task.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center justify-between gap-2">
                        <span>{task.assigneeName || task.assignedToName || (isAr ? 'الجميع' : 'Everyone')}</span>
                        <span className="font-mono tabular-nums">
                          {doneCount}/{totalCount}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 4: Offline / Weak GPS / Unlocated Watchlist */}
      {subTab === 'WATCHLIST' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-white/10 bg-[#0B1220] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 text-xs font-semibold text-amber-300">
              {isAr
                ? `وحدات بإشارة ضعيفة أو GPS متوقف (${watchlistUnits.length})`
                : `Weak GPS / Offline Units (${watchlistUnits.length})`}
            </div>
            {watchlistUnits.length === 0 ? (
              <div className="py-10 text-center text-xs text-emerald-400 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{isAr ? 'جميع الوحدات المتصلة بإشارة ممتازة' : 'All connected units healthy'}</span>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {watchlistUnits.map((u) => (
                  <div key={u.uid} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{u.name}</div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {u.addressLabel || '—'} · ±{Math.round(u.accuracyMeters)}m · {formatAgeShort(u.updatedAtMs, nowMs, isAr)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJumpToMap(u.lat, u.lng, u.uid, 15)}
                      className="h-7 px-2.5 rounded-lg bg-white/10 hover:bg-sky-500 text-slate-200 hover:text-white text-[11px] shrink-0 cursor-pointer"
                    >
                      {isAr ? 'خريطة' : 'Map'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0B1220] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 text-xs font-semibold text-slate-200">
              {isAr
                ? `أعضاء بدون موقع مرسل بعد (${unlocatedMembers.length})`
                : `Members Without GPS Yet (${unlocatedMembers.length})`}
            </div>
            {unlocatedMembers.length === 0 ? (
              <div className="py-10 text-center text-xs text-emerald-400">
                {isAr ? 'كل الأعضاء المعتمدين أرسلوا موقعهم' : 'All approved members have reported GPS'}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {unlocatedMembers.map((m) => {
                  const snap = workSnapshotsByUid[m.uid];
                  const label = m.customName || m.nickname || m.displayName || membersByUid[m.uid]?.email || m.uid;
                  return (
                    <div key={m.uid} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">{label}</div>
                        <div className="text-[11px] text-slate-400 font-mono truncate">{m.email}</div>
                      </div>
                      <div className="text-end text-[10px] font-mono text-slate-400 shrink-0">
                        <div>{isAr ? 'شحنات' : 'Pkg'}: {snap?.shipments.length ?? 0}</div>
                        <div>{isAr ? 'أرشيف' : 'Arch'}: {m.archivedShipmentsCount ?? 0}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
