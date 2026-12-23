import {bearingDeg, haversineMeters, lerpCompassDeg} from './smartMonitor';
import type {MemberLocation, MemberTrailPoint} from '../types/ops';

export type SimLocation = MemberLocation & {
  unitRole: 'driver' | 'ops';
  simShipmentsCount: number;
};

export interface SimWaypoint {
  lat: number;
  lng: number;
  targetKmh: number;
  addressAr: string;
  addressEn: string;
  /** Visual pause duration in simulation seconds when arriving here. */
  stopSec?: number;
  /** Realistic simulated delivery stop length in minutes (recorded monotonically on arrival). */
  stopMinutes?: number;
}

interface SimUnitConfig {
  uid: string;
  nameAr: string;
  nameEn: string;
  email: string;
  role: 'driver' | 'ops';
  shipmentsCount: number;
  waypoints: SimWaypoint[];
  initialProgress: number; // 0..1 along subdivided road curve
  loop: boolean;
}

export interface SimUnitRuntime {
  config: SimUnitConfig;
  route: SimWaypoint[]; // high-density smooth curved road points
  segIndex: number;
  segFrac: number;
  direction: 1 | -1;
  lat: number;
  lng: number;
  bearing: number;
  speedKmh: number;
  accelMps2: number;
  lateralOffsetM: number;
  swervePhase: number;
  addressAr: string;
  addressEn: string;
  stopRemainingSec: number;
  overrideEvent: null | {
    type: 'speeding' | 'brake' | 'swerve' | 'stop' | 'long_stop';
    ttlSec: number;
    totalTtlSec: number;
  };
  lastTrailPushMs: number;
}

export interface RoadSimState {
  active: boolean;
  playing: boolean;
  multiplier: 1 | 2 | 5;
  startedAtMs: number;
  simTimeMs: number;
  units: SimUnitRuntime[];
  trails: Record<string, MemberTrailPoint[]>;
}

/**
 * High-precision North Coast coastal highway routes aligned with actual roads,
 * coastal interchanges, and peninsula bends (KM 124 Sidi Abd El-Rahman → KM 247 Almaza Bay).
 */
const RAW_ROUTE_DABAA_FOUKA: SimWaypoint[] = [
  {lat: 31.0218, lng: 28.5840, targetKmh: 78, addressAr: 'مدخل غزالة باي (كم 143)', addressEn: 'Ghazala Bay Gate (KM 143)'},
  {lat: 31.0312, lng: 28.5440, targetKmh: 86, addressAr: 'أمام دي باي - الطريق الساحلي (كم 151)', addressEn: 'D-Bay Coastal Hwy (KM 151)'},
  {lat: 31.0315, lng: 28.4978, targetKmh: 58, addressAr: 'بوابة محطة الضبعة النووية (كم 157)', addressEn: 'El-Dabaa NPP Gate (KM 157)'},
  {lat: 31.0286, lng: 28.4680, targetKmh: 74, addressAr: 'محور الضبعة الساحلي (كم 161)', addressEn: 'El-Dabaa Coastal Corridor'},
  {lat: 31.0284, lng: 28.4452, targetKmh: 48, addressAr: 'مدينة الضبعة البلد (كم 165)', addressEn: 'El-Dabaa City (KM 165)', stopSec: 18, stopMinutes: 7},
  {lat: 31.0445, lng: 28.4150, targetKmh: 88, addressAr: 'تقاطع ساوث ميد (كم 166)', addressEn: 'SouthMED Junction (KM 166)'},
  {lat: 31.0558, lng: 28.3601, targetKmh: 96, addressAr: 'أمام لافيستا باي (كم 169)', addressEn: 'La Vista Bay Hwy (KM 169)'},
  {lat: 31.0568, lng: 28.3528, targetKmh: 108, addressAr: 'طريق سيزن السريع (كم 171)', addressEn: 'Seazen Fast Lane (KM 171)'},
  {lat: 31.0512, lng: 28.3270, targetKmh: 92, addressAr: 'أمام واتر واي الضبعة (كم 173)', addressEn: 'Waterway Dabaa (KM 173)'},
  {lat: 31.0382, lng: 28.2852, targetKmh: 58, addressAr: 'كمين وتقاطع سيدي شبيب (كم 176)', addressEn: 'Sidi Shabeeb Junction (KM 176)', stopSec: 14, stopMinutes: 6},
  {lat: 31.0492, lng: 28.2620, targetKmh: 84, addressAr: 'أمام لفلز ماونتن فيو (كم 179)', addressEn: 'Lvls Mountain View Hwy (KM 179)'},
  {lat: 31.0545, lng: 28.2350, targetKmh: 94, addressAr: 'طريق سول إعمار (كم 180)', addressEn: 'Soul Emaar Hwy (KM 180)'},
  {lat: 31.0580, lng: 28.1850, targetKmh: 96, addressAr: 'أمام قطامية كوست / قرية جلال (كم 185)', addressEn: 'Katameya Coast / Jalal (KM 185)'},
  {lat: 31.0565, lng: 28.1241, targetKmh: 82, addressAr: 'تقاطع الجفيرة (كم 190)', addressEn: 'Jefaira Approach (KM 190)'},
  {lat: 31.0585, lng: 28.0493, targetKmh: 80, addressAr: 'قرية الزيتون - الساحل (كم 196)', addressEn: 'Al-Zaitoun Coastal Rd (KM 196)'},
  {lat: 31.0648, lng: 28.0276, targetKmh: 66, addressAr: 'بوابة ماونتن فيو رأس الحكمة (كم 200)', addressEn: 'Mountain View RH Gate (KM 200)'},
  {lat: 31.0685, lng: 28.0116, targetKmh: 64, addressAr: 'خليج قيصر (كم 202)', addressEn: 'Caesar Bay (KM 202)'},
  {lat: 31.0732, lng: 27.9610, targetKmh: 72, addressAr: 'محور زاوية العوامة (كم 207)', addressEn: 'Zawyet El-Awama Axis (KM 207)'},
  {lat: 31.0756, lng: 27.9167, targetKmh: 44, addressAr: 'مخرج طريق فوكة (كم 212)', addressEn: 'Fouka Highway Exit (KM 212)', stopSec: 20, stopMinutes: 8},
];

const RAW_ROUTE_RAS_EL_HEKMA: SimWaypoint[] = [
  {lat: 31.0756, lng: 27.9167, targetKmh: 46, addressAr: 'مخرج طريق فوكة (كم 212)', addressEn: 'Fouka Junction (KM 212)'},
  {lat: 31.0865, lng: 27.9045, targetKmh: 62, addressAr: 'منعطف مدخل خليج فوكة', addressEn: 'Fouka Bay Curve'},
  {lat: 31.0975, lng: 27.8965, targetKmh: 70, addressAr: 'خليج فوكة (كم 214)', addressEn: 'Fouka Bay (KM 214)'},
  {lat: 31.1120, lng: 27.8902, targetKmh: 74, addressAr: 'طريق رأس الحكمة السياحي', addressEn: 'Ras El-Hekma Scenic Rd'},
  {lat: 31.1260, lng: 27.8835, targetKmh: 68, addressAr: 'منحنى لسان رأس الحكمة الجنوبي', addressEn: 'Ras El-Hekma South Bend'},
  {lat: 31.1425, lng: 27.8758, targetKmh: 54, addressAr: 'مدخل خليج رأس الحكمة', addressEn: 'Ras El-Hekma Bay Approach'},
  {lat: 31.1585, lng: 27.8685, targetKmh: 0, addressAr: 'خليج رأس الحكمة (كم 218)', addressEn: 'Ras El-Hekma Bay (KM 218)', stopSec: 28, stopMinutes: 14},
  {lat: 31.1740, lng: 27.8628, targetKmh: 58, addressAr: 'كورنيش رأس الحكمة الوسطي', addressEn: 'Ras El-Hekma Mid Corniche'},
  {lat: 31.1905, lng: 27.8576, targetKmh: 54, addressAr: 'لسان رأس الحكمة الشمالي', addressEn: 'Ras El-Hekma North Peninsula'},
  {lat: 31.2055, lng: 27.8532, targetKmh: 44, addressAr: 'منعطف الرأس البحري', addressEn: 'Cape Headland Turn'},
  {lat: 31.2170, lng: 27.8500, targetKmh: 34, addressAr: 'رأس الحكمة - النهاية البحرية (كم 222)', addressEn: 'Ras El-Hekma Cape (KM 222)', stopSec: 18, stopMinutes: 7},
];

const RAW_ROUTE_HEKMA_ALMAZA: SimWaypoint[] = [
  {lat: 31.0756, lng: 27.9167, targetKmh: 62, addressAr: 'محور فوكة الساحلي (كم 212)', addressEn: 'Fouka Coastal Interchange (KM 212)'},
  {lat: 31.0935, lng: 27.8690, targetKmh: 76, addressAr: 'منعطف رأس الحكمة الغربي', addressEn: 'West Ras El-Hekma Curve'},
  {lat: 31.1145, lng: 27.8295, targetKmh: 84, addressAr: 'طريق الحوالة / رأس الحكمة الساحلي', addressEn: 'Ras El-Hekma West Hwy'},
  {lat: 31.1310, lng: 27.7950, targetKmh: 82, addressAr: 'تقاطع طريق رأس الحكمة الغربي', addressEn: 'Ras El-Hekma Junction'},
  {lat: 31.1480, lng: 27.7520, targetKmh: 78, addressAr: 'شرق سيدي حنيش (كم 228)', addressEn: 'East Sidi Heneish (KM 228)'},
  {lat: 31.1560, lng: 27.7200, targetKmh: 70, addressAr: 'مدخل سيدي حنيش (كم 230)', addressEn: 'Sidi Heneish Approach (KM 230)', stopSec: 16, stopMinutes: 9},
  {lat: 31.1635, lng: 27.6810, targetKmh: 76, addressAr: 'طريق سيدي حنيش الدولي', addressEn: 'Sidi Heneish Highway'},
  {lat: 31.1705, lng: 27.6421, targetKmh: 58, addressAr: 'سيدي حنيش (كم 235)', addressEn: 'Sidi Heneish (KM 235)'},
  {lat: 31.1840, lng: 27.5980, targetKmh: 66, addressAr: 'منحنى ألماظة باي الشرقي', addressEn: 'East Almaza Curve'},
  {lat: 31.1938, lng: 27.5604, targetKmh: 40, addressAr: 'ألماظة باي (كم 247)', addressEn: 'Almaza Bay (KM 247)', stopSec: 20, stopMinutes: 6},
];

const RAW_ROUTE_MARINA_SIDI_RAHMAN: SimWaypoint[] = [
  {lat: 30.9465, lng: 28.7860, targetKmh: 74, addressAr: 'بوابة بو ساندس / بو آيلاند (كم 120)', addressEn: 'Bo Sands / Bo Islands (KM 120)'},
  {lat: 30.9542, lng: 28.7735, targetKmh: 82, addressAr: 'أمام هاسيندا باي (كم 124)', addressEn: 'Hacienda Bay Hwy (KM 124)'},
  {lat: 30.9612, lng: 28.7451, targetKmh: 68, addressAr: 'تقاطع مراسي الرئيسي (كم 129)', addressEn: 'Marassi Main Gate (KM 129)', stopSec: 18, stopMinutes: 6},
  {lat: 30.9785, lng: 28.7120, targetKmh: 88, addressAr: 'طريق ستيلا هايتس (كم 133)', addressEn: 'Stella Heights Rd (KM 133)'},
  {lat: 30.9920, lng: 28.6950, targetKmh: 94, addressAr: 'أمام شماسي وأمواج (كم 135)', addressEn: 'Shamasi / Amwaj Hwy (KM 135)'},
  {lat: 30.9985, lng: 28.6619, targetKmh: 92, addressAr: 'أمام هاسيندا وايت (كم 137)', addressEn: 'Hacienda White Hwy (KM 137)'},
  {lat: 31.0105, lng: 28.6020, targetKmh: 84, addressAr: 'أمام تلال العلمين وغزالة (كم 140)', addressEn: 'Telal Alamein / Ghazala (KM 140)'},
  {lat: 31.0220, lng: 28.5845, targetKmh: 76, addressAr: 'بلاج وغزالة باي (كم 143)', addressEn: 'Plage & Ghazala Bay (KM 143)'},
  {lat: 31.0315, lng: 28.5436, targetKmh: 64, addressAr: 'مدخل دي باي (كم 151)', addressEn: 'D-Bay Entrance (KM 151)', stopSec: 16, stopMinutes: 8},
];

const RAW_ROUTE_OPS_STATION: SimWaypoint[] = [
  {lat: 31.0282, lng: 28.4362, targetKmh: 0, addressAr: 'محطة الضبعة الرئيسية (المقر)', addressEn: 'El-Dabaa Main Station (HQ)', stopSec: 99999},
  {lat: 31.0286, lng: 28.4368, targetKmh: 0, addressAr: 'محطة الضبعة الرئيسية (المقر)', addressEn: 'El-Dabaa Main Station (HQ)', stopSec: 99999},
];

/**
 * Subdivides a waypoint polyline using Catmull-Rom spline interpolation so road turns curve smoothly.
 */
function buildSmoothRoadCurve(raw: SimWaypoint[], subdivisionsPerSeg = 4): SimWaypoint[] {
  if (raw.length <= 2) return raw;
  const out: SimWaypoint[] = [];
  for (let i = 0; i < raw.length - 1; i++) {
    const p0 = raw[Math.max(0, i - 1)];
    const p1 = raw[i];
    const p2 = raw[i + 1];
    const p3 = raw[Math.min(raw.length - 1, i + 2)];

    out.push(p1);
    for (let s = 1; s < subdivisionsPerSeg; s++) {
      const t = s / subdivisionsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      // Centripetal-like Catmull-Rom blend with slight tension toward straight highway
      const catmull = (v0: number, v1: number, v2: number, v3: number) =>
        0.5 *
        (2 * v1 +
          (-v0 + v2) * t +
          (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 +
          (-v0 + 3 * v1 - 3 * v2 + v3) * t3);

      const cLat = catmull(p0.lat, p1.lat, p2.lat, p3.lat);
      const cLng = catmull(p0.lng, p1.lng, p2.lng, p3.lng);
      // 70% spline + 30% chord avoids overshoot on sharp loops while keeping silky turns
      const sLat = p1.lat + (p2.lat - p1.lat) * t;
      const sLng = p1.lng + (p2.lng - p1.lng) * t;
      const blendedLat = cLat * 0.72 + sLat * 0.28;
      const blendedLng = cLng * 0.72 + sLng * 0.28;
      const spd = Math.round(lerp(p1.targetKmh || 65, p2.targetKmh || 65, t));

      out.push({
        lat: blendedLat,
        lng: blendedLng,
        targetKmh: Math.max(24, spd),
        addressAr: t < 0.55 ? p1.addressAr : p2.addressAr,
        addressEn: t < 0.55 ? p1.addressEn : p2.addressEn,
      });
    }
  }
  out.push(raw[raw.length - 1]);
  return out;
}

const SIM_CONFIGS: SimUnitConfig[] = [
  {
    uid: 'sim-driver-1',
    nameAr: 'كريم حسن',
    nameEn: 'Kareem Hassan',
    email: 'kareem.sim@opsgrid.local',
    role: 'driver',
    shipmentsCount: 34,
    waypoints: RAW_ROUTE_DABAA_FOUKA,
    initialProgress: 0.44,
    loop: true,
  },
  {
    uid: 'sim-driver-2',
    nameAr: 'أبانوب ناشد',
    nameEn: 'Abanob Nashed',
    email: 'abanob.sim@opsgrid.local',
    role: 'driver',
    shipmentsCount: 22,
    waypoints: RAW_ROUTE_RAS_EL_HEKMA,
    initialProgress: 0.6,
    loop: true,
  },
  {
    uid: 'sim-driver-3',
    nameAr: 'فارس الإبياري',
    nameEn: 'Fares Elebiary',
    email: 'fares.sim@opsgrid.local',
    role: 'driver',
    shipmentsCount: 19,
    waypoints: RAW_ROUTE_HEKMA_ALMAZA,
    initialProgress: 0.36,
    loop: true,
  },
  {
    uid: 'sim-driver-4',
    nameAr: 'محمود عادل',
    nameEn: 'Mahmoud Adel',
    email: 'mahmoud.sim@opsgrid.local',
    role: 'driver',
    shipmentsCount: 27,
    waypoints: RAW_ROUTE_MARINA_SIDI_RAHMAN,
    initialProgress: 0.58,
    loop: true,
  },
  {
    uid: 'sim-ops-1',
    nameAr: 'إشراف العمليات (الضبعة)',
    nameEn: 'Ops Supervisor (Dabaa)',
    email: 'ops.sim@opsgrid.local',
    role: 'ops',
    shipmentsCount: 0,
    waypoints: RAW_ROUTE_OPS_STATION,
    initialProgress: 0,
    loop: true,
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function smallestTurnAngle(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

/**
 * Offsets a lat/lng point laterally (perpendicular to heading) in meters.
 */
function offsetLateralMeters(lat: number, lng: number, headingDeg: number, offsetRightM: number) {
  if (Math.abs(offsetRightM) < 0.05) return {lat, lng};
  const perpRad = ((headingDeg + 90) * Math.PI) / 180;
  const dNorthM = Math.cos(perpRad) * offsetRightM;
  const dEastM = Math.sin(perpRad) * offsetRightM;
  const dLat = dNorthM / 111_320;
  const dLng = dEastM / (111_320 * Math.max(0.4, Math.cos((lat * Math.PI) / 180)));
  return {lat: lat + dLat, lng: lng + dLng};
}

/**
 * Shifts an entire trail's timestamps backwards monotonically and appends a clean stationary stop cluster
 * so multi-minute stops (> 5 min) are immediately accurate & strictly monotonic.
 */
function appendMonotonicLongStopToTrail(
  existing: MemberTrailPoint[],
  lat: number,
  lng: number,
  bearing: number,
  stopMinutes: number,
  nowMs: number,
): MemberTrailPoint[] {
  const shiftMs = Math.max(1, stopMinutes) * 60_000;
  const shifted = existing.map((p) => ({
    ...p,
    timestampMillis: p.timestampMillis - shiftMs - 15_000,
  }));
  const startStopMs = nowMs - shiftMs;
  const midStopMs = nowMs - Math.round(shiftMs / 2);
  shifted.push(
    {
      latitude: lat,
      longitude: lng,
      timestampMillis: startStopMs,
      speedMps: 0,
      bearing,
      accuracyMeters: 5,
    },
    {
      latitude: lat + 0.00004,
      longitude: lng + 0.00003,
      timestampMillis: midStopMs,
      speedMps: 0,
      bearing,
      accuracyMeters: 5,
    },
    {
      latitude: lat,
      longitude: lng,
      timestampMillis: nowMs,
      speedMps: 0,
      bearing,
      accuracyMeters: 5,
    },
  );
  return shifted.slice(-480);
}

/**
 * Generates realistic shift history + smooth curved coastal highway routes so speeds,
 * braking, swerves, and >5m long stops appear accurately immediately on launch.
 */
export function createRoadSimulationState(nowMs: number = Date.now()): RoadSimState {
  const units: SimUnitRuntime[] = [];
  const trails: Record<string, MemberTrailPoint[]> = {};

  SIM_CONFIGS.forEach((cfg) => {
    const route = cfg.role === 'ops' ? cfg.waypoints : buildSmoothRoadCurve(cfg.waypoints, 4);
    const segCount = Math.max(1, route.length - 1);
    const scaled = cfg.initialProgress * segCount;
    const segIndex = Math.min(segCount - 1, Math.floor(scaled));
    const segFrac = scaled - segIndex;
    const a = route[segIndex];
    const b = route[Math.min(segCount, segIndex + 1)];

    const pts: MemberTrailPoint[] = [];

    if (cfg.role === 'ops') {
      // Ops anchored at El-Dabaa Main Station for 45 min (> 5m long stop!)
      pts.push(
        {
          latitude: a.lat,
          longitude: a.lng,
          timestampMillis: nowMs - 45 * 60_000,
          speedMps: 0,
          bearing: 0,
          accuracyMeters: 5,
        },
        {
          latitude: a.lat + 0.00006,
          longitude: a.lng + 0.00005,
          timestampMillis: nowMs - 20 * 60_000,
          speedMps: 0,
          bearing: 0,
          accuracyMeters: 5,
        },
        {
          latitude: a.lat,
          longitude: a.lng,
          timestampMillis: nowMs,
          speedMps: 0,
          bearing: 0,
          accuracyMeters: 5,
        },
      );
      units.push({
        config: cfg,
        route,
        segIndex: 0,
        segFrac: 0,
        direction: 1,
        lat: a.lat,
        lng: a.lng,
        bearing: 0,
        speedKmh: 0,
        accelMps2: 0,
        lateralOffsetM: 0,
        swervePhase: 0,
        addressAr: a.addressAr,
        addressEn: a.addressEn,
        stopRemainingSec: 99999,
        overrideEvent: null,
        lastTrailPushMs: nowMs,
      });
      trails[cfg.uid] = pts;
      return;
    }

    // Build chronological road history along the dense curved route up to segIndex
    const isDriver2Stop = cfg.uid === 'sim-driver-2';
    const stopIdxForD2 = route.findIndex((wp) => wp.stopMinutes && wp.stopMinutes >= 10);
    const activeStartIdx = isDriver2Stop && stopIdxForD2 > 0 ? stopIdxForD2 : segIndex;

    let cursorMs = nowMs - (isDriver2Stop ? 48 * 60_000 : 38 * 60_000);
    const totalIndices = Math.max(2, activeStartIdx);
    const stepMs = (isDriver2Stop ? 32 * 60_000 : 36 * 60_000) / totalIndices;

    for (let i = 0; i <= activeStartIdx && i < route.length - 1; i++) {
      const w = route[i];
      const nextW = route[i + 1];
      const brg = bearingDeg(w.lat, w.lng, nextW.lat, nextW.lng);
      const spdKmh = w.targetKmh > 0 ? w.targetKmh : 45;

      pts.push({
        latitude: w.lat,
        longitude: w.lng,
        timestampMillis: Math.round(cursorMs),
        speedMps: spdKmh / 3.6,
        bearing: brg,
        accuracyMeters: 5,
      });

      // If this historical waypoint has a >5m delivery stop, seed it accurately!
      if (w.stopMinutes && w.stopMinutes > 5 && i < activeStartIdx) {
        const stopDurMs = w.stopMinutes * 60_000;
        pts.push({
          latitude: w.lat + 0.00004,
          longitude: w.lng + 0.00004,
          timestampMillis: Math.round(cursorMs + 35_000),
          speedMps: 0,
          bearing: brg,
          accuracyMeters: 5,
        });
        pts.push({
          latitude: w.lat + 0.00007,
          longitude: w.lng + 0.00005,
          timestampMillis: Math.round(cursorMs + 35_000 + stopDurMs),
          speedMps: 0.1,
          bearing: brg,
          accuracyMeters: 5,
        });
        cursorMs += stopDurMs + 40_000;
      }

      // Realistic harsh braking event in Driver 1's past corridor
      if (cfg.uid === 'sim-driver-1' && i === Math.floor(activeStartIdx * 0.65)) {
        const tB = Math.round(cursorMs + 5000);
        pts.push(
          {
            latitude: lerp(w.lat, nextW.lat, 0.35),
            longitude: lerp(w.lng, nextW.lng, 0.35),
            timestampMillis: tB,
            speedMps: 94 / 3.6,
            bearing: brg,
            accuracyMeters: 6,
          },
          {
            latitude: lerp(w.lat, nextW.lat, 0.58),
            longitude: lerp(w.lng, nextW.lng, 0.58),
            timestampMillis: tB + 3200,
            speedMps: 38 / 3.6, // -56 km/h in 3.2s => ~4.86 m/s² harsh brake
            bearing: brg,
            accuracyMeters: 6,
          },
        );
      }

      // Realistic road swerve / lane dodge in Driver 4's corridor
      if (cfg.uid === 'sim-driver-4' && i === Math.floor(activeStartIdx * 0.55)) {
        const tS = Math.round(cursorMs + 4000);
        const midLat = lerp(w.lat, nextW.lat, 0.45);
        const midLng = lerp(w.lng, nextW.lng, 0.45);
        const dodged = offsetLateralMeters(midLat, midLng, brg, 26);
        pts.push({
          latitude: dodged.lat,
          longitude: dodged.lng,
          timestampMillis: tS,
          speedMps: 84 / 3.6,
          bearing: (brg + 38) % 360,
          accuracyMeters: 6,
        });
      }

      cursorMs += stepMs;
    }

    // Clamp historical points monotonically before nowMs
    const lastHistTs = pts.length > 0 ? pts[pts.length - 1].timestampMillis : nowMs - 60_000;
    if (lastHistTs >= nowMs - 15 * 60_000) {
      const shiftBack = lastHistTs - (nowMs - (isDriver2Stop ? 14.5 : 1) * 60_000);
      if (shiftBack > 0) {
        pts.forEach((p) => {
          p.timestampMillis -= shiftBack;
        });
      }
    }

    if (isDriver2Stop) {
      const wp = route[activeStartIdx];
      const brg = bearingDeg(
        route[Math.max(0, activeStartIdx - 1)].lat,
        route[Math.max(0, activeStartIdx - 1)].lng,
        wp.lat,
        wp.lng,
      );
      pts.push(
        {
          latitude: wp.lat,
          longitude: wp.lng,
          timestampMillis: nowMs - 14 * 60_000,
          speedMps: 0,
          bearing: brg,
          accuracyMeters: 5,
        },
        {
          latitude: wp.lat + 0.00005,
          longitude: wp.lng + 0.00003,
          timestampMillis: nowMs,
          speedMps: 0,
          bearing: brg,
          accuracyMeters: 5,
        },
      );

      units.push({
        config: cfg,
        route,
        segIndex: activeStartIdx,
        segFrac: 0,
        direction: 1,
        lat: wp.lat,
        lng: wp.lng,
        bearing: brg,
        speedKmh: 0,
        accelMps2: 0,
        lateralOffsetM: 0,
        swervePhase: 0,
        addressAr: wp.addressAr,
        addressEn: wp.addressEn,
        stopRemainingSec: 90,
        overrideEvent: null,
        lastTrailPushMs: nowMs,
      });
    } else {
      const curLat = lerp(a.lat, b.lat, segFrac);
      const curLng = lerp(a.lng, b.lng, segFrac);
      const curBrg = bearingDeg(a.lat, a.lng, b.lat, b.lng);
      const curSpd = Math.max(35, Math.round(lerp(a.targetKmh || 65, b.targetKmh || 65, segFrac)));

      pts.push({
        latitude: curLat,
        longitude: curLng,
        timestampMillis: nowMs,
        speedMps: curSpd / 3.6,
        bearing: curBrg,
        accuracyMeters: 5,
      });

      units.push({
        config: cfg,
        route,
        segIndex,
        segFrac,
        direction: 1,
        lat: curLat,
        lng: curLng,
        bearing: curBrg,
        speedKmh: curSpd,
        accelMps2: 0,
        lateralOffsetM: 0,
        swervePhase: 0,
        addressAr: a.addressAr,
        addressEn: a.addressEn,
        stopRemainingSec: 0,
        overrideEvent: null,
        lastTrailPushMs: nowMs,
      });
    }

    trails[cfg.uid] = pts;
  });

  return {
    active: true,
    playing: true,
    multiplier: 2,
    startedAtMs: nowMs,
    simTimeMs: nowMs,
    units,
    trails,
  };
}

/**
 * Advances simulated vehicles with realistic road physics:
 * - Smooth acceleration/braking integration (m/s²)
 * - Automatic cornering speed reduction before curved turns
 * - Smooth braking into scheduled delivery stops (>5m tracking)
 * - Smooth S-curve lateral lane swerve kinematics
 */
export function tickRoadSimulation(
  state: RoadSimState,
  dtSec: number,
  nowMs?: number,
): RoadSimState {
  if (!state.active || !state.playing) return state;
  const clampedDt = Math.min(1.2, Math.max(0.02, dtSec));
  const effDt = clampedDt * state.multiplier;
  const simNowMs =
    typeof nowMs === 'number' && state.multiplier === 1
      ? Math.max(state.simTimeMs + Math.round(clampedDt * 1000), nowMs)
      : state.simTimeMs + Math.round(effDt * 1000);

  const nextTrails = {...state.trails};
  let trailsChanged = false;

  const nextUnits = state.units.map((unit) => {
    const u: SimUnitRuntime = {
      ...unit,
      overrideEvent: unit.overrideEvent ? {...unit.overrideEvent} : null,
    };

    if (u.config.role === 'ops') {
      // Periodically keep Ops heartbeat alive at El-Dabaa Station
      if (simNowMs - u.lastTrailPushMs >= 15_000) {
        const arr = [...(nextTrails[u.config.uid] || [])];
        arr.push({
          latitude: u.lat,
          longitude: u.lng,
          timestampMillis: simNowMs,
          speedMps: 0,
          bearing: 0,
          accuracyMeters: 5,
        });
        nextTrails[u.config.uid] = arr.slice(-480);
        u.lastTrailPushMs = simNowMs;
        trailsChanged = true;
      }
      return u;
    }

    // Active stop countdown
    if (u.stopRemainingSec > 0 && u.overrideEvent?.type !== 'speeding') {
      u.stopRemainingSec = Math.max(0, u.stopRemainingSec - effDt);
      u.speedKmh = 0;
      u.accelMps2 = 0;
      u.lateralOffsetM = 0;
      if (simNowMs - u.lastTrailPushMs >= 5000) {
        const arr = [...(nextTrails[u.config.uid] || [])];
        arr.push({
          latitude: u.lat,
          longitude: u.lng,
          timestampMillis: simNowMs,
          speedMps: 0,
          bearing: u.bearing,
          accuracyMeters: 5,
        });
        nextTrails[u.config.uid] = arr.slice(-480);
        u.lastTrailPushMs = simNowMs;
        trailsChanged = true;
      }
      return u;
    }

    const r = u.route;
    const nextIdx = clamp(u.segIndex + u.direction, 0, r.length - 1);
    const a = r[u.segIndex];
    const b = r[nextIdx];
    const segLenM = Math.max(40, haversineMeters(a.lat, a.lng, b.lat, b.lng));
    const segBrg = bearingDeg(a.lat, a.lng, b.lat, b.lng);

    // Look ahead to upcoming corner angle so vehicle slows smoothly before tight turns
    const afterNextIdx = clamp(nextIdx + u.direction, 0, r.length - 1);
    let cornerCapKmh = 125;
    if (afterNextIdx !== nextIdx) {
      const nextSegBrg = bearingDeg(b.lat, b.lng, r[afterNextIdx].lat, r[afterNextIdx].lng);
      const turnDeg = smallestTurnAngle(segBrg, nextSegBrg);
      if (turnDeg >= 10 && u.segFrac >= 0.45) {
        cornerCapKmh = Math.max(34, Math.round(108 - turnDeg * 1.25));
      }
    }

    // Approach deceleration if next waypoint has a scheduled delivery stop
    let approachCapKmh = 125;
    if (b.stopSec && b.stopSec > 0 && u.segFrac >= 0.5) {
      const remFrac = 1 - u.segFrac;
      approachCapKmh = Math.max(12, Math.round(remFrac * 110));
    }

    // Desired speed from road profile + subtle natural traffic undulation
    const roadNominalKmh = lerp(a.targetKmh || 65, b.targetKmh || 65, u.segFrac);
    const naturalWave = Math.sin(simNowMs / 4800 + u.config.uid.length * 1.9) * 4;
    let targetKmh = Math.min(cornerCapKmh, approachCapKmh, Math.max(22, roadNominalKmh + naturalWave));

    // Handle active event overrides with realistic kinematics
    let swerveHeadingOffset = 0;
    let maxAccelRate = 1.9; // m/s²
    let maxBrakeRate = 2.5; // m/s²

    if (u.overrideEvent) {
      u.overrideEvent.ttlSec -= effDt;
      if (u.overrideEvent.type === 'speeding') {
        targetKmh = 114;
        maxAccelRate = 3.2;
      } else if (u.overrideEvent.type === 'brake') {
        targetKmh = 12;
        maxBrakeRate = 5.1;
      } else if (u.overrideEvent.type === 'swerve') {
        targetKmh = Math.max(66, u.speedKmh);
        const progress = 1 - Math.max(0, u.overrideEvent.ttlSec) / u.overrideEvent.totalTtlSec;
        u.swervePhase = progress;
        // Smooth S-curve lateral displacement (±22m across highway lane) & steering yaw
        u.lateralOffsetM = Math.sin(progress * Math.PI * 2) * 22;
        swerveHeadingOffset = Math.cos(progress * Math.PI * 2) * 34;
      } else if (u.overrideEvent.type === 'stop' || u.overrideEvent.type === 'long_stop') {
        targetKmh = 0;
        u.stopRemainingSec = Math.max(u.stopRemainingSec, 40);
      }

      if (u.overrideEvent.ttlSec <= 0) {
        u.overrideEvent = null;
        u.lateralOffsetM = 0;
        u.swervePhase = 0;
      }
    } else {
      u.lateralOffsetM *= Math.max(0, 1 - effDt * 2.5);
    }

    // Smooth acceleration/deceleration integration
    const curMps = u.speedKmh / 3.6;
    const tgtMps = targetKmh / 3.6;
    const dv = tgtMps - curMps;
    let nextMps = curMps;
    if (dv > 0) {
      const step = Math.min(dv, maxAccelRate * effDt);
      nextMps = curMps + step;
      u.accelMps2 = Number((step / Math.max(0.05, effDt)).toFixed(2));
    } else if (dv < 0) {
      const step = Math.min(-dv, maxBrakeRate * effDt);
      nextMps = Math.max(0, curMps - step);
      u.accelMps2 = Number((-step / Math.max(0.05, effDt)).toFixed(2));
    } else {
      u.accelMps2 = 0;
    }
    u.speedKmh = Math.round(nextMps * 3.6);

    // Advance smoothly along highway geometry (observability scale 3.8x)
    const visualMetersPerSec = Math.max(1.5, nextMps) * 3.8;
    const dFrac = (visualMetersPerSec * effDt) / segLenM;
    u.segFrac += dFrac;

    if (u.segFrac >= 1) {
      u.segFrac = u.segFrac - 1;
      u.segIndex = nextIdx;
      const arrived = r[u.segIndex];
      u.addressAr = arrived.addressAr;
      u.addressEn = arrived.addressEn;

      if (arrived.stopSec && arrived.stopSec > 0 && u.overrideEvent?.type !== 'speeding') {
        u.segFrac = 0;
        u.stopRemainingSec = arrived.stopSec;
        u.speedKmh = 0;
        u.accelMps2 = -2.4;
        u.lat = arrived.lat;
        u.lng = arrived.lng;

        // If this delivery hub includes a multi-minute scheduled stop (>5m), record it monotonically!
        if (arrived.stopMinutes && arrived.stopMinutes > 0) {
          nextTrails[u.config.uid] = appendMonotonicLongStopToTrail(
            nextTrails[u.config.uid] || [],
            arrived.lat,
            arrived.lng,
            u.bearing,
            arrived.stopMinutes,
            simNowMs,
          );
          u.lastTrailPushMs = simNowMs;
          trailsChanged = true;
        }
      }

      if (u.segIndex >= r.length - 1) {
        u.direction = -1;
        u.segFrac = 0;
      } else if (u.segIndex <= 0) {
        u.direction = 1;
        u.segFrac = 0;
      }
    }

    const curNextIdx = clamp(u.segIndex + u.direction, 0, r.length - 1);
    const pA = r[u.segIndex];
    const pB = r[curNextIdx];
    const roadBrg = bearingDeg(pA.lat, pA.lng, pB.lat, pB.lng);
    const baseLat = lerp(pA.lat, pB.lat, clamp(u.segFrac, 0, 1));
    const baseLng = lerp(pA.lng, pB.lng, clamp(u.segFrac, 0, 1));
    const pos = offsetLateralMeters(baseLat, baseLng, roadBrg, u.lateralOffsetM);

    u.lat = pos.lat;
    u.lng = pos.lng;
    const desiredHeading = (roadBrg + swerveHeadingOffset + 360) % 360;
    u.bearing = lerpCompassDeg(u.bearing, desiredHeading, Math.min(1, effDt * 4.2));
    u.addressAr = u.segFrac < 0.55 ? pA.addressAr : pB.addressAr;
    u.addressEn = u.segFrac < 0.55 ? pA.addressEn : pB.addressEn;

    // Record high-resolution trail points during curves/maneuvers, ~2.2s normally
    const pushInterval =
      u.overrideEvent?.type === 'swerve' || u.overrideEvent?.type === 'brake' ? 1100 : 2200;
    if (simNowMs - u.lastTrailPushMs >= pushInterval) {
      const arr = [...(nextTrails[u.config.uid] || [])];
      arr.push({
        latitude: u.lat,
        longitude: u.lng,
        timestampMillis: simNowMs,
        speedMps: nextMps,
        bearing: u.bearing,
        accuracyMeters: 5,
      });
      nextTrails[u.config.uid] = arr.slice(-480);
      u.lastTrailPushMs = simNowMs;
      trailsChanged = true;
    }

    return u;
  });

  return {
    ...state,
    simTimeMs: simNowMs,
    units: nextUnits,
    trails: trailsChanged ? nextTrails : state.trails,
  };
}

/**
 * Triggers realistic live driving maneuvers & stops on a simulated unit:
 * - `speeding`: rapid acceleration to 114 km/h
 * - `brake`: hard deceleration (-4.9 m/s²)
 * - `swerve`: smooth lateral lane dodge producing measurable Lateral G
 * - `stop`: immediate brief stop
 * - `long_stop`: active 7-minute (>5m) stop at current location so long-stop callouts appear immediately
 */
export function triggerSimEvent(
  state: RoadSimState,
  targetUid: string,
  eventType: 'speeding' | 'brake' | 'swerve' | 'stop' | 'long_stop',
  nowMs?: number,
): RoadSimState {
  const simNowMs = Math.max(state.simTimeMs + 500, nowMs ?? state.simTimeMs + 1000);
  const nextTrails = {...state.trails};

  const nextUnits = state.units.map((u) => {
    if (u.config.uid !== targetUid || u.config.role === 'ops') return u;
    const arr = [...(nextTrails[u.config.uid] || [])];

    if (eventType === 'speeding') {
      const newSpd = 114;
      arr.push({
        latitude: u.lat,
        longitude: u.lng,
        timestampMillis: simNowMs,
        speedMps: newSpd / 3.6,
        bearing: u.bearing,
        accuracyMeters: 5,
      });
      nextTrails[u.config.uid] = arr.slice(-480);
      return {
        ...u,
        stopRemainingSec: 0,
        speedKmh: newSpd,
        accelMps2: 2.9,
        overrideEvent: {type: 'speeding' as const, ttlSec: 14, totalTtlSec: 14},
        lastTrailPushMs: simNowMs,
      };
    }

    if (eventType === 'brake') {
      const startSpd = Math.max(78, u.speedKmh);
      const endSpd = 14;
      const lastTs = arr.length > 0 ? arr[arr.length - 1].timestampMillis : simNowMs - 4000;
      const tPre = Math.max(lastTs + 500, simNowMs - 2200);
      arr.push(
        {
          latitude: u.lat,
          longitude: u.lng,
          timestampMillis: tPre,
          speedMps: startSpd / 3.6,
          bearing: u.bearing,
          accuracyMeters: 5,
        },
        {
          latitude: u.lat + 0.00014,
          longitude: u.lng - 0.00014,
          timestampMillis: Math.max(tPre + 1800, simNowMs),
          speedMps: endSpd / 3.6,
          bearing: u.bearing,
          accuracyMeters: 5,
        },
      );
      nextTrails[u.config.uid] = arr.slice(-480);
      return {
        ...u,
        stopRemainingSec: 0,
        speedKmh: endSpd,
        accelMps2: -4.8,
        overrideEvent: {type: 'brake' as const, ttlSec: 7, totalTtlSec: 7},
        lastTrailPushMs: simNowMs,
      };
    }

    if (eventType === 'swerve') {
      const spd = Math.max(74, u.speedKmh);
      const dodged = offsetLateralMeters(u.lat, u.lng, u.bearing, 20);
      const lastTs = arr.length > 0 ? arr[arr.length - 1].timestampMillis : simNowMs - 3000;
      const tPre = Math.max(lastTs + 400, simNowMs - 1400);
      arr.push(
        {
          latitude: u.lat,
          longitude: u.lng,
          timestampMillis: tPre,
          speedMps: spd / 3.6,
          bearing: u.bearing,
          accuracyMeters: 5,
        },
        {
          latitude: dodged.lat,
          longitude: dodged.lng,
          timestampMillis: Math.max(tPre + 1200, simNowMs),
          speedMps: spd / 3.6,
          bearing: (u.bearing + 42) % 360,
          accuracyMeters: 5,
        },
      );
      nextTrails[u.config.uid] = arr.slice(-480);
      return {
        ...u,
        stopRemainingSec: 0,
        speedKmh: spd,
        lateralOffsetM: 20,
        swervePhase: 0.15,
        bearing: (u.bearing + 36) % 360,
        overrideEvent: {type: 'swerve' as const, ttlSec: 7, totalTtlSec: 7},
        lastTrailPushMs: simNowMs,
      };
    }

    if (eventType === 'long_stop') {
      nextTrails[u.config.uid] = appendMonotonicLongStopToTrail(
        arr,
        u.lat,
        u.lng,
        u.bearing,
        7,
        simNowMs,
      );
      return {
        ...u,
        speedKmh: 0,
        accelMps2: 0,
        stopRemainingSec: 45,
        overrideEvent: {type: 'long_stop' as const, ttlSec: 45, totalTtlSec: 45},
        lastTrailPushMs: simNowMs,
      };
    }

    // 'stop' (brief 2-min delivery stop)
    nextTrails[u.config.uid] = appendMonotonicLongStopToTrail(
      arr,
      u.lat,
      u.lng,
      u.bearing,
      2,
      simNowMs,
    );
    return {
      ...u,
      speedKmh: 0,
      accelMps2: 0,
      stopRemainingSec: 22,
      overrideEvent: {type: 'stop' as const, ttlSec: 22, totalTtlSec: 22},
      lastTrailPushMs: simNowMs,
    };
  });

  return {
    ...state,
    simTimeMs: simNowMs,
    units: nextUnits,
    trails: nextTrails,
  };
}

export function simStateToLocations(state: RoadSimState, isAr: boolean): SimLocation[] {
  return state.units.map((u) => ({
    uid: u.config.uid,
    userId: u.config.uid,
    displayName: isAr ? u.config.nameAr : u.config.nameEn,
    email: u.config.email,
    latitude: u.lat,
    longitude: u.lng,
    accuracyMeters: 5,
    speedMps: u.speedKmh / 3.6,
    bearing: u.bearing,
    provider: 'sim',
    trackingEnabled: true,
    addressLabel: isAr ? u.addressAr : u.addressEn,
    updatedAt: state.simTimeMs,
    unitRole: u.config.role,
    simShipmentsCount: u.config.shipmentsCount,
  }));
}
