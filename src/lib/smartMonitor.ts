import {
  formatPlaceFullName,
  NORTH_COAST_PLACES,
  normalizeArabicQuery,
  resolveNearestPlace,
  type NorthCoastPlace,
} from '../data/northCoastGeo';
import {
  OFFLINE_MAP_LABELS,
  resolveNearestOfflineDistrict,
  type OfflineMapLabel,
} from '../data/offlineEgyptMapGeo';
import type {
  ActivityLog,
  LiveDashboardDoc,
  MemberLocation,
  MemberTrailPoint,
  PortalRelayRequest,
  Shipment,
  StationZone,
  TeamMember,
  TeamTask,
  ZoneVertex,
} from '../types/ops';
import {isPointInPolygon, parseRelayResults, toMillis} from './utils';

export type MonitorMapStyle = 'street' | 'dark' | 'satellite';
export type UnitRole = 'driver' | 'ops';
export type SafetyStatus = 'SAFE' | 'WARNING' | 'DANGER';
export type SignalHealth = 'EXCELLENT' | 'GOOD' | 'WEAK';

/**
 * Exact mobile Smart Monitor settings persisted in localStorage (`smart_monitor_prefs_v1`).
 */
export interface SmartMonitorSettings {
  showDriverSpeeds: boolean; // default: true
  operationsLocationOnly: boolean; // default: true
  speedLimitKmh: number; // default: 90, options: [80, 90, 100, 110], clamp: 60..140
  isolateSelectedTrace: boolean; // default: false
  // Additional web display/experience options
  mapStyle: MonitorMapStyle;
  showCoastlineCorrection: boolean;
  showHighwayCorridor: boolean;
  showLandmarks: boolean;
  showGeofences: boolean;
  showHeatmap: boolean;
  showTrails: boolean;
  offlineCacheOnly: boolean;
  soundAlertsEnabled: boolean;
  splitScreenMode: boolean;
  // Physics thresholds (kept compatible with existing UI)
  harshBrakingMs2: number;
  lateralGThreshold: number;
  idleMinutesThreshold: number;
}

export const DEFAULT_SMART_MONITOR_SETTINGS: SmartMonitorSettings = {
  showDriverSpeeds: true,
  operationsLocationOnly: true,
  speedLimitKmh: 90,
  isolateSelectedTrace: false,
  mapStyle: 'street',
  showCoastlineCorrection: false,
  showHighwayCorridor: false,
  showLandmarks: true,
  showGeofences: true,
  showHeatmap: false,
  showTrails: true,
  offlineCacheOnly: false,
  soundAlertsEnabled: false,
  splitScreenMode: false,
  harshBrakingMs2: 2.6,
  lateralGThreshold: 0.28,
  idleMinutesThreshold: 10,
};

export const PREFS_KEY = 'smart_monitor_prefs_v1';
const OFFLINE_MAP_MIGRATED_KEY = 'smart_monitor_esri_default_v5';

export function loadSmartMonitorSettings(): SmartMonitorSettings {
  try {
    const raw = localStorage.getItem(PREFS_KEY) || localStorage.getItem('opsgrid_smart_monitor_settings_v2');
    if (!raw) return DEFAULT_SMART_MONITOR_SETTINGS;
    const p = JSON.parse(raw) as Partial<SmartMonitorSettings>;
    const migrated = localStorage.getItem(OFFLINE_MAP_MIGRATED_KEY) === '1';
    let offlineCacheOnly = Boolean(p.offlineCacheOnly);
    let mapStyle = p.mapStyle ?? 'street';
    if (!migrated) {
      offlineCacheOnly = false;
      mapStyle = 'street';
      localStorage.setItem(OFFLINE_MAP_MIGRATED_KEY, '1');
    }
    return {
      ...DEFAULT_SMART_MONITOR_SETTINGS,
      ...p,
      mapStyle,
      offlineCacheOnly,
      showDriverSpeeds: p.showDriverSpeeds ?? true,
      operationsLocationOnly: p.operationsLocationOnly ?? true,
      speedLimitKmh: Math.min(140, Math.max(60, Number(p.speedLimitKmh) || 90)),
      isolateSelectedTrace: Boolean(p.isolateSelectedTrace),
      showCoastlineCorrection: false,
      showHighwayCorridor: false,
    };
  } catch {
    return DEFAULT_SMART_MONITOR_SETTINGS;
  }
}

export type UnitAvatarType = 'suzuki' | 'truck' | 'person';

const AVATAR_OVERRIDES_KEY = 'smart_monitor_avatar_overrides_v1';

export function loadUnitAvatarOverrides(): Record<string, UnitAvatarType> {
  try {
    const raw = localStorage.getItem(AVATAR_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, UnitAvatarType> = {};
    Object.entries(parsed).forEach(([uid, val]) => {
      if (val === 'suzuki' || val === 'truck' || val === 'person') {
        out[uid] = val;
      }
    });
    return out;
  } catch {
    return {};
  }
}

export function saveUnitAvatarOverrides(map: Record<string, UnitAvatarType>): void {
  try {
    localStorage.setItem(AVATAR_OVERRIDES_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function resolveUnitAvatarType(
  uid: string,
  role: 'driver' | 'ops',
  overrides: Record<string, UnitAvatarType>,
): UnitAvatarType {
  return overrides[uid] ?? (role === 'ops' ? 'person' : 'suzuki');
}

export function saveSmartMonitorSettings(settings: SmartMonitorSettings): void {
  localStorage.setItem(
    PREFS_KEY,
    JSON.stringify({
      ...settings,
      speedLimitKmh: Math.min(140, Math.max(60, settings.speedLimitKmh)),
    }),
  );
}

// ==============================
// Exact Mobile Constants
// ==============================
export const TEAM_TRACK_PALETTE: string[] = [
  '#10B981',
  '#0EA5E9',
  '#F59E0B',
  '#8B5CF6',
  '#F43F5E',
  '#06B6D4',
  '#F97316',
  '#65A30D',
];

export function teamTrackColor(uid: string): string {
  let h = 0;
  for (let i = 0; i < uid.length; i++) {
    h = ((h << 5) - h + uid.charCodeAt(i)) | 0;
  }
  return TEAM_TRACK_PALETTE[Math.abs(h) % TEAM_TRACK_PALETTE.length];
}

export function speedBandColor(speedKmh: number, speedLimitKmh: number): string {
  if (speedKmh > speedLimitKmh) return '#EF4444';
  if (speedKmh >= speedLimitKmh * 0.68) return '#F59E0B';
  if (speedKmh >= 5) return '#10B981';
  return '#64748B';
}

export const speedColor = speedBandColor;

export const TRAIL_CONSTANTS = {
  PREFS_KEY: 'team_gps_trails_v1',
  MIN_STEP_METERS: 5.5,
  KINEMATIC_MIN_METERS: 4.0,
  KINEMATIC_TURN_DEG: 20.0,
  KINEMATIC_SPEED_DELTA_KMH: 12.0,
  MAX_POINTS_PER_MEMBER: 720,
  SAVE_THROTTLE_MS: 12_000,
};

export const GEOFENCE_CONSTANTS = {
  MIN_VERTICES: 3,
  MAX_VERTICES: 40,
  EXIT_HYSTERESIS_METERS: 20,
  ALERT_COOLDOWN_MS: 10 * 60 * 1000,
  CACHE_KEY: 'station_zone_cache_v1',
};

export const PLAYBACK_SEGMENTS_PER_SEC: Record<number, number> = {
  1: 1.15,
  2: 2.4,
  5: 5.8,
  10: 11.5,
};

// ==============================
// Role, Signal & Geometry
// ==============================
export function isOperationsRole(nickname?: string | null): boolean {
  const nick = (nickname ?? '').trim().toLowerCase();
  return (
    nick.includes('أوبريشن') ||
    nick.includes('اوبريشن') ||
    nick.includes('operations') ||
    nick.includes('مشرف') ||
    nick === 'ops'
  );
}

export const isLiveNow = (
  trackingEnabled: boolean,
  updatedAtMs: number,
  nowMs: number = Date.now(),
): boolean => trackingEnabled && updatedAtMs > 0 && nowMs - updatedAtMs <= 3 * 60 * 1000;

export const isRecent = (
  trackingEnabled: boolean,
  updatedAtMs: number,
  nowMs: number = Date.now(),
): boolean => trackingEnabled && updatedAtMs > 0 && nowMs - updatedAtMs <= 15 * 60 * 1000;

export function getGpsSignalHealth(accuracyMeters: number): SignalHealth {
  if (accuracyMeters <= 25) return 'EXCELLENT';
  if (accuracyMeters <= 70) return 'GOOD';
  return 'WEAK';
}

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function forwardBearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dLam = ((lon2 - lon1) * Math.PI) / 180;
  const y = Math.sin(dLam) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLam);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export const bearingDeg = forwardBearingDeg;

export function smallestAngleDiffDeg(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export const angleDiffDeg = smallestAngleDiffDeg;

export function normalizeCompassDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

/**
 * Shortest-angle compass interpolation (prevents 359° -> 1° reverse spin).
 */
export function lerpCompassDeg(fromDeg: number, toDeg: number, t: number): number {
  const start = normalizeCompassDeg(fromDeg);
  const end = normalizeCompassDeg(toDeg);
  const delta = ((end - start + 540) % 360) - 180;
  return normalizeCompassDeg(start + delta * Math.min(1, Math.max(0, t)));
}

export function compassHeadingLabels(bearingDegValue: number, isMoving: boolean) {
  if (!isMoving || !Number.isFinite(bearingDegValue) || bearingDegValue < 0 || bearingDegValue > 360) {
    return {ar: 'ثابت', en: 'Stationary'};
  }
  const idx = Math.min(7, Math.max(0, Math.floor(((bearingDegValue + 22.5) % 360) / 45)));
  const ar = [
    'شمال ⬆',
    'شمال شرق ↗',
    'شرق ➡',
    'جنوب شرق ↘',
    'جنوب ⬇',
    'جنوب غرب ↙',
    'غرب ⬅',
    'شمال غرب ↖',
  ];
  const en = ['N ⬆', 'NE ↗', 'E ➡', 'SE ↘', 'S ⬇', 'SW ↙', 'W ⬅', 'NW ↖'];
  return {ar: ar[idx], en: en[idx]};
}

export function distanceToPolygonPerimeterMeters(
  lat: number,
  lon: number,
  vertices: ZoneVertex[],
): number {
  if (vertices.length < 3) return 0;
  const mPerDegLat = 111_320;
  const mPerDegLon = Math.max(
    1000,
    111_320 * Math.cos((Math.min(85, Math.max(-85, lat)) * Math.PI) / 180),
  );
  let minDist = Number.POSITIVE_INFINITY;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const ax = (vertices[j].lon - lon) * mPerDegLon;
    const ay = (vertices[j].lat - lat) * mPerDegLat;
    const bx = (vertices[i].lon - lon) * mPerDegLon;
    const by = (vertices[i].lat - lat) * mPerDegLat;
    const abx = bx - ax;
    const aby = by - ay;
    const abLenSq = abx * abx + aby * aby;
    const dist =
      abLenSq <= 1e-9
        ? Math.hypot(ax, ay)
        : (() => {
            const t = Math.min(1, Math.max(0, -(ax * abx + ay * aby) / abLenSq));
            return Math.hypot(ax + t * abx, ay + t * aby);
          })();
    if (dist < minDist) minDist = dist;
  }
  return Number.isFinite(minDist) ? minDist : 0;
}

// ==============================
// Compact Daily Trail Store (`team_gps_trails_v1`)
// ==============================
function todayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type PackedTrailPoint = [number, number, number, number, number, number];

interface StoredTrailPayload {
  date: string;
  trails: Record<string, PackedTrailPoint[]>;
}

export function shouldAppendTrailPoint(last: MemberTrailPoint, next: MemberTrailPoint): boolean {
  const moved = haversineMeters(last.latitude, last.longitude, next.latitude, next.longitude);
  if (moved >= TRAIL_CONSTANTS.MIN_STEP_METERS) return true;
  const turnDiff =
    Number.isFinite(next.bearing) && Number.isFinite(last.bearing)
      ? smallestAngleDiffDeg(next.bearing, last.bearing)
      : 0;
  const speedDeltaKmh = Math.abs(next.speedMps - last.speedMps) * 3.6;
  return (
    moved >= TRAIL_CONSTANTS.KINEMATIC_MIN_METERS &&
    (turnDiff >= TRAIL_CONSTANTS.KINEMATIC_TURN_DEG ||
      speedDeltaKmh >= TRAIL_CONSTANTS.KINEMATIC_SPEED_DELTA_KMH)
  );
}

export function loadDailyTrails(): Record<string, MemberTrailPoint[]> {
  try {
    const raw = localStorage.getItem(TRAIL_CONSTANTS.PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredTrailPayload;
    if (parsed.date !== todayDateKey() || !parsed.trails) return {};
    const out: Record<string, MemberTrailPoint[]> = {};
    Object.entries(parsed.trails).forEach(([uid, arr]) => {
      out[uid] = arr.map(([lat, lon, ts, speedMps, brg, acc]) => ({
        latitude: lat,
        longitude: lon,
        timestampMillis: ts,
        speedMps,
        bearing: brg < 0 ? 0 : brg,
        accuracyMeters: acc,
      }));
    });
    return out;
  } catch {
    return {};
  }
}

export function saveDailyTrails(trails: Record<string, MemberTrailPoint[]>): void {
  try {
    const packed: Record<string, PackedTrailPoint[]> = {};
    Object.entries(trails).forEach(([uid, arr]) => {
      packed[uid] = arr
        .slice(-TRAIL_CONSTANTS.MAX_POINTS_PER_MEMBER)
        .map((p) => [
          Number(p.latitude.toFixed(6)),
          Number(p.longitude.toFixed(6)),
          p.timestampMillis,
          Number(p.speedMps.toFixed(2)),
          Number.isFinite(p.bearing) ? Number(p.bearing.toFixed(1)) : -1,
          Number((p.accuracyMeters || 0).toFixed(1)),
        ]);
    });
    const payload: StoredTrailPayload = {date: todayDateKey(), trails: packed};
    localStorage.setItem(TRAIL_CONSTANTS.PREFS_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearUnitDailyTrail(
  trails: Record<string, MemberTrailPoint[]>,
  uid: string,
): Record<string, MemberTrailPoint[]> {
  const next = {...trails};
  delete next[uid];
  saveDailyTrails(next);
  return next;
}

// ==============================
// Interfaces
// ==============================
export interface StopSession {
  id: string;
  uid: string;
  name: string;
  lat: number;
  lng: number;
  addressLabel?: string;
  startMs: number;
  endMs: number;
  durationMin: number;
  isActive: boolean;
}

export interface UnitKinematics {
  driveMinutes: number;
  idleMinutes: number;
  stopsCount: number;
  maxLateralG: number;
  maxDecelMs2: number;
  rapidAccelCount: number;
  avgSpeedKmh: number;
  maxSpeedKmh: number;
  currentAccelMps2: number;
  isBrakingNow: boolean;
}

export interface MonitorEvent {
  id: string;
  uid: string;
  name: string;
  unitRole: UnitRole;
  type:
    | 'speeding'
    | 'braking'
    | 'swerving'
    | 'outside_zone'
    | 'gps_off'
    | 'geofence_in'
    | 'stopped';
  severity: 'high' | 'medium' | 'low';
  priority: 'CRITICAL' | 'WARNING' | 'INFO';
  lat: number;
  lng: number;
  timestampMs: number;
  speedKmh?: number;
  fromSpeedKmh?: number;
  toSpeedKmh?: number;
  metricValue?: number;
  startMs?: number;
  endMs?: number;
  durationMin?: number;
  isActive?: boolean;
  addressLabel?: string;
  messageAr: string;
  messageEn: string;
}

export interface EtaInfo {
  place: NorthCoastPlace;
  distanceKm: number;
  etaMinutes: number;
}

export interface FleetUnit {
  uid: string;
  name: string;
  email?: string;
  role: UnitRole;
  isAdminMember?: boolean;
  trackColor: string;
  lat: number;
  lng: number;
  speedMps: number | null;
  speedKmh: number | null; // null when Ops + operationsLocationOnly
  bearing: number;
  headingAr: string;
  headingEn: string;
  accuracyMeters: number;
  signalHealth: SignalHealth;
  provider: string;
  trackingEnabled: boolean;
  isLiveNow: boolean;
  isRecent: boolean;
  addressLabel?: string;
  updatedAtMs: number;
  status: 'moving' | 'stopped' | 'offline';
  insideZone: boolean;
  distanceFromStationM: number | null;
  distanceKm: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  alertCount: number;
  speedingCount: number;
  brakingCount: number;
  swervingCount: number;
  rapidAccelCount: number;
  shipmentsCount: number;
  archivedShipmentsCount: number;
  safetyScorePct: number;
  safetyStatus: SafetyStatus;
  maxLateralG: number;
  maxDecelMs2: number;
  currentAccelMps2: number;
  isBrakingNow: boolean;
  driveMinutes: number;
  idleMinutes: number;
  stopsCount: number;
  activeStopMin: number | null;
  activeStopStartMs: number | null;
  activeStopAddress?: string;
  etaInfo: EtaInfo | null;
}

export interface MemberWorkSnapshot {
  shipments: Shipment[];
  tasks: TeamTask[];
  logs: ActivityLog[];
  archivedShipmentsCount: number;
  totalShipmentsCount: number;
}

/**
 * Exact O(N) HashMap join (`buildMemberWorkSnapshotsMap`) matching mobile spec.
 */
export function buildMemberWorkSnapshotsMap(
  membersByUid: Record<string, TeamMember>,
  shipments: Shipment[],
  tasks: TeamTask[],
  logs: ActivityLog[],
): Record<string, MemberWorkSnapshot> {
  const byUid: Record<string, MemberWorkSnapshot> = {};
  const emailToUid = new Map<string, string>();

  const ensure = (uid: string): MemberWorkSnapshot => {
    if (!byUid[uid]) {
      const m = membersByUid[uid];
      const archived = Number(m?.archivedShipmentsCount ?? 0) || 0;
      byUid[uid] = {
        shipments: [],
        tasks: [],
        logs: [],
        archivedShipmentsCount: archived,
        totalShipmentsCount: archived,
      };
    }
    return byUid[uid];
  };

  Object.values(membersByUid).forEach((m) => {
    ensure(m.uid);
    if (m.email) emailToUid.set(m.email.trim().toLowerCase(), m.uid);
  });

  // Shipments by createdByUid / ownerUid / addedBy
  for (const s of shipments) {
    const raw = s as Shipment & {ownerUid?: string; addedBy?: string; createdByEmail?: string};
    const uid =
      raw.createdByUid ||
      raw.ownerUid ||
      (raw.addedBy && byUid[raw.addedBy] ? raw.addedBy : '') ||
      (raw.createdByEmail ? emailToUid.get(raw.createdByEmail.trim().toLowerCase()) || '' : '');
    if (uid) {
      const snap = ensure(uid);
      snap.shipments.push(s);
      snap.totalShipmentsCount += 1;
    }
  }

  // Team tasks by assigneeUid
  for (const t of tasks) {
    const raw = t as TeamTask & {assigneeEmail?: string};
    const uid =
      raw.assigneeUid ||
      raw.assignedToUid ||
      (raw.assigneeEmail ? emailToUid.get(raw.assigneeEmail.trim().toLowerCase()) || '' : '');
    if (uid) {
      ensure(uid).tasks.push(t);
    }
  }

  // Activity logs by actorUid / actorEmail
  for (const l of logs) {
    const uid =
      l.actorUid ||
      (l.actorEmail ? emailToUid.get(l.actorEmail.trim().toLowerCase()) || '' : '');
    if (uid) {
      ensure(uid).logs.push(l);
    }
  }

  return byUid;
}

// ==============================
// Formatting Helpers
// ==============================
export function formatClockTime(ms: number, lang: 'en' | 'ar'): string {
  if (!ms || !Number.isFinite(ms)) return '--:--';
  return new Date(ms).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDurationMinutes(minutes: number, isAr: boolean): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return isAr ? `${m} د` : `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (rem === 0) return isAr ? `${h} س` : `${h}h`;
  return isAr ? `${h} س ${rem} د` : `${h}h ${rem}m`;
}

export function formatDistanceMeters(meters: number | null, isAr: boolean): string {
  if (meters === null || !Number.isFinite(meters)) return '—';
  if (meters < 1000) return isAr ? `${Math.round(meters)} م` : `${Math.round(meters)}m`;
  return isAr ? `${(meters / 1000).toFixed(1)} كم` : `${(meters / 1000).toFixed(1)} km`;
}

export function getStationCenter(zone: StationZone | null): {lat: number; lng: number} | null {
  if (!zone) return null;
  if (zone.vertices && zone.vertices.length >= 3) {
    let latSum = 0;
    let lngSum = 0;
    for (const v of zone.vertices) {
      latSum += v.lat;
      lngSum += v.lon;
    }
    return {lat: latSum / zone.vertices.length, lng: lngSum / zone.vertices.length};
  }
  if (typeof zone.lat === 'number' && typeof zone.lng === 'number') {
    return {lat: zone.lat, lng: zone.lng};
  }
  return null;
}

export function resolveUnitRole(
  loc: MemberLocation & {unitRole?: string; role?: string; isDriver?: boolean},
  member?: TeamMember,
): UnitRole {
  const explicit = String(loc.unitRole || loc.role || '').toLowerCase();
  if (explicit === 'driver' || explicit === 'da' || explicit === 'courier' || loc.isDriver === true) {
    return 'driver';
  }
  if (
    explicit === 'ops' ||
    explicit === 'operations' ||
    explicit === 'admin' ||
    explicit === 'member' ||
    explicit === 'staff'
  ) {
    return 'ops';
  }
  if (member && isOperationsRole(member.nickname || member.customName || member.role)) {
    return 'ops';
  }
  return 'driver';
}

export function isInsideStationZone(lat: number, lon: number, zone: StationZone | null): boolean {
  if (!zone) return true;
  if (zone.vertices && zone.vertices.length >= 3) {
    return isPointInPolygon(lat, lon, zone.vertices);
  }
  if (typeof zone.lat === 'number' && typeof zone.lng === 'number') {
    return haversineMeters(lat, lon, zone.lat, zone.lng) <= (zone.radiusMeters || 500);
  }
  return true;
}

/**
 * Exact offline-first location priority label across all of Egypt:
 * North Coast Village (<=4500m) -> Inside Station -> explicit addressLabel -> Nearest Egypt City/District/Street (<=35km) -> coordinates.
 */
export function resolvePlaceLabel(
  lat: number,
  lon: number,
  primaryZone: StationZone | null,
  addressLabel: string | undefined,
  isAr: boolean,
): string {
  const nearest = resolveNearestPlace(lat, lon, 4500);
  if (nearest) {
    return formatPlaceFullName(nearest.place, isAr);
  }
  if (primaryZone && isInsideStationZone(lat, lon, primaryZone)) {
    return isAr ? `داخل ${primaryZone.name}` : `Inside ${primaryZone.name}`;
  }
  const cleanAddr = addressLabel?.trim();
  if (cleanAddr && cleanAddr !== 'DAY5 Web Command Center') {
    return cleanAddr;
  }
  const offline = resolveNearestOfflineDistrict(lat, lon, 35_000);
  if (offline) {
    const name = isAr ? offline.label.nameAr : offline.label.nameEn;
    const gov = isAr ? offline.label.governorateAr : offline.label.governorateEn;
    if (offline.distanceMeters <= 2500) {
      return isAr ? `${name} • ${gov}` : `${name}, ${gov}`;
    }
    if (offline.distanceMeters <= 12_000) {
      return isAr ? `بالقرب من ${name} • ${gov}` : `Near ${name}, ${gov}`;
    }
    const km = (offline.distanceMeters / 1000).toFixed(1);
    return isAr
      ? `على بُعد ${km} كم من ${name} (${gov})`
      : `${km} km from ${name}, ${gov}`;
  }
  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
}

export interface OfflineSearchAddressItem {
  id: string;
  title: string;
  subtitle: string;
  lat: number;
  lon: number;
  zoom: number;
  sourceType: 'coast' | 'egypt';
  place?: NorthCoastPlace;
  label?: OfflineMapLabel;
}

export function searchAllOfflineAddresses(
  query: string,
  isAr: boolean,
  limit = 18,
): OfflineSearchAddressItem[] {
  const q = normalizeArabicQuery(query);
  if (!q) return [];

  const scored: Array<{score: number; item: OfflineSearchAddressItem}> = [];

  for (const p of NORTH_COAST_PLACES) {
    const hay = normalizeArabicQuery(
      `${p.nameAr} ${p.nameEn} ${p.kmLabel} ${p.km} ${p.coastSide === 'BAHARI' ? 'بحري' : 'قبلي'} الساحل الشمالي`,
    );
    if (!hay.includes(q)) continue;
    const title = isAr ? p.nameAr : p.nameEn;
    const normTitle = normalizeArabicQuery(title);
    const score = normTitle === q ? 100 : normTitle.startsWith(q) ? 85 : p.isMajorHub ? 70 : 60;
    scored.push({
      score,
      item: {
        id: `coast-${p.id}`,
        title,
        subtitle: `${p.kmLabel} · ${p.coastSide === 'BAHARI' ? (isAr ? 'بحري' : 'Seaward') : isAr ? 'قبلي' : 'Inland'}`,
        lat: p.lat,
        lon: p.lon,
        zoom: 14.4,
        sourceType: 'coast',
        place: p,
      },
    });
  }

  for (const lbl of OFFLINE_MAP_LABELS) {
    const hay = normalizeArabicQuery(
      `${lbl.nameAr} ${lbl.nameEn} ${lbl.governorateAr} ${lbl.governorateEn} ${lbl.kind}`,
    );
    if (!hay.includes(q)) continue;
    const title = isAr ? lbl.nameAr : lbl.nameEn;
    const gov = isAr ? lbl.governorateAr : lbl.governorateEn;
    const normTitle = normalizeArabicQuery(title);
    const score =
      (normTitle === q ? 105 : normTitle.startsWith(q) ? 88 : 58) +
      Math.round((lbl.priority || 50) / 10);
    const zoom =
      lbl.kind === 'sea' || lbl.kind === 'region'
        ? 7.5
        : lbl.kind === 'city'
          ? 11.8
          : lbl.kind === 'town' || lbl.kind === 'highway'
            ? 12.6
            : 14.2;
    scored.push({
      score,
      item: {
        id: `egypt-${lbl.id}`,
        title,
        subtitle: gov,
        lat: lbl.lat,
        lon: lbl.lon,
        zoom,
        sourceType: 'egypt',
        label: lbl,
      },
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}

/**
 * Smart ETA estimate toward nearest major hub ahead along the unit's compass bearing.
 */
export function estimateNearestSectorEta(
  lat: number,
  lon: number,
  bearingDegVal: number,
  speedKmh: number,
): EtaInfo | null {
  if (speedKmh < 12) return null;
  let best: EtaInfo | null = null;
  for (const p of NORTH_COAST_PLACES) {
    if (!p.isMajorHub) continue;
    const distM = haversineMeters(lat, lon, p.lat, p.lon);
    if (distM < 1200 || distM > 65_000) continue;
    const dir = forwardBearingDeg(lat, lon, p.lat, p.lon);
    const diff = smallestAngleDiffDeg(bearingDegVal, dir);
    if (diff > 55) continue; // only landmarks ahead
    const distKm = distM / 1000;
    const etaMinutes = Math.max(1, Math.round((distKm / Math.max(20, speedKmh)) * 60));
    if (!best || distKm < best.distanceKm) {
      best = {place: p, distanceKm: Number(distKm.toFixed(1)), etaMinutes};
    }
  }
  return best;
}

// ==============================
// Exact Mobile Violation & Telemetry Engine
// ==============================
export function evaluateViolationsAndScore(
  trail: MemberTrailPoint[],
  currentSpeedMps: number,
  speedLimitKmh: number,
) {
  let speeding = 0;
  let braking = 0;
  let swerving = 0;
  let rapidAccel = 0;
  let maxDecelMps2 = 0;
  let maxLatG = 0;

  const currentKmh = Math.max(0, Math.round(currentSpeedMps * 3.6));
  if (currentKmh > speedLimitKmh) speeding++;

  let inSpeedingStreak = false;
  let lastBrakeMs = 0;
  for (let i = 1; i < trail.length; i++) {
    const prev = trail[i - 1];
    const curr = trail[i];
    const prevKmh = prev.speedMps * 3.6;
    const currKmh = curr.speedMps * 3.6;
    const dtSec = Math.max(0.8, (curr.timestampMillis - prev.timestampMillis) / 1000);

    // Speeding deduplicated per streak
    if (currKmh > speedLimitKmh) {
      if (!inSpeedingStreak) {
        speeding++;
        inSpeedingStreak = true;
      }
    } else {
      inSpeedingStreak = false;
    }

    const decelMps2 = (prev.speedMps - curr.speedMps) / dtSec;
    if (decelMps2 > maxDecelMps2 && dtSec <= 10) maxDecelMps2 = Math.min(9.5, decelMps2);

    const accelMps2 = (curr.speedMps - prev.speedMps) / dtSec;
    if (accelMps2 >= 2.8 && dtSec <= 6 && prev.speedMps >= 2.0) rapidAccel++;

    const speedDrop = prevKmh - currKmh;
    const isHarshBrake = dtSec <= 8 && (decelMps2 >= 2.6 || (speedDrop >= 18 && dtSec <= 5));
    if (isHarshBrake && curr.timestampMillis - lastBrakeMs >= 4000) {
      lastBrakeMs = curr.timestampMillis;
      braking++;
    }
  }

  let lastSwerveMs = 0;
  for (let i = 1; i < trail.length - 1; i++) {
    const p0 = trail[i - 1];
    const p1 = trail[i];
    const p2 = trail[i + 1];
    const spanSec = (p2.timestampMillis - p0.timestampMillis) / 1000;
    if (spanSec <= 0.5 || spanSec > 12) continue;
    const minSpeed = Math.min(p0.speedMps, p1.speedMps, p2.speedMps);
    if (minSpeed < 4.5) continue;
    const d1 = haversineMeters(p0.latitude, p0.longitude, p1.latitude, p1.longitude);
    const d2 = haversineMeters(p1.latitude, p1.longitude, p2.latitude, p2.longitude);
    if (d1 < 8 || d2 < 8) continue;

    const delta = smallestAngleDiffDeg(
      forwardBearingDeg(p0.latitude, p0.longitude, p1.latitude, p1.longitude),
      forwardBearingDeg(p1.latitude, p1.longitude, p2.latitude, p2.longitude),
    );
    const latG =
      (Math.max(p1.speedMps, minSpeed) * (((delta * Math.PI) / 180) / spanSec)) / 9.81;
    if (latG > maxLatG && delta >= 10 && delta <= 170) maxLatG = Math.min(1.8, latG);

    const isRealSwerve =
      (latG >= 0.28 && delta >= 25 && delta <= 165) ||
      (delta >= 40 && delta <= 165 && spanSec <= 8.5);
    if (isRealSwerve && p1.timestampMillis - lastSwerveMs >= 4000) {
      lastSwerveMs = p1.timestampMillis;
      swerving++;
    }
  }

  const safetyScore = Math.min(
    100,
    Math.max(0, 100 - (speeding * 15 + braking * 18 + swerving * 20)),
  );
  const totalAlerts = speeding + braking + swerving;
  const safetyStatus: SafetyStatus =
    speeding >= 2 ||
    braking >= 2 ||
    swerving >= 2 ||
    totalAlerts >= 3 ||
    currentKmh > speedLimitKmh + 15
      ? 'DANGER'
      : totalAlerts >= 1
        ? 'WARNING'
        : 'SAFE';

  return {
    speeding,
    braking,
    swerving,
    rapidAccel,
    maxDecelMps2: Number(maxDecelMps2.toFixed(1)),
    maxLatG: Number(maxLatG.toFixed(2)),
    safetyScore,
    safetyStatus,
  };
}

/**
 * Exact distance calculation ignoring GPS teleports > 50km + live tail 3m..50km.
 */
export function computeTrailDistanceKm(
  points: MemberTrailPoint[],
  liveLat?: number,
  liveLon?: number,
): number {
  let totalM = 0;
  for (let i = 1; i < points.length; i++) {
    const seg = haversineMeters(
      points[i - 1].latitude,
      points[i - 1].longitude,
      points[i].latitude,
      points[i].longitude,
    );
    if (seg <= 50_000) totalM += seg;
  }
  if (
    points.length > 0 &&
    typeof liveLat === 'number' &&
    typeof liveLon === 'number'
  ) {
    const last = points[points.length - 1];
    const tail = haversineMeters(last.latitude, last.longitude, liveLat, liveLon);
    if (tail >= 3 && tail <= 50_000) totalM += tail;
  }
  return Number((totalM / 1000).toFixed(2));
}

/**
 * Stop Clustering matching Android spec:
 * 45m radius, speed < 6 km/h (~1.67 m/s), min 1 min (or active >= 20s).
 */
export function detectStopSessions(
  uid: string,
  name: string,
  addressLabel: string | undefined,
  points: MemberTrailPoint[],
  nowMs: number = Date.now(),
  primaryZone: StationZone | null = null,
  isAr: boolean = false,
): StopSession[] {
  if (points.length === 0) return [];
  const sorted = [...points].sort((a, b) => a.timestampMillis - b.timestampMillis);
  const sessions: StopSession[] = [];

  const STOP_SPEED_MPS = 6 / 3.6; // < 6 km/h
  const STOP_RADIUS_M = 45;

  let anchorLat = sorted[0].latitude;
  let anchorLng = sorted[0].longitude;
  let startMs = sorted[0].timestampMillis;
  let endMs = sorted[0].timestampMillis;
  let inStop = sorted[0].speedMps < STOP_SPEED_MPS;
  let clusterCount = 1;
  let latSum = anchorLat;
  let lngSum = anchorLng;

  const flush = (isLast: boolean) => {
    if (!inStop) return;
    const isActive = isLast;
    const effectiveEnd = isActive ? Math.max(endMs, nowMs) : endMs;
    const durationSec = Math.max(0, (effectiveEnd - startMs) / 1000);
    const durationMin = Math.round(durationSec / 60);
    if ((isActive && durationSec >= 20) || durationMin >= 1) {
      const avgLat = latSum / clusterCount;
      const avgLng = lngSum / clusterCount;
      sessions.push({
        id: `${uid}-stop-${startMs}`,
        uid,
        name,
        lat: avgLat,
        lng: avgLng,
        addressLabel: resolvePlaceLabel(avgLat, avgLng, primaryZone, addressLabel, isAr),
        startMs,
        endMs: effectiveEnd,
        durationMin: Math.max(1, durationMin),
        isActive,
      });
    }
  };

  for (let i = 1; i < sorted.length; i++) {
    const p = sorted[i];
    const distFromAnchor = haversineMeters(anchorLat, anchorLng, p.latitude, p.longitude);
    const isStationary = p.speedMps < STOP_SPEED_MPS && distFromAnchor <= STOP_RADIUS_M;

    if (inStop) {
      if (isStationary) {
        endMs = p.timestampMillis;
        latSum += p.latitude;
        lngSum += p.longitude;
        clusterCount += 1;
      } else {
        flush(false);
        inStop = p.speedMps < STOP_SPEED_MPS;
        anchorLat = p.latitude;
        anchorLng = p.longitude;
        latSum = p.latitude;
        lngSum = p.longitude;
        clusterCount = 1;
        startMs = p.timestampMillis;
        endMs = p.timestampMillis;
      }
    } else if (p.speedMps < STOP_SPEED_MPS) {
      inStop = true;
      anchorLat = p.latitude;
      anchorLng = p.longitude;
      latSum = p.latitude;
      lngSum = p.longitude;
      clusterCount = 1;
      startMs = p.timestampMillis;
      endMs = p.timestampMillis;
    }
  }

  flush(true);
  return sessions.sort((a, b) => b.startMs - a.startMs);
}

/**
 * Current ongoing stop duration walking backwards from last point (`30m` radius, `< 5 km/h`).
 */
export function computeCurrentStopMinutes(
  points: MemberTrailPoint[],
  liveLat: number,
  liveLon: number,
  liveSpeedMps: number,
  nowMs: number,
): {minutes: number; startMs: number} | null {
  if (liveSpeedMps * 3.6 >= 5 || points.length === 0) return null;
  let startMs = points[points.length - 1].timestampMillis;
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    const dist = haversineMeters(liveLat, liveLon, p.latitude, p.longitude);
    if (dist <= 30 && p.speedMps * 3.6 < 5) {
      startMs = p.timestampMillis;
    } else {
      break;
    }
  }
  const mins = Math.floor(Math.max(0, nowMs - startMs) / 60_000);
  if (mins <= 0) return null;
  return {minutes: mins, startMs};
}

/**
 * Exact drive/idle calculation clamping `dt` between `0..20 minutes`.
 */
export function computeUnitKinematics(
  points: MemberTrailPoint[],
  stops: StopSession[],
  liveSpeedMps: number,
  speedLimitKmh: number,
): UnitKinematics {
  if (points.length === 0) {
    return {
      driveMinutes: 0,
      idleMinutes: 0,
      stopsCount: 0,
      maxLateralG: 0,
      maxDecelMs2: 0,
      rapidAccelCount: 0,
      avgSpeedKmh: 0,
      maxSpeedKmh: 0,
      currentAccelMps2: 0,
      isBrakingNow: false,
    };
  }

  const sorted = [...points].sort((a, b) => a.timestampMillis - b.timestampMillis);
  let driveSec = 0;
  let idleSec = 0;
  let maxSpeedKmh = Math.round(sorted[0].speedMps * 3.6);
  let movingSpeedSum = 0;
  let movingCount = 0;

  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    const kmh = Math.round(p.speedMps * 3.6);
    if (kmh > maxSpeedKmh) maxSpeedKmh = kmh;
    if (kmh >= 5) {
      movingSpeedSum += kmh;
      movingCount += 1;
    }
    if (i > 0) {
      const prev = sorted[i - 1];
      // Clamp dt to 0..20 min to prevent internet outages turning into fake idle hours
      const dtSec = Math.min(20 * 60, Math.max(0, (p.timestampMillis - prev.timestampMillis) / 1000));
      const segDist = haversineMeters(prev.latitude, prev.longitude, p.latitude, p.longitude);
      if (prev.speedMps * 3.6 >= 5 || p.speedMps * 3.6 >= 5 || segDist >= 15) {
        driveSec += dtSec;
      } else {
        idleSec += dtSec;
      }
    }
  }

  const ev = evaluateViolationsAndScore(sorted, liveSpeedMps, speedLimitKmh);
  const stopsIdleMin = stops.reduce((sum, s) => sum + s.durationMin, 0);
  const idleMinutes = Math.max(stopsIdleMin, Math.round(idleSec / 60));

  // Instant acceleration (dtSec in 0.8..15.0, clamped -9.5..6.5)
  const last = sorted[sorted.length - 1];
  const prev = sorted.length >= 2 ? sorted[sorted.length - 2] : null;
  let currentAccelMps2 = 0;
  if (prev) {
    const dtSec = (last.timestampMillis - prev.timestampMillis) / 1000;
    if (dtSec >= 0.8 && dtSec <= 15.0) {
      currentAccelMps2 = Math.max(-9.5, Math.min(6.5, (liveSpeedMps - prev.speedMps) / dtSec));
    }
  }

  return {
    driveMinutes: Math.round(driveSec / 60),
    idleMinutes,
    stopsCount: stops.length,
    maxLateralG: ev.maxLatG,
    maxDecelMs2: ev.maxDecelMps2,
    rapidAccelCount: ev.rapidAccel,
    avgSpeedKmh: movingCount > 0 ? Math.round(movingSpeedSum / movingCount) : 0,
    maxSpeedKmh,
    currentAccelMps2: Number(currentAccelMps2.toFixed(2)),
    isBrakingNow: currentAccelMps2 <= -1.9,
  };
}

export function computeSafetyScore(events: MonitorEvent[]): number {
  let speeding = 0;
  let braking = 0;
  let swerving = 0;
  for (const ev of events) {
    if (ev.type === 'speeding') speeding++;
    else if (ev.type === 'braking') braking++;
    else if (ev.type === 'swerving') swerving++;
  }
  return Math.min(100, Math.max(0, 100 - (speeding * 15 + braking * 18 + swerving * 20)));
}

/**
 * Generates prioritized Radar events (`CRITICAL` / `WARNING` / `INFO`) using exact mobile rules:
 * - Geofence hysteresis (20m) & silent initial state (never floods exits on load!)
 * - Speeding streak deduplication
 * - 4000ms braking & swerving cooldowns
 * - Stop sessions with North Coast village / station resolution
 * - Weak GPS signal INFO (> 70m) while live
 */
export function analyzeTrailEvents(
  uid: string,
  name: string,
  unitRole: UnitRole,
  trackingEnabled: boolean,
  points: MemberTrailPoint[],
  primaryZone: StationZone | null,
  settings: SmartMonitorSettings,
  addressLabel?: string,
  nowMs: number = Date.now(),
  isAr: boolean = false,
): MonitorEvent[] {
  const events: MonitorEvent[] = [];
  if (points.length === 0) return events;

  const hideSpeedAndViolations = unitRole === 'ops' && settings.operationsLocationOnly;
  const last = points[points.length - 1];

  if (!trackingEnabled) {
    events.push({
      id: `${uid}-gpsoff`,
      uid,
      name,
      unitRole,
      type: 'gps_off',
      severity: 'high',
      priority: 'CRITICAL',
      lat: last.latitude,
      lng: last.longitude,
      timestampMs: last.timestampMillis,
      addressLabel,
      messageAr: `تم إيقاف مشاركة GPS: ${name}`,
      messageEn: `GPS sharing turned off: ${name}`,
    });
  }

  // Stop sessions (clustered 45m / <6 km/h)
  const stops = detectStopSessions(uid, name, addressLabel, points, nowMs, primaryZone, isAr);
  for (const s of stops) {
    if (!s.isActive && s.durationMin < 2) continue;
    const isLongStop = s.durationMin > 5;
    events.push({
      id: s.id,
      uid,
      name,
      unitRole,
      type: 'stopped',
      severity: isLongStop ? 'medium' : 'low',
      priority: isLongStop ? 'WARNING' : 'INFO',
      lat: s.lat,
      lng: s.lng,
      timestampMs: s.isActive ? s.startMs : s.endMs,
      startMs: s.startMs,
      endMs: s.endMs,
      durationMin: s.durationMin,
      isActive: s.isActive,
      addressLabel: s.addressLabel,
      messageAr: s.isActive
        ? isLongStop
          ? `⏳ توقف طويل حالياً (${s.durationMin} د) منذ ${formatClockTime(s.startMs, 'ar')}`
          : `توقف حالي منذ ${formatClockTime(s.startMs, 'ar')} (+${s.durationMin} د)`
        : isLongStop
          ? `⏳ توقف طويل (${s.durationMin} د): من ${formatClockTime(s.startMs, 'ar')} إلى ${formatClockTime(s.endMs, 'ar')}`
          : `توقف من ${formatClockTime(s.startMs, 'ar')} إلى ${formatClockTime(s.endMs, 'ar')} (${s.durationMin} د)`,
      messageEn: s.isActive
        ? isLongStop
          ? `⏳ Long active stop (${s.durationMin}m) since ${formatClockTime(s.startMs, 'en')}`
          : `From ${formatClockTime(s.startMs, 'en')} to Now (Active) • (+${s.durationMin}m)`
        : isLongStop
          ? `⏳ Long stop (${s.durationMin}m): ${formatClockTime(s.startMs, 'en')} → ${formatClockTime(s.endMs, 'en')}`
          : `From ${formatClockTime(s.startMs, 'en')} to ${formatClockTime(s.endMs, 'en')} • (${s.durationMin}m)`,
    });
  }

  // Geofence transitions with hysteresis (`20m`) + silent initial state
  let prevInside: boolean | null = null;
  let lastGeoAlertMs = 0;
  let inSpeedingStreak = false;
  let lastBrakeMs = 0;
  let lastSwerveMs = 0;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const speedKmh = Math.round(p.speedMps * 3.6);

    if (primaryZone && primaryZone.vertices && primaryZone.vertices.length >= 3) {
      const inside = isPointInPolygon(p.latitude, p.longitude, primaryZone.vertices);
      if (prevInside === null) {
        // Silent first reading — prevents exit alert storm on app open!
        prevInside = inside;
      } else if (prevInside && !inside) {
        const edgeDist = distanceToPolygonPerimeterMeters(p.latitude, p.longitude, primaryZone.vertices);
        if (
          edgeDist >= GEOFENCE_CONSTANTS.EXIT_HYSTERESIS_METERS &&
          p.timestampMillis - lastGeoAlertMs >= GEOFENCE_CONSTANTS.ALERT_COOLDOWN_MS
        ) {
          lastGeoAlertMs = p.timestampMillis;
          events.push({
            id: `${uid}-out-${i}`,
            uid,
            name,
            unitRole,
            type: 'outside_zone',
            severity: 'medium',
            priority: 'WARNING',
            lat: p.latitude,
            lng: p.longitude,
            timestampMs: p.timestampMillis,
            addressLabel: resolvePlaceLabel(p.latitude, p.longitude, primaryZone, addressLabel, isAr),
            messageAr: `غادر ${primaryZone.name} الساعة ${formatClockTime(p.timestampMillis, 'ar')}`,
            messageEn: `Left ${primaryZone.name} at ${formatClockTime(p.timestampMillis, 'en')}`,
          });
        }
        prevInside = inside;
      } else if (!prevInside && inside) {
        events.push({
          id: `${uid}-in-${i}`,
          uid,
          name,
          unitRole,
          type: 'geofence_in',
          severity: 'low',
          priority: 'INFO',
          lat: p.latitude,
          lng: p.longitude,
          timestampMs: p.timestampMillis,
          addressLabel: primaryZone.name,
          messageAr: `دخل ${primaryZone.name} الساعة ${formatClockTime(p.timestampMillis, 'ar')}`,
          messageEn: `Entered ${primaryZone.name} at ${formatClockTime(p.timestampMillis, 'en')}`,
        });
        prevInside = inside;
      }
    }

    if (hideSpeedAndViolations) continue;

    // Speeding (deduplicated per streak)
    if (speedKmh > settings.speedLimitKmh) {
      if (!inSpeedingStreak) {
        inSpeedingStreak = true;
        events.push({
          id: `${uid}-spd-${i}`,
          uid,
          name,
          unitRole,
          type: 'speeding',
          severity: speedKmh > settings.speedLimitKmh + 15 ? 'high' : 'medium',
          priority: 'CRITICAL',
          lat: p.latitude,
          lng: p.longitude,
          timestampMs: p.timestampMillis,
          speedKmh,
          metricValue: speedKmh,
          addressLabel: resolvePlaceLabel(p.latitude, p.longitude, primaryZone, addressLabel, isAr),
          messageAr: `تجاوز سرعة: ${speedKmh} كم/س (الحد ${settings.speedLimitKmh})`,
          messageEn: `Speeding: ${speedKmh} km/h (limit ${settings.speedLimitKmh})`,
        });
      }
    } else {
      inSpeedingStreak = false;
    }

    // Harsh braking (4000ms cooldown)
    if (i > 0) {
      const prev = points[i - 1];
      const prevKmh = Math.round(prev.speedMps * 3.6);
      const dtSec = Math.max(0.8, (p.timestampMillis - prev.timestampMillis) / 1000);
      const decelMs2 = (prev.speedMps - p.speedMps) / dtSec;
      const dropKmh = Math.max(0, prevKmh - speedKmh);
      const isHarshBrake = dtSec <= 8 && (decelMs2 >= 2.6 || (dropKmh >= 18 && dtSec <= 5));
      if (isHarshBrake && p.timestampMillis - lastBrakeMs >= 4000) {
        lastBrakeMs = p.timestampMillis;
        events.push({
          id: `${uid}-brk-${i}`,
          uid,
          name,
          unitRole,
          type: 'braking',
          severity: decelMs2 >= 4.0 ? 'high' : 'medium',
          priority: 'CRITICAL',
          lat: p.latitude,
          lng: p.longitude,
          timestampMs: p.timestampMillis,
          speedKmh,
          fromSpeedKmh: prevKmh,
          toSpeedKmh: speedKmh,
          metricValue: Number(Math.min(9.5, Math.max(0.1, decelMs2)).toFixed(1)),
          addressLabel: resolvePlaceLabel(p.latitude, p.longitude, primaryZone, addressLabel, isAr),
          messageAr: `فرملة مفاجئة (-${dropKmh} كم/س): من ${prevKmh} إلى ${speedKmh} كم/س (${decelMs2.toFixed(1)} م/ث²)`,
          messageEn: `Harsh Brake (-${dropKmh} km/h): Dropped ${prevKmh} → ${speedKmh} km/h (${decelMs2.toFixed(1)} m/s²)`,
        });
      }
    }

    // Swerving (3-point span, 4000ms cooldown)
    if (i > 0 && i < points.length - 1) {
      const p0 = points[i - 1];
      const p1 = p;
      const p2 = points[i + 1];
      const spanSec = (p2.timestampMillis - p0.timestampMillis) / 1000;
      if (spanSec > 0.5 && spanSec <= 12) {
        const minSpeed = Math.min(p0.speedMps, p1.speedMps, p2.speedMps);
        if (minSpeed >= 4.5) {
          const d1 = haversineMeters(p0.latitude, p0.longitude, p1.latitude, p1.longitude);
          const d2 = haversineMeters(p1.latitude, p1.longitude, p2.latitude, p2.longitude);
          if (d1 >= 8 && d2 >= 8) {
            const delta = smallestAngleDiffDeg(
              forwardBearingDeg(p0.latitude, p0.longitude, p1.latitude, p1.longitude),
              forwardBearingDeg(p1.latitude, p1.longitude, p2.latitude, p2.longitude),
            );
            const latG =
              (Math.max(p1.speedMps, minSpeed) * (((delta * Math.PI) / 180) / spanSec)) / 9.81;
            const isRealSwerve =
              (latG >= 0.28 && delta >= 25 && delta <= 165) ||
              (delta >= 40 && delta <= 165 && spanSec <= 8.5);
            if (isRealSwerve && p1.timestampMillis - lastSwerveMs >= 4000) {
              lastSwerveMs = p1.timestampMillis;
              events.push({
                id: `${uid}-swr-${i}`,
                uid,
                name,
                unitRole,
                type: 'swerving',
                severity: latG >= 0.45 ? 'high' : 'medium',
                priority: 'CRITICAL',
                lat: p1.latitude,
                lng: p1.longitude,
                timestampMs: p1.timestampMillis,
                speedKmh: Math.round(p1.speedMps * 3.6),
                metricValue: Number(Math.min(1.8, latG).toFixed(2)),
                addressLabel: resolvePlaceLabel(p1.latitude, p1.longitude, primaryZone, addressLabel, isAr),
                messageAr: `غرز / انحراف حاد: ${Math.min(1.8, latG).toFixed(2)} G (${Math.round(delta)}°)`,
                messageEn: `Sharp swerve: ${Math.min(1.8, latG).toFixed(2)} G (${Math.round(delta)}°)`,
              });
            }
          }
        }
      }
    }
  }

  return events.sort((a, b) => {
    const pOrder = {CRITICAL: 0, WARNING: 1, INFO: 2};
    if (a.isActive && !b.isActive) return -1;
    if (!a.isActive && b.isActive) return 1;
    if (pOrder[a.priority] !== pOrder[b.priority]) return pOrder[a.priority] - pOrder[b.priority];
    return b.timestampMs - a.timestampMs;
  });
}

// ==============================
// 60fps Route Playback with Corner-Entry Steering Blend
// ==============================
export function interpolatePlaybackPose(points: MemberTrailPoint[], continuousIdx: number) {
  if (points.length === 0) return null;
  if (points.length === 1) {
    return {
      latitude: points[0].latitude,
      longitude: points[0].longitude,
      speedMps: points[0].speedMps,
      speedKmh: Math.round(points[0].speedMps * 3.6),
      bearing: points[0].bearing,
      lateralG: 0,
      decelMs2: 0,
      accelMps2: 0,
      timestampMillis: points[0].timestampMillis,
      segmentIndex: 0,
    };
  }
  const clamped = Math.min(points.length - 1, Math.max(0, continuousIdx));
  const i0 = Math.min(points.length - 2, Math.max(0, Math.floor(clamped)));
  const i1 = i0 + 1;
  const frac = clamped - i0;
  const p0 = points[i0];
  const p1 = points[i1];

  const latitude = p0.latitude + (p1.latitude - p0.latitude) * frac;
  const longitude = p0.longitude + (p1.longitude - p0.longitude) * frac;
  const speedMps = p0.speedMps + (p1.speedMps - p0.speedMps) * frac;
  const dtSec = Math.max(0.8, (p1.timestampMillis - p0.timestampMillis) / 1000);
  const accelMps2 = (p1.speedMps - p0.speedMps) / dtSec;
  const decelMs2 = Math.max(0, -accelMps2);
  const timestampMillis = Math.round(
    p0.timestampMillis + (p1.timestampMillis - p0.timestampMillis) * frac,
  );

  const segBearing =
    haversineMeters(p0.latitude, p0.longitude, p1.latitude, p1.longitude) >= 1.5
      ? forwardBearingDeg(p0.latitude, p0.longitude, p1.latitude, p1.longitude)
      : Number.isFinite(p0.bearing)
        ? p0.bearing
        : 0;

  let nextBearing = segBearing;
  if (i1 < points.length - 1) {
    const p2 = points[i1 + 1];
    if (haversineMeters(p1.latitude, p1.longitude, p2.latitude, p2.longitude) >= 1.5) {
      nextBearing = forwardBearingDeg(p1.latitude, p1.longitude, p2.latitude, p2.longitude);
    }
  }
  // Smooth corner-entry steering during the final 35% of each segment
  const steerBlend = frac > 0.65 ? ((frac - 0.65) / 0.35) * 0.5 : 0;
  const bearing = lerpCompassDeg(segBearing, nextBearing, steerBlend);
  const dThetaRad = (smallestAngleDiffDeg(p0.bearing, p1.bearing) * Math.PI) / 180;
  const lateralG = (((p0.speedMps + p1.speedMps) / 2) * (dThetaRad / dtSec)) / 9.81;

  return {
    latitude,
    longitude,
    speedMps,
    speedKmh: Math.round(speedMps * 3.6),
    bearing,
    lateralG: Number(Math.min(1.8, lateralG).toFixed(2)),
    decelMs2: Number(Math.min(9.5, decelMs2).toFixed(2)),
    accelMps2: Number(accelMps2.toFixed(2)),
    timestampMillis,
    segmentIndex: i0,
  };
}

export function interpolateTrailState(points: MemberTrailPoint[], progress: number) {
  if (points.length === 0) return null;
  const continuousIdx = Math.max(0, Math.min(1, progress)) * Math.max(0, points.length - 1);
  return interpolatePlaybackPose(points, continuousIdx);
}

// ==============================
// Shift Report (Text, WhatsApp & CSV)
// ==============================
export function formatShiftReport(
  unit: FleetUnit,
  stops: StopSession[],
  events: MonitorEvent[],
  lang: 'en' | 'ar',
  settings: SmartMonitorSettings,
  extra?: {
    shiftStartMs?: number;
    workSnapshot?: MemberWorkSnapshot;
  },
): string {
  const isAr = lang === 'ar';
  const showSpeed =
    unit.role === 'driver' ? settings.showDriverSpeeds : !settings.operationsLocationOnly;
  const shiftStart = extra?.shiftStartMs
    ? formatClockTime(extra.shiftStartMs, lang)
    : formatClockTime(unit.updatedAtMs, lang);
  const lastMove = formatClockTime(unit.updatedAtMs, lang);
  const tasks = extra?.workSnapshot?.tasks || [];
  const doneTasks = tasks.filter(
    (t) => t.status === 'completed' || (t as TeamTask & {completedTask?: boolean}).completedTask,
  ).length;
  const totalFollowUp = extra?.workSnapshot?.totalShipmentsCount ?? unit.shipmentsCount;
  const logsCount = extra?.workSnapshot?.logs.length ?? 0;

  const zoneText =
    unit.distanceFromStationM === null
      ? isAr
        ? 'غير محدد'
        : 'Not set'
      : unit.insideZone
        ? isAr
          ? 'داخل المحطة'
          : 'In Station'
        : isAr
          ? `خارج المحطة (${formatDistanceMeters(unit.distanceFromStationM, true)})`
          : `Out of Station (${formatDistanceMeters(unit.distanceFromStationM, false)})`;

  const lines: string[] = [
    isAr ? '📋 التقرير اليومي - سمارت مونيتور' : '📋 Daily Shift Report — Smart Monitor',
    isAr
      ? `👤 الاسم: ${unit.name} (${unit.role === 'driver' ? 'مندوب' : 'أوبريشن'})`
      : `👤 Name: ${unit.name} (${unit.role === 'driver' ? 'Driver' : 'Operations'})`,
    isAr
      ? `🕒 بداية الشفت: ${shiftStart} | آخر حركة: ${lastMove}`
      : `🕒 Shift Start: ${shiftStart} | Last Move: ${lastMove}`,
    isAr
      ? `🛣️ المسافة المقطوعة: ${unit.distanceKm.toFixed(1)} كم`
      : `🛣️ Distance: ${unit.distanceKm.toFixed(1)} km`,
    isAr
      ? `⏱️ ساعات القيادة: ${unit.driveMinutes} د | وقت التوقف: ${unit.idleMinutes} د (${unit.stopsCount} توقف)`
      : `⏱️ Drive: ${unit.driveMinutes}m | Idle: ${unit.idleMinutes}m (${unit.stopsCount} stops)`,
  ];

  if (showSpeed) {
    lines.push(
      isAr
        ? `⚡ السرعة: حالي ${unit.speedKmh ?? 0} | متوسط ${unit.avgSpeedKmh} | أقصى ${unit.maxSpeedKmh} كم/س (الحد ${settings.speedLimitKmh})`
        : `⚡ Speed: Now ${unit.speedKmh ?? 0} | Avg ${unit.avgSpeedKmh} | Max ${unit.maxSpeedKmh} km/h (Limit ${settings.speedLimitKmh})`,
    );
    lines.push(
      isAr
        ? `🛡️ السلوك والأمان: ${unit.safetyScorePct}% (تجاوز ${unit.speedingCount} • فرملة ${unit.brakingCount} • غرز ${unit.swervingCount})`
        : `🛡️ Safety: ${unit.safetyScorePct}% (Speed ${unit.speedingCount} • Brake ${unit.brakingCount} • Swerve ${unit.swervingCount})`,
    );
  }

  lines.push(isAr ? `🏭 نطاق المحطة: ${zoneText}` : `🏭 Station Zone: ${zoneText}`);

  if (stops.length > 0) {
    lines.push(
      isAr
        ? `🅿️ مناطق وفترات التوقف (${stops.length}):`
        : `🅿️ Stop Locations & Periods (${stops.length}):`,
    );
    stops.slice(0, 10).forEach((s) => {
      const start = formatClockTime(s.startMs, lang);
      const end = s.isActive ? (isAr ? 'الآن' : 'Now') : formatClockTime(s.endMs, lang);
      const dur = formatDurationMinutes(s.durationMin, isAr);
      lines.push(
        `   • ${s.addressLabel || `${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}`} — ${dur} (${start} → ${end})`,
      );
    });
  }

  lines.push(
    isAr
      ? `📦 الشغل: ${totalFollowUp} شحنة فولو أب | التاسكات ${doneTasks}/${tasks.length} | حركات التطبيق ${logsCount}`
      : `📦 Work: ${totalFollowUp} Follow-Up | Tasks ${doneTasks}/${tasks.length} | App Logs ${logsCount}`,
  );
  lines.push(
    isAr
      ? `📍 آخر عنوان: ${unit.addressLabel || `${unit.lat.toFixed(5)}, ${unit.lng.toFixed(5)}`}`
      : `📍 Last Address: ${unit.addressLabel || `${unit.lat.toFixed(5)}, ${unit.lng.toFixed(5)}`}`,
  );
  lines.push(`🗺️ https://maps.google.com/?q=${unit.lat.toFixed(5)},${unit.lng.toFixed(5)}`);

  const alerts = events.filter((e) => e.type !== 'stopped' && e.type !== 'geofence_in');
  if (showSpeed && alerts.length > 0) {
    lines.push(isAr ? `\n⚠ أبرز التنبيهات (${alerts.length}):` : `\n⚠ Top Alerts (${alerts.length}):`);
    alerts.slice(0, 6).forEach((ev) => {
      lines.push(`   • ${formatClockTime(ev.timestampMs, lang)} — ${isAr ? ev.messageAr : ev.messageEn}`);
    });
  }

  return lines.join('\n');
}

export function exportFleetCsv(units: FleetUnit[], filename = 'smart-monitor-fleet.csv'): void {
  const headers = [
    'Name',
    'Role',
    'Status',
    'Address',
    'SpeedKmh',
    'MaxSpeedKmh',
    'DistanceKm',
    'DriveMin',
    'IdleMin',
    'Stops',
    'Shipments',
    'SafetyScore',
    'SafetyStatus',
    'Speeding',
    'HarshBrake',
    'Swerving',
    'MaxLatG',
    'MaxDecelMs2',
    'InsideZone',
  ];
  const rows = units.map((u) => [
    `"${u.name.replace(/"/g, '""')}"`,
    u.role,
    u.status,
    `"${(u.addressLabel || '').replace(/"/g, '""')}"`,
    u.speedKmh ?? '',
    u.maxSpeedKmh,
    u.distanceKm,
    u.driveMinutes,
    u.idleMinutes,
    u.stopsCount,
    u.shipmentsCount,
    u.safetyScorePct,
    u.safetyStatus,
    u.speedingCount,
    u.brakingCount,
    u.swervingCount,
    u.maxLateralG,
    u.maxDecelMs2,
    u.insideZone ? 'YES' : 'NO',
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Gentle synthesized Web Audio chime for critical room alerts (no external audio assets).
 */
export function playAlertChime(severity: 'CRITICAL' | 'WARNING' = 'CRITICAL'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = severity === 'CRITICAL' ? 880 : 620;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // Audio blocked by browser policy
  }
}

// ==============================
// Unregistered Follow-Up Helper (unchanged for FollowUpView parity)
// ==============================
export function isCancelStatus(status?: string, reason?: string): boolean {
  const combined = `${status || ''} ${reason || ''}`;
  return /cancel|كنسل|ملغي|ملغى|الغاء|إلغاء|رفض|reject/i.test(combined);
}

export function isUnavailableStatus(status?: string, reason?: string): boolean {
  const combined = `${status || ''} ${reason || ''}`;
  return /unavail|غير متاح|مغلق|لا يرد|no\s*answer|not\s*available|unreachable|switch(?:ed)?\s*off|busy|مشغول|fail|فشل/i.test(
    combined,
  );
}

export function isNotAssignedStatus(status?: string, reason?: string): boolean {
  const combined = `${status || ''} ${reason || ''}`;
  return /not\s*assign|unassign|غير\s*مسند|نوت\s*اسين|no\s*driver|without\s*driver|بدون\s*مندوب/i.test(
    combined,
  );
}

export interface UnregisteredFollowUpItem {
  trackingId: string;
  source: 'FDDS' | 'FDPS' | 'PARROT';
  category: 'NOT_ASSIGNED' | 'CANCELLED' | 'UNAVAILABLE' | 'OTHER';
  itemType: 'SHIPMENT' | 'RETURN';
  routeCode: string;
  driverName: string;
  customerName: string;
  mobilePhone: string;
  customerAddress: string;
  status: string;
  statusReason: string;
  receivableAmount: string | number;
  itemDescription: string;
  updatedMs: number;
}

function classifyLiveSheetCategory(
  status?: string,
  reason?: string,
  forceNotAssigned = false,
): UnregisteredFollowUpItem['category'] {
  if (isNotAssignedStatus(status, reason)) return 'NOT_ASSIGNED';
  if (isCancelStatus(status, reason)) return 'CANCELLED';
  if (isUnavailableStatus(status, reason)) return 'UNAVAILABLE';
  if (forceNotAssigned) return 'NOT_ASSIGNED';
  return 'OTHER';
}

function extractTrackingIdFromRaw(raw: Record<string, unknown>): string {
  const candidate =
    raw.trackingId ??
    raw.tracking_id ??
    raw.trackingNumber ??
    raw.scannableId ??
    raw.packageId ??
    raw.awb ??
    raw.barcode ??
    raw.id;
  if (typeof candidate !== 'string' && typeof candidate !== 'number') return '';
  const tid = String(candidate).trim();
  // Ensure we don't confuse a driver index/code with a real shipment tracking ID
  if (tid.length < 5 || !/\d/.test(tid)) return '';
  return tid;
}

export function buildUnregisteredFollowUpShipments(
  shipments: Shipment[],
  relayRequests: PortalRelayRequest[],
  fddsDoc: LiveDashboardDoc | null,
  fdpsDoc: LiveDashboardDoc | null,
): UnregisteredFollowUpItem[] {
  const registered = new Set<string>();
  for (const s of shipments) {
    const tid = (s.trackingId || '').trim().toLowerCase();
    if (tid) registered.add(tid);
  }

  const byTid = new Map<string, UnregisteredFollowUpItem>();
  const pushCandidate = (cand: UnregisteredFollowUpItem) => {
    const key = cand.trackingId.trim().toLowerCase();
    if (!key || registered.has(key)) return;
    const prev = byTid.get(key);
    if (!prev || cand.updatedMs >= prev.updatedMs) byTid.set(key, cand);
  };

  const ingestBoardList = (
    items: unknown,
    source: 'FDDS' | 'FDPS',
    updatedMs: number,
    defaultStatus: string,
    forceNotAssigned = false,
    fallbackDriver = '',
  ) => {
    if (!Array.isArray(items)) return;
    for (const entry of items) {
      if (!entry || typeof entry !== 'object') continue;
      const raw = entry as Record<string, unknown>;
      const tid = extractTrackingIdFromRaw(raw);
      if (!tid) continue;
      const st = String(
        raw.status ?? raw.deliveryStatus ?? raw.shipmentStatus ?? raw.state ?? raw.reason ?? defaultStatus,
      ).trim();
      const rsn = String(
        raw.statusReason ?? raw.failReason ?? raw.failureReason ?? raw.reasonCode ?? raw.reason ?? '',
      ).trim();
      // Only pull shipments that actually have a status on FDDS or FDPS
      if (!st && !rsn) continue;
      const cat = classifyLiveSheetCategory(st, rsn, forceNotAssigned);
      pushCandidate({
        trackingId: tid,
        source,
        category: cat,
        itemType:
          String(raw.itemType || raw.type || '').toUpperCase().includes('RETURN')
            ? 'RETURN'
            : 'SHIPMENT',
        routeCode: String(raw.routeCode || raw.route || '').trim(),
        driverName: String(
          raw.driverName || raw.daName || raw.driver || raw.assignee || fallbackDriver || '',
        ).trim(),
        customerName: String(raw.customerName || raw.recipientName || raw.customer || '').trim(),
        mobilePhone: String(
          raw.mobilePhone || raw.phone || raw.phoneNumber || raw.mobile || '',
        ).trim(),
        customerAddress: String(raw.customerAddress || raw.address || '').trim(),
        status: st || rsn,
        statusReason: rsn,
        receivableAmount: (raw.receivableAmount ?? raw.amount ?? raw.cod ?? '') as string | number,
        itemDescription: String(raw.itemDescription || raw.description || '').trim(),
        updatedMs,
      });
    }
  };

  const scanBoardDoc = (board: LiveDashboardDoc | null, source: 'FDDS' | 'FDPS') => {
    if (!board) return;
    const updatedMs = toMillis(board.updatedAt);
    const rawDoc = board as unknown as Record<string, unknown>;
    const skipKeys = new Set(['drivers', 'rows']);

    // Explicitly known status arrays first
    const knownConfigs: Array<{key: string; defaultStatus: string; forceNotAssigned: boolean}> = [
      {key: 'failedItems', defaultStatus: 'FAILED', forceNotAssigned: false},
      {key: 'deliveryFailedItems', defaultStatus: 'FAILED', forceNotAssigned: false},
      {key: 'deliveryRejectedItems', defaultStatus: 'REJECTED', forceNotAssigned: false},
      {key: 'rejectedItems', defaultStatus: 'REJECTED', forceNotAssigned: false},
      {key: 'pickupFailedItems', defaultStatus: 'PICKUP_FAILED', forceNotAssigned: false},
      {key: 'closedItems', defaultStatus: 'CLOSED', forceNotAssigned: false},
      {key: 'unassignedItems', defaultStatus: 'Not Assigned', forceNotAssigned: true},
      {key: 'notAssignedItems', defaultStatus: 'Not Assigned', forceNotAssigned: true},
      {key: 'pendingItems', defaultStatus: 'Not Assigned', forceNotAssigned: true},
      {key: 'inStreetItems', defaultStatus: 'IN_STREET', forceNotAssigned: false},
      {key: 'items', defaultStatus: '', forceNotAssigned: false},
      {key: 'shipments', defaultStatus: '', forceNotAssigned: false},
    ];

    const seenKeys = new Set<string>();
    for (const cfg of knownConfigs) {
      if (cfg.key in rawDoc) {
        seenKeys.add(cfg.key);
        ingestBoardList(rawDoc[cfg.key], source, updatedMs, cfg.defaultStatus, cfg.forceNotAssigned);
      }
    }

    // Any other array on the board doc whose entries carry a tracking ID + status
    for (const [key, val] of Object.entries(rawDoc)) {
      if (seenKeys.has(key) || skipKeys.has(key) || !Array.isArray(val)) continue;
      const forceNotAssigned = /unassign|not.?assign|بدون|غير.?مسند/i.test(key);
      ingestBoardList(val, source, updatedMs, '', forceNotAssigned);
    }

    // Also scan nested shipment lists inside `drivers[i]` if present
    if (Array.isArray(board.drivers)) {
      for (const drv of board.drivers) {
        if (!drv || typeof drv !== 'object') continue;
        const drvName = String(drv.driverName || drv.name || '').trim();
        for (const [key, val] of Object.entries(drv)) {
          if (!Array.isArray(val)) continue;
          const forceNotAssigned = /unassign|not.?assign|بدون|غير.?مسند/i.test(key);
          ingestBoardList(val, source, updatedMs, '', forceNotAssigned, drvName);
        }
      }
    }
  };

  scanBoardDoc(fddsDoc, 'FDDS');
  scanBoardDoc(fdpsDoc, 'FDPS');

  for (const req of relayRequests) {
    const reqMs = toMillis(req.updatedAt || req.createdAt);
    const items = parseRelayResults(req);
    for (const it of items) {
      const st = (it.status || '').trim();
      const rsn = (it.statusReason || it.failReason || '').trim();
      if (!it.trackingId || (!st && !rsn)) continue;
      const cat = classifyLiveSheetCategory(st, rsn);
      // From Portal relay keep Not Assigned, Cancelled, or Unavailable
      if (cat === 'OTHER') continue;
      pushCandidate({
        trackingId: it.trackingId,
        source: 'PARROT',
        category: cat,
        itemType: it.itemType || (req.returnMode ? 'RETURN' : req.itemType || 'SHIPMENT'),
        routeCode: it.routeCode || '',
        driverName: it.driverName || '',
        customerName: it.customerName || '',
        mobilePhone: it.mobilePhone || '',
        customerAddress: it.customerAddress || '',
        status: st || rsn,
        statusReason: rsn,
        receivableAmount: it.receivableAmount ?? '',
        itemDescription: it.itemDescription || '',
        updatedMs: reqMs,
      });
    }
  }

  const orderRank: Record<UnregisteredFollowUpItem['category'], number> = {
    NOT_ASSIGNED: 0,
    CANCELLED: 1,
    UNAVAILABLE: 2,
    OTHER: 3,
  };

  return Array.from(byTid.values()).sort((a, b) => {
    if (orderRank[a.category] !== orderRank[b.category]) {
      return orderRank[a.category] - orderRank[b.category];
    }
    return b.updatedMs - a.updatedMs;
  });
}
