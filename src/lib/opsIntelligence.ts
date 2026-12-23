import * as XLSX from 'xlsx';
import type {
  FeatureKey,
  LiveDashboardDoc,
  LiveDriverMetric,
  MemberLocation,
  Shipment,
  StationZone,
} from '../types/ops';
import {
  isInsideStationZone,
  loadDailyTrails,
  loadUnitAvatarOverrides,
  isOperationsRole,
} from './smartMonitor';
import {normalizeDriverKey, toMillis} from './utils';

export type ExceptionSeverity = 'critical' | 'warning' | 'info';
export type ExceptionType =
  | 'speeding'
  | 'long_stop'
  | 'delay'
  | 'pending_backlog'
  | 'out_of_station'
  | 'stale_gps';

export interface AlertRules {
  stopMinutesThreshold: number;
  speedLimitKmh: number;
  staleGpsMinutes: number;
  minDeliveryRatePct: number;
  pendingBacklogThreshold: number;
  soundEnabled: boolean;
  browserNotifyEnabled: boolean;
}

export const ALERT_RULES_KEY = 'day5_alert_rules_v1';
export const ALERT_STATES_KEY = 'day5_alert_states_v1';

export const DEFAULT_ALERT_RULES: AlertRules = {
  stopMinutesThreshold: 5,
  speedLimitKmh: 90,
  staleGpsMinutes: 5,
  minDeliveryRatePct: 92.7,
  pendingBacklogThreshold: 8,
  soundEnabled: false,
  browserNotifyEnabled: false,
};

export function loadAlertRules(): AlertRules {
  try {
    const raw = localStorage.getItem(ALERT_RULES_KEY);
    if (!raw) return {...DEFAULT_ALERT_RULES};
    const parsed = JSON.parse(raw) as Partial<AlertRules>;
    return {
      stopMinutesThreshold: clampInt(parsed.stopMinutesThreshold, 2, 120, DEFAULT_ALERT_RULES.stopMinutesThreshold),
      speedLimitKmh: clampInt(parsed.speedLimitKmh, 40, 160, DEFAULT_ALERT_RULES.speedLimitKmh),
      staleGpsMinutes: clampInt(parsed.staleGpsMinutes, 2, 60, DEFAULT_ALERT_RULES.staleGpsMinutes),
      minDeliveryRatePct:
        typeof parsed.minDeliveryRatePct === 'number' && Number.isFinite(parsed.minDeliveryRatePct)
          ? Math.max(50, Math.min(100, parsed.minDeliveryRatePct))
          : DEFAULT_ALERT_RULES.minDeliveryRatePct,
      pendingBacklogThreshold: clampInt(
        parsed.pendingBacklogThreshold,
        2,
        100,
        DEFAULT_ALERT_RULES.pendingBacklogThreshold,
      ),
      soundEnabled: Boolean(parsed.soundEnabled),
      browserNotifyEnabled: Boolean(parsed.browserNotifyEnabled),
    };
  } catch {
    return {...DEFAULT_ALERT_RULES};
  }
}

export function saveAlertRules(rules: AlertRules): void {
  try {
    localStorage.setItem(ALERT_RULES_KEY, JSON.stringify(rules));
  } catch {
    // ignore storage quota
  }
}

export interface AlertActionState {
  acknowledgedAtMs?: number;
  snoozedUntilMs?: number;
}

export type AlertStateMap = Record<string, AlertActionState>;

export function loadAlertStates(): AlertStateMap {
  try {
    const raw = localStorage.getItem(ALERT_STATES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as AlertStateMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveAlertStates(states: AlertStateMap): void {
  try {
    const now = Date.now();
    // Prune states older than 36h to keep localStorage tiny
    const pruned: AlertStateMap = {};
    for (const [k, v] of Object.entries(states)) {
      if ((v.acknowledgedAtMs && now - v.acknowledgedAtMs < 36 * 3_600_000) || (v.snoozedUntilMs && v.snoozedUntilMs > now - 3_600_000)) {
        pruned[k] = v;
      }
    }
    localStorage.setItem(ALERT_STATES_KEY, JSON.stringify(pruned));
  } catch {
    // ignore storage quota
  }
}

export interface OperationalException {
  id: string;
  severity: ExceptionSeverity;
  type: ExceptionType;
  driverName: string;
  uid?: string;
  metricValue: number;
  metricLabel: string;
  titleAr: string;
  titleEn: string;
  detailAr: string;
  detailEn: string;
  timestampMs: number;
  source: 'delivery' | 'fleet';
}

export interface NormalizedBoardDriver extends LiveDriverMetric {
  normalizedKey: string;
}

export interface GpsDriverTelemetry {
  uid: string;
  displayName: string;
  normalizedKey: string;
  speedKmh: number;
  updatedAtMs: number;
  accuracyMeters: number;
  insideZone: boolean;
  isOps: boolean;
  activeStopMin: number | null;
  safetyScorePct: number;
  maxSpeedKmh: number;
  stopsOverThreshold: number;
}

export interface RankedDriverRow {
  rank: number;
  driverName: string;
  normalizedKey: string;
  uid?: string;
  routeCode: string;
  totalShipments: number;
  delivered: number;
  pending: number;
  failed: number;
  followUpOpen: number;
  deliveryRatePct: number;
  pendingClearancePct: number;
  hasGps: boolean;
  safetyScorePct: number | null;
  stopDisciplinePct: number | null;
  speedKmh: number | null;
  activeStopMin: number | null;
  overallScore: number;
  status: 'excellent' | 'good' | 'attention';
}

export interface PermissionPreset {
  id: 'supervisor' | 'team_lead' | 'observer';
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  features: FeatureKey[];
}

export const PERMISSION_PRESETS: PermissionPreset[] = [
  {
    id: 'supervisor',
    labelAr: 'مشرف متابعة',
    labelEn: 'Supervisor',
    descAr: 'اللوحات والمتابعة والبوابة والخريطة',
    descEn: 'Boards, follow-up, portal & 3D monitor',
    features: ['fdds', 'fdps', 'sheet', 'portal', 'tools', 'monitor'],
  },
  {
    id: 'team_lead',
    labelAr: 'قائد فريق',
    labelEn: 'Team Lead',
    descAr: 'صلاحية كاملة مع رفع شيت النسب والخريطة',
    descEn: 'Full ops with rate sheet upload & monitor',
    features: ['fdds', 'fdps', 'rate_sheet', 'sheet', 'tools', 'monitor'],
  },
  {
    id: 'observer',
    labelAr: 'مراقب فقط',
    labelEn: 'Observer',
    descAr: 'قراءة اللوحات ومشاهدة البوابة فقط',
    descEn: 'Read-only boards & portal spectator',
    features: ['fdds', 'fdps', 'portal_spectator'],
  },
];

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function parseNum(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[%,\s]/g, '');
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function pick(row: Record<string, unknown>, candidates: string[]): unknown {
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

/** Extracts normalized driver metrics from either FDDS or FDPS LiveDashboardDoc */
export function extractBoardDrivers(boardDoc: LiveDashboardDoc | null): NormalizedBoardDriver[] {
  if (!boardDoc || !Array.isArray(boardDoc.drivers)) return [];
  const list: NormalizedBoardDriver[] = [];
  for (const row of boardDoc.drivers) {
    const driverName = String(
      pick(row, ['driverName', 'name', 'driver', 'courier']) || '',
    ).trim();
    if (!driverName) continue;
    const delivered = Math.max(
      0,
      parseNum(pick(row, ['delivered', 'closedCount', 'closed', 'completed', 'done'])),
    );
    const pending = Math.max(
      0,
      parseNum(pick(row, ['inStreet', 'inStreetCount', 'pending', 'open', 'in_street'])),
    );
    const failed = Math.max(
      0,
      parseNum(
        pick(row, [
          'failedOrRejected',
          'pickupFailedCount',
          'pickupFailed',
          'failed',
          'rejected',
        ]),
      ),
    );
    const totalRaw = Math.max(
      0,
      parseNum(pick(row, ['total', 'totalShipments', 'totalAll', 'assigned'])),
    );
    const totalShipments = totalRaw > 0 ? totalRaw : delivered + pending + failed;
    const rawRate = parseNum(pick(row, ['deliveryPct', 'ratePct', 'rate', 'pct']));
    const rate =
      rawRate > 0 && rawRate <= 1 && typeof pick(row, ['deliveryPct', 'ratePct', 'rate', 'pct']) === 'number'
        ? Number((rawRate * 100).toFixed(2))
        : rawRate > 0
          ? Number(rawRate.toFixed(2))
          : totalShipments > 0
            ? Number(((delivered / totalShipments) * 100).toFixed(2))
            : 0;
    list.push({
      driverName,
      normalizedKey: normalizeDriverKey(driverName),
      routeCode: String(pick(row, ['routeCode', 'route', 'zone', 'area']) || '').trim(),
      totalShipments,
      delivered,
      pending,
      failed,
      rate,
    });
  }
  return list;
}

/** Computes concise fleet GPS safety & stop stats directly from live MemberLocation docs + local daily trails */
export function buildGpsTelemetryMap(
  locations: MemberLocation[],
  stationZone: StationZone | null,
  rules: AlertRules,
  nowMs = Date.now(),
): Map<string, GpsDriverTelemetry> {
  const trails = loadDailyTrails();
  const overrides = loadUnitAvatarOverrides();
  const result = new Map<string, GpsDriverTelemetry>();

  for (const loc of locations) {
    const lat = Number(loc.latitude ?? loc.lat ?? 0);
    const lng = Number(loc.longitude ?? loc.lng ?? 0);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) continue;

    const uid = loc.uid || loc.userId || '';
    const displayName = String(loc.displayName || loc.email || uid).trim();
    const key = normalizeDriverKey(displayName);
    if (!key) continue;

    const speedMps = Number(loc.speedMps ?? loc.speed ?? 0);
    const speedKmh = Math.max(0, Math.round(speedMps * 3.6));
    const updatedAtMs = toMillis(loc.updatedAt) || 0;
    const accuracyMeters = Number(loc.accuracyMeters ?? loc.accuracy ?? 0);
    const isOps = isOperationsRole(displayName) && overrides[uid] !== 'suzuki' && overrides[uid] !== 'truck';
    const insideZone = stationZone ? isInsideStationZone(lat, lng, stationZone) : true;

    const pts = trails[uid] || [];
    let maxSpeedKmh = speedKmh;
    let overLimitSamples = 0;
    let stopsOverThreshold = 0;
    let stopStartMs: number | null = null;
    let activeStopMin: number | null = null;

    if (pts.length >= 2) {
      for (const p of pts) {
        const sp = Math.round((p.speedMps || 0) * 3.6);
        if (sp > maxSpeedKmh) maxSpeedKmh = sp;
        if (sp > rules.speedLimitKmh) overLimitSamples++;
        if (sp < 4) {
          if (stopStartMs === null) stopStartMs = p.timestampMillis;
        } else {
          if (stopStartMs !== null) {
            const durMin = (p.timestampMillis - stopStartMs) / 60_000;
            if (durMin >= rules.stopMinutesThreshold) stopsOverThreshold++;
            stopStartMs = null;
          }
        }
      }
      if (stopStartMs !== null) {
        const durMin = Math.max(0, Math.round((nowMs - stopStartMs) / 60_000));
        if (durMin >= rules.stopMinutesThreshold) stopsOverThreshold++;
        activeStopMin = durMin;
      }
    } else if (speedKmh < 4 && updatedAtMs > 0) {
      const ageMin = Math.max(0, Math.round((nowMs - updatedAtMs) / 60_000));
      if (ageMin >= rules.stopMinutesThreshold && ageMin <= 14 * 60) {
        activeStopMin = ageMin;
        stopsOverThreshold = 1;
      }
    }

    const penalty = Math.min(45, overLimitSamples * 4) + (speedKmh > rules.speedLimitKmh ? 15 : 0);
    const safetyScorePct = Math.max(40, Math.min(100, 100 - penalty));

    result.set(key, {
      uid,
      displayName,
      normalizedKey: key,
      speedKmh,
      updatedAtMs,
      accuracyMeters,
      insideZone,
      isOps,
      activeStopMin,
      safetyScorePct,
      maxSpeedKmh,
      stopsOverThreshold,
    });
  }

  return result;
}

/** Builds a unified, severity-sorted list of operational exceptions across delivery boards, follow-up, and fleet GPS */
export function buildOperationalExceptions(params: {
  fddsDoc: LiveDashboardDoc | null;
  fdpsDoc: LiveDashboardDoc | null;
  shipments: Shipment[];
  isAdmin: boolean;
  gpsMap: Map<string, GpsDriverTelemetry>;
  rules: AlertRules;
  nowMs?: number;
}): OperationalException[] {
  const {fddsDoc, fdpsDoc, shipments, isAdmin, gpsMap, rules, nowMs = Date.now()} = params;
  const exceptions: OperationalException[] = [];
  const fddsDrivers = extractBoardDrivers(fddsDoc);
  const fdpsDrivers = extractBoardDrivers(fdpsDoc);
  const primaryDrivers = fddsDrivers.length > 0 ? fddsDrivers : fdpsDrivers;

  // Count active open follow-up shipments per driver
  const followUpByDriver = new Map<string, number>();
  for (const s of shipments) {
    if (isAdmin && s.hiddenForAdmin) continue;
    const key = normalizeDriverKey(s.driverName);
    if (!key) continue;
    const st = (s.status || '').trim();
    if (st === 'تسليم' || st.toLowerCase() === 'delivered') continue;
    followUpByDriver.set(key, (followUpByDriver.get(key) || 0) + 1);
  }

  const effectiveTarget = Number(
    fddsDoc?.targetRatePct ?? fddsDoc?.targetRate ?? rules.minDeliveryRatePct,
  );

  // 1) Delivery delay & backlog exceptions
  const pendingByDriver = new Map<string, number>();
  for (const d of primaryDrivers) {
    pendingByDriver.set(d.normalizedKey, d.pending);
    const gps = gpsMap.get(d.normalizedKey);

    if (d.totalShipments >= 5 && d.rate < effectiveTarget) {
      const gap = Number((effectiveTarget - d.rate).toFixed(1));
      const severity: ExceptionSeverity = gap >= 12 ? 'critical' : 'warning';
      exceptions.push({
        id: `delay:${d.normalizedKey}`,
        severity,
        type: 'delay',
        driverName: d.driverName,
        uid: gps?.uid,
        metricValue: d.rate,
        metricLabel: `${d.rate.toFixed(1)}%`,
        titleAr: `تأخر في نسبة التسليم`,
        titleEn: `Below delivery target`,
        detailAr: `${d.delivered}/${d.totalShipments} مُسلّم · أقل من الهدف بـ ${gap}%`,
        detailEn: `${d.delivered}/${d.totalShipments} delivered · ${gap}% below target`,
        timestampMs: toMillis(fddsDoc?.updatedAt || fdpsDoc?.updatedAt) || nowMs,
        source: 'delivery',
      });
    }

    const openBacklog = d.pending + (followUpByDriver.get(d.normalizedKey) || 0);
    if (openBacklog >= rules.pendingBacklogThreshold) {
      const severity: ExceptionSeverity =
        openBacklog >= rules.pendingBacklogThreshold * 2 ? 'critical' : 'warning';
      exceptions.push({
        id: `backlog:${d.normalizedKey}`,
        severity,
        type: 'pending_backlog',
        driverName: d.driverName,
        uid: gps?.uid,
        metricValue: openBacklog,
        metricLabel: `${openBacklog} pkg`,
        titleAr: `تراكم شحنات معلقة`,
        titleEn: `Pending shipment backlog`,
        detailAr: `${d.pending} في الشارع · ${followUpByDriver.get(d.normalizedKey) || 0} في المتابعة`,
        detailEn: `${d.pending} in street · ${followUpByDriver.get(d.normalizedKey) || 0} in follow-up`,
        timestampMs: nowMs,
        source: 'delivery',
      });
    }
  }

  // 2) Fleet GPS exceptions (speeding, long stops, out-of-station, stale GPS)
  for (const gps of gpsMap.values()) {
    const ageMin = gps.updatedAtMs > 0 ? Math.round((nowMs - gps.updatedAtMs) / 60_000) : 999;
    const pendingCount = pendingByDriver.get(gps.normalizedKey) ?? (followUpByDriver.get(gps.normalizedKey) || 0);

    if (!gps.isOps && gps.speedKmh > rules.speedLimitKmh) {
      exceptions.push({
        id: `speed:${gps.uid}`,
        severity: 'critical',
        type: 'speeding',
        driverName: gps.displayName,
        uid: gps.uid,
        metricValue: gps.speedKmh,
        metricLabel: `${gps.speedKmh} km/h`,
        titleAr: `تجاوز حد السرعة`,
        titleEn: `Speed limit exceeded`,
        detailAr: `السرعة الحالية ${gps.speedKmh} كم/س (الحد ${rules.speedLimitKmh} كم/س)`,
        detailEn: `Current speed ${gps.speedKmh} km/h (limit ${rules.speedLimitKmh} km/h)`,
        timestampMs: gps.updatedAtMs || nowMs,
        source: 'fleet',
      });
    }

    if (gps.activeStopMin !== null && gps.activeStopMin >= rules.stopMinutesThreshold) {
      const severity: ExceptionSeverity =
        gps.activeStopMin >= rules.stopMinutesThreshold * 3 || pendingCount > 0
          ? 'critical'
          : 'warning';
      exceptions.push({
        id: `stop:${gps.uid}`,
        severity,
        type: 'long_stop',
        driverName: gps.displayName,
        uid: gps.uid,
        metricValue: gps.activeStopMin,
        metricLabel: `${gps.activeStopMin}m`,
        titleAr: `توقف طويل`,
        titleEn: `Extended stop`,
        detailAr:
          pendingCount > 0
            ? `متوقف منذ ${gps.activeStopMin} دقيقة ومعه ${pendingCount} شحنة معلقة`
            : `متوقف منذ ${gps.activeStopMin} دقيقة (الحد ${rules.stopMinutesThreshold} د)`,
        detailEn:
          pendingCount > 0
            ? `Stopped for ${gps.activeStopMin} min with ${pendingCount} pending shipments`
            : `Stopped for ${gps.activeStopMin} min (limit ${rules.stopMinutesThreshold}m)`,
        timestampMs: gps.updatedAtMs || nowMs,
        source: 'fleet',
      });
    }

    if (!gps.insideZone && pendingCount > 0 && ageMin <= 180) {
      exceptions.push({
        id: `zone:${gps.uid}`,
        severity: 'warning',
        type: 'out_of_station',
        driverName: gps.displayName,
        uid: gps.uid,
        metricValue: pendingCount,
        metricLabel: `${pendingCount} pkg`,
        titleAr: `خارج المحطة بشحنات معلقة`,
        titleEn: `Out of station with pending`,
        detailAr: `خارج نطاق المحطة ومعه ${pendingCount} شحنة لم تُغلق بعد`,
        detailEn: `Outside station zone with ${pendingCount} open shipments`,
        timestampMs: gps.updatedAtMs || nowMs,
        source: 'fleet',
      });
    }

    if (ageMin >= rules.staleGpsMinutes && ageMin <= 180) {
      exceptions.push({
        id: `stale:${gps.uid}`,
        severity: ageMin >= rules.staleGpsMinutes * 3 ? 'warning' : 'info',
        type: 'stale_gps',
        driverName: gps.displayName,
        uid: gps.uid,
        metricValue: ageMin,
        metricLabel: `${ageMin}m ago`,
        titleAr: `انقطاع أو قدم إشارة GPS`,
        titleEn: `Stale GPS signal`,
        detailAr: `آخر تحديث للموقع قبل ${ageMin} دقيقة`,
        detailEn: `Last GPS update was ${ageMin} minutes ago`,
        timestampMs: gps.updatedAtMs || nowMs,
        source: 'fleet',
      });
    }
  }

  const rank = (s: ExceptionSeverity) => (s === 'critical' ? 0 : s === 'warning' ? 1 : 2);
  return exceptions.sort((a, b) => rank(a.severity) - rank(b.severity) || b.metricValue - a.metricValue);
}

/** Transparent weighted driver leaderboard (re-weights automatically when GPS data is absent) */
export function buildTeamLeaderboard(params: {
  fddsDoc: LiveDashboardDoc | null;
  fdpsDoc: LiveDashboardDoc | null;
  shipments: Shipment[];
  isAdmin: boolean;
  gpsMap: Map<string, GpsDriverTelemetry>;
  targetRate: number;
}): RankedDriverRow[] {
  const {fddsDoc, fdpsDoc, shipments, isAdmin, gpsMap, targetRate} = params;
  const fddsDrivers = extractBoardDrivers(fddsDoc);
  const fdpsDrivers = extractBoardDrivers(fdpsDoc);
  const sourceDrivers = fddsDrivers.length > 0 ? fddsDrivers : fdpsDrivers;

  const followUpOpen = new Map<string, number>();
  for (const s of shipments) {
    if (isAdmin && s.hiddenForAdmin) continue;
    const key = normalizeDriverKey(s.driverName);
    if (!key) continue;
    const st = (s.status || '').trim();
    if (st === 'تسليم' || st.toLowerCase() === 'delivered') continue;
    followUpOpen.set(key, (followUpOpen.get(key) || 0) + 1);
  }

  const rows: RankedDriverRow[] = sourceDrivers.map((d) => {
    const gps = gpsMap.get(d.normalizedKey);
    const pendingClearancePct =
      d.totalShipments > 0
        ? Math.max(0, Math.min(100, Math.round(((d.totalShipments - d.pending) / d.totalShipments) * 100)))
        : 100;
    const hasGps = Boolean(gps);
    const safetyScorePct = gps ? gps.safetyScorePct : null;
    const stopDisciplinePct = gps
      ? Math.max(40, Math.min(100, 100 - gps.stopsOverThreshold * 12))
      : null;

    // Formula: with GPS = 45% delivery + 20% clearance + 25% safety + 10% stops
    // without GPS = 70% delivery + 30% clearance (no fake numbers invented)
    const overallScore = hasGps
      ? Math.round(
          d.rate * 0.45 +
            pendingClearancePct * 0.2 +
            (safetyScorePct ?? 100) * 0.25 +
            (stopDisciplinePct ?? 100) * 0.1,
        )
      : Math.round(d.rate * 0.7 + pendingClearancePct * 0.3);

    const status: RankedDriverRow['status'] =
      d.rate >= targetRate && (!hasGps || (safetyScorePct ?? 100) >= 85)
        ? 'excellent'
        : d.rate < targetRate - 8 || (hasGps && (safetyScorePct ?? 100) < 70)
          ? 'attention'
          : 'good';

    return {
      rank: 0,
      driverName: d.driverName,
      normalizedKey: d.normalizedKey,
      uid: gps?.uid,
      routeCode: d.routeCode || '—',
      totalShipments: d.totalShipments,
      delivered: d.delivered,
      pending: d.pending,
      failed: d.failed,
      followUpOpen: followUpOpen.get(d.normalizedKey) || 0,
      deliveryRatePct: d.rate,
      pendingClearancePct,
      hasGps,
      safetyScorePct,
      stopDisciplinePct,
      speedKmh: gps ? gps.speedKmh : null,
      activeStopMin: gps ? gps.activeStopMin : null,
      overallScore,
      status,
    };
  });

  rows.sort((a, b) => b.overallScore - a.overallScore || b.deliveryRatePct - a.deliveryRatePct);
  return rows.map((row, idx) => ({...row, rank: idx + 1}));
}

/** Ready-to-share Arabic or English Shift Summary for WhatsApp / Clipboard */
export function formatShiftSummaryText(params: {
  lang: 'ar' | 'en';
  fddsDoc: LiveDashboardDoc | null;
  fdpsDoc: LiveDashboardDoc | null;
  defaultTargetRate: number;
  activeFollowUpCount: number;
  exceptions: OperationalException[];
  leaderboard: RankedDriverRow[];
}): string {
  const {lang, fddsDoc, fdpsDoc, defaultTargetRate, activeFollowUpCount, exceptions, leaderboard} = params;
  const isAr = lang === 'ar';
  const fddsRate = Number(fddsDoc?.overallPct ?? fddsDoc?.overallRate ?? 0);
  const fdpsRate = Number(fdpsDoc?.pct ?? fdpsDoc?.overallPct ?? fdpsDoc?.overallRate ?? 0);
  const target = Number(fddsDoc?.targetRatePct ?? fddsDoc?.targetRate ?? defaultTargetRate);
  const fddsDelta = Number((fddsRate - target).toFixed(2));
  const criticalCount = exceptions.filter((e) => e.severity === 'critical').length;
  const stopCount = exceptions.filter((e) => e.type === 'long_stop').length;
  const speedCount = exceptions.filter((e) => e.type === 'speeding').length;
  const delayCount = exceptions.filter((e) => e.type === 'delay').length;
  const dateStr = new Date().toLocaleDateString(isAr ? 'ar-EG' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = new Date().toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const top3 = leaderboard.slice(0, 3);
  const attention = leaderboard.filter((r) => r.status === 'attention').slice(0, 3);

  const lines: string[] = isAr
    ? [
        `ملخص وردية DAY5 — ${dateStr} (${timeStr})`,
        `────────────────`,
        `FDDS: ${fddsRate.toFixed(2)}% (الهدف ${target}% · ${fddsDelta >= 0 ? '+' : ''}${fddsDelta}%)`,
        `FDPS: ${fdpsRate.toFixed(2)}%`,
        `المتابعة المفتوحة: ${activeFollowUpCount} شحنة`,
        `التنبيهات النشطة: ${exceptions.length} (حرج: ${criticalCount} · تأخير: ${delayCount} · توقف طويل: ${stopCount} · سرعة: ${speedCount})`,
      ]
    : [
        `DAY5 Shift Summary — ${dateStr} (${timeStr})`,
        `────────────────`,
        `FDDS: ${fddsRate.toFixed(2)}% (Target ${target}% · ${fddsDelta >= 0 ? '+' : ''}${fddsDelta}%)`,
        `FDPS: ${fdpsRate.toFixed(2)}%`,
        `Open Follow-Up: ${activeFollowUpCount} shipments`,
        `Active Exceptions: ${exceptions.length} (Critical: ${criticalCount} · Delay: ${delayCount} · Long Stop: ${stopCount} · Speeding: ${speedCount})`,
      ];

  if (top3.length > 0) {
    lines.push('');
    lines.push(isAr ? 'أفضل 3 مندوبين:' : 'Top 3 Drivers:');
    top3.forEach((d, idx) => {
      lines.push(
        `${idx + 1}. ${d.driverName} — ${d.overallScore}/100 (${d.deliveryRatePct.toFixed(1)}% · ${d.delivered}/${d.totalShipments})`,
      );
    });
  }

  if (attention.length > 0) {
    lines.push('');
    lines.push(isAr ? 'يحتاجون متابعة فورية:' : 'Needs Immediate Attention:');
    attention.forEach((d) => {
      lines.push(
        `- ${d.driverName} — ${d.deliveryRatePct.toFixed(1)}% (${isAr ? 'معلق' : 'pending'}: ${d.pending})`,
      );
    });
  }

  return lines.join('\n');
}

/** Exports ranked shift leaderboard + exceptions to a clean multi-sheet Excel workbook */
export function exportShiftReportExcel(params: {
  leaderboard: RankedDriverRow[];
  exceptions: OperationalException[];
  lang: 'ar' | 'en';
}): void {
  const {leaderboard, exceptions, lang} = params;
  const isAr = lang === 'ar';

  const rankRows = leaderboard.map((r) =>
    isAr
      ? {
          الترتيب: r.rank,
          المندوب: r.driverName,
          الخط: r.routeCode,
          الإجمالي: r.totalShipments,
          المسلم: r.delivered,
          المعلق: r.pending,
          الفشل: r.failed,
          'مفتوح بالمتابعة': r.followUpOpen,
          'نسبة التسليم %': Number(r.deliveryRatePct.toFixed(1)),
          'سلامة القيادة %': r.safetyScorePct ?? '—',
          'الدرجة الإجمالية': r.overallScore,
          التقييم:
            r.status === 'excellent'
              ? 'ممتاز'
              : r.status === 'attention'
                ? 'يحتاج متابعة'
                : 'جيد',
        }
      : {
          Rank: r.rank,
          Driver: r.driverName,
          Route: r.routeCode,
          Total: r.totalShipments,
          Delivered: r.delivered,
          Pending: r.pending,
          Failed: r.failed,
          'Follow-Up Open': r.followUpOpen,
          'Delivery %': Number(r.deliveryRatePct.toFixed(1)),
          'Safety %': r.safetyScorePct ?? '—',
          'Score': r.overallScore,
          Status: r.status,
        },
  );

  const alertRows = exceptions.map((e) =>
    isAr
      ? {
          الخطورة: e.severity === 'critical' ? 'حرج' : e.severity === 'warning' ? 'تحذير' : 'معلومة',
          المندوب: e.driverName,
          التنبيه: e.titleAr,
          التفاصيل: e.detailAr,
          المؤشر: e.metricLabel,
        }
      : {
          Severity: e.severity,
          Driver: e.driverName,
          Alert: e.titleEn,
          Details: e.detailEn,
          Metric: e.metricLabel,
        },
  );

  const wb = XLSX.utils.book_new();
  const wsRank = XLSX.utils.json_to_sheet(rankRows.length > 0 ? rankRows : [{Status: isAr ? 'لا توجد بيانات' : 'No data'}]);
  XLSX.utils.book_append_sheet(wb, wsRank, isAr ? 'ترتيب الفريق' : 'Leaderboard');
  const wsAlerts = XLSX.utils.json_to_sheet(alertRows.length > 0 ? alertRows : [{Status: isAr ? 'لا توجد تنبيهات' : 'No alerts'}]);
  XLSX.utils.book_append_sheet(wb, wsAlerts, isAr ? 'التنبيهات' : 'Exceptions');

  const dateKey = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `DAY5_Shift_Report_${dateKey}.xlsx`);
}

/** Plays a soft, non-jarring Web Audio notification tone */
export function playGentleAlertChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 500);
  } catch {
    // ignore autoplay restriction
  }
}

export function isExceptionActive(
  ex: OperationalException,
  states: AlertStateMap,
  nowMs = Date.now(),
): boolean {
  const st = states[ex.id];
  if (!st) return true;
  if (st.acknowledgedAtMs && nowMs - st.acknowledgedAtMs < 12 * 3_600_000) return false;
  if (st.snoozedUntilMs && st.snoozedUntilMs > nowMs) return false;
  return true;
}
