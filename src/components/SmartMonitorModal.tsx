import React, {useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart2,
  Box,
  Building2,
  CarFront,
  Check,
  Clock,
  Coffee,
  Columns2,
  Compass,
  Crosshair,
  Download,
  Flame,
  Fuel,
  Gauge,
  History,
  Hospital,
  Info,
  Landmark,
  Layers,
  Loader2,
  MapPin,
  Minus,
  Moon,
  Navigation,
  Palmtree,
  Pause,
  Pencil,
  Play,
  Plus,
  Radar,
  Radio,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Route,
  Save,
  Search,
  Settings,
  Share2,
  ShoppingBag,
  Square,
  Sun,
  Table2,
  Trash2,
  Trophy,
  Truck,
  Undo2,
  User,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  CORRECTED_COASTLINE_PATH,
  NORTH_COAST_PLACES,
  SECTOR_BY_ID,
  SECTOR_COLOR_BY_ID,
  buildCorridorCalibrationPoints,
  formatPlaceFullName,
  placesForMapViewport,
  type NorthCoastPlace,
} from '../data/northCoastGeo';
import {
  OFFLINE_MAP_LABELS,
  resolveNearestOfflineDistrict,
  type OfflineMapLabel,
} from '../data/offlineEgyptMapGeo';
import {db} from '../lib/firebase';
import type {Lang} from '../lib/i18n';
import {
  createRoadSimulationState,
  simStateToLocations,
  tickRoadSimulation,
  triggerSimEvent,
  type RoadSimState,
  type SimLocation,
} from '../lib/roadSimulator';
import {
  GEOFENCE_CONSTANTS,
  PLAYBACK_SEGMENTS_PER_SEC,
  TRAIL_CONSTANTS,
  analyzeTrailEvents,
  buildMemberWorkSnapshotsMap,
  clearUnitDailyTrail,
  compassHeadingLabels,
  computeCurrentStopMinutes,
  computeTrailDistanceKm,
  computeUnitKinematics,
  detectStopSessions,
  estimateNearestSectorEta,
  evaluateViolationsAndScore,
  exportFleetCsv,
  formatClockTime,
  formatDistanceMeters,
  formatDurationMinutes,
  formatShiftReport,
  forwardBearingDeg,
  getGpsSignalHealth,
  getStationCenter,
  haversineMeters,
  interpolatePlaybackPose,
  isInsideStationZone,
  isLiveNow,
  isRecent,
  loadDailyTrails,
  loadUnitAvatarOverrides,
  playAlertChime,
  resolvePlaceLabel,
  resolveUnitAvatarType,
  resolveUnitRole,
  saveDailyTrails,
  saveUnitAvatarOverrides,
  searchAllOfflineAddresses,
  shouldAppendTrailPoint,
  speedBandColor,
  teamTrackColor,
  type FleetUnit,
  type MemberWorkSnapshot,
  type MonitorEvent,
  type MonitorMapStyle,
  type OfflineSearchAddressItem,
  type SmartMonitorSettings,
  type StopSession,
  type UnitAvatarType,
} from '../lib/smartMonitor';
import {
  apply3DAtmosphereAndBuildings,
  buildOfflineStyle,
  buildRealisticUnitSvg,
  circleToGeoJsonPolygon,
  ensureMapLibreWorkerConfigured,
  getFastMapOptions,
  resolveMapStyle,
  transformMonitorStyle,
  VECTOR_POI_LAYER_IDS,
  type GeoJsonFeature,
  type GeoJsonFeatureCollection,
} from '../lib/map3d';
import {
  downloadRegionTilesOffline,
  type OfflineDownloadProgress,
  type TileSourceKind,
} from '../lib/offlineTileManager';
import {
  POI_CATEGORY_META,
  type NorthCoastPoi,
  type PoiCategory,
} from '../data/northCoastPois';
import {
  buildGoogleMapsLinks,
  extractVectorFeaturePoi,
  formatRawPoiKind,
  searchPoisList,
  type PoiFilterCategory,
} from '../lib/poiClassifier';
import {
  NC_POI_DOT_LAYER_ID,
  NC_POI_LAYER_ID,
  applyPoiCategoryFilter,
  buildRichPoiPopupHtml,
  fetchAndMergeViewportPois,
  getAllMergedPois,
  getPoiCategoryCountsInBounds,
  isPoiScanning,
  searchLivePlaces,
  subscribePoiUpdates,
  syncNorthCoastPoiLayer,
  upsertSinglePoi,
  type LiveSearchPlace,
} from '../lib/poiPins';
import {toMillis} from '../lib/utils';
import type {
  ActivityLog,
  MemberLocation,
  MemberTrailPoint,
  Shipment,
  StationZone,
  TeamMember,
  TeamTask,
  ZoneVertex,
} from '../types/ops';
import {
  DriverFullActivityDossierDialog,
  NorthCoastDirectoryDialog,
  SmartMonitorLeaderboardDialog,
  SmartMonitorSettingsDialog,
  SpeedProfileSparkline,
} from './SmartMonitorDialogs';
import {SmartMonitorDetailsView} from './SmartMonitorDetailsView';

type MonitorTab = 'LIVE_MAP' | 'FLEET' | 'DETAILS' | 'RADAR' | 'ANALYTICS';
type RoleFilter = 'ALL' | 'DRIVERS' | 'OPERATIONS';
type StatusFilter = 'ALL' | 'MOVING' | 'STOPPED' | 'ALERTS' | 'OUT_OF_STATION' | 'OFFLINE';
type SortMode = 'DEFAULT' | 'MOST_ALERTS' | 'HIGHEST_SPEED' | 'LONGEST_DISTANCE';

interface SmartMonitorModalProps {
  lang: Lang;
  actorUid: string;
  actorName: string;
  actorEmail?: string;
  isAdmin?: boolean;
  allowedTargetUids?: string[] | null;
  allowedTargetNames?: Record<string, string> | null;
  shipments?: Shipment[];
  settings: SmartMonitorSettings;
  onChangeSettings: (next: SmartMonitorSettings) => void;
  onClose: () => void;
  initialFocusDriver?: string | null;
  onClearInitialFocus?: () => void;
}

function setGeoJsonData(
  map: maplibregl.Map,
  sourceId: string,
  data: GeoJsonFeatureCollection,
): void {
  const existing = map.getSource(sourceId) as maplibregl.GeoJSONSource | undefined;
  if (existing) {
    existing.setData(data as unknown as Parameters<maplibregl.GeoJSONSource['setData']>[0]);
  } else {
    map.addSource(sourceId, {
      type: 'geojson',
      data: data as unknown as Parameters<maplibregl.GeoJSONSource['setData']>[0],
    });
  }
}

function emptyFeatureCollection(): GeoJsonFeatureCollection {
  return {type: 'FeatureCollection', features: []};
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getAvatarLabel(type: UnitAvatarType, isAr: boolean): string {
  if (type === 'suzuki') return isAr ? 'سوزوكي' : 'Van';
  if (type === 'truck') return isAr ? 'نقل' : 'Truck';
  return isAr ? 'بني آدم' : 'Person';
}

function AvatarIcon({type, className = 'w-3.5 h-3.5'}: {type: UnitAvatarType; className?: string}) {
  if (type === 'suzuki') return <CarFront className={className} />;
  if (type === 'truck') return <Truck className={className} />;
  return <User className={className} />;
}

function buildUnitAvatarSvg(
  type: UnitAvatarType,
  statusColor: string,
  selected: boolean,
  options?: {moving?: boolean; braking?: boolean},
): string {
  return buildRealisticUnitSvg(type, statusColor, selected, options);
}

function parseMobileLocation(
  id: string,
  raw: Record<string, unknown>,
): (MemberLocation & {unitRole?: string; role?: string; isDriver?: boolean}) | null {
  const lat = Number(raw.latitude ?? raw.lat);
  const lng = Number(raw.longitude ?? raw.lng ?? raw.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;

  let speedMps = Number(raw.speedMps);
  if (!Number.isFinite(speedMps)) {
    const legacySpeed = Number(raw.speed ?? raw.speedKmh);
    speedMps = Number.isFinite(legacySpeed)
      ? legacySpeed > 45
        ? legacySpeed / 3.6
        : Math.max(0, legacySpeed)
      : 0;
  }

  return {
    uid: id,
    userId: String(raw.userId || id),
    displayName: String(raw.displayName || raw.name || raw.email || id),
    email: typeof raw.email === 'string' ? raw.email : '',
    latitude: lat,
    longitude: lng,
    accuracyMeters: Number.isFinite(Number(raw.accuracyMeters ?? raw.accuracy))
      ? Number(raw.accuracyMeters ?? raw.accuracy)
      : 0,
    speedMps: Math.max(0, speedMps),
    bearing: Number.isFinite(Number(raw.bearing ?? raw.heading))
      ? Number(raw.bearing ?? raw.heading)
      : 0,
    provider: String(raw.provider || 'fused'),
    trackingEnabled: raw.trackingEnabled !== false,
    addressLabel: typeof raw.addressLabel === 'string' ? raw.addressLabel : undefined,
    updatedAt: (raw.updatedAt || raw.timestamp || null) as MemberLocation['updatedAt'],
    unitRole: typeof raw.unitRole === 'string' ? raw.unitRole : undefined,
    role: typeof raw.role === 'string' ? raw.role : undefined,
    isDriver: raw.isDriver === true,
  };
}

export const SmartMonitorModal: React.FC<SmartMonitorModalProps> = ({
  lang,
  actorUid,
  actorName,
  actorEmail,
  isAdmin = false,
  allowedTargetUids = null,
  allowedTargetNames = null,
  shipments = [],
  settings,
  onChangeSettings,
  onClose,
  initialFocusDriver = null,
  onClearInitialFocus,
}) => {
  const isAr = lang === 'ar';
  const normalizedTargetUidsKey = useMemo(
    () =>
      Array.isArray(allowedTargetUids)
        ? Array.from(new Set(allowedTargetUids.filter(Boolean))).sort().join(',')
        : '',
    [allowedTargetUids],
  );
  const targetUidSet = useMemo(() => {
    if (isAdmin) return null;
    const set = new Set<string>();
    if (normalizedTargetUidsKey) {
      normalizedTargetUidsKey.split(',').forEach((uid) => {
        if (uid) set.add(uid);
      });
    }
    if (actorUid) set.add(actorUid);
    return set;
  }, [isAdmin, normalizedTargetUidsKey, actorUid]);
  const [activeTab, setActiveTab] = useState<MonitorTab>('LIVE_MAP');

  // Exact mobile filters & sort
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('DEFAULT');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // 4 Modals
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [profileUid, setProfileUid] = useState<string | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [viewportTick, setViewportTick] = useState(0);
  const [poiCategoryFilter, setPoiCategoryFilter] = useState<PoiFilterCategory>('ALL');
  const [showTrafficPois, setShowTrafficPois] = useState(false);
  const [poiTick, setPoiTick] = useState(0);
  const [poiScanning, setPoiScanning] = useState(false);
  const [liveSearchResults, setLiveSearchResults] = useState<LiveSearchPlace[]>([]);
  const [liveSearchLoading, setLiveSearchLoading] = useState(false);
  const [avatarOverrides, setAvatarOverrides] = useState<Record<string, UnitAvatarType>>(() =>
    loadUnitAvatarOverrides(),
  );

  const handleSetUnitAvatar = (uid: string, type: UnitAvatarType) => {
    setAvatarOverrides((prev) => {
      const next = {...prev, [uid]: type};
      saveUnitAvatarOverrides(next);
      return next;
    });
    showToast(
      isAr
        ? `تم تحويل الشكل إلى: ${getAvatarLabel(type, true)}`
        : `Avatar set to ${getAvatarLabel(type, false)}`,
    );
  };

  // Search toggle in Header HUD
  const [headerSearchOpen, setHeaderSearchOpen] = useState(false);

  // Split-screen right side panel tab
  const [splitTab, setSplitTab] = useState<'FLEET' | 'RADAR'>('FLEET');

  // UI feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [syncConnected, setSyncConnected] = useState(true);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Firestore live state
  const [rawLocations, setRawLocations] = useState<
    Array<MemberLocation & {unitRole?: string; role?: string; isDriver?: boolean}>
  >([]);
  const [membersByUid, setMembersByUid] = useState<Record<string, TeamMember>>({});
  const [tasksList, setTasksList] = useState<TeamTask[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [primaryZone, setPrimaryZone] = useState<StationZone | null>(() => {
    try {
      const cached = localStorage.getItem(GEOFENCE_CONSTANTS.CACHE_KEY);
      if (!cached) return null;
      return JSON.parse(cached) as StationZone;
    } catch {
      return null;
    }
  });
  const [dailyTrails, setDailyTrails] = useState<Record<string, MemberTrailPoint[]>>(() =>
    loadDailyTrails(),
  );
  const lastTrailSaveRef = useRef<number>(0);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Client-side Road Monitor Simulator (NEVER writes to Firestore)
  const [simState, setSimState] = useState<RoadSimState | null>(null);

  // Live Map state & polygon editor (stationZones/primary, 3..40 vertices)
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [showUnitCard, setShowUnitCard] = useState(false);
  const [followSelected, setFollowSelected] = useState(false);
  const [sharingGps, setSharingGps] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const [editingZone, setEditingZone] = useState(false);
  const [zoneNameDraft, setZoneNameDraft] = useState('Primary Station Zone');
  const [zoneVerticesDraft, setZoneVerticesDraft] = useState<ZoneVertex[]>([]);
  const [savingZone, setSavingZone] = useState(false);

  // Search
  const [fleetSearch, setFleetSearch] = useState('');
  const deferredFleetSearch = useDeferredValue(fleetSearch);

  // Radar filter & audio alert deduplication
  const [radarFilter, setRadarFilter] = useState<'all' | MonitorEvent['type']>('all');
  const seenCriticalIdsRef = useRef<Set<string>>(new Set());

  // 60fps Playback inside 360° Dossier
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replayProgress, setReplayProgress] = useState(0);
  const [replaySpeed, setReplaySpeed] = useState<1 | 2 | 5 | 10>(2);
  const [calibrationBaseTime] = useState<number>(() => Date.now() - 18 * 45_000);

  // Direct On-Map 60fps Route Playback (LIVE_MAP)
  const [mapReplayUid, setMapReplayUid] = useState<string | null>(null);
  const [mapReplayPlaying, setMapReplayPlaying] = useState(false);
  const [mapReplayProgress, setMapReplayProgress] = useState(0);
  const [mapReplaySpeed, setMapReplaySpeed] = useState<1 | 2 | 5 | 10>(2);

  // 2D/3D MapLibre camera telemetry state (default flat 2D matching mobile)
  const [styleReadyTick, setStyleReadyTick] = useState(0);
  const [mapPitch, setMapPitch] = useState(0);
  const [mapBearing, setMapBearing] = useState(0);
  const [mapZoom, setMapZoom] = useState(9.2);
  const prevStyleKeyRef = useRef<string>('');
  const styleLoadedRef = useRef<boolean>(false);
  const replayStyleLoadedRef = useRef<boolean>(false);
  const compassSvgRef = useRef<SVGSVGElement | null>(null);
  const visiblePlacesRef = useRef<NorthCoastPlace[]>([]);
  const profileTrailRef = useRef<MemberTrailPoint[]>([]);
  const editingZoneRef = useRef(false);
  editingZoneRef.current = editingZone;
  const effectiveZoneRef = useRef<StationZone | null>(null);
  const stationCenterRef = useRef<{lat: number; lng: number} | null>(null);
  const isArRef = useRef<boolean>(isAr);
  isArRef.current = isAr;

  // Map refs (MapLibre GL 3D)
  const liveMapElRef = useRef<HTMLDivElement | null>(null);
  const liveMapRef = useRef<maplibregl.Map | null>(null);
  const livePlaceMarkersRef = useRef<maplibregl.Marker[]>([]);
  const liveUnitMarkersRef = useRef<maplibregl.Marker[]>([]);
  const liveStationMarkerRef = useRef<maplibregl.Marker | null>(null);
  const liveReplayMarkerRef = useRef<maplibregl.Marker | null>(null);
  const liveReplayPillMarkerRef = useRef<maplibregl.Marker | null>(null);
  const liveReplayStartMarkerRef = useRef<maplibregl.Marker | null>(null);
  const liveReplayVehicleKeyRef = useRef<string>('');
  const liveReplayPillKeyRef = useRef<string>('');
  const mapReplayAutoFollowRef = useRef<boolean>(true);
  const liveZoneDraftMarkersRef = useRef<maplibregl.Marker[]>([]);
  const livePopupRef = useRef<maplibregl.Popup | null>(null);

  const replayMapElRef = useRef<HTMLDivElement | null>(null);
  const replayMapRef = useRef<maplibregl.Map | null>(null);
  const replayMarkerRef = useRef<maplibregl.Marker | null>(null);
  const [replayStyleTick, setReplayStyleTick] = useState(0);

  // Offline Region Tile Downloader state (up to 320 tiles per batch, zoom 5..17)
  const [offlineDownloadState, setOfflineDownloadState] = useState<OfflineDownloadProgress | null>(null);
  const offlineDownloadAbortRef = useRef<AbortController | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  // Exact mobile live clock tick: every 15 seconds (`15_000ms`)
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Firestore listeners (Admin uses collection list; scoped Monitor member uses per-doc get per firestore.rules)
  useEffect(() => {
    const cleanups: Array<() => void> = [];

    const appendTrailPoints = (newPoints: Record<string, MemberTrailPoint>) => {
      const now = Date.now();
      setDailyTrails((prev) => {
        let changed = false;
        const next = {...prev};
        Object.entries(newPoints).forEach(([uid, pt]) => {
          const arr = next[uid] ? [...next[uid]] : [];
          const last = arr[arr.length - 1];
          if (!last || shouldAppendTrailPoint(last, pt)) {
            const brg =
              last && haversineMeters(last.latitude, last.longitude, pt.latitude, pt.longitude) >= 2
                ? forwardBearingDeg(last.latitude, last.longitude, pt.latitude, pt.longitude)
                : pt.bearing;
            arr.push({...pt, bearing: brg});
            next[uid] = arr.slice(-TRAIL_CONSTANTS.MAX_POINTS_PER_MEMBER);
            changed = true;
          }
        });
        if (changed && now - lastTrailSaveRef.current >= TRAIL_CONSTANTS.SAVE_THROTTLE_MS) {
          saveDailyTrails(next);
          lastTrailSaveRef.current = now;
        }
        return changed ? next : prev;
      });
    };

    if (isAdmin) {
      cleanups.push(
        onSnapshot(
          collection(db, 'teamMembers'),
          (snap) => {
            const map: Record<string, TeamMember> = {};
            snap.docs.forEach((d) => {
              map[d.id] = {uid: d.id, ...(d.data() as Omit<TeamMember, 'uid'>)};
            });
            setMembersByUid(map);
          },
          () => {},
        ),
      );

      cleanups.push(
        onSnapshot(
          query(collection(db, 'teamTasks'), limit(150)),
          (snap) => {
            setTasksList(
              snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<TeamTask, 'id'>)})),
            );
          },
          () => {},
        ),
      );

      cleanups.push(
        onSnapshot(
          query(collection(db, 'activityLogs'), limit(150)),
          (snap) => {
            setActivityLogs(
              snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>)})),
            );
          },
          () => {},
        ),
      );

      cleanups.push(
        onSnapshot(
          collection(db, 'memberLocations'),
          (snap) => {
            setGpsError(null);
            setSyncConnected(true);
            const now = Date.now();
            const parsed: Array<MemberLocation & {unitRole?: string; role?: string; isDriver?: boolean}> = [];
            const newPoints: Record<string, MemberTrailPoint> = {};

            snap.docs.forEach((d) => {
              const loc = parseMobileLocation(d.id, d.data() as Record<string, unknown>);
              if (!loc) return;
              parsed.push(loc);
              newPoints[d.id] = {
                latitude: loc.latitude,
                longitude: loc.longitude,
                timestampMillis: toMillis(loc.updatedAt) || now,
                speedMps: loc.speedMps ?? 0,
                bearing: loc.bearing ?? 0,
                accuracyMeters: loc.accuracyMeters ?? 0,
              };
            });

            setRawLocations(parsed);
            appendTrailPoints(newPoints);
          },
          (err) => {
            setSyncConnected(false);
            setGpsError(err.message || 'Failed to read memberLocations');
          },
        ),
      );
    } else {
      // Scoped non-admin member: cannot list teamMembers, activityLogs, or memberLocations per firestore.rules
      const scopedIds = Array.from(targetUidSet || new Set([actorUid])).filter(Boolean);
      const syntheticMembers: Record<string, TeamMember> = {};
      scopedIds.forEach((uid) => {
        const displayName =
          uid === actorUid
            ? actorName
            : (allowedTargetNames && allowedTargetNames[uid]) || uid;
        syntheticMembers[uid] = {
          uid,
          userId: uid,
          email: uid === actorUid ? actorEmail || '' : '',
          displayName,
          status: 'approved',
          role: 'member',
        };
      });
      setMembersByUid(syntheticMembers);
      setActivityLogs([]);

      cleanups.push(
        onSnapshot(
          query(collection(db, 'teamTasks'), where('assigneeUid', '==', actorUid), limit(50)),
          (snap) => {
            setTasksList(
              snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<TeamTask, 'id'>)})),
            );
          },
          () => {},
        ),
      );

      const locMap: Record<string, MemberLocation & {unitRole?: string; role?: string; isDriver?: boolean}> = {};
      setGpsError(null);
      setSyncConnected(true);

      scopedIds.forEach((uid) => {
        cleanups.push(
          onSnapshot(
            doc(db, 'memberLocations', uid),
            (snap) => {
              const now = Date.now();
              if (snap.exists()) {
                const loc = parseMobileLocation(uid, snap.data() as Record<string, unknown>);
                if (loc) {
                  if (!loc.displayName && allowedTargetNames?.[uid]) {
                    loc.displayName = allowedTargetNames[uid];
                  }
                  locMap[uid] = loc;
                  appendTrailPoints({
                    [uid]: {
                      latitude: loc.latitude,
                      longitude: loc.longitude,
                      timestampMillis: toMillis(loc.updatedAt) || now,
                      speedMps: loc.speedMps ?? 0,
                      bearing: loc.bearing ?? 0,
                      accuracyMeters: loc.accuracyMeters ?? 0,
                    },
                  });
                }
              } else {
                delete locMap[uid];
              }
              setRawLocations(Object.values(locMap));
            },
            () => {
              delete locMap[uid];
              setRawLocations(Object.values(locMap));
            },
          ),
        );
      });
    }

    cleanups.push(
      onSnapshot(
        doc(db, 'stationZones', 'primary'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as Record<string, unknown>;
            const verts = Array.isArray(data.vertices)
              ? (data.vertices as Array<Record<string, unknown>>)
                  .map((v) => ({lat: Number(v.lat), lon: Number(v.lon ?? v.lng)}))
                  .filter((v) => Number.isFinite(v.lat) && Number.isFinite(v.lon))
              : [];
            const zone: StationZone = {
              id: 'primary',
              name: String(data.name || 'Primary Station'),
              vertices: verts.length >= 3 ? verts : undefined,
              lat: Number.isFinite(Number(data.lat)) ? Number(data.lat) : undefined,
              lng: Number.isFinite(Number(data.lng)) ? Number(data.lng) : undefined,
              radiusMeters: Number.isFinite(Number(data.radiusMeters))
                ? Number(data.radiusMeters)
                : undefined,
              updatedByUid: typeof data.updatedByUid === 'string' ? data.updatedByUid : undefined,
              updatedByName: typeof data.updatedByName === 'string' ? data.updatedByName : undefined,
            };
            setPrimaryZone(zone);
            setZoneNameDraft(zone.name);
            try {
              localStorage.setItem(GEOFENCE_CONSTANTS.CACHE_KEY, JSON.stringify(zone));
            } catch {
              // ignore storage quota errors
            }
          } else {
            setPrimaryZone(null);
            try {
              localStorage.removeItem(GEOFENCE_CONSTANTS.CACHE_KEY);
            } catch {
              // ignore
            }
          }
        },
        (err) => setGpsError((prev) => prev || err.message || 'Failed to read stationZones/primary'),
      ),
    );

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [isAdmin, actorUid, actorName, actorEmail, normalizedTargetUidsKey, allowedTargetNames, targetUidSet]);

  // Tick road simulator smoothly every 180ms for fluid coastal road motion & kinematics
  useEffect(() => {
    if (!simState || !simState.active || !simState.playing) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setSimState((prev) => (prev ? tickRoadSimulation(prev, 0.18, now) : prev));
    }, 180);
    return () => window.clearInterval(id);
  }, [simState?.active, simState?.playing]);

  // Sync evaluation clock cleanly every ~1s with active simulator time
  useEffect(() => {
    if (!simState?.active) return;
    setNowMs((prev) => (Math.abs(simState.simTimeMs - prev) >= 1000 ? simState.simTimeMs : prev));
  }, [simState?.active, simState?.simTimeMs]);

  // O(N) HashMap work snapshot join (shipments + teamTasks + activityLogs + archivedShipmentsCount)
  const workSnapshotsByUid = useMemo(
    () => buildMemberWorkSnapshotsMap(membersByUid, shipments, tasksList, activityLogs),
    [membersByUid, shipments, tasksList, activityLogs],
  );

  const effectiveLocations = useMemo<
    Array<
      MemberLocation & {
        unitRole?: string;
        role?: string;
        isDriver?: boolean;
        simShipmentsCount?: number;
      }
    >
  >(
    () => {
      if (simState && !targetUidSet) {
        return simStateToLocations(simState, isAr) as SimLocation[];
      }
      if (!targetUidSet) return rawLocations;
      return rawLocations.filter((loc) => targetUidSet.has(loc.uid));
    },
    [simState, rawLocations, isAr, targetUidSet],
  );

  const effectiveTrails = useMemo<Record<string, MemberTrailPoint[]>>(
    () => (simState ? simState.trails : dailyTrails),
    [simState, dailyTrails],
  );

  const stationCenter = useMemo(
    () => getStationCenter(primaryZone) || (simState ? {lat: 31.0282, lng: 28.4362} : null),
    [primaryZone, simState],
  );
  stationCenterRef.current = stationCenter;

  const effectiveZone = useMemo<StationZone | null>(() => {
    if (primaryZone) return primaryZone;
    if (simState) {
      return {
        id: 'sim-station',
        name: isAr ? 'محطة الضبعة الرئيسية' : 'El-Dabaa Main Station',
        lat: 31.0282,
        lng: 28.4362,
        radiusMeters: 900,
      };
    }
    return null;
  }, [primaryZone, simState, isAr]);
  effectiveZoneRef.current = effectiveZone;

  const calibrationTrail = useMemo<MemberTrailPoint[]>(() => {
    const raw = buildCorridorCalibrationPoints(calibrationBaseTime);
    return raw.map((wp, i) => ({
      latitude: wp.lat,
      longitude: wp.lng,
      speedMps: wp.speedKmh / 3.6,
      bearing:
        i < raw.length - 1
          ? forwardBearingDeg(wp.lat, wp.lng, raw[i + 1].lat, raw[i + 1].lng)
          : i > 0
            ? forwardBearingDeg(raw[i - 1].lat, raw[i - 1].lng, wp.lat, wp.lng)
            : 0,
      timestampMillis: wp.timestampMs,
      accuracyMeters: 6,
    }));
  }, [calibrationBaseTime]);

  // Analyze events & stop sessions across all effective units
  const {allEvents, eventsByUid, stopsByUid} = useMemo(() => {
    const eByUid: Record<string, MonitorEvent[]> = {};
    const sByUid: Record<string, StopSession[]> = {};
    const list: MonitorEvent[] = [];

    effectiveLocations.forEach((loc) => {
      const member = simState ? undefined : membersByUid[loc.uid];
      const role = resolveUnitRole(loc, member);
      const name =
        member?.customName ||
        member?.nickname ||
        member?.displayName ||
        loc.displayName ||
        loc.uid;
      const pts =
        effectiveTrails[loc.uid] && effectiveTrails[loc.uid].length > 0
          ? effectiveTrails[loc.uid]
          : [
              {
                latitude: loc.latitude,
                longitude: loc.longitude,
                timestampMillis: toMillis(loc.updatedAt) || nowMs,
                speedMps: loc.speedMps ?? 0,
                bearing: loc.bearing ?? 0,
                accuracyMeters: loc.accuracyMeters ?? 0,
              },
            ];

      sByUid[loc.uid] = detectStopSessions(
        loc.uid,
        name,
        loc.addressLabel,
        pts,
        nowMs,
        effectiveZone,
        isAr,
      );
      const evs = analyzeTrailEvents(
        loc.uid,
        name,
        role,
        loc.trackingEnabled !== false,
        pts,
        effectiveZone,
        settings,
        loc.addressLabel,
        nowMs,
        isAr,
      );

      // INFO alert when live GPS signal is WEAK (>70m)
      const acc = loc.accuracyMeters ?? 0;
      if (
        isLiveNow(loc.trackingEnabled !== false, toMillis(loc.updatedAt), nowMs) &&
        getGpsSignalHealth(acc) === 'WEAK'
      ) {
        evs.push({
          id: `${loc.uid}-weakgps`,
          uid: loc.uid,
          name,
          unitRole: role,
          type: 'gps_off',
          severity: 'low',
          priority: 'INFO',
          lat: loc.latitude,
          lng: loc.longitude,
          timestampMs: toMillis(loc.updatedAt) || nowMs,
          addressLabel: loc.addressLabel,
          messageAr: `إشارة GPS ضعيفة (±${Math.round(acc)}م)`,
          messageEn: `Weak GPS signal (±${Math.round(acc)}m)`,
        });
      }

      eByUid[loc.uid] = evs;
      list.push(...evs);
    });

    if (list.length === 0 && !targetUidSet) {
      list.push(
        ...analyzeTrailEvents(
          '__corridor__',
          isAr ? 'معاينة: الضبعة ← رأس الحكمة ← فوكة' : 'Corridor: El-Dabaa → Ras El-Hekma → Fuka',
          'driver',
          true,
          calibrationTrail,
          effectiveZone,
          settings,
          undefined,
          nowMs,
          isAr,
        ),
      );
    }

    const pOrder = {CRITICAL: 0, WARNING: 1, INFO: 2};
    list.sort((a, b) => {
      if (a.isActive && !b.isActive) return -1;
      if (!a.isActive && b.isActive) return 1;
      if (pOrder[a.priority] !== pOrder[b.priority]) return pOrder[a.priority] - pOrder[b.priority];
      return b.timestampMs - a.timestampMs;
    });

    return {allEvents: list, eventsByUid: eByUid, stopsByUid: sByUid};
  }, [effectiveLocations, membersByUid, effectiveTrails, effectiveZone, simState, settings, calibrationTrail, isAr, nowMs, targetUidSet]);

  // Play gentle Web Audio chime on NEW critical alerts when enabled
  useEffect(() => {
    if (!settings.soundAlertsEnabled) return;
    let played = false;
    allEvents.forEach((ev) => {
      if (ev.priority === 'CRITICAL' && !seenCriticalIdsRef.current.has(ev.id)) {
        seenCriticalIdsRef.current.add(ev.id);
        if (!played && seenCriticalIdsRef.current.size > 1) {
          playAlertChime('CRITICAL');
          played = true;
        }
      }
    });
  }, [allEvents, settings.soundAlertsEnabled]);

  // Build enriched FleetUnit list
  const fleetUnits = useMemo<FleetUnit[]>(() => {
    return effectiveLocations.map((loc) => {
      const member = simState ? undefined : membersByUid[loc.uid];
      const role = resolveUnitRole(loc, member);
      const hideSpeed = role === 'ops' ? settings.operationsLocationOnly : !settings.showDriverSpeeds;
      const updatedAtMs = toMillis(loc.updatedAt);
      const speedMpsRaw = loc.speedMps ?? 0;
      const speedKmhRaw = Math.round(speedMpsRaw * 3.6);
      const tracking = loc.trackingEnabled !== false;
      const liveNow = simState ? true : isLiveNow(tracking, updatedAtMs, nowMs);
      const recent = simState ? true : isRecent(tracking, updatedAtMs, nowMs);
      const status: FleetUnit['status'] = !liveNow && !recent
        ? 'offline'
        : speedKmhRaw >= 5
          ? 'moving'
          : 'stopped';
      const pts = effectiveTrails[loc.uid] || [
        {
          latitude: loc.latitude,
          longitude: loc.longitude,
          timestampMillis: updatedAtMs || nowMs,
          speedMps: speedMpsRaw,
          bearing: loc.bearing ?? 0,
          accuracyMeters: loc.accuracyMeters ?? 0,
        },
      ];
      const stops = stopsByUid[loc.uid] || [];
      const kin = computeUnitKinematics(pts, stops, speedMpsRaw, settings.speedLimitKmh);
      const evScore = evaluateViolationsAndScore(pts, speedMpsRaw, settings.speedLimitKmh);
      const distanceKm = computeTrailDistanceKm(pts, loc.latitude, loc.longitude);
      const currentStop = computeCurrentStopMinutes(pts, loc.latitude, loc.longitude, speedMpsRaw, nowMs);

      const workSnap = workSnapshotsByUid[loc.uid];
      const shipmentsCount =
        typeof loc.simShipmentsCount === 'number'
          ? loc.simShipmentsCount
          : workSnap?.shipments.length ?? 0;
      const archivedShipmentsCount = workSnap?.archivedShipmentsCount ?? 0;

      const name =
        member?.customName ||
        member?.nickname ||
        member?.displayName ||
        loc.displayName ||
        loc.uid;

      const placeLabel = resolvePlaceLabel(loc.latitude, loc.longitude, effectiveZone, loc.addressLabel, isAr);
      const heading = compassHeadingLabels(loc.bearing ?? 0, speedKmhRaw >= 5);
      const distanceFromStationM = stationCenter
        ? Math.round(haversineMeters(loc.latitude, loc.longitude, stationCenter.lat, stationCenter.lng))
        : null;
      const acc = loc.accuracyMeters ?? 0;

      return {
        uid: loc.uid,
        name,
        email: member?.email || loc.email,
        role,
        isAdminMember: member?.role === 'admin',
        trackColor: teamTrackColor(loc.uid),
        lat: loc.latitude,
        lng: loc.longitude,
        speedMps: hideSpeed ? null : speedMpsRaw,
        speedKmh: hideSpeed ? null : speedKmhRaw,
        bearing: loc.bearing ?? 0,
        headingAr: heading.ar,
        headingEn: heading.en,
        accuracyMeters: acc,
        signalHealth: getGpsSignalHealth(acc),
        provider: loc.provider || 'fused',
        trackingEnabled: tracking,
        isLiveNow: liveNow,
        isRecent: recent,
        addressLabel: placeLabel,
        updatedAtMs,
        status,
        insideZone: isInsideStationZone(loc.latitude, loc.longitude, effectiveZone),
        distanceFromStationM,
        distanceKm,
        maxSpeedKmh: hideSpeed ? 0 : Math.max(kin.maxSpeedKmh, speedKmhRaw),
        avgSpeedKmh: hideSpeed ? 0 : kin.avgSpeedKmh,
        alertCount: hideSpeed
          ? tracking
            ? 0
            : 1
          : evScore.speeding + evScore.braking + evScore.swerving,
        speedingCount: hideSpeed ? 0 : evScore.speeding,
        brakingCount: hideSpeed ? 0 : evScore.braking,
        swervingCount: hideSpeed ? 0 : evScore.swerving,
        rapidAccelCount: hideSpeed ? 0 : evScore.rapidAccel,
        shipmentsCount,
        archivedShipmentsCount,
        safetyScorePct: hideSpeed ? 100 : evScore.safetyScore,
        safetyStatus: hideSpeed ? 'SAFE' : evScore.safetyStatus,
        maxLateralG: hideSpeed ? 0 : kin.maxLateralG,
        maxDecelMs2: hideSpeed ? 0 : kin.maxDecelMs2,
        currentAccelMps2: hideSpeed ? 0 : kin.currentAccelMps2,
        isBrakingNow: hideSpeed ? false : kin.isBrakingNow,
        driveMinutes: kin.driveMinutes,
        idleMinutes: kin.idleMinutes,
        stopsCount: kin.stopsCount,
        activeStopMin: currentStop ? currentStop.minutes : stops.find((s) => s.isActive)?.durationMin ?? null,
        activeStopStartMs: currentStop ? currentStop.startMs : stops.find((s) => s.isActive)?.startMs ?? null,
        activeStopAddress: placeLabel,
        etaInfo: hideSpeed ? null : estimateNearestSectorEta(loc.latitude, loc.longitude, loc.bearing ?? 0, speedKmhRaw),
      };
    });
  }, [
    effectiveLocations,
    membersByUid,
    effectiveTrails,
    effectiveZone,
    simState,
    stationCenter,
    stopsByUid,
    workSnapshotsByUid,
    settings,
    nowMs,
    isAr,
  ]);

  const counts = useMemo(() => {
    const drivers = fleetUnits.filter((u) => u.role === 'driver').length;
    const ops = fleetUnits.filter((u) => u.role === 'ops').length;
    const moving = fleetUnits.filter((u) => u.status === 'moving').length;
    const idle = fleetUnits.filter((u) => u.status !== 'moving').length;
    const liveLast60s = fleetUnits.filter((u) => simState || nowMs - u.updatedAtMs <= 60_000).length;
    const criticalAlerts = allEvents.filter((e) => e.priority === 'CRITICAL').length;
    const speedingNow = fleetUnits.filter(
      (u) => u.speedKmh !== null && u.speedKmh > settings.speedLimitKmh,
    ).length;
    const outOfStation = fleetUnits.filter((u) => !u.insideZone).length;
    return {
      all: fleetUnits.length,
      drivers,
      ops,
      moving,
      idle,
      liveLast60s,
      criticalAlerts,
      speedingNow,
      outOfStation,
    };
  }, [fleetUnits, allEvents, simState, nowMs, settings.speedLimitKmh]);

  const unlocatedMembers = useMemo(() => {
    if (simState) return [];
    const activeUids = new Set(fleetUnits.map((u) => u.uid));
    return Object.values(membersByUid).filter(
      (m) =>
        m.status === 'approved' &&
        !activeUids.has(m.uid) &&
        (!targetUidSet || targetUidSet.has(m.uid)),
    );
  }, [membersByUid, fleetUnits, simState, targetUidSet]);

  useEffect(() => {
    if (!selectedUid && fleetUnits.length > 0) setSelectedUid(fleetUnits[0].uid);
    else if (selectedUid && fleetUnits.length > 0 && !fleetUnits.some((u) => u.uid === selectedUid)) {
      setSelectedUid(fleetUnits[0].uid);
    }
  }, [fleetUnits, selectedUid]);

  // One-shot focus when opened via "Locate / تتبع" from Delivery Boards, Follow-Up, or Alerts
  useEffect(() => {
    if (!initialFocusDriver || fleetUnits.length === 0) return;
    const needle = initialFocusDriver.trim().toLowerCase();
    const match = fleetUnits.find(
      (u) =>
        u.uid === initialFocusDriver ||
        u.name.trim().toLowerCase() === needle ||
        u.name.trim().toLowerCase().includes(needle) ||
        needle.includes(u.name.trim().toLowerCase()),
    );
    if (match) {
      setActiveTab('LIVE_MAP');
      setSelectedUid(match.uid);
      setShowUnitCard(true);
      setFollowSelected(true);
      if (liveMapRef.current) {
        liveMapRef.current.flyTo({
          center: [match.lng, match.lat],
          zoom: Math.max(liveMapRef.current.getZoom(), 14.2),
          pitch: 0,
          duration: 650,
        });
      }
      onClearInitialFocus?.();
    } else {
      showToast(
        isAr
          ? `لا يوجد موقع GPS نشط للمندوب: ${initialFocusDriver}`
          : `No active GPS location found for: ${initialFocusDriver}`,
      );
      onClearInitialFocus?.();
    }
  }, [initialFocusDriver, fleetUnits, isAr, onClearInitialFocus]);

  const visibleUnits = useMemo(() => {
    const q = deferredFleetSearch.trim().toLowerCase();
    return fleetUnits.filter((u) => {
      if (roleFilter === 'DRIVERS' && u.role !== 'driver') return false;
      if (roleFilter === 'OPERATIONS' && u.role !== 'ops') return false;
      if (statusFilter === 'MOVING' && u.status !== 'moving') return false;
      if (statusFilter === 'STOPPED' && u.status !== 'stopped') return false;
      if (statusFilter === 'ALERTS' && u.alertCount === 0) return false;
      if (statusFilter === 'OUT_OF_STATION' && u.insideZone) return false;
      if (statusFilter === 'OFFLINE' && u.status !== 'offline') return false;
      if (q && !`${u.name} ${u.email || ''} ${u.addressLabel || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [fleetUnits, roleFilter, statusFilter, deferredFleetSearch]);

  const offlineSearchMatches = useMemo<OfflineSearchAddressItem[]>(() => {
    if (!headerSearchOpen) return [];
    const q = deferredFleetSearch.trim();
    if (!q) return [];
    return searchAllOfflineAddresses(q, isAr, 8);
  }, [headerSearchOpen, deferredFleetSearch, isAr]);

  const poiSearchMatches = useMemo<NorthCoastPoi[]>(() => {
    if (!headerSearchOpen) return [];
    const q = deferredFleetSearch.trim();
    if (!q) return [];
    return searchPoisList(getAllMergedPois(), q, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headerSearchOpen, deferredFleetSearch, poiTick]);

  const viewportPoiCounts = useMemo(() => {
    const map = liveMapRef.current;
    if (!map) {
      return {
        ALL: getAllMergedPois().length,
        restaurant: 0,
        cafe: 0,
        shop: 0,
        health: 0,
        hotel: 0,
        fuel: 0,
        bank: 0,
        worship: 0,
        education: 0,
        landmark: 0,
        traffic: 0,
      };
    }
    const b = map.getBounds();
    return getPoiCategoryCountsInBounds({
      south: b.getSouth(),
      west: b.getWest(),
      north: b.getNorth(),
      east: b.getEast(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewportTick, poiTick, styleReadyTick]);

  useEffect(() => {
    return subscribePoiUpdates(() => {
      setPoiScanning(isPoiScanning());
      setPoiTick((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    const map = liveMapRef.current;
    if (!map || !styleLoadedRef.current) return;
    applyPoiCategoryFilter(map, poiCategoryFilter, showTrafficPois);
  }, [poiCategoryFilter, showTrafficPois, styleReadyTick]);

  useEffect(() => {
    if (!headerSearchOpen) {
      setLiveSearchResults([]);
      setLiveSearchLoading(false);
      return;
    }
    const q = fleetSearch.trim();
    if (q.length < 2) {
      setLiveSearchResults([]);
      setLiveSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    setLiveSearchLoading(true);
    const timer = window.setTimeout(() => {
      const center = liveMapRef.current?.getCenter();
      void searchLivePlaces(q, center?.lat, center?.lng, isAr ? 'ar' : 'en', controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) {
            setLiveSearchResults(res);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLiveSearchLoading(false);
          }
        });
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [headerSearchOpen, fleetSearch, isAr]);

  const selectedUnit = useMemo(
    () => fleetUnits.find((u) => u.uid === selectedUid) || null,
    [fleetUnits, selectedUid],
  );

  const filteredFleet = useMemo(() => {
    const q = deferredFleetSearch.trim().toLowerCase();
    const list = visibleUnits.filter((u) =>
      q ? `${u.name} ${u.email || ''} ${u.addressLabel || ''}`.toLowerCase().includes(q) : true,
    );
    return [...list].sort((a, b) => {
      if (sortMode === 'MOST_ALERTS') return b.alertCount - a.alertCount;
      if (sortMode === 'HIGHEST_SPEED') return (b.speedKmh ?? -1) - (a.speedKmh ?? -1);
      if (sortMode === 'LONGEST_DISTANCE') return b.distanceKm - a.distanceKm;
      return b.updatedAtMs - a.updatedAtMs;
    });
  }, [visibleUnits, sortMode, deferredFleetSearch]);

  const filteredRadar = useMemo(() => {
    const allowed = new Set(visibleUnits.map((u) => u.uid));
    return allEvents.filter((e) => {
      if (e.uid !== '__corridor__' && (roleFilter !== 'ALL' || statusFilter !== 'ALL') && !allowed.has(e.uid)) {
        return false;
      }
      if (radarFilter !== 'all' && e.type !== radarFilter) return false;
      return true;
    });
  }, [allEvents, visibleUnits, roleFilter, statusFilter, radarFilter]);

  // Top 8 prioritized radar alerts
  const topPriorityAlerts = useMemo(
    () => allEvents.filter((e) => e.priority !== 'INFO').slice(0, 8),
    [allEvents],
  );

  // Auto-follow selected unit with smooth 3D camera glide
  useEffect(() => {
    if (!followSelected || !selectedUnit || activeTab !== 'LIVE_MAP' || !liveMapRef.current) return;
    liveMapRef.current.easeTo({
      center: [selectedUnit.lng, selectedUnit.lat],
      duration: 600,
    });
  }, [followSelected, selectedUnit?.lat, selectedUnit?.lng, activeTab]);

  // Keyboard shortcuts for Operations Room (`1/2/3/4`, `Space`, `S`, `D`, `I`, `F`)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '1') setActiveTab('LIVE_MAP');
      else if (e.key === '2') setActiveTab('FLEET');
      else if (e.key === '3') setActiveTab('DETAILS');
      else if (e.key === '4') setActiveTab('RADAR');
      else if (e.key === '5') setActiveTab('ANALYTICS');
      else if (e.key === ' ' && profileUid) {
        e.preventDefault();
        setReplayPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 's') {
        onChangeSettings({
          ...settings,
          mapStyle: settings.mapStyle === 'satellite' ? 'dark' : 'satellite',
        });
      } else if (e.key.toLowerCase() === 'd') {
        onChangeSettings({...settings, mapStyle: settings.mapStyle === 'dark' ? 'street' : 'dark'});
      } else if (e.key.toLowerCase() === 'i') {
        onChangeSettings({...settings, isolateSelectedTrace: !settings.isolateSelectedTrace});
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setActiveTab('FLEET');
        window.setTimeout(() => searchInputRef.current?.focus(), 80);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [profileUid, settings, onChangeSettings]);

  // Toggle simulation
  const handleToggleSimulation = () => {
    if (targetUidSet) return;
    if (simState) {
      setSimState(null);
      setFollowSelected(false);
      setSelectedUid(null);
      showToast(isAr ? 'تم إنهاء المحاكاة والعودة للبث الحي' : 'Exited simulation mode');
    } else {
      const next = createRoadSimulationState(Date.now());
      setSimState(next);
      setNowMs(next.simTimeMs);
      setSelectedUid('sim-driver-1');
      showToast(isAr ? 'تم تشغيل محاكاة مراقبة المناديب على الطريق' : 'Road simulation started');
      window.setTimeout(() => {
        const map = liveMapRef.current;
        if (!map) return;
        const bounds = new maplibregl.LngLatBounds();
        CORRECTED_COASTLINE_PATH.forEach(([lat, lng]) => bounds.extend([lng, lat]));
        map.fitBounds(bounds, {padding: 50, pitch: 0, duration: 700});
      }, 200);
    }
  };

  const handleTriggerSimEvent = (
    eventType: 'speeding' | 'brake' | 'swerve' | 'stop' | 'long_stop',
  ) => {
    if (!simState) return;
    const target =
      simState.units.find((u) => u.config.uid === selectedUid && u.config.role === 'driver') ||
      simState.units.find((u) => u.config.role === 'driver');
    if (!target) return;
    const next = triggerSimEvent(simState, target.config.uid, eventType);
    setSimState(next);
    setNowMs(next.simTimeMs);
    if (settings.soundAlertsEnabled && eventType !== 'stop' && eventType !== 'long_stop') {
      playAlertChime('CRITICAL');
    }
    showToast(
      `${isAr ? target.config.nameAr : target.config.nameEn}: ${
        eventType === 'speeding'
          ? isAr ? 'سرعة 114 كم/س' : 'Speeding 114 km/h'
          : eventType === 'brake'
            ? isAr ? 'فرملة مفاجئة' : 'Harsh Brake'
            : eventType === 'swerve'
              ? isAr ? 'انحراف حاد' : 'Sharp Swerve'
              : eventType === 'long_stop'
                ? isAr ? 'توقف طويل (+7 دقائق)' : 'Long Stop (+7m)'
                : isAr ? 'وقفة نشطة' : 'Active Stop'
      }`,
    );
  };

  const handleCopyShiftReport = async (unit: FleetUnit) => {
    const text = formatShiftReport(
      unit,
      stopsByUid[unit.uid] || [],
      eventsByUid[unit.uid] || [],
      lang,
      settings,
      {
        shiftStartMs: effectiveTrails[unit.uid]?.[0]?.timestampMillis,
        workSnapshot: workSnapshotsByUid[unit.uid],
      },
    );
    try {
      await navigator.clipboard.writeText(text);
      showToast(isAr ? `تم نسخ تقرير ${unit.name}` : `Copied report for ${unit.name}`);
    } catch {
      showToast(isAr ? 'تعذر نسخ التقرير' : 'Failed to copy report');
    }
  };

  const handleShareWhatsApp = (unit: FleetUnit) => {
    const text = formatShiftReport(
      unit,
      stopsByUid[unit.uid] || [],
      eventsByUid[unit.uid] || [],
      lang,
      settings,
      {
        shiftStartMs: effectiveTrails[unit.uid]?.[0]?.timestampMillis,
        workSnapshot: workSnapshotsByUid[unit.uid],
      },
    );
    const a = document.createElement('a');
    a.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  // Delete non-self location doc in Firestore (`memberLocations/{uid}` Admin rule)
  const handleDeleteLocationOrTrail = async (unit: FleetUnit) => {
    if (simState) {
      setSimState((prev) => {
        if (!prev) return prev;
        const nextTrails = {...prev.trails};
        delete nextTrails[unit.uid];
        return {...prev, trails: nextTrails};
      });
      setConfirmDeleteUid(null);
      showToast(isAr ? `تم مسح مسار ${unit.name}` : `Cleared trail for ${unit.name}`);
      return;
    }

    setDailyTrails((prev) => clearUnitDailyTrail(prev, unit.uid));
    if (unit.uid !== actorUid && isAdmin) {
      try {
        await deleteDoc(doc(db, 'memberLocations', unit.uid));
        showToast(isAr ? `تم حذف موقع ${unit.name}` : `Deleted location for ${unit.name}`);
      } catch {
        showToast(isAr ? `تم مسح المسار المحلي لـ ${unit.name}` : `Cleared local trail for ${unit.name}`);
      }
    } else {
      showToast(isAr ? 'تم مسح مسارك اليومي المحلي' : 'Cleared your local daily trail');
    }
    setConfirmDeleteUid(null);
  };

  // Share own location using exact mobile schema (`memberLocations/{userId}`)
  const toggleShareMyGps = () => {
    if (sharingGps) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setSharingGps(false);
      setShareStatus(null);
      return;
    }
    if (!navigator.geolocation) {
      setShareStatus(isAr ? 'المتصفح لا يدعم GPS' : 'GPS unsupported');
      return;
    }
    setSharingGps(true);
    setShareStatus(isAr ? 'جاري تحديد الموقع...' : 'Locating...');
    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const {latitude, longitude, accuracy, heading, speed} = pos.coords;
        try {
          await setDoc(doc(db, 'memberLocations', actorUid), {
            userId: actorUid,
            displayName: actorName.slice(0, 80),
            email: (actorEmail || '').slice(0, 160),
            latitude: Math.max(-90, Math.min(90, latitude)),
            longitude: Math.max(-180, Math.min(180, longitude)),
            accuracyMeters: Math.max(0, Math.min(50000, Number.isFinite(accuracy) ? accuracy : 0)),
            speedMps: Number.isFinite(speed ?? NaN) ? Math.max(0, speed as number) : 0,
            bearing: Number.isFinite(heading ?? NaN) ? ((heading as number) + 360) % 360 : 0,
            provider: 'gps',
            trackingEnabled: true,
            addressLabel: 'DAY5 Web Command Center',
            updatedAt: serverTimestamp(),
          });
          setShareStatus(isAr ? 'تمت المشاركة المباشرة' : 'Live GPS sharing active');
        } catch (err) {
          setShareStatus(err instanceof Error ? err.message : 'GPS write failed');
        }
      },
      (err) => {
        setSharingGps(false);
        setShareStatus(err.message);
      },
      {enableHighAccuracy: true, maximumAge: 5000, timeout: 15000},
    );
  };

  // Save or delete polygon zone in exact mobile `stationZones/primary`
  const handleSavePolygonZone = async () => {
    if (zoneVerticesDraft.length < 3 || zoneVerticesDraft.length > 40) return;
    setSavingZone(true);
    try {
      await setDoc(doc(db, 'stationZones', 'primary'), {
        name: zoneNameDraft.trim().slice(0, 80) || 'Primary Station',
        vertices: zoneVerticesDraft.map((v) => ({
          lat: Number(v.lat.toFixed(6)),
          lon: Number(v.lon.toFixed(6)),
        })),
        updatedByUid: actorUid,
        updatedByName: actorName.slice(0, 80),
        updatedAt: serverTimestamp(),
      });
      setEditingZone(false);
      setZoneVerticesDraft([]);
      showToast(isAr ? 'تم حفظ نطاق المحطة' : 'Station zone saved');
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Failed to save stationZones/primary');
    } finally {
      setSavingZone(false);
    }
  };

  const handleDeletePolygonZone = async () => {
    setSavingZone(true);
    try {
      await deleteDoc(doc(db, 'stationZones', 'primary'));
      localStorage.removeItem(GEOFENCE_CONSTANTS.CACHE_KEY);
      setEditingZone(false);
      setZoneVerticesDraft([]);
      showToast(isAr ? 'تم مسح نطاق المحطة' : 'Station zone deleted');
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Failed to delete stationZones/primary');
    } finally {
      setSavingZone(false);
    }
  };

  useEffect(
    () => () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    },
    [],
  );

  const mapStyleRef = useRef<MonitorMapStyle>(settings.mapStyle);
  mapStyleRef.current = settings.mapStyle;

  // --- LIVE 3D MAPLIBRE LIFECYCLE ---
  useEffect(() => {
    if (activeTab !== 'LIVE_MAP' || !liveMapElRef.current || liveMapRef.current) return;
    const styleKey = `${settings.offlineCacheOnly ? 'offline' : 'live'}-${settings.mapStyle}`;
    prevStyleKeyRef.current = styleKey;
    styleLoadedRef.current = false;

    ensureMapLibreWorkerConfigured();
    const map = new maplibregl.Map({
      container: liveMapElRef.current,
      style: resolveMapStyle(settings.mapStyle, settings.offlineCacheOnly),
      transformStyle: (_prev, next) => transformMonitorStyle(next, mapStyleRef.current),
      center: [28.9, 30.88],
      zoom: 10.6,
      pitch: 0,
      bearing: 0,
      maxPitch: 60,
      dragRotate: true,
      touchZoomRotate: true,
      touchPitch: false,
      pitchWithRotate: true,
      scrollZoom: true,
      doubleClickZoom: true,
      attributionControl: {compact: true},
      ...getFastMapOptions(),
    });
    map.addControl(new maplibregl.ScaleControl({unit: 'metric'}), 'bottom-left');

    const handleStyleLoad = () => {
      styleLoadedRef.current = true;
      apply3DAtmosphereAndBuildings(map, mapStyleRef.current);
      void syncNorthCoastPoiLayer(map, mapStyleRef.current);
      void fetchAndMergeViewportPois(map, mapStyleRef.current);
      setStyleReadyTick((v) => v + 1);
    };

    const syncCompassDirect = () => {
      if (compassSvgRef.current) {
        compassSvgRef.current.style.transform = `rotate(${-map.getBearing()}deg)`;
      }
    };

    const syncCameraHudSettled = () => {
      syncCompassDirect();
      setMapPitch(Math.round(map.getPitch()));
      setMapBearing(Math.round(map.getBearing()));
      setMapZoom(Number(map.getZoom().toFixed(1)));
    };

    const bumpViewport = () => {
      syncCameraHudSettled();
      void fetchAndMergeViewportPois(map, mapStyleRef.current);
      setViewportTick((v) => v + 1);
    };

    const openPlacePopupFromMap = (place: NorthCoastPlace) => {
      const color = SECTOR_COLOR_BY_ID[place.sectorId];
      const sector = SECTOR_BY_ID[place.sectorId];
      const sideText = place.coastSide === 'BAHARI' ? 'بحري' : 'قبلي';
      livePopupRef.current?.remove();
      livePopupRef.current = new maplibregl.Popup({offset: 12, maxWidth: '260px'})
        .setLngLat([place.lon, place.lat])
        .setHTML(
          `<div dir="rtl" style="font-size:12px;line-height:1.55;min-width:170px">
            <div style="font-weight:800;color:#F8FAFC">${escapeHtml(place.nameAr)}</div>
            <div style="font-size:11px;color:#CBD5E1">${escapeHtml(place.kmLabel)} • ${sideText}${place.isMajorHub ? ' • رئيسي' : ''}</div>
            <div style="display:inline-flex;align-items:center;gap:5px;margin-top:5px;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;background:${color}2e;color:#F8FAFC;border:1px solid ${color}">${escapeHtml(sector.nameAr)}</div>
            <div style="font-family:monospace;font-size:10px;color:#94A3B8;margin-top:5px">${place.lat.toFixed(4)}, ${place.lon.toFixed(4)}</div>
          </div>`,
        )
        .addTo(map);
    };

    const onMapClick = (e: maplibregl.MapMouseEvent) => {
      if (editingZoneRef.current) {
        setZoneVerticesDraft((prev) =>
          prev.length >= 40 ? prev : [...prev, {lat: e.lngLat.lat, lon: e.lngLat.lng}],
        );
        return;
      }
      if (map.getLayer('ops-places-dot-layer')) {
        const hits = map.queryRenderedFeatures(e.point, {layers: ['ops-places-dot-layer']});
        const hitId = hits[0]?.properties?.id as string | undefined;
        if (hitId) {
          const place =
            visiblePlacesRef.current.find((p) => p.id === hitId) ||
            NORTH_COAST_PLACES.find((p) => p.id === hitId);
          if (place) {
            setSelectedPlaceId(place.id);
            openPlacePopupFromMap(place);
            if (map.getZoom() < 11.2) {
              map.flyTo({center: [place.lon, place.lat], zoom: 13.4, pitch: 0, speed: 1.4});
            }
            return;
          }
        }
      }
      const customPoiLayers = [NC_POI_LAYER_ID, NC_POI_DOT_LAYER_ID].filter((id) =>
        Boolean(map.getLayer(id)),
      );
      if (customPoiLayers.length > 0) {
        const poiHits = map.queryRenderedFeatures(e.point, {layers: customPoiLayers});
        const feat = poiHits[0];
        if (feat && feat.properties?.name) {
          const p = feat.properties as Record<string, unknown>;
          const coords =
            feat.geometry.type === 'Point'
              ? (feat.geometry.coordinates as [number, number])
              : [e.lngLat.lng, e.lngLat.lat];
          const poiObj: NorthCoastPoi = {
            id: String(p.id || `pin-${coords[0]}-${coords[1]}`),
            name: String(p.name),
            nameAr: p.nameAr ? String(p.nameAr) : undefined,
            nameEn: p.nameEn ? String(p.nameEn) : undefined,
            rawKind: String(p.rawKind || p.category || 'place'),
            category: (String(p.category || 'landmark') as PoiCategory),
            lat: Number(coords[1]),
            lon: Number(coords[0]),
            phone: p.phone ? String(p.phone) : undefined,
            openingHours: p.openingHours ? String(p.openingHours) : undefined,
            website: p.website ? String(p.website) : undefined,
            brand: p.brand ? String(p.brand) : undefined,
            cuisine: p.cuisine ? String(p.cuisine) : undefined,
            address: p.address ? String(p.address) : undefined,
          };
          livePopupRef.current?.remove();
          livePopupRef.current = new maplibregl.Popup({offset: 16, maxWidth: '285px'})
            .setLngLat([poiObj.lon, poiObj.lat])
            .setHTML(buildRichPoiPopupHtml(poiObj, isArRef.current))
            .addTo(map);
          return;
        }
      }

      // Check OpenMapTiles vector tile POIs (restaurants, cafes, shops, pharmacies, mosques, etc.)
      const vectorPoiLayers = VECTOR_POI_LAYER_IDS.filter((id) => Boolean(map.getLayer(id)));
      if (vectorPoiLayers.length > 0) {
        const vecHits = map.queryRenderedFeatures(e.point, {layers: vectorPoiLayers});
        const vFeat = vecHits[0];
        if (vFeat?.properties) {
          const coords =
            vFeat.geometry.type === 'Point'
              ? (vFeat.geometry.coordinates as [number, number])
              : [e.lngLat.lng, e.lngLat.lat];
          const extracted = extractVectorFeaturePoi(
            vFeat.properties as Record<string, unknown>,
            Number(coords[1]),
            Number(coords[0]),
          );
          if (extracted) {
            livePopupRef.current?.remove();
            livePopupRef.current = new maplibregl.Popup({offset: 14, maxWidth: '285px'})
              .setLngLat([extracted.lon, extracted.lat])
              .setHTML(buildRichPoiPopupHtml(extracted, isArRef.current))
              .addTo(map);
            return;
          }
        }
      }

      // Click anywhere on the map -> instant reverse-geocoded Egypt address popup + Google Maps links
      const clickLat = e.lngLat.lat;
      const clickLon = e.lngLat.lng;
      const arNow = isArRef.current;
      const resolvedAddr = resolvePlaceLabel(
        clickLat,
        clickLon,
        effectiveZoneRef.current,
        undefined,
        arNow,
      );
      const nearestEg = resolveNearestOfflineDistrict(clickLat, clickLon, 35_000);
      const stCenter = stationCenterRef.current;
      const distStationM = stCenter
        ? Math.round(haversineMeters(clickLat, clickLon, stCenter.lat, stCenter.lng))
        : null;
      const subParts: string[] = [];
      if (nearestEg) {
        subParts.push(arNow ? nearestEg.label.governorateAr : nearestEg.label.governorateEn);
      }
      if (distStationM !== null) {
        subParts.push(
          arNow
            ? `يبعد ${formatDistanceMeters(distStationM, arNow)} عن المحطة`
            : `${formatDistanceMeters(distStationM, arNow)} from station`,
        );
      }
      const gmLinks = buildGoogleMapsLinks(clickLat, clickLon, resolvedAddr);

      livePopupRef.current?.remove();
      livePopupRef.current = new maplibregl.Popup({offset: 10, maxWidth: '275px'})
        .setLngLat([clickLon, clickLat])
        .setHTML(
          `<div dir="${arNow ? 'rtl' : 'ltr'}" style="font-size:12px;line-height:1.55;min-width:190px">
            <div style="font-weight:800;color:#F8FAFC">${escapeHtml(resolvedAddr)}</div>
            ${
              subParts.length > 0
                ? `<div style="font-size:11px;color:#CBD5E1;margin-top:2px">${escapeHtml(subParts.join(' • '))}</div>`
                : ''
            }
            <div style="font-family:monospace;font-size:10px;color:#94A3B8;margin-top:5px;direction:ltr;text-align:${arNow ? 'right' : 'left'}">${clickLat.toFixed(5)}, ${clickLon.toFixed(5)}</div>
            <div style="display:flex;gap:6px;margin-top:8px">
              <a href="${escapeHtml(gmLinks.placeUrl)}" target="_blank" rel="noopener noreferrer" style="flex:1;display:inline-flex;align-items:center;justify-content:center;padding:5px 8px;border-radius:8px;background:#2563EB;color:#FFFFFF;font-size:10.5px;font-weight:800;text-decoration:none;white-space:nowrap">${arNow ? 'خرائط جوجل' : 'Google Maps'}</a>
              <a href="${escapeHtml(gmLinks.directionsUrl)}" target="_blank" rel="noopener noreferrer" style="flex:1;display:inline-flex;align-items:center;justify-content:center;padding:5px 8px;border-radius:8px;background:#059669;color:#FFFFFF;font-size:10.5px;font-weight:800;text-decoration:none;white-space:nowrap">${arNow ? 'اتجاهات' : 'Directions'}</a>
            </div>
          </div>`,
        )
        .addTo(map);
    };

    const onPlaceMouseEnter = () => {
      if (!editingZoneRef.current) map.getCanvas().style.cursor = 'pointer';
    };
    const onPlaceMouseLeave = () => {
      if (!editingZoneRef.current) map.getCanvas().style.cursor = '';
    };

    let fallbackApplied = false;
    const switchToOfflineFallback = () => {
      if (fallbackApplied || !liveMapRef.current) return;
      fallbackApplied = true;
      const st = mapStyleRef.current;
      const overlayKind =
        st === 'satellite' ? 'esri' : st === 'street' ? 'osm' : 'osm-dark';
      map.setStyle(
        buildOfflineStyle(st === 'street' ? 'light' : 'dark', {
          overlayKind,
          offlineOnly: true,
        }),
      );
    };

    const onMapError = (ev: {error?: {message?: string}}) => {
      const msg = String(ev?.error?.message || '').toLowerCase();
      if (!styleLoadedRef.current || msg.includes('openfreemap') || msg.includes('failed to fetch')) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          switchToOfflineFallback();
        }
      }
    };

    const onDragStart = () => {
      mapReplayAutoFollowRef.current = false;
    };

    map.on('style.load', handleStyleLoad);
    map.on('error', onMapError);
    map.on('moveend', bumpViewport);
    map.on('zoomend', bumpViewport);
    map.on('rotateend', syncCameraHudSettled);
    map.on('pitchend', syncCameraHudSettled);
    map.on('rotate', syncCompassDirect);
    map.on('dragstart', onDragStart);
    map.on('click', onMapClick);
    map.on('mouseenter', 'ops-places-dot-layer', onPlaceMouseEnter);
    map.on('mouseleave', 'ops-places-dot-layer', onPlaceMouseLeave);
    map.on('mouseenter', NC_POI_LAYER_ID, onPlaceMouseEnter);
    map.on('mouseleave', NC_POI_LAYER_ID, onPlaceMouseLeave);
    map.on('mouseenter', NC_POI_DOT_LAYER_ID, onPlaceMouseEnter);
    map.on('mouseleave', NC_POI_DOT_LAYER_ID, onPlaceMouseLeave);

    liveMapRef.current = map;

    const timer = window.setTimeout(() => {
      map.resize();
      bumpViewport();
    }, 120);

    return () => {
      window.clearTimeout(timer);
      styleLoadedRef.current = false;
      map.off('style.load', handleStyleLoad);
      map.off('error', onMapError);
      map.off('moveend', bumpViewport);
      map.off('zoomend', bumpViewport);
      map.off('rotateend', syncCameraHudSettled);
      map.off('pitchend', syncCameraHudSettled);
      map.off('rotate', syncCompassDirect);
      map.off('dragstart', onDragStart);
      map.off('click', onMapClick);
      map.off('mouseenter', 'ops-places-dot-layer', onPlaceMouseEnter);
      map.off('mouseleave', 'ops-places-dot-layer', onPlaceMouseLeave);
      map.off('mouseenter', NC_POI_LAYER_ID, onPlaceMouseEnter);
      map.off('mouseleave', NC_POI_LAYER_ID, onPlaceMouseLeave);
      map.off('mouseenter', NC_POI_DOT_LAYER_ID, onPlaceMouseEnter);
      map.off('mouseleave', NC_POI_DOT_LAYER_ID, onPlaceMouseLeave);
      livePlaceMarkersRef.current.forEach((m) => m.remove());
      livePlaceMarkersRef.current = [];
      liveUnitMarkersRef.current.forEach((m) => m.remove());
      liveUnitMarkersRef.current = [];
      liveStationMarkerRef.current?.remove();
      liveStationMarkerRef.current = null;
      liveZoneDraftMarkersRef.current.forEach((m) => m.remove());
      liveZoneDraftMarkersRef.current = [];
      liveReplayMarkerRef.current?.remove();
      liveReplayMarkerRef.current = null;
      liveReplayPillMarkerRef.current?.remove();
      liveReplayPillMarkerRef.current = null;
      liveReplayStartMarkerRef.current?.remove();
      liveReplayStartMarkerRef.current = null;
      liveReplayVehicleKeyRef.current = '';
      liveReplayPillKeyRef.current = '';
      livePopupRef.current?.remove();
      livePopupRef.current = null;
      map.remove();
      liveMapRef.current = null;
    };
  }, [activeTab]);

  // Resize map cleanly when split-screen toggles
  useEffect(() => {
    const tmr = window.setTimeout(() => liveMapRef.current?.resize(), 160);
    return () => window.clearTimeout(tmr);
  }, [settings.splitScreenMode]);

  // Update cursor when editing station polygon
  useEffect(() => {
    const map = liveMapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = editingZone ? 'crosshair' : '';
  }, [editingZone, activeTab]);

  // Switch between Dark / Street / Satellite / Offline styles smoothly
  useEffect(() => {
    const map = liveMapRef.current;
    if (!map) return;
    const nextKey = `${settings.offlineCacheOnly ? 'offline' : 'live'}-${settings.mapStyle}`;
    if (prevStyleKeyRef.current === nextKey) return;
    prevStyleKeyRef.current = nextKey;
    styleLoadedRef.current = false;
    map.setStyle(resolveMapStyle(settings.mapStyle, settings.offlineCacheOnly), {
      transformStyle: (_prev, next) => transformMonitorStyle(next, settings.mapStyle),
    });
  }, [settings.mapStyle, settings.offlineCacheOnly, activeTab]);

  // 3D Station geofence polygon (subtle extruded translucent perimeter + crisp outline)
  useEffect(() => {
    const map = liveMapRef.current;
    if (!map || !styleLoadedRef.current) return;

    const features: GeoJsonFeature[] = [];
    if (settings.showGeofences && effectiveZone && !editingZone) {
      if (effectiveZone.vertices && effectiveZone.vertices.length >= 3) {
        const ring = effectiveZone.vertices.map((v) => [v.lon, v.lat] as [number, number]);
        const first = ring[0];
        const last = ring[ring.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);
        features.push({
          type: 'Feature',
          properties: {name: effectiveZone.name},
          geometry: {type: 'Polygon', coordinates: [ring]},
        });
      } else if (typeof effectiveZone.lat === 'number' && typeof effectiveZone.lng === 'number') {
        features.push(
          circleToGeoJsonPolygon(
            effectiveZone.lat,
            effectiveZone.lng,
            effectiveZone.radiusMeters || 900,
          ),
        );
      }
    }

    setGeoJsonData(map, 'ops-zone-src', {type: 'FeatureCollection', features});
    if (!map.getLayer('ops-zone-extrude')) {
      map.addLayer({
        id: 'ops-zone-extrude',
        type: 'fill',
        source: 'ops-zone-src',
        paint: {
          'fill-color': '#10B981',
          'fill-opacity': 0.16,
        },
      });
    }
    if (!map.getLayer('ops-zone-line')) {
      map.addLayer({
        id: 'ops-zone-line',
        type: 'line',
        source: 'ops-zone-src',
        paint: {
          'line-color': '#34D399',
          'line-width': 2.5,
          'line-opacity': 0.95,
        },
      });
    }

    liveStationMarkerRef.current?.remove();
    liveStationMarkerRef.current = null;
    if (settings.showGeofences && effectiveZone && !editingZone) {
      const center = getStationCenter(effectiveZone);
      if (center) {
        const badgeEl = document.createElement('div');
        badgeEl.innerHTML = `<div style="display:inline-flex;align-items:center;gap:4px;background:#10B981;color:#FFFFFF;font-size:10px;font-weight:800;padding:2px 8px;border-radius:9999px;border:1.5px solid rgba(255,255,255,0.9);box-shadow:0 2px 8px rgba(0,0,0,0.45);white-space:nowrap;pointer-events:none">${escapeHtml(effectiveZone.name)}</div>`;
        liveStationMarkerRef.current = new maplibregl.Marker({
          element: badgeEl,
          anchor: 'center',
        })
          .setLngLat([center.lng, center.lat])
          .addTo(map);
      }
    }
  }, [settings.showGeofences, effectiveZone, editingZone, styleReadyTick, activeTab]);

  // Offline Egypt city/sea/road Arabic labels + 120 North Coast places (GPU polygons + dots + collision-free RTL labels)
  useEffect(() => {
    const map = liveMapRef.current;
    if (!map || !styleLoadedRef.current) return;

    livePlaceMarkersRef.current.forEach((m) => m.remove());
    livePlaceMarkersRef.current = [];

    const b = map.getBounds();
    const zoom = map.getZoom();
    const widthLimit = map.getCanvas().clientWidth || 1280;
    const heightLimit = map.getCanvas().clientHeight || 720;
    const isLightMap = settings.mapStyle === 'street';
    const placedBoxes: Array<{x1: number; y1: number; x2: number; y2: number}> = [];

    // 1. Egypt & North Coast Road/Gate/Corridor Arabic Labels
    //    (online shows key streets, highways, toll gates & airports along Km 21 → Ras El Hekma;
    //     offline shows all embedded cities, seas, districts & streets too)
    {
      const showAllOffline = settings.offlineCacheOnly;
      const showRoadOverlays = showAllOffline || settings.mapStyle === 'satellite';
      const offlineSorted = [...OFFLINE_MAP_LABELS]
        .filter(
          (lbl) =>
            zoom >= lbl.minZoom &&
            (showAllOffline ||
              lbl.kind === 'gate' ||
              lbl.kind === 'airport' ||
              (showRoadOverlays && (lbl.kind === 'street' || lbl.kind === 'highway'))),
        )
        .sort((a, c) => c.priority - a.priority);

      for (const lbl of offlineSorted) {
        const pt = map.project([lbl.lon, lbl.lat]);
        if (pt.x < -40 || pt.x > widthLimit + 40 || pt.y < -24 || pt.y > heightLimit + 24) {
          continue;
        }
        const baseText = isAr ? lbl.nameAr : lbl.nameEn;
        const text = lbl.kind === 'airport' ? `✈ ${baseText}` : baseText;
        const fontSize =
          lbl.kind === 'sea'
            ? 12.5
            : lbl.kind === 'city'
              ? 12
              : lbl.kind === 'region'
                ? 11
                : lbl.kind === 'town' || lbl.kind === 'district'
                  ? 10.8
                  : lbl.kind === 'airport' || lbl.kind === 'gate' || lbl.kind === 'hub'
                    ? 10.5
                    : 10;
        const estW = Math.max(52, text.length * (fontSize * 0.62) + 14);
        const estH = fontSize + 8;
        const box = {
          x1: pt.x - estW / 2 - 6,
          x2: pt.x + estW / 2 + 6,
          y1: pt.y - estH / 2 - 4,
          y2: pt.y + estH / 2 + 4,
        };
        let collides = false;
        for (let i = 0; i < placedBoxes.length; i++) {
          const other = placedBoxes[i];
          if (box.x1 < other.x2 && box.x2 > other.x1 && box.y1 < other.y2 && box.y2 > other.y1) {
            collides = true;
            break;
          }
        }
        if (collides) continue;
        placedBoxes.push(box);

        const halo = isLightMap
          ? '0 1px 3px #FFFFFF,0 0 6px #FFFFFF,1px 0 2px #FFFFFF,-1px 0 2px #FFFFFF'
          : '0 1px 3px #070D17,0 0 6px #070D17,1px 0 2px #070D17,-1px 0 2px #070D17';
        const color = isLightMap
          ? lbl.kind === 'sea' || lbl.kind === 'lake'
            ? '#0369A1'
            : lbl.kind === 'airport'
              ? '#0284C7'
              : lbl.kind === 'gate'
                ? '#B45309'
                : lbl.kind === 'highway' || lbl.kind === 'street'
                  ? '#1D4ED8'
                  : lbl.kind === 'region'
                    ? '#0F766E'
                    : lbl.kind === 'city'
                      ? '#0F172A'
                      : lbl.kind === 'district' || lbl.kind === 'town' || lbl.kind === 'hub'
                        ? '#1E293B'
                        : '#475569'
          : lbl.kind === 'sea' || lbl.kind === 'lake'
            ? '#4F7CB8'
            : lbl.kind === 'airport'
              ? '#38BDF8'
              : lbl.kind === 'gate'
                ? '#FBBF24'
                : lbl.kind === 'highway' || lbl.kind === 'street'
                  ? '#93C5FD'
                  : lbl.kind === 'region'
                    ? '#5EEAD4'
                    : lbl.kind === 'city'
                      ? '#F8FAFC'
                      : lbl.kind === 'district' || lbl.kind === 'town' || lbl.kind === 'hub'
                        ? '#E2E8F0'
                        : '#CBD5E1';

        const el = document.createElement('div');
        el.dir = isAr ? 'rtl' : 'ltr';
        el.style.cssText = `pointer-events:none;white-space:nowrap;font-size:${fontSize}px;font-weight:${
          lbl.kind === 'city' || lbl.kind === 'sea' || lbl.kind === 'airport' ? 800 : 700
        };letter-spacing:${lbl.kind === 'sea' ? '0.04em' : 'normal'};font-style:${
          lbl.kind === 'sea' || lbl.kind === 'lake' ? 'italic' : 'normal'
        };color:${color};text-shadow:${halo};opacity:${lbl.kind === 'region' ? 0.85 : 0.96};`;
        el.textContent = text;

        livePlaceMarkersRef.current.push(
          new maplibregl.Marker({
            element: el,
            anchor: 'center',
            rotationAlignment: 'viewport',
            pitchAlignment: 'viewport',
          })
            .setLngLat([lbl.lon, lbl.lat])
            .addTo(map),
        );
      }
    }

    if (!settings.showLandmarks) {
      visiblePlacesRef.current = [];
      setGeoJsonData(map, 'ops-places-src', emptyFeatureCollection());
      setGeoJsonData(map, 'ops-places-pt-src', emptyFeatureCollection());
      return;
    }

    const visiblePlaces = placesForMapViewport(
      {south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast()},
      zoom,
      selectedPlaceId,
    );
    visiblePlacesRef.current = visiblePlaces;

    const polyFeatures: GeoJsonFeature[] = visiblePlaces.map((place) => {
      const color = SECTOR_COLOR_BY_ID[place.sectorId];
      const isSelected = place.id === selectedPlaceId;
      const ring = place.polygon.map(([lat, lng]) => [lng, lat] as [number, number]);
      if (ring.length > 0) {
        const first = ring[0];
        const last = ring[ring.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);
      }
      return {
        type: 'Feature',
        properties: {
          id: place.id,
          color: isSelected ? '#FFFFFF' : color,
          fillColor: color,
          fillOpacity: isSelected ? 0.34 : place.isMajorHub ? 0.18 : 0.12,
          lineWidth: isSelected ? 2.6 : place.isMajorHub ? 1.8 : 1.1,
        },
        geometry: {type: 'Polygon', coordinates: [ring]},
      };
    });

    setGeoJsonData(map, 'ops-places-src', {type: 'FeatureCollection', features: polyFeatures});
    if (!map.getLayer('ops-places-fill')) {
      map.addLayer({
        id: 'ops-places-fill',
        type: 'fill',
        source: 'ops-places-src',
        paint: {
          'fill-color': ['get', 'fillColor'],
          'fill-opacity': ['get', 'fillOpacity'],
        },
      });
    }
    if (!map.getLayer('ops-places-line')) {
      map.addLayer({
        id: 'ops-places-line',
        type: 'line',
        source: 'ops-places-src',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['get', 'lineWidth'],
          'line-opacity': 0.8,
        },
      });
    }

    // Single GPU WebGL circle layer renders ALL dots with zero DOM cost
    const pointFeatures: GeoJsonFeature[] = visiblePlaces.map((place) => {
      const color = SECTOR_COLOR_BY_ID[place.sectorId];
      const isSelected = place.id === selectedPlaceId;
      return {
        type: 'Feature',
        properties: {
          id: place.id,
          color,
          radius: isSelected ? 6.5 : place.isMajorHub ? 5 : 3.8,
          strokeColor: '#FFFFFF',
          strokeWidth: isSelected ? 2.2 : 1.4,
        },
        geometry: {type: 'Point', coordinates: [place.lon, place.lat]},
      };
    });

    setGeoJsonData(map, 'ops-places-pt-src', {type: 'FeatureCollection', features: pointFeatures});
    if (!map.getLayer('ops-places-dot-layer')) {
      map.addLayer({
        id: 'ops-places-dot-layer',
        type: 'circle',
        source: 'ops-places-pt-src',
        paint: {
          'circle-radius': ['get', 'radius'],
          'circle-color': ['get', 'color'],
          'circle-stroke-color': ['get', 'strokeColor'],
          'circle-stroke-width': ['get', 'strokeWidth'],
        },
      });
    }

    const openPlacePopup = (place: NorthCoastPlace) => {
      const color = SECTOR_COLOR_BY_ID[place.sectorId];
      const sector = SECTOR_BY_ID[place.sectorId];
      const sideText = place.coastSide === 'BAHARI' ? 'بحري' : 'قبلي';
      livePopupRef.current?.remove();
      livePopupRef.current = new maplibregl.Popup({offset: 12, maxWidth: '260px'})
        .setLngLat([place.lon, place.lat])
        .setHTML(
          `<div dir="rtl" style="font-size:12px;line-height:1.55;min-width:170px">
            <div style="font-weight:800;color:#F8FAFC">${escapeHtml(place.nameAr)}</div>
            <div style="font-size:11px;color:#CBD5E1">${escapeHtml(place.kmLabel)} • ${sideText}${place.isMajorHub ? ' • رئيسي' : ''}</div>
            <div style="display:inline-flex;align-items:center;gap:5px;margin-top:5px;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;background:${color}2e;color:#F8FAFC;border:1px solid ${color}">${escapeHtml(sector.nameAr)}</div>
            <div style="font-family:monospace;font-size:10px;color:#94A3B8;margin-top:5px">${place.lat.toFixed(4)}, ${place.lon.toFixed(4)}</div>
          </div>`,
        )
        .addTo(map);
    };

    // Screen-space collision-avoiding Arabic RTL labels (crisp, connected, zero overlap, zero blur)
    const prioritized = [...visiblePlaces].sort((a, c) => {
      const scoreA = a.id === selectedPlaceId ? 3 : a.isMajorHub ? 2 : 1;
      const scoreC = c.id === selectedPlaceId ? 3 : c.isMajorHub ? 2 : 1;
      return scoreC - scoreA;
    });
    const maxLabels = zoom >= 13 ? 120 : zoom >= 11.5 ? 85 : zoom >= 10 ? 58 : 36;
    let labelCount = 0;

    for (const place of prioritized) {
      if (labelCount >= maxLabels) break;
      const isSelected = place.id === selectedPlaceId;
      const pt = map.project([place.lon, place.lat]);
      if (!isSelected && (pt.x < -20 || pt.x > widthLimit + 20 || pt.y < -16 || pt.y > heightLimit + 16)) {
        continue;
      }

      const baseLabelText = isAr ? place.nameAr : place.nameEn || place.nameAr;
      const labelText =
        zoom >= 11.2 && place.kmLabel ? `${baseLabelText} · ${place.kmLabel}` : baseLabelText;
      const estWidth = Math.max(46, labelText.length * 6.4 + 16);
      const estHeight = isSelected ? 22 : 19;
      const padX = 4;
      const padY = 3;
      const box = {
        x1: pt.x - estWidth / 2 - padX,
        x2: pt.x + estWidth / 2 + padX,
        y1: pt.y - 10 - estHeight - padY,
        y2: pt.y - 6 + padY,
      };

      if (!isSelected) {
        let collides = false;
        for (let i = 0; i < placedBoxes.length; i++) {
          const other = placedBoxes[i];
          if (box.x1 < other.x2 && box.x2 > other.x1 && box.y1 < other.y2 && box.y2 > other.y1) {
            collides = true;
            break;
          }
        }
        if (collides) continue;
      }

      placedBoxes.push(box);
      labelCount++;

      const color = SECTOR_COLOR_BY_ID[place.sectorId];
      const placeHalo = isLightMap
        ? '0 1px 3px #FFFFFF,0 0 6px #FFFFFF,1px 0 2px #FFFFFF,-1px 0 2px #FFFFFF'
        : '0 1px 3px #070D17,0 0 6px #070D17,1px 0 2px #070D17,-1px 0 2px #070D17';
      const placeColor = isLightMap ? '#202124' : place.isMajorHub ? '#F8FAFC' : '#E2E8F0';
      const el = document.createElement('div');
      el.style.cursor = 'pointer';
      el.dir = isAr ? 'rtl' : 'ltr';
      el.style.cssText = isSelected
        ? `cursor:pointer;white-space:nowrap;font-size:11px;font-weight:700;line-height:1.25;padding:2px 7px;border-radius:6px;color:#F8FAFC;background:${color};border:1px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.5);`
        : `cursor:pointer;white-space:nowrap;font-size:${place.isMajorHub ? 10.5 : 9.5}px;font-weight:${place.isMajorHub ? 700 : 600};line-height:1.25;padding:0 2px;color:${placeColor};text-shadow:${placeHalo};`;
      el.textContent = labelText;

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setSelectedPlaceId(place.id);
        openPlacePopup(place);
      });

      const marker = new maplibregl.Marker({
        element: el,
        anchor: 'bottom',
        offset: [0, -8],
        rotationAlignment: 'viewport',
        pitchAlignment: 'viewport',
      })
        .setLngLat([place.lon, place.lat])
        .addTo(map);
      livePlaceMarkersRef.current.push(marker);
    }
  }, [
    settings.showLandmarks,
    settings.offlineCacheOnly,
    settings.mapStyle,
    selectedPlaceId,
    viewportTick,
    isAr,
    styleReadyTick,
    activeTab,
  ]);

  // Danger Hotspot Heatmap layer (smooth WebGL radial glow)
  useEffect(() => {
    const map = liveMapRef.current;
    if (!map || !styleLoadedRef.current) return;

    const features: GeoJsonFeature[] = [];
    if (settings.showHeatmap) {
      allEvents.forEach((ev) => {
        if (ev.type !== 'speeding' && ev.type !== 'braking' && ev.type !== 'swerving') return;
        features.push({
          type: 'Feature',
          properties: {weight: ev.severity === 'high' ? 1 : 0.65},
          geometry: {type: 'Point', coordinates: [ev.lng, ev.lat]},
        });
      });
    }

    setGeoJsonData(map, 'ops-heat-src', {type: 'FeatureCollection', features});
    if (!map.getLayer('ops-heat-layer')) {
      map.addLayer({
        id: 'ops-heat-layer',
        type: 'heatmap',
        source: 'ops-heat-src',
        paint: {
          'heatmap-weight': ['coalesce', ['get', 'weight'], 0.7],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 6, 1, 15, 2.5],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 6, 18, 13, 36, 16, 52],
          'heatmap-opacity': 0.72,
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0,
            'rgba(0,0,0,0)',
            0.25,
            'rgba(139,92,246,0.55)',
            0.6,
            'rgba(245,158,11,0.8)',
            1,
            'rgba(239,68,68,0.95)',
          ],
        },
      });
    }
  }, [settings.showHeatmap, allEvents, styleReadyTick, activeTab]);

  // Polygon draft editor with draggable MapLibre vertex handles
  useEffect(() => {
    const map = liveMapRef.current;
    if (!map || !styleLoadedRef.current) return;

    liveZoneDraftMarkersRef.current.forEach((m) => m.remove());
    liveZoneDraftMarkersRef.current = [];

    const features: GeoJsonFeature[] = [];
    if (editingZone && zoneVerticesDraft.length >= 2) {
      const coords = zoneVerticesDraft.map((v) => [v.lon, v.lat] as [number, number]);
      if (coords.length >= 3) {
        const ring = [...coords, coords[0]];
        features.push({
          type: 'Feature',
          properties: {},
          geometry: {type: 'Polygon', coordinates: [ring]},
        });
      } else {
        features.push({
          type: 'Feature',
          properties: {},
          geometry: {type: 'LineString', coordinates: coords},
        });
      }
    }

    setGeoJsonData(map, 'ops-zone-draft-src', {type: 'FeatureCollection', features});
    if (!map.getLayer('ops-zone-draft-fill')) {
      map.addLayer({
        id: 'ops-zone-draft-fill',
        type: 'fill',
        source: 'ops-zone-draft-src',
        paint: {'fill-color': '#4ADE80', 'fill-opacity': 0.22},
      });
    }
    if (!map.getLayer('ops-zone-draft-line')) {
      map.addLayer({
        id: 'ops-zone-draft-line',
        type: 'line',
        source: 'ops-zone-draft-src',
        paint: {
          'line-color': '#4ADE80',
          'line-width': 2.5,
          'line-dasharray': [2, 2],
        },
      });
    }

    if (editingZone) {
      zoneVerticesDraft.forEach((pt, idx) => {
        const el = document.createElement('div');
        el.innerHTML = `<div style="width:18px;height:18px;border-radius:9999px;background:#10B981;border:2px solid #FFFFFF;color:#FFFFFF;font-size:9px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.55);cursor:grab">${idx + 1}</div>`;
        const marker = new maplibregl.Marker({element: el, draggable: true, anchor: 'center'})
          .setLngLat([pt.lon, pt.lat])
          .addTo(map);
        marker.on('dragend', () => {
          const ll = marker.getLngLat();
          setZoneVerticesDraft((prev) =>
            prev.map((item, i) => (i === idx ? {lat: ll.lat, lon: ll.lng} : item)),
          );
        });
        liveZoneDraftMarkersRef.current.push(marker);
      });
    }
  }, [editingZone, zoneVerticesDraft, styleReadyTick, activeTab]);

  // Render glowing 3D-compatible speed trails, accuracy halos & realistic shaded vehicle/person markers
  useEffect(() => {
    const map = liveMapRef.current;
    if (!map || !styleLoadedRef.current) return;

    liveUnitMarkersRef.current.forEach((m) => m.remove());
    liveUnitMarkersRef.current = [];

    const casingColor = settings.mapStyle === 'dark' ? '#0F172A' : '#FFFFFF';
    const casingFeatures: GeoJsonFeature[] = [];
    const segmentFeatures: GeoJsonFeature[] = [];
    const accuracyFeatures: GeoJsonFeature[] = [];

    visibleUnits.forEach((unit) => {
      const isSelected = selectedUid === unit.uid;
      const shouldDrawTrail = settings.showTrails !== false && (!settings.isolateSelectedTrace || isSelected);
      const showSpeed =
        unit.role === 'driver' ? settings.showDriverSpeeds : !settings.operationsLocationOnly;

      const pts = effectiveTrails[unit.uid] || [];
      if (shouldDrawTrail && pts.length >= 2) {
        casingFeatures.push({
          type: 'Feature',
          properties: {
            color: casingColor,
            width: isSelected ? 13 : 9,
          },
          geometry: {
            type: 'LineString',
            coordinates: pts.map((p) => [p.longitude, p.latitude]),
          },
        });
        const segWidth = isSelected ? 6.5 : 4.2;
        let runColor: string | null = null;
        let runCoords: Array<[number, number]> = [];
        for (let i = 1; i < pts.length; i++) {
          const prev = pts[i - 1];
          const curr = pts[i];
          const col =
            isSelected || settings.isolateSelectedTrace
              ? showSpeed
                ? speedBandColor(Math.round(curr.speedMps * 3.6), settings.speedLimitKmh)
                : unit.trackColor
              : unit.trackColor;
          if (col === runColor) {
            runCoords.push([curr.longitude, curr.latitude]);
          } else {
            if (runColor !== null && runCoords.length >= 2) {
              segmentFeatures.push({
                type: 'Feature',
                properties: {color: runColor, width: segWidth},
                geometry: {type: 'LineString', coordinates: runCoords},
              });
            }
            runColor = col;
            runCoords = [
              [prev.longitude, prev.latitude],
              [curr.longitude, curr.latitude],
            ];
          }
        }
        if (runColor !== null && runCoords.length >= 2) {
          segmentFeatures.push({
            type: 'Feature',
            properties: {color: runColor, width: segWidth},
            geometry: {type: 'LineString', coordinates: runCoords},
          });
        }

        // Start Pin on selected trail (hidden while on-map replay renders its own Start badge)
        if (isSelected && mapReplayUid !== unit.uid) {
          const startEl = document.createElement('div');
          startEl.innerHTML = `<div style="display:inline-flex;align-items:center;gap:4px;background:rgba(11,18,32,0.94);color:#F8FAFC;border:1.5px solid #10B981;font-size:10px;font-weight:700;padding:2px 8px;border-radius:9999px;white-space:nowrap"><span style="width:7px;height:7px;border-radius:9999px;background:#10B981;flex-shrink:0"></span><span>${isAr ? 'البداية' : 'Start'}</span></div>`;
          liveUnitMarkersRef.current.push(
            new maplibregl.Marker({element: startEl, anchor: 'center'})
              .setLngLat([pts[0].longitude, pts[0].latitude])
              .addTo(map),
          );
        }
      }

      if (isSelected && unit.accuracyMeters > 5) {
        accuracyFeatures.push(circleToGeoJsonPolygon(unit.lat, unit.lng, unit.accuracyMeters));
      }

      const isOver = showSpeed && unit.speedKmh !== null && unit.speedKmh > settings.speedLimitKmh;
      const col =
        showSpeed && unit.isBrakingNow
          ? '#F59E0B'
          : isOver
            ? '#EF4444'
            : unit.role === 'ops'
              ? '#2B6EF2'
              : unit.status === 'moving'
                ? '#10B981'
                : unit.status === 'stopped'
                  ? '#F59E0B'
                  : '#64748B';

      const avatarType = resolveUnitAvatarType(unit.uid, unit.role, avatarOverrides);
      const isVehicle = avatarType === 'suzuki' || avatarType === 'truck';
      const speedText = showSpeed ? `${unit.speedKmh ?? 0}` : '';
      const svgHtml = buildUnitAvatarSvg(avatarType, col, isSelected, {
        moving: unit.status === 'moving',
        braking: showSpeed && unit.isBrakingNow,
      });
      const opsLocationBadge = unit.role === 'ops' && !showSpeed;
      const isActiveLongStop = unit.activeStopMin !== null && unit.activeStopMin > 5;

      const openUnitPopup = () => {
        setSelectedUid(unit.uid);
        setShowUnitCard(true);
        livePopupRef.current?.remove();
        livePopupRef.current = new maplibregl.Popup({offset: 28, maxWidth: '280px'})
          .setLngLat([unit.lng, unit.lat])
          .setHTML(
            `<div style="font-size:12px;line-height:1.55">
              <strong>${escapeHtml(unit.name)}</strong> <span style="opacity:0.7">(${getAvatarLabel(avatarType, isAr)})</span><br/>
              ${
                showSpeed
                  ? `${isAr ? 'السرعة' : 'Speed'}: <b>${unit.speedKmh ?? 0} km/h</b> · ${isAr ? 'السلامة' : 'Safety'}: <b>${unit.safetyScorePct}%</b>`
                  : isAr ? 'أوبريشن — الموقع فقط' : 'Location Only • Ops'
              }<br/>
              ${isActiveLongStop ? `<span style="color:#FBBF24;font-weight:700">⏳ ${isAr ? `متوقف منذ ${formatDurationMinutes(unit.activeStopMin!, true)} (>5د)` : `Stopped ${formatDurationMinutes(unit.activeStopMin!, false)} (>5m)`}</span><br/>` : ''}
              <span style="color:#CBD5E1">${escapeHtml(unit.addressLabel || '')}</span><br/>
              <span style="color:#94A3B8">${escapeHtml(isAr ? unit.headingAr : unit.headingEn)} · GPS: ${unit.signalHealth} (±${Math.round(unit.accuracyMeters)}m)</span><br/>
              <span style="color:${unit.insideZone ? '#34D399' : '#FB923C'}">${unit.insideZone ? (isAr ? 'داخل نطاق المحطة' : 'In Station') : isAr ? 'خارج نطاق المحطة' : 'Out of Station'}</span>
            </div>`,
          )
          .addTo(map);
        map.easeTo({center: [unit.lng, unit.lat], duration: 500});
      };

      // 1) Realistic 3D Vehicle/Person Marker (vehicles align flat on the 3D road & rotate to heading!)
      const bodyEl = document.createElement('div');
      bodyEl.style.cursor = 'pointer';
      bodyEl.style.display = 'flex';
      bodyEl.style.alignItems = 'center';
      bodyEl.style.justifyContent = 'center';
      bodyEl.innerHTML = svgHtml;
      bodyEl.addEventListener('click', (ev) => {
        ev.stopPropagation();
        openUnitPopup();
      });

      const bodyMarker = new maplibregl.Marker({
        element: bodyEl,
        anchor: isVehicle ? 'center' : 'bottom',
        rotationAlignment: isVehicle ? 'map' : 'viewport',
        pitchAlignment: isVehicle ? 'map' : 'viewport',
        rotation: isVehicle ? Math.round(unit.bearing) : 0,
      })
        .setLngLat([unit.lng, unit.lat])
        .addTo(map);
      liveUnitMarkersRef.current.push(bodyMarker);

      // 2) Crisp Mobile-Style Floating Unit Callout (red pill when Out of Station, clean dark pill otherwise)
      const labelEl = document.createElement('div');
      labelEl.style.cursor = 'pointer';
      const isSelf = unit.uid === actorUid;
      const isOut = !unit.insideZone && !isSelf;
      if (isOut) {
        labelEl.innerHTML = `<div style="display:inline-flex;align-items:center;gap:5px;background:#DC2626;color:#FFFFFF;font-size:10.5px;font-weight:700;padding:2.5px 9px;border-radius:9999px;white-space:nowrap;border:1.5px solid #FFFFFF;">
          <span>${escapeHtml(unit.name)} · ${isAr ? 'خارج المحطة' : 'Out of Station'}</span>
        </div>`;
      } else if (isSelf && !isSelected) {
        labelEl.innerHTML = `<div style="display:inline-flex;align-items:center;gap:4px;background:#0E172A;color:#F8FAFC;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:7px;white-space:nowrap;border:1px solid rgba(255,255,255,0.28);">
          <span>${isAr ? 'أنت' : 'You'}</span>
        </div>`;
      } else {
        labelEl.innerHTML = `<div style="display:inline-flex;align-items:center;gap:5px;background:rgba(14,23,42,0.94);color:#F8FAFC;font-size:10.5px;font-weight:600;padding:2px 8px;border-radius:8px;white-space:nowrap;border:1px solid ${isSelected ? '#2B6EF2' : isActiveLongStop ? '#F59E0B' : 'rgba(255,255,255,0.22)'};">
          <span style="width:6px;height:6px;border-radius:9999px;background:${col};flex-shrink:0"></span>
          <span>${isSelf ? (isAr ? 'أنت' : 'You') : escapeHtml(unit.name)}</span>
          ${isActiveLongStop ? `<span style="font-size:9.5px;font-weight:700;color:#FBBF24;border-inline-start:1px solid rgba(255,255,255,0.18);padding-inline-start:5px">${isAr ? `وقف ${formatDurationMinutes(unit.activeStopMin!, true)}` : `${formatDurationMinutes(unit.activeStopMin!, false)}`}</span>` : ''}
          ${speedText ? `<span style="font-family:ui-monospace,monospace;font-size:10px;color:${isOver ? '#FCA5A5' : '#CBD5E1'};border-inline-start:1px solid rgba(255,255,255,0.18);padding-inline-start:5px">${speedText} km/h</span>` : ''}
        </div>`;
      }
      labelEl.addEventListener('click', (ev) => {
        ev.stopPropagation();
        openUnitPopup();
      });

      const labelMarker = new maplibregl.Marker({
        element: labelEl,
        anchor: 'bottom',
        offset: [0, isVehicle ? -26 : -48],
        rotationAlignment: 'viewport',
        pitchAlignment: 'viewport',
      })
        .setLngLat([unit.lng, unit.lat])
        .addTo(map);
      liveUnitMarkersRef.current.push(labelMarker);

      // Long-stop callouts (>5m)
      const longStops = (stopsByUid[unit.uid] || []).filter((s) => s.durationMin > 5);
      longStops.forEach((s) => {
        const shortName = unit.name.split(/\s+/)[0] || unit.name;
        const durLabel = formatDurationMinutes(s.durationMin, isAr);
        const pinText = isSelected
          ? isAr ? `⏳ وقف ${durLabel}` : `⏳ Stopped ${durLabel}`
          : isAr ? `⏳ ${shortName}: وقف ${durLabel}` : `⏳ ${shortName}: ${durLabel}`;
        const bg = s.isActive ? '#F59E0B' : '#EA580C';
        const fg = s.isActive ? '#0B1220' : '#FFFFFF';
        const stopEl = document.createElement('div');
        stopEl.style.cursor = 'pointer';
        stopEl.innerHTML = `<div style="display:inline-flex;align-items:center;gap:4px;background:${bg};color:${fg};border:1.5px solid #FFFFFF;font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:7px;box-shadow:0 4px 12px rgba(0,0,0,0.5);white-space:nowrap">${escapeHtml(pinText)}</div>`;
        stopEl.addEventListener('click', (ev) => {
          ev.stopPropagation();
          setSelectedUid(unit.uid);
          livePopupRef.current?.remove();
          livePopupRef.current = new maplibregl.Popup({offset: 12, maxWidth: '280px'})
            .setLngLat([s.lng, s.lat])
            .setHTML(
              `<div style="font-size:12px;line-height:1.55">
                <strong>⏳ ${isAr ? 'توقف طويل (+5 دقائق)' : 'Long Stop (>5 min)'} · ${escapeHtml(unit.name)}</strong><br/>
                <span>${isAr ? 'المدة' : 'Duration'}: <b>${escapeHtml(durLabel)}</b></span><br/>
                <span style="color:#CBD5E1">${
                  s.isActive
                    ? isAr
                      ? `من ${formatClockTime(s.startMs, 'ar')} إلى الآن (متوقف حالياً)`
                      : `From ${formatClockTime(s.startMs, 'en')} to Now (Active)`
                    : isAr
                      ? `من ${formatClockTime(s.startMs, 'ar')} إلى ${formatClockTime(s.endMs, 'ar')}`
                      : `From ${formatClockTime(s.startMs, 'en')} to ${formatClockTime(s.endMs, 'en')}`
                }</span>
                ${s.addressLabel ? `<br/><span style="color:#94A3B8">📍 ${escapeHtml(s.addressLabel)}</span>` : ''}
              </div>`,
            )
            .addTo(map);
        });
        liveUnitMarkersRef.current.push(
          new maplibregl.Marker({
            element: stopEl,
            anchor: 'center',
            offset: [0, s.isActive ? 28 : 0],
          })
            .setLngLat([s.lng, s.lat])
            .addTo(map),
        );
      });

      // Road events on selected unit trail
      if (isSelected) {
        const unitEvents = (eventsByUid[unit.uid] || []).filter((ev) => {
          if (!showSpeed && (ev.type === 'speeding' || ev.type === 'braking' || ev.type === 'swerving')) {
            return false;
          }
          if (ev.type === 'stopped' && (ev.durationMin ?? 0) > 5) return false;
          return ev.type !== 'gps_off';
        });

        unitEvents.slice(0, 18).forEach((ev) => {
          const pinMeta =
            ev.type === 'speeding'
              ? {label: `⚡ ${ev.speedKmh ?? ''}`, bg: '#1E293B', fg: '#FFFFFF', border: '#EF4444', dot: '#EF4444'}
              : ev.type === 'braking'
                ? {label: isAr ? 'فرملة' : 'Brake', bg: '#111827', fg: '#F8FAFC', border: '#F59E0B', dot: '#F59E0B'}
                : ev.type === 'swerving'
                  ? {label: isAr ? 'غرز' : 'Swerve', bg: '#1E1B4B', fg: '#FFFFFF', border: '#8B5CF6', dot: '#8B5CF6'}
                  : ev.type === 'geofence_in'
                    ? {label: isAr ? 'دخول' : 'In', bg: '#064E3B', fg: '#FFFFFF', border: '#10B981', dot: '#10B981'}
                    : ev.type === 'outside_zone'
                      ? {label: isAr ? 'خروج' : 'Out', bg: '#7C2D12', fg: '#FFFFFF', border: '#F97316', dot: '#F97316'}
                      : {
                          label: `${ev.durationMin ?? 1}m`,
                          bg: ev.isActive ? '#F59E0B' : '#0EA5E9',
                          fg: ev.isActive ? '#0B1220' : '#FFFFFF',
                          border: '#FFFFFF',
                          dot: '#FFFFFF',
                        };
          const evEl = document.createElement('div');
          evEl.style.cursor = 'pointer';
          evEl.innerHTML = `<div style="display:inline-flex;align-items:center;gap:4px;background:${pinMeta.bg};color:${pinMeta.fg};border:1.5px solid ${pinMeta.border};font-family:ui-monospace,monospace;font-size:10px;font-weight:700;padding:1.5px 7px;border-radius:9999px;box-shadow:0 3px 10px rgba(0,0,0,0.45);white-space:nowrap"><span style="width:5px;height:5px;border-radius:9999px;background:${pinMeta.dot};flex-shrink:0"></span><span>${escapeHtml(pinMeta.label)}</span></div>`;
          evEl.addEventListener('click', (clickEv) => {
            clickEv.stopPropagation();
            livePopupRef.current?.remove();
            livePopupRef.current = new maplibregl.Popup({offset: 10, maxWidth: '260px'})
              .setLngLat([ev.lng, ev.lat])
              .setHTML(
                `<div style="font-size:12px;line-height:1.5">
                  <strong>${escapeHtml(isAr ? ev.messageAr : ev.messageEn)}</strong><br/>
                  <span style="color:#CBD5E1">${formatClockTime(ev.timestampMs, lang)}${ev.addressLabel ? ` · ${escapeHtml(ev.addressLabel)}` : ''}</span>
                </div>`,
              )
              .addTo(map);
          });
          liveUnitMarkersRef.current.push(
            new maplibregl.Marker({element: evEl, anchor: 'center'})
              .setLngLat([ev.lng, ev.lat])
              .addTo(map),
          );
        });
      }
    });

    setGeoJsonData(map, 'ops-accuracy-src', {type: 'FeatureCollection', features: accuracyFeatures});
    if (!map.getLayer('ops-accuracy-fill')) {
      map.addLayer({
        id: 'ops-accuracy-fill',
        type: 'fill',
        source: 'ops-accuracy-src',
        paint: {'fill-color': '#38BDF8', 'fill-opacity': 0.12},
      });
    }
    if (!map.getLayer('ops-accuracy-line')) {
      map.addLayer({
        id: 'ops-accuracy-line',
        type: 'line',
        source: 'ops-accuracy-src',
        paint: {'line-color': '#38BDF8', 'line-width': 1.2, 'line-opacity': 0.6},
      });
    }

    setGeoJsonData(map, 'ops-trails-casing-src', {type: 'FeatureCollection', features: casingFeatures});
    if (!map.getLayer('ops-trails-casing-layer')) {
      map.addLayer({
        id: 'ops-trails-casing-layer',
        type: 'line',
        source: 'ops-trails-casing-src',
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['get', 'width'],
          'line-opacity': 0.68,
        },
      });
    }

    setGeoJsonData(map, 'ops-trails-seg-src', {type: 'FeatureCollection', features: segmentFeatures});
    if (!map.getLayer('ops-trails-seg-layer')) {
      map.addLayer({
        id: 'ops-trails-seg-layer',
        type: 'line',
        source: 'ops-trails-seg-src',
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['get', 'width'],
          'line-opacity': 0.94,
        },
      });
    }
  }, [
    visibleUnits,
    effectiveTrails,
    eventsByUid,
    stopsByUid,
    settings,
    selectedUid,
    mapReplayUid,
    avatarOverrides,
    isAr,
    lang,
    styleReadyTick,
    activeTab,
  ]);

  // --- DIRECT ON-MAP 60FPS PLAYBACK (LIVE_MAP) ---
  const mapReplayUnit = useMemo(
    () => fleetUnits.find((u) => u.uid === mapReplayUid) || null,
    [fleetUnits, mapReplayUid],
  );
  const mapReplayTrail = useMemo<MemberTrailPoint[]>(() => {
    if (!mapReplayUid) return [];
    const pts = effectiveTrails[mapReplayUid] || [];
    return pts.length >= 2 ? pts : calibrationTrail;
  }, [mapReplayUid, effectiveTrails, calibrationTrail]);
  const mapReplayUsingCalibration =
    Boolean(mapReplayUid) && (effectiveTrails[mapReplayUid!] || []).length < 2;
  const mapReplayShowSpeed = mapReplayUnit
    ? mapReplayUnit.role === 'driver'
      ? settings.showDriverSpeeds
      : !settings.operationsLocationOnly
    : mapReplayUsingCalibration;
  const mapReplayState = useMemo(() => {
    if (!mapReplayUid || mapReplayTrail.length === 0) return null;
    const continuousIdx = Math.max(0, Math.min(1, mapReplayProgress)) * Math.max(0, mapReplayTrail.length - 1);
    return interpolatePlaybackPose(mapReplayTrail, continuousIdx);
  }, [mapReplayUid, mapReplayTrail, mapReplayProgress]);

  const mapReplayMarkers = useMemo(() => {
    if (!mapReplayUid || mapReplayTrail.length < 2) return [];
    const startTs = mapReplayTrail[0].timestampMillis;
    const endTs = mapReplayTrail[mapReplayTrail.length - 1].timestampMillis;
    const span = Math.max(1, endTs - startTs);
    return (eventsByUid[mapReplayUid] || [])
      .filter((e) => {
        if (e.type === 'geofence_in' || e.type === 'gps_off') return false;
        if (!mapReplayShowSpeed && (e.type === 'speeding' || e.type === 'braking' || e.type === 'swerving')) {
          return false;
        }
        return true;
      })
      .slice(0, 30)
      .map((ev) => ({
        id: ev.id,
        pos: Math.max(0, Math.min(1, (ev.timestampMs - startTs) / span)),
        color:
          ev.type === 'speeding'
            ? '#EF4444'
            : ev.type === 'braking'
              ? '#F59E0B'
              : ev.type === 'swerving'
                ? '#8B5CF6'
                : '#0EA5E9',
        label: isAr ? ev.messageAr : ev.messageEn,
      }));
  }, [mapReplayUid, mapReplayTrail, eventsByUid, mapReplayShowSpeed, isAr]);

  useEffect(() => {
    if (!mapReplayPlaying || !mapReplayUid || mapReplayTrail.length < 2 || activeTab !== 'LIVE_MAP') return;
    let raf = 0;
    let last = performance.now();
    const segRate = PLAYBACK_SEGMENTS_PER_SEC[mapReplaySpeed] || 2.4;
    const totalSegs = Math.max(1, mapReplayTrail.length - 1);
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setMapReplayProgress((p) => {
        const next = p + (dt * segRate) / totalSegs;
        if (next >= 1) {
          setMapReplayPlaying(false);
          return 1;
        }
        return next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [mapReplayPlaying, mapReplaySpeed, mapReplayUid, mapReplayTrail.length, activeTab]);

  useEffect(() => {
    const map = liveMapRef.current;
    if (!map || !styleLoadedRef.current) return;

    if (!mapReplayUid || !mapReplayState || mapReplayTrail.length < 2) {
      liveReplayMarkerRef.current?.remove();
      liveReplayMarkerRef.current = null;
      liveReplayPillMarkerRef.current?.remove();
      liveReplayPillMarkerRef.current = null;
      liveReplayStartMarkerRef.current?.remove();
      liveReplayStartMarkerRef.current = null;
      liveReplayVehicleKeyRef.current = '';
      liveReplayPillKeyRef.current = '';
      setGeoJsonData(map, 'ops-replay-full-src', emptyFeatureCollection());
      setGeoJsonData(map, 'ops-replay-done-src', emptyFeatureCollection());
      return;
    }

    // Build speed-banded full route segments for crisp colored path matching mobile video
    const fullSegments: GeoJsonFeature[] = [];
    let runColor: string | null = null;
    let runCoords: Array<[number, number]> = [];
    for (let i = 1; i < mapReplayTrail.length; i++) {
      const prev = mapReplayTrail[i - 1];
      const curr = mapReplayTrail[i];
      const segCol = mapReplayShowSpeed
        ? speedBandColor(Math.round(curr.speedMps * 3.6), settings.speedLimitKmh)
        : '#2B6EF2';
      if (segCol === runColor) {
        runCoords.push([curr.longitude, curr.latitude]);
      } else {
        if (runColor !== null && runCoords.length >= 2) {
          fullSegments.push({
            type: 'Feature',
            properties: {color: runColor},
            geometry: {type: 'LineString', coordinates: runCoords},
          });
        }
        runColor = segCol;
        runCoords = [
          [prev.longitude, prev.latitude],
          [curr.longitude, curr.latitude],
        ];
      }
    }
    if (runColor !== null && runCoords.length >= 2) {
      fullSegments.push({
        type: 'Feature',
        properties: {color: runColor},
        geometry: {type: 'LineString', coordinates: runCoords},
      });
    }

    const traveledCoords: Array<[number, number]> = mapReplayTrail
      .slice(0, mapReplayState.segmentIndex + 1)
      .map((p) => [p.longitude, p.latitude]);
    traveledCoords.push([mapReplayState.longitude, mapReplayState.latitude]);

    setGeoJsonData(map, 'ops-replay-full-src', {
      type: 'FeatureCollection',
      features: fullSegments,
    });
    if (!map.getLayer('ops-replay-full-layer')) {
      map.addLayer({
        id: 'ops-replay-full-layer',
        type: 'line',
        source: 'ops-replay-full-src',
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {'line-color': ['coalesce', ['get', 'color'], '#64748B'], 'line-width': 5.5, 'line-opacity': 0.85},
      });
    }

    setGeoJsonData(map, 'ops-replay-done-src', {
      type: 'FeatureCollection',
      features: [{type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: traveledCoords}}],
    });
    if (!map.getLayer('ops-replay-done-layer')) {
      map.addLayer({
        id: 'ops-replay-done-layer',
        type: 'line',
        source: 'ops-replay-done-src',
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {'line-color': '#38BDF8', 'line-width': 3.5, 'line-opacity': 0.95},
      });
    }

    // Green Start badge at first point
    const firstPt = mapReplayTrail[0];
    if (!liveReplayStartMarkerRef.current) {
      const startEl = document.createElement('div');
      startEl.innerHTML = `<div style="display:inline-flex;align-items:center;gap:4px;background:rgba(11,18,32,0.94);color:#F8FAFC;border:1.5px solid #10B981;font-size:10px;font-weight:700;padding:2px 8px;border-radius:9999px;box-shadow:0 3px 10px rgba(0,0,0,0.45);white-space:nowrap"><span style="width:7px;height:7px;border-radius:9999px;background:#10B981;flex-shrink:0"></span><span>${isAr ? 'البداية' : 'Start'}</span></div>`;
      liveReplayStartMarkerRef.current = new maplibregl.Marker({element: startEl, anchor: 'center'})
        .setLngLat([firstPt.longitude, firstPt.latitude])
        .addTo(map);
    } else {
      liveReplayStartMarkerRef.current.setLngLat([firstPt.longitude, firstPt.latitude]);
    }

    // In-place 60fps vehicle marker update (zero DOM destroy/recreate per frame)
    const col = mapReplayShowSpeed
      ? speedBandColor(mapReplayState.speedKmh, settings.speedLimitKmh)
      : '#2B6EF2';
    const av = mapReplayUnit
      ? resolveUnitAvatarType(mapReplayUnit.uid, mapReplayUnit.role, avatarOverrides)
      : 'suzuki';
    const isVehicle = av === 'suzuki' || av === 'truck';
    const isMoving = mapReplayState.speedKmh >= 5;
    const vKey = `${av}:${col}:${isMoving ? 1 : 0}`;

    if (!liveReplayMarkerRef.current) {
      const el = document.createElement('div');
      el.style.zIndex = '20';
      el.innerHTML = buildUnitAvatarSvg(av, col, true, {moving: isMoving});
      liveReplayVehicleKeyRef.current = vKey;
      liveReplayMarkerRef.current = new maplibregl.Marker({
        element: el,
        anchor: isVehicle ? 'center' : 'bottom',
        rotationAlignment: isVehicle ? 'map' : 'viewport',
        pitchAlignment: isVehicle ? 'map' : 'viewport',
        rotation: isVehicle ? Math.round(mapReplayState.bearing) : 0,
      })
        .setLngLat([mapReplayState.longitude, mapReplayState.latitude])
        .addTo(map);
    } else {
      if (liveReplayVehicleKeyRef.current !== vKey) {
        liveReplayVehicleKeyRef.current = vKey;
        liveReplayMarkerRef.current.getElement().innerHTML = buildUnitAvatarSvg(av, col, true, {moving: isMoving});
      }
      liveReplayMarkerRef.current.setLngLat([mapReplayState.longitude, mapReplayState.latitude]);
      if (isVehicle) liveReplayMarkerRef.current.setRotation(Math.round(mapReplayState.bearing));
    }

    // Floating live speed+time pill above moving vehicle (blue normally, red on overspeed)
    const isOver = mapReplayShowSpeed && mapReplayState.speedKmh > settings.speedLimitKmh;
    const pillBg = isOver ? '#DC2626' : '#2B6EF2';
    const pillTime = formatClockTime(mapReplayState.timestampMillis, lang);
    const pillText = mapReplayShowSpeed
      ? `${pillTime} · ${mapReplayState.speedKmh} ${isAr ? 'كم/س' : 'km/h'}`
      : `${pillTime} · ${isAr ? 'أوبريشن' : 'Ops'}`;
    const pKey = `${pillBg}|${pillText}`;

    if (!liveReplayPillMarkerRef.current) {
      const pillEl = document.createElement('div');
      pillEl.style.zIndex = '30';
      pillEl.style.pointerEvents = 'none';
      pillEl.innerHTML = `<div style="display:inline-flex;align-items:center;gap:5px;background:${pillBg};color:#FFFFFF;font-size:11px;font-weight:700;padding:3px 10px;border-radius:9999px;border:1.5px solid rgba(255,255,255,0.92);box-shadow:0 4px 12px rgba(0,0,0,0.48);white-space:nowrap;font-variant-numeric:tabular-nums"><span style="font-size:9px;line-height:1">▶</span><span>${escapeHtml(pillText)}</span></div>`;
      liveReplayPillKeyRef.current = pKey;
      liveReplayPillMarkerRef.current = new maplibregl.Marker({
        element: pillEl,
        anchor: 'bottom',
        offset: [0, isVehicle ? -26 : -48],
        rotationAlignment: 'viewport',
        pitchAlignment: 'viewport',
      })
        .setLngLat([mapReplayState.longitude, mapReplayState.latitude])
        .addTo(map);
    } else {
      if (liveReplayPillKeyRef.current !== pKey) {
        liveReplayPillKeyRef.current = pKey;
        liveReplayPillMarkerRef.current.getElement().innerHTML = `<div style="display:inline-flex;align-items:center;gap:5px;background:${pillBg};color:#FFFFFF;font-size:11px;font-weight:700;padding:3px 10px;border-radius:9999px;border:1.5px solid rgba(255,255,255,0.92);box-shadow:0 4px 12px rgba(0,0,0,0.48);white-space:nowrap;font-variant-numeric:tabular-nums"><span style="font-size:9px;line-height:1">▶</span><span>${escapeHtml(pillText)}</span></div>`;
      }
      liveReplayPillMarkerRef.current.setLngLat([mapReplayState.longitude, mapReplayState.latitude]);
    }

    // Smooth camera auto-follow while playing (pauses if user manually drags map)
    if (mapReplayPlaying && mapReplayAutoFollowRef.current) {
      map.setCenter([mapReplayState.longitude, mapReplayState.latitude]);
    }
  }, [
    mapReplayUid,
    mapReplayState,
    mapReplayPlaying,
    mapReplayTrail,
    mapReplayShowSpeed,
    settings.speedLimitKmh,
    mapReplayUnit,
    avatarOverrides,
    isAr,
    lang,
    styleReadyTick,
    activeTab,
  ]);

  const startOnMapReplay = (uid: string) => {
    const pts = effectiveTrails[uid] && effectiveTrails[uid].length >= 2 ? effectiveTrails[uid] : calibrationTrail;
    mapReplayAutoFollowRef.current = true;
    setSelectedUid(uid);
    setMapReplayUid(uid);
    setMapReplayProgress(0);
    setMapReplayPlaying(true);
    setActiveTab('LIVE_MAP');
    window.setTimeout(() => {
      const map = liveMapRef.current;
      if (!map || pts.length === 0) return;
      map.resize();
      map.flyTo({
        center: [pts[0].longitude, pts[0].latitude],
        zoom: Math.max(map.getZoom(), 14.2),
        pitch: 0,
        duration: 500,
      });
    }, 140);
  };

  // --- 360° DOSSIER & 60FPS 3D PLAYBACK ---
  const profileUnit = useMemo(() => fleetUnits.find((u) => u.uid === profileUid) || null, [fleetUnits, profileUid]);
  const profileTrail = useMemo<MemberTrailPoint[]>(() => {
    if (!profileUid) return [];
    const pts = effectiveTrails[profileUid] || [];
    return pts.length >= 2 ? pts : calibrationTrail;
  }, [profileUid, effectiveTrails, calibrationTrail]);
  const profileUsingCalibration = Boolean(profileUid) && (effectiveTrails[profileUid!] || []).length < 2;
  const replayShowSpeed = profileUnit
    ? profileUnit.role === 'driver'
      ? settings.showDriverSpeeds
      : !settings.operationsLocationOnly
    : profileUsingCalibration;
  const replayState = useMemo(() => {
    if (profileTrail.length === 0) return null;
    const continuousIdx = Math.max(0, Math.min(1, replayProgress)) * Math.max(0, profileTrail.length - 1);
    return interpolatePlaybackPose(profileTrail, continuousIdx);
  }, [profileTrail, replayProgress]);

  useEffect(() => {
    if (!replayPlaying || !profileUid || profileTrail.length < 2) return;
    let raf = 0;
    let last = performance.now();
    const segRate = PLAYBACK_SEGMENTS_PER_SEC[replaySpeed] || 2.4;
    const totalSegs = Math.max(1, profileTrail.length - 1);
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setReplayProgress((p) => {
        const next = p + (dt * segRate) / totalSegs;
        if (next >= 1) {
          setReplayPlaying(false);
          return 1;
        }
        return next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [replayPlaying, replaySpeed, profileUid, profileTrail.length]);

  profileTrailRef.current = profileTrail;

  useEffect(() => {
    if (!profileUid || !replayMapElRef.current) return;
    replayStyleLoadedRef.current = false;
    ensureMapLibreWorkerConfigured();
    const map = new maplibregl.Map({
      container: replayMapElRef.current,
      style: resolveMapStyle(settings.mapStyle, settings.offlineCacheOnly),
      transformStyle: (_prev, next) => transformMonitorStyle(next, settings.mapStyle),
      center: [28.05, 31.115],
      zoom: 10,
      pitch: 0,
      maxPitch: 60,
      dragRotate: true,
      touchPitch: false,
      attributionControl: {compact: true},
      ...getFastMapOptions(),
    });
    replayMapRef.current = map;

    const onLoad = () => {
      replayStyleLoadedRef.current = true;
      apply3DAtmosphereAndBuildings(map, settings.mapStyle);
      const trailNow = profileTrailRef.current;
      const coords: Array<[number, number]> = trailNow.map((p) => [p.longitude, p.latitude]);
      setGeoJsonData(map, 'replay-full-src', {
        type: 'FeatureCollection',
        features: coords.length >= 2 ? [{type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: coords}}] : [],
      });
      if (!map.getLayer('replay-full-layer')) {
        map.addLayer({
          id: 'replay-full-layer',
          type: 'line',
          source: 'replay-full-src',
          paint: {'line-color': '#64748B', 'line-width': 4, 'line-dasharray': [2, 2], 'line-opacity': 0.6},
        });
      }
      setGeoJsonData(map, 'replay-done-src', {
        type: 'FeatureCollection',
        features: coords.length >= 2 ? [{type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: [coords[0], coords[0]]}}] : [],
      });
      if (!map.getLayer('replay-done-layer')) {
        map.addLayer({
          id: 'replay-done-layer',
          type: 'line',
          source: 'replay-done-src',
          layout: {'line-cap': 'round', 'line-join': 'round'},
          paint: {'line-color': '#38BDF8', 'line-width': 5},
        });
      }
      if (coords.length >= 2) {
        const bounds = new maplibregl.LngLatBounds();
        coords.forEach((c) => bounds.extend(c as [number, number]));
        map.fitBounds(bounds, {padding: 36, pitch: 0, duration: 450});
      }
      setReplayStyleTick((v) => v + 1);
    };

    map.on('style.load', onLoad);
    const tmr = window.setTimeout(() => map.resize(), 160);

    return () => {
      window.clearTimeout(tmr);
      replayStyleLoadedRef.current = false;
      map.off('style.load', onLoad);
      replayMarkerRef.current?.remove();
      replayMarkerRef.current = null;
      map.remove();
      replayMapRef.current = null;
    };
  }, [profileUid, settings.mapStyle, settings.offlineCacheOnly]);

  // Keep Replay full route source in sync with live GPS updates without recreating the WebGL map
  useEffect(() => {
    const map = replayMapRef.current;
    if (!map || !replayStyleLoadedRef.current) return;
    const coords: Array<[number, number]> = profileTrail.map((p) => [p.longitude, p.latitude]);
    setGeoJsonData(map, 'replay-full-src', {
      type: 'FeatureCollection',
      features: coords.length >= 2 ? [{type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: coords}}] : [],
    });
  }, [profileTrail, replayStyleTick]);

  useEffect(() => {
    const map = replayMapRef.current;
    if (!map || !replayStyleLoadedRef.current || !replayState) return;
    const traveled: Array<[number, number]> = profileTrail
      .slice(0, replayState.segmentIndex + 1)
      .map((p) => [p.longitude, p.latitude]);
    traveled.push([replayState.longitude, replayState.latitude]);
    setGeoJsonData(map, 'replay-done-src', {
      type: 'FeatureCollection',
      features: [{type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: traveled}}],
    });

    const col = replayShowSpeed ? speedBandColor(replayState.speedKmh, settings.speedLimitKmh) : '#2B6EF2';
    const replayAvatar = profileUnit
      ? resolveUnitAvatarType(profileUnit.uid, profileUnit.role, avatarOverrides)
      : 'suzuki';
    const isVehicle = replayAvatar === 'suzuki' || replayAvatar === 'truck';
    const svg = buildUnitAvatarSvg(replayAvatar, col, true, {moving: replayState.speedKmh >= 5});

    if (!replayMarkerRef.current) {
      const el = document.createElement('div');
      el.innerHTML = svg;
      replayMarkerRef.current = new maplibregl.Marker({
        element: el,
        anchor: isVehicle ? 'center' : 'bottom',
        rotationAlignment: isVehicle ? 'map' : 'viewport',
        pitchAlignment: isVehicle ? 'map' : 'viewport',
        rotation: isVehicle ? Math.round(replayState.bearing) : 0,
      })
        .setLngLat([replayState.longitude, replayState.latitude])
        .addTo(map);
    } else {
      replayMarkerRef.current.getElement().innerHTML = svg;
      replayMarkerRef.current.setLngLat([replayState.longitude, replayState.latitude]);
      if (isVehicle) replayMarkerRef.current.setRotation(Math.round(replayState.bearing));
    }
  }, [replayState, profileTrail, replayShowSpeed, settings.speedLimitKmh, profileUnit, avatarOverrides, replayStyleTick]);

  const jumpToMapPoint = (lat: number, lng: number, uid?: string, zoom = 14.5) => {
    setActiveTab('LIVE_MAP');
    if (uid && uid !== '__corridor__') {
      setSelectedUid(uid);
      setShowUnitCard(true);
    }
    window.setTimeout(() => {
      const map = liveMapRef.current;
      if (!map) return;
      map.resize();
      map.flyTo({
        center: [lng, lat],
        zoom,
        pitch: 0,
        speed: 1.4,
        curve: 1.2,
      });
    }, 150);
  };

  const handleJumpToPlace = (place: NorthCoastPlace) => {
    setSelectedPlaceId(place.id);
    if (!settings.showLandmarks) {
      onChangeSettings({...settings, showLandmarks: true});
    }
    jumpToMapPoint(place.lat, place.lon, undefined, 14.2);
    showToast(formatPlaceFullName(place, isAr));
  };

  const handleJumpToOfflineAddress = (item: OfflineMapLabel) => {
    const title = isAr ? item.nameAr : item.nameEn;
    const gov = isAr ? item.governorateAr : item.governorateEn;
    const targetZoom =
      item.kind === 'city' ? 12.2 : item.kind === 'town' || item.kind === 'highway' ? 12.8 : 14.2;
    jumpToMapPoint(item.lat, item.lon, undefined, targetZoom);
    showToast(isAr ? `${title} — ${gov}` : `${title}, ${gov}`);
    window.setTimeout(() => {
      const map = liveMapRef.current;
      if (!map) return;
      livePopupRef.current?.remove();
      livePopupRef.current = new maplibregl.Popup({offset: 12, maxWidth: '260px'})
        .setLngLat([item.lon, item.lat])
        .setHTML(
          `<div dir="${isAr ? 'rtl' : 'ltr'}" style="font-size:12px;line-height:1.55;min-width:170px">
            <div style="font-weight:800;color:#F8FAFC">${escapeHtml(title)}</div>
            <div style="font-size:11px;color:#CBD5E1;margin-top:2px">${escapeHtml(gov)}</div>
            <div style="display:inline-flex;align-items:center;gap:5px;margin-top:5px;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;background:#38BDF824;color:#7DD3FC;border:1px solid #38BDF866">${isAr ? 'عنوان أوفلاين (مصر)' : 'Offline Egypt Address'}</div>
            <div style="font-family:monospace;font-size:10px;color:#94A3B8;margin-top:5px">${item.lat.toFixed(4)}, ${item.lon.toFixed(4)}</div>
          </div>`,
        )
        .addTo(map);
    }, 220);
  };

  const handleJumpToOfflineSearchItem = (item: OfflineSearchAddressItem) => {
    setHeaderSearchOpen(false);
    if (item.place) {
      handleJumpToPlace(item.place);
      return;
    }
    if (item.label) {
      handleJumpToOfflineAddress(item.label);
      return;
    }
    jumpToMapPoint(item.lat, item.lon, undefined, item.zoom);
    showToast(`${item.title} · ${item.subtitle}`);
  };

  const handleJumpToPoi = (poi: NorthCoastPoi, zoom = 16.5) => {
    setHeaderSearchOpen(false);
    setActiveTab('LIVE_MAP');
    upsertSinglePoi(poi);
    jumpToMapPoint(poi.lat, poi.lon, undefined, zoom);
    window.setTimeout(() => {
      const map = liveMapRef.current;
      if (!map) return;
      void syncNorthCoastPoiLayer(map, mapStyleRef.current);
      void fetchAndMergeViewportPois(map, mapStyleRef.current);
      livePopupRef.current?.remove();
      livePopupRef.current = new maplibregl.Popup({offset: 16, maxWidth: '285px'})
        .setLngLat([poi.lon, poi.lat])
        .setHTML(buildRichPoiPopupHtml(poi, isArRef.current))
        .addTo(map);
    }, 320);
  };

  const handleRescanViewportPois = async () => {
    const map = liveMapRef.current;
    if (!map) return;
    if (map.getZoom() < 11.8) {
      showToast(
        isAr
          ? 'قرّب الخريطة قليلاً لفحص كل المطاعم والمحلات بدقة'
          : 'Zoom in slightly to scan all restaurants & shops',
      );
      map.zoomTo(13, {duration: 450});
      return;
    }
    const {added} = await fetchAndMergeViewportPois(map, mapStyleRef.current, {force: true});
    showToast(
      isAr
        ? added > 0
          ? `تم اكتشاف ${added} مكان جديد (مطاعم، كافيهات، محلات)`
          : 'تم تحديث كل الأماكن المسجلة بالمنطقة'
        : added > 0
          ? `Found ${added} new registered places`
          : 'All registered places in view refreshed',
    );
  };

  const handleToggle3DTilt = () => {
    const map = liveMapRef.current;
    if (!map) return;
    const nextPitch = map.getPitch() >= 25 ? 0 : 50;
    map.easeTo({pitch: nextPitch, duration: 500});
  };

  const fitAllUnits = () => {
    const map = liveMapRef.current;
    if (!map) return;
    if (visibleUnits.length === 0) {
      const bounds = new maplibregl.LngLatBounds();
      CORRECTED_COASTLINE_PATH.forEach(([lat, lng]) => bounds.extend([lng, lat]));
      map.fitBounds(bounds, {padding: 40, pitch: 0, duration: 600});
      return;
    }
    let minLat = visibleUnits[0].lat;
    let maxLat = visibleUnits[0].lat;
    let minLng = visibleUnits[0].lng;
    let maxLng = visibleUnits[0].lng;
    for (const u of visibleUnits) {
      if (u.lat < minLat) minLat = u.lat;
      if (u.lat > maxLat) maxLat = u.lat;
      if (u.lng < minLng) minLng = u.lng;
      if (u.lng > maxLng) maxLng = u.lng;
    }
    const latMargin = Math.max(0.008, (maxLat - minLat) * 0.25);
    const lngMargin = Math.max(0.008, (maxLng - minLng) * 0.25);
    const bounds = new maplibregl.LngLatBounds(
      [minLng - lngMargin, minLat - latMargin],
      [maxLng + lngMargin, maxLat + latMargin],
    );
    map.fitBounds(bounds, {padding: 50, maxZoom: 15, pitch: 0, duration: 600});
  };

  const toggle3DTilt = () => {
    const map = liveMapRef.current;
    if (!map) return;
    const nextPitch = map.getPitch() >= 25 ? 0 : 58;
    map.easeTo({pitch: nextPitch, duration: 600});
  };

  const rotateCameraBy = (deltaDeg: number) => {
    const map = liveMapRef.current;
    if (!map) return;
    map.easeTo({bearing: map.getBearing() + deltaDeg, duration: 420});
  };

  const resetNorth = () => {
    const map = liveMapRef.current;
    if (!map) return;
    map.easeTo({bearing: 0, duration: 450});
  };

  const toggleSatelliteStyle = () => {
    const isSat = settings.mapStyle === 'satellite' && !settings.offlineCacheOnly;
    onChangeSettings({
      ...settings,
      mapStyle: isSat ? 'dark' : 'satellite',
      offlineCacheOnly: isSat,
    });
  };

  const toggleDayNightStyle = () => {
    onChangeSettings({
      ...settings,
      mapStyle: settings.mapStyle === 'dark' ? 'street' : 'dark',
    });
  };

  const handleDownloadCurrentRegionOffline = async () => {
    if (offlineDownloadState && !offlineDownloadState.done) {
      offlineDownloadAbortRef.current?.abort();
      offlineDownloadAbortRef.current = null;
      setOfflineDownloadState(null);
      showToast(isAr ? 'تم إيقاف تحميل المنطقة' : 'Region download cancelled');
      return;
    }

    const map = liveMapRef.current;
    if (!map) return;
    const b = map.getBounds();
    const boundsObj = {
      north: b.getNorth(),
      south: b.getSouth(),
      east: b.getEast(),
      west: b.getWest(),
    };
    const currentZoom = map.getZoom();
    const kinds: TileSourceKind[] =
      settings.mapStyle === 'satellite' ? ['esri'] : ['osm'];
    const controller = new AbortController();
    offlineDownloadAbortRef.current = controller;

    const result = await downloadRegionTilesOffline(
      boundsObj,
      currentZoom,
      kinds,
      (prog) => setOfflineDownloadState(prog),
      controller.signal,
    );

    if (offlineDownloadAbortRef.current === controller) {
      offlineDownloadAbortRef.current = null;
    }

    if (!controller.signal.aborted) {
      const totalSaved = result.downloadedNow + result.skippedCached;
      showToast(
        isAr
          ? `تم حفظ ${result.downloadedNow} تايل جديد (${totalSaved} متاح أوفلاين)`
          : `Cached ${result.downloadedNow} new tiles (${totalSaved} ready offline)`,
      );
      // Reload style so newly cached tiles appear immediately even in offlineCacheOnly mode
      if (liveMapRef.current) {
        styleLoadedRef.current = false;
        liveMapRef.current.setStyle(resolveMapStyle(settings.mapStyle, settings.offlineCacheOnly), {
          transformStyle: (_prev, next) => transformMonitorStyle(next, settings.mapStyle),
        });
      }
      window.setTimeout(() => {
        setOfflineDownloadState((prev) => (prev?.done ? null : prev));
      }, 2400);
    }
  };

  const analytics = useMemo(() => {
    const totalDist = fleetUnits.reduce((acc, u) => acc + u.distanceKm, 0);
    const totalIdleMin = fleetUnits.reduce((acc, u) => acc + u.idleMinutes, 0);
    const totalStops = fleetUnits.reduce((acc, u) => acc + u.stopsCount, 0);
    const maxSpd = fleetUnits.reduce((m, u) => Math.max(m, u.maxSpeedKmh), 0);
    const leaderboard = [...fleetUnits]
      .filter((u) => u.role === 'driver' && !u.isAdminMember)
      .sort((a, b) => b.distanceKm - a.distanceKm || b.safetyScorePct - a.safetyScorePct || b.shipmentsCount - a.shipmentsCount)
      .slice(0, 10);
    const speeding = allEvents.filter((e) => e.type === 'speeding').length;
    const braking = allEvents.filter((e) => e.type === 'braking').length;
    const swerving = allEvents.filter((e) => e.type === 'swerving').length;
    const outside = allEvents.filter((e) => e.type === 'outside_zone').length;
    const stopsEvents = allEvents.filter((e) => e.type === 'stopped').length;
    const gpsOff = allEvents.filter((e) => e.type === 'gps_off').length;
    return {
      totalDist: Number(totalDist.toFixed(1)),
      totalIdleMin,
      totalStops,
      maxSpd,
      leaderboard,
      speeding,
      braking,
      swerving,
      outside,
      stopsEvents,
      gpsOff,
    };
  }, [fleetUnits, allEvents]);

  const navTabs: Array<{id: MonitorTab; label: string; badge?: number; icon: React.ReactNode}> = [
    {id: 'LIVE_MAP', label: isAr ? 'الخريطة الحية' : 'Live Map', icon: <MapPin className="w-4 h-4" />},
    {id: 'FLEET', label: isAr ? 'الأسطول' : 'Fleet', badge: visibleUnits.length, icon: <Users className="w-4 h-4" />},
    {id: 'DETAILS', label: isAr ? 'التفاصيل' : 'Details', badge: fleetUnits.length, icon: <Table2 className="w-4 h-4" />},
    {id: 'RADAR', label: isAr ? 'رادار الأحداث' : 'Radar', badge: filteredRadar.length, icon: <Radar className="w-4 h-4" />},
    {id: 'ANALYTICS', label: isAr ? 'التحليل' : 'Analytics', icon: <BarChart2 className="w-4 h-4" />},
  ];

  const selectedUnitShowSpeed = selectedUnit
    ? selectedUnit.role === 'driver'
      ? settings.showDriverSpeeds
      : !settings.operationsLocationOnly
    : false;

  const emptyWorkSnapshot: MemberWorkSnapshot = {
    shipments: [],
    tasks: [],
    logs: [],
    archivedShipmentsCount: 0,
    totalShipmentsCount: 0,
  };

  const activeUnitsSummary = isAr
    ? `متحرك ${counts.moving} • متوقف ${counts.idle} • ⚡${counts.speedingNow} • 🚨${counts.outOfStation} • ${counts.all} إجمالي`
    : `Moving ${counts.moving} • Idle ${counts.idle} • ⚡${counts.speedingNow} • 🚨${counts.outOfStation} • ${counts.all} total`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0A1120] text-slate-100">
      {/* Exact Mobile Top Header (`Smart Monitor Live`) + Filter Pills */}
      <header className="px-3 sm:px-5 border-b border-slate-400/15 bg-[#0E172A] shrink-0">
        <div className="h-14 flex items-center justify-between gap-2">
          {/* Left: Back + Title + Compact Live Counts */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center text-slate-200 hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title={isAr ? 'رجوع' : 'Back'}
            >
              <ArrowLeft className={`w-5 h-5 ${isAr ? 'rotate-180' : ''}`} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-bold tracking-tight text-white whitespace-nowrap truncate">
                  {isAr ? 'Smart Monitor Live' : 'Smart Monitor Live'}
                </span>
                {targetUidSet && (
                  <span className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                    {targetUidSet.size}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium tabular-nums truncate">
                <span className="text-emerald-400">{isAr ? `متحرك ${counts.moving}` : `Moving ${counts.moving}`}</span>
                <span className="text-slate-500">·</span>
                <span className="text-amber-400">{isAr ? `متوقف ${counts.idle}` : `Idle ${counts.idle}`}</span>
                <span className="text-slate-500">·</span>
                <span className="inline-flex items-center gap-1 text-rose-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  {counts.outOfStation + counts.speedingNow}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Exact Mobile Icon Row (Search, Fit, Simulate, Leaderboard, Settings) */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setHeaderSearchOpen((v) => !v);
                window.setTimeout(() => searchInputRef.current?.focus(), 60);
              }}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                headerSearchOpen || fleetSearch
                  ? 'bg-[#2B6EF2] text-white'
                  : 'text-sky-400 hover:bg-white/10'
              }`}
              title={isAr ? 'بحث فوري' : 'Instant Search'}
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={fitAllUnits}
              className="w-9 h-9 rounded-full flex items-center justify-center text-sky-400 hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title={isAr ? 'احتواء جميع الوحدات' : 'Fit All Units'}
            >
              <Crosshair className="w-[18px] h-[18px]" />
            </button>

            {!targetUidSet && (
              <button
                type="button"
                onClick={handleToggleSimulation}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  simState
                    ? 'bg-emerald-500 text-white'
                    : 'text-emerald-400 hover:bg-emerald-500/15'
                }`}
                title={simState ? (isAr ? 'إنهاء المحاكاة' : 'End Sim') : isAr ? 'محاكاة' : 'Simulate'}
              >
                {simState ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-[18px] h-[18px]" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => setDirectoryOpen(true)}
              className="hidden sm:flex w-9 h-9 rounded-full items-center justify-center text-sky-300 hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title={isAr ? 'دليل الساحل الشمالي (120 مكان)' : 'North Coast Directory'}
            >
              <Palmtree className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setLeaderboardOpen(true)}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#F59E0B] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title={isAr ? 'ترتيب الأداء والأمان' : 'Leaderboard'}
            >
              <Trophy className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setSettingsDialogOpen(true)}
              className="w-9 h-9 rounded-full flex items-center justify-center text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
              title={isAr ? 'الإعدادات' : 'Settings'}
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Exact Mobile Horizontal Filter Pills Row */}
        <div className="pb-2.5 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
          {(
            [
              {id: 'ALL', active: roleFilter === 'ALL' && statusFilter === 'ALL', label: isAr ? `الكل (${counts.all})` : `All (${counts.all})`, onClick: () => { setRoleFilter('ALL'); setStatusFilter('ALL'); }},
              {id: 'DRIVERS', active: roleFilter === 'DRIVERS', label: isAr ? `المناديب (${counts.drivers})` : `Drivers (${counts.drivers})`, onClick: () => setRoleFilter(roleFilter === 'DRIVERS' ? 'ALL' : 'DRIVERS')},
              {id: 'OPS', active: roleFilter === 'OPERATIONS', label: isAr ? `الأوبريشن (${counts.ops})` : `Operations (${counts.ops})`, onClick: () => setRoleFilter(roleFilter === 'OPERATIONS' ? 'ALL' : 'OPERATIONS')},
              {id: 'MOVING', active: statusFilter === 'MOVING', label: isAr ? `متحرك (${counts.moving})` : `Moving (${counts.moving})`, onClick: () => setStatusFilter(statusFilter === 'MOVING' ? 'ALL' : 'MOVING')},
              {id: 'ALERTS', active: statusFilter === 'ALERTS', label: isAr ? `تنبيهات (${counts.speedingNow + counts.outOfStation})` : `Alerts (${counts.speedingNow + counts.outOfStation})`, onClick: () => setStatusFilter(statusFilter === 'ALERTS' ? 'ALL' : 'ALERTS')},
              {id: 'OUT', active: statusFilter === 'OUT_OF_STATION', label: isAr ? `خارج المحطة (${counts.outOfStation})` : `Out of Station (${counts.outOfStation})`, onClick: () => setStatusFilter(statusFilter === 'OUT_OF_STATION' ? 'ALL' : 'OUT_OF_STATION')},
              {id: 'OFFLINE', active: statusFilter === 'OFFLINE', label: isAr ? 'أوفلاين' : 'Offline', onClick: () => setStatusFilter(statusFilter === 'OFFLINE' ? 'ALL' : 'OFFLINE')},
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={chip.onClick}
              className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                chip.active
                  ? 'bg-[#1D3566] border-[#2B6EF2] text-white'
                  : 'bg-[#0A1222] border-slate-400/20 text-slate-300 hover:bg-white/[0.06]'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {headerSearchOpen && (
          <div className="pb-2.5 space-y-2 relative">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={fleetSearch}
                onChange={(e) => setFleetSearch(e.target.value)}
                placeholder={
                  isAr
                    ? 'بحث فوري: مطعم، كافيه، سوبر ماركت، صيدلية، محل، شارع، أو مندوب...'
                    : 'Search: restaurant, cafe, market, pharmacy, shop, street, or driver...'
                }
                className="w-full h-9 rounded-lg border border-slate-400/20 bg-[#0A1120] text-xs text-white ps-9 pe-8 focus:outline-none focus:border-[#2B6EF2]"
              />
              {fleetSearch && (
                <button
                  type="button"
                  onClick={() => setFleetSearch('')}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {fleetSearch.trim().length > 0 &&
              (visibleUnits.length > 0 ||
                poiSearchMatches.length > 0 ||
                liveSearchResults.length > 0 ||
                offlineSearchMatches.length > 0 ||
                liveSearchLoading) && (
                <div className="rounded-xl border border-slate-400/20 bg-[#080F1E] shadow-2xl max-h-72 overflow-y-auto divide-y divide-white/5">
                  {visibleUnits.slice(0, 4).map((u) => (
                    <button
                      key={`srch-unit-${u.uid}`}
                      type="button"
                      onClick={() => {
                        setSelectedUid(u.uid);
                        setShowUnitCard(true);
                        setFollowSelected(true);
                        setActiveTab('LIVE_MAP');
                        setHeaderSearchOpen(false);
                        jumpToMapPoint(u.lat, u.lng, u.uid, 14.2);
                      }}
                      className="w-full px-3 py-2 text-start hover:bg-white/[0.06] flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{u.name}</div>
                        <div className="text-[11px] text-slate-400 truncate">{u.addressLabel}</div>
                      </div>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
                        {isAr ? 'وحدة / مندوب' : 'Unit'}
                      </span>
                    </button>
                  ))}
                  {poiSearchMatches.map((poi) => {
                    const meta = POI_CATEGORY_META[poi.category] || POI_CATEGORY_META.landmark;
                    return (
                      <button
                        key={`srch-poi-${poi.id}`}
                        type="button"
                        onClick={() => handleJumpToPoi(poi, 16.5)}
                        className="w-full px-3 py-2 text-start hover:bg-white/[0.06] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{backgroundColor: meta.color}}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-100 truncate">
                              {poi.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {formatRawPoiKind(poi.rawKind, isAr)}
                              {poi.address ? ` • ${poi.address}` : ''}
                            </div>
                          </div>
                        </div>
                        <span
                          className="text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 text-white"
                          style={{backgroundColor: `${meta.color}40`, border: `1px solid ${meta.color}88`}}
                        >
                          {isAr ? meta.labelAr : meta.labelEn}
                        </span>
                      </button>
                    );
                  })}
                  {liveSearchLoading && (
                    <div className="px-3 py-2 flex items-center gap-2 text-[11px] text-sky-300">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>{isAr ? 'جاري البحث في الخرائط الحية...' : 'Searching live map places...'}</span>
                    </div>
                  )}
                  {liveSearchResults.map((res) => {
                    const meta = POI_CATEGORY_META[res.category] || POI_CATEGORY_META.landmark;
                    return (
                      <button
                        key={`srch-live-${res.id}`}
                        type="button"
                        onClick={() =>
                          handleJumpToPoi(
                            {
                              id: res.id,
                              name: res.name,
                              nameAr: res.nameAr,
                              nameEn: res.nameEn,
                              category: res.category,
                              rawKind: res.rawKind,
                              lat: res.lat,
                              lon: res.lon,
                              phone: res.phone,
                              openingHours: res.openingHours,
                              website: res.website,
                              brand: res.brand,
                              cuisine: res.cuisine,
                              address: res.address,
                              source: res.source,
                            },
                            res.zoom,
                          )
                        }
                        className="w-full px-3 py-2 text-start hover:bg-white/[0.06] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 shrink-0" style={{color: meta.color}} />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-100 truncate">
                              {res.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {formatRawPoiKind(res.rawKind, isAr)}
                              {res.address ? ` • ${res.address}` : ''}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 shrink-0">
                          {isAr ? 'مباشر' : 'Live'}
                        </span>
                      </button>
                    );
                  })}
                  {offlineSearchMatches.map((item) => (
                    <button
                      key={`srch-${item.id}`}
                      type="button"
                      onClick={() => handleJumpToOfflineSearchItem(item)}
                      className="w-full px-3 py-2 text-start hover:bg-white/[0.06] flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 truncate">{item.title}</div>
                          <div className="text-[11px] text-slate-400 truncate">{item.subtitle}</div>
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 shrink-0">
                        {item.sourceType === 'coast'
                          ? isAr
                            ? 'الساحل'
                            : 'Coast'
                          : isAr
                            ? 'عنوان مصر'
                            : 'Egypt'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
          </div>
        )}
      </header>

      {/* Main Content Area: Adaptive Desktop NavigationRail (>= 840px) + Viewport */}
      <main className="flex-1 min-h-0 relative overflow-hidden flex">
        <nav
          aria-label="Smart Monitor Navigation"
          className="hidden min-[840px]:flex w-[84px] flex-col items-center py-3 gap-1.5 border-e border-slate-400/15 bg-[#0E172A] shrink-0"
        >
          {navTabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-[72px] py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                }`}
              >
                <span
                  className={`w-12 h-8 rounded-full flex items-center justify-center transition-colors ${
                    active ? 'bg-[#2B6EF2]/25 text-[#60A5FA]' : ''
                  }`}
                >
                  {tab.icon}
                </span>
                <span className="truncate max-w-full leading-tight">
                  {tab.label}
                  {typeof tab.badge === 'number' && tab.badge > 0 ? ` (${tab.badge})` : ''}
                </span>
              </button>
            );
          })}
        </nav>

        {gpsError && (
          <div className="absolute top-4 start-4 end-4 z-[460] rounded-xl border border-rose-500/30 bg-[#1A0D12]/96 text-rose-200 px-4 py-2.5 text-xs">
            {gpsError}
          </div>
        )}

        {toastMsg && (
          <div className="fixed bottom-20 min-[840px]:bottom-6 start-1/2 -translate-x-1/2 z-[750] rounded-xl border border-white/15 bg-[#0B1220]/96 text-white px-4 py-2 text-xs font-medium shadow-xl flex items-center gap-2 whitespace-nowrap">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Optional Split-Screen Side Panel (Desktop >= 840px when enabled on Live Map) */}
        {settings.splitScreenMode && activeTab === 'LIVE_MAP' && (
          <aside className="hidden min-[840px]:flex w-[340px] flex-col border-e border-white/10 bg-[#0B1220] shrink-0">
            <div className="flex items-center border-b border-white/10 px-4">
              <button
                type="button"
                onClick={() => setSplitTab('FLEET')}
                className={`relative py-3 me-5 text-xs font-medium cursor-pointer transition-colors ${
                  splitTab === 'FLEET' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isAr ? `الأسطول (${filteredFleet.length})` : `Fleet (${filteredFleet.length})`}
                {splitTab === 'FLEET' && (
                  <span className="absolute bottom-0 inset-x-0 h-0.5 bg-sky-500" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSplitTab('RADAR')}
                className={`relative py-3 text-xs font-medium cursor-pointer transition-colors ${
                  splitTab === 'RADAR' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isAr ? `التنبيهات (${topPriorityAlerts.length})` : `Alerts (${topPriorityAlerts.length})`}
                {splitTab === 'RADAR' && (
                  <span className="absolute bottom-0 inset-x-0 h-0.5 bg-sky-500" />
                )}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-white/5">
              {splitTab === 'FLEET'
                ? filteredFleet.map((u) => {
                    const avType = resolveUnitAvatarType(u.uid, u.role, avatarOverrides);
                    const active = selectedUid === u.uid;
                    return (
                      <button
                        key={u.uid}
                        type="button"
                        onClick={() => jumpToMapPoint(u.lat, u.lng, u.uid, 15)}
                        className={`w-full text-start px-4 py-3 transition-colors cursor-pointer ${
                          active ? 'bg-sky-500/10' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${active ? 'bg-sky-500 text-white' : 'bg-white/8 text-slate-300'}`}>
                              <AvatarIcon type={avType} className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-xs font-semibold text-white truncate">{u.name}</span>
                          </div>
                          <span className="text-xs font-mono tabular-nums text-slate-200 shrink-0">
                            {u.speedKmh !== null ? `${u.speedKmh} km/h` : isAr ? 'موقع' : 'Ops'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-1.5 ps-9">{u.addressLabel}</div>
                      </button>
                    );
                  })
                : topPriorityAlerts.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => jumpToMapPoint(ev.lat, ev.lng, ev.uid, 15)}
                      className="w-full text-start px-4 py-3 hover:bg-white/[0.04] transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-white truncate">{ev.name}</span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                          {formatClockTime(ev.timestampMs, lang)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">{isAr ? ev.messageAr : ev.messageEn}</div>
                    </button>
                  ))}
            </div>
          </aside>
        )}

        {/* Primary Viewport */}
        <div className="flex-1 min-w-0 relative h-full">
          {/* TAB 1: LIVE_MAP */}
          {activeTab === 'LIVE_MAP' && (
            <div className="h-full relative">
              <div ref={liveMapElRef} className="w-full h-full z-0" />

              {/* Top Filter & Quick Unit Bar (hidden during station zone drawing per spec) */}
              {!editingZone && (
                <div className="absolute top-3 start-3 end-16 z-[400] flex flex-col gap-2 pointer-events-none">
                  {/* Google Maps-style Places Category Filter Strip + Live Area Rescan */}
                  <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] pb-0.5 max-w-full">
                    <button
                      type="button"
                      onClick={() => void handleRescanViewportPois()}
                      className={`h-8 px-2.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-md backdrop-blur-sm transition-colors cursor-pointer ${
                        poiScanning
                          ? 'bg-[#1A73E8] border-white/60 text-white'
                          : settings.mapStyle === 'street'
                            ? 'bg-white/95 border-slate-200/90 text-[#1A73E8] hover:bg-blue-50'
                            : 'bg-[#0E172A]/94 border-sky-400/35 text-sky-300 hover:bg-[#172540]'
                      }`}
                      title={isAr ? 'فحص وإظهار كل الأماكن المسجلة في المنطقة الظاهرة' : 'Scan visible area for all registered places'}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${poiScanning ? 'animate-spin' : ''}`} />
                      <span>{isAr ? 'فحص المنطقة' : 'Scan Area'}</span>
                    </button>

                    {(
                      [
                        {id: 'ALL', labelAr: 'الكل', labelEn: 'All', color: '#1A73E8', icon: <MapPin className="w-3.5 h-3.5" />},
                        {id: 'restaurant', labelAr: 'مطاعم', labelEn: 'Restaurants', color: '#EA580C', icon: <Utensils className="w-3.5 h-3.5" />},
                        {id: 'cafe', labelAr: 'كافيهات', labelEn: 'Cafes', color: '#D97706', icon: <Coffee className="w-3.5 h-3.5" />},
                        {id: 'shop', labelAr: 'محلات', labelEn: 'Shops', color: '#2563EB', icon: <ShoppingBag className="w-3.5 h-3.5" />},
                        {id: 'health', labelAr: 'صحة', labelEn: 'Health', color: '#DC2626', icon: <Hospital className="w-3.5 h-3.5" />},
                        {id: 'hotel', labelAr: 'فنادق', labelEn: 'Hotels', color: '#DB2777', icon: <Building2 className="w-3.5 h-3.5" />},
                        {id: 'fuel', labelAr: 'وقود', labelEn: 'Fuel', color: '#0284C7', icon: <Fuel className="w-3.5 h-3.5" />},
                        {id: 'bank', labelAr: 'بنوك', labelEn: 'Banks', color: '#0F766E', icon: <Landmark className="w-3.5 h-3.5" />},
                        {id: 'worship', labelAr: 'مساجد', labelEn: 'Mosques', color: '#059669', icon: <Compass className="w-3.5 h-3.5" />},
                        {id: 'landmark', labelAr: 'معالم', labelEn: 'Landmarks', color: '#64748B', icon: <Palmtree className="w-3.5 h-3.5" />},
                      ] as const
                    ).map((cat) => {
                      const active = poiCategoryFilter === cat.id;
                      const cnt = viewportPoiCounts[cat.id];
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() =>
                            setPoiCategoryFilter((prev) =>
                              prev === cat.id && cat.id !== 'ALL' ? 'ALL' : cat.id,
                            )
                          }
                          className={`h-8 px-2.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-md backdrop-blur-sm transition-colors cursor-pointer ${
                            active
                              ? 'text-white border-white/70'
                              : settings.mapStyle === 'street'
                                ? 'bg-white/95 border-slate-200/90 text-slate-700 hover:bg-slate-50'
                                : 'bg-[#0E172A]/92 border-slate-400/20 text-slate-200 hover:bg-[#172540]'
                          }`}
                          style={active ? {backgroundColor: cat.color} : undefined}
                        >
                          <span style={{color: active ? '#fff' : cat.color}}>{cat.icon}</span>
                          <span>{isAr ? cat.labelAr : cat.labelEn}</span>
                          {cnt > 0 && (
                            <span
                              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                                active
                                  ? 'bg-white/25 text-white'
                                  : settings.mapStyle === 'street'
                                    ? 'bg-slate-100 text-slate-600'
                                    : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              {cnt}
                            </span>
                          )}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setShowTrafficPois((v) => !v)}
                      className={`h-8 px-2.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 shadow-md backdrop-blur-sm transition-colors cursor-pointer ${
                        showTrafficPois
                          ? 'bg-slate-700 border-white/60 text-white'
                          : settings.mapStyle === 'street'
                            ? 'bg-white/95 border-slate-200/90 text-slate-600 hover:bg-slate-50'
                            : 'bg-[#0E172A]/92 border-slate-400/20 text-slate-400 hover:bg-[#172540]'
                      }`}
                      title={isAr ? 'إظهار أو إخفاء الملافات والبوابات والكماين' : 'Toggle U-turns, tolls & checkpoints'}
                    >
                      <span>{isAr ? 'الملافات / الكماين' : 'Traffic Pins'}</span>
                      {viewportPoiCounts.traffic > 0 && (
                        <span className="text-[10px] font-mono opacity-80">
                          {viewportPoiCounts.traffic}
                        </span>
                      )}
                    </button>
                  </div>

                  {simState ? (
                    <div className="pointer-events-auto self-start lg:self-center flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#0B1220]/94 px-3 py-2 shadow-xl">
                      <button
                        type="button"
                        onClick={() => setSimState((p) => (p ? {...p, playing: !p.playing} : p))}
                        className="h-7 px-3 rounded-lg bg-sky-500 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-sky-400 transition-colors cursor-pointer"
                      >
                        {simState.playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        <span>{simState.playing ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تشغيل' : 'Play'}</span>
                      </button>
                      <div className="inline-flex rounded-lg bg-white/5 p-0.5">
                        {([1, 2, 5] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setSimState((p) => (p ? {...p, multiplier: m} : p))}
                            className={`px-2 py-1 rounded-md font-mono text-[11px] font-medium cursor-pointer transition-colors ${
                              simState.multiplier === m ? 'bg-white text-slate-950' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {m}x
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const fresh = createRoadSimulationState(Date.now());
                          setSimState(fresh);
                          setNowMs(fresh.simTimeMs);
                        }}
                        className="w-7 h-7 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white flex items-center justify-center cursor-pointer"
                        title={isAr ? 'إعادة' : 'Reset'}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <span className="hidden sm:block w-px h-4 bg-white/15" />
                      <div className="flex items-center gap-1 text-[11px]">
                        <button type="button" onClick={() => handleTriggerSimEvent('speeding')} className="px-2 py-1 rounded-md text-slate-200 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer whitespace-nowrap">{isAr ? 'سرعة' : 'Speed'}</button>
                        <button type="button" onClick={() => handleTriggerSimEvent('brake')} className="px-2 py-1 rounded-md text-slate-200 hover:bg-amber-500/20 hover:text-amber-200 cursor-pointer whitespace-nowrap">{isAr ? 'فرملة' : 'Brake'}</button>
                        <button type="button" onClick={() => handleTriggerSimEvent('swerve')} className="px-2 py-1 rounded-md text-slate-200 hover:bg-purple-500/20 hover:text-purple-200 cursor-pointer whitespace-nowrap">{isAr ? 'انحراف' : 'Swerve'}</button>
                        <button type="button" onClick={() => handleTriggerSimEvent('stop')} className="px-2 py-1 rounded-md text-slate-200 hover:bg-sky-500/20 hover:text-sky-200 cursor-pointer whitespace-nowrap">{isAr ? 'توقف' : 'Stop'}</button>
                        <button type="button" onClick={() => handleTriggerSimEvent('long_stop')} className="px-2 py-1 rounded-md text-amber-300 hover:bg-amber-500/20 hover:text-amber-200 cursor-pointer whitespace-nowrap font-medium">{isAr ? 'توقف +5د' : '+5m Stop'}</button>
                      </div>
                    </div>
                  ) : visibleUnits.length === 0 ? (
                    <div className="pointer-events-auto self-start lg:self-center flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-[#0B1220]/94 px-4 py-2.5 shadow-xl">
                      <div className="text-xs">
                        <span className="font-medium text-white">{isAr ? 'لا توجد مركبات تبث حالياً' : 'No live vehicles yet'}</span>
                        <span className="text-slate-400 ms-2 hidden sm:inline">{activeUnitsSummary}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!targetUidSet && (
                          <button
                            type="button"
                            onClick={handleToggleSimulation}
                            className="h-7 px-3 rounded-lg bg-sky-500 text-white text-xs font-medium hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {isAr ? 'تشغيل المحاكاة' : 'Simulate'}
                          </button>
                        )}
                        {!sharingGps && (
                          <button
                            type="button"
                            onClick={toggleShareMyGps}
                            className="h-7 px-3 rounded-lg bg-white/10 text-slate-100 text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {isAr ? 'تفعيل GPS' : 'Enable GPS'}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : null}

                  {visibleUnits.length > 0 && (
                    <div className="pointer-events-auto self-start flex flex-wrap items-center gap-1.5 max-w-full">
                      {visibleUnits.map((u) => {
                        const active = u.uid === selectedUid;
                        const isOut = !u.insideZone && u.uid !== actorUid;
                        return (
                          <button
                            key={u.uid}
                            type="button"
                            onClick={() => {
                              if (mapReplayUid && mapReplayUid !== u.uid) {
                                setMapReplayPlaying(false);
                                setMapReplayUid(null);
                              }
                              setSelectedUid(u.uid);
                              setShowUnitCard(true);
                              liveMapRef.current?.flyTo({
                                center: [u.lng, u.lat],
                                zoom: Math.max(liveMapRef.current.getZoom(), 14),
                                pitch: 0,
                                speed: 1.4,
                              });
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 border shadow-md transition-colors cursor-pointer ${
                              isOut
                                ? active
                                  ? 'bg-[#DC2626] border-white text-white'
                                  : 'bg-[#DC2626]/92 border-white/40 text-white hover:bg-[#DC2626]'
                                : active
                                  ? 'bg-[#2B6EF2] border-white/70 text-white'
                                  : 'bg-[#0E172A]/95 border-slate-400/25 text-slate-100 hover:bg-[#172540]'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                isOut
                                  ? 'bg-white'
                                  : u.isLiveNow
                                    ? 'bg-emerald-400'
                                    : u.isRecent
                                      ? 'bg-amber-400'
                                      : 'bg-rose-400'
                              }`}
                            />
                            <span>{u.uid === actorUid ? (isAr ? 'أنت' : 'You') : u.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Floating Right Control Stack — adapts cleanly to Google Light vs Dark/Satellite */}
              <div className="absolute top-1/2 -translate-y-1/2 end-3 z-[400] flex flex-col items-center gap-2">
                <div
                  className={`flex flex-col items-center rounded-full border p-1 shadow-xl ${
                    settings.mapStyle === 'street'
                      ? 'border-slate-200/90 bg-white/95 text-slate-700'
                      : 'border-slate-400/20 bg-[#0E172A]/95 text-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => liveMapRef.current?.zoomIn({duration: 240})}
                    className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                      settings.mapStyle === 'street' ? 'hover:bg-slate-100' : 'hover:bg-white/10'
                    }`}
                    title={isAr ? 'تكبير' : 'Zoom in'}
                  >
                    <Plus className="w-[18px] h-[18px]" />
                  </button>
                  <span
                    className={`w-5 h-px ${
                      settings.mapStyle === 'street' ? 'bg-slate-200' : 'bg-white/10'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => liveMapRef.current?.zoomOut({duration: 240})}
                    className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                      settings.mapStyle === 'street' ? 'hover:bg-slate-100' : 'hover:bg-white/10'
                    }`}
                    title={isAr ? 'تصغير' : 'Zoom out'}
                  >
                    <Minus className="w-[18px] h-[18px]" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={fitAllUnits}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg cursor-pointer transition-colors ${
                    settings.mapStyle === 'street'
                      ? 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50'
                      : 'border-slate-400/20 bg-[#0E172A]/95 text-slate-100 hover:bg-[#172540]'
                  }`}
                  title={isAr ? 'احتواء جميع الأعضاء' : 'Fit All'}
                >
                  <Crosshair className="w-[18px] h-[18px]" />
                </button>

                <button
                  type="button"
                  onClick={() => onChangeSettings({...settings, showLandmarks: !settings.showLandmarks})}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg cursor-pointer transition-colors ${
                    settings.showLandmarks
                      ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                      : settings.mapStyle === 'street'
                        ? 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50'
                        : 'bg-[#0E172A]/95 border-slate-400/20 text-slate-200 hover:bg-[#172540]'
                  }`}
                  title={isAr ? `الأماكن (${NORTH_COAST_PLACES.length})` : `Places (${NORTH_COAST_PLACES.length})`}
                >
                  <Palmtree className="w-[18px] h-[18px]" />
                </button>

                <button
                  type="button"
                  onClick={handleToggle3DTilt}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg cursor-pointer transition-colors text-[11px] font-black ${
                    mapPitch >= 25
                      ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                      : settings.mapStyle === 'street'
                        ? 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50'
                        : 'bg-[#0E172A]/95 border-slate-400/20 text-slate-200 hover:bg-[#172540]'
                  }`}
                  title={isAr ? 'تبديل العرض ثلاثي الأبعاد (3D)' : 'Toggle 3D tilt'}
                >
                  {mapPitch >= 25 ? '2D' : '3D'}
                </button>

                <button
                  type="button"
                  onClick={toggleSatelliteStyle}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg cursor-pointer transition-colors ${
                    settings.mapStyle === 'satellite' && !settings.offlineCacheOnly
                      ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                      : settings.mapStyle === 'street'
                        ? 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50'
                        : 'bg-[#0E172A]/95 border-slate-400/20 text-slate-200 hover:bg-[#172540]'
                  }`}
                  title={isAr ? 'القمر الصناعي' : 'Satellite'}
                >
                  <Layers className="w-[18px] h-[18px]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (editingZone) {
                      setEditingZone(false);
                      setZoneVerticesDraft([]);
                    } else {
                      setEditingZone(true);
                      setZoneVerticesDraft(primaryZone?.vertices ? [...primaryZone.vertices] : []);
                    }
                  }}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg cursor-pointer transition-colors ${
                    editingZone
                      ? 'bg-[#1A73E8] border-white/60 text-white'
                      : settings.mapStyle === 'street'
                        ? 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50'
                        : 'bg-[#0E172A]/95 border-slate-400/20 text-slate-200 hover:bg-[#172540]'
                  }`}
                  title={isAr ? 'تحديد/تعديل نطاق المحطة' : 'Edit station zone'}
                >
                  <Pencil className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={toggleDayNightStyle}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg cursor-pointer transition-colors ${
                    settings.mapStyle === 'street'
                      ? 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50'
                      : 'border-slate-400/20 bg-[#0E172A]/95 text-slate-200 hover:bg-[#172540]'
                  }`}
                  title={isAr ? 'تبديل الوضع الليلي/النهاري' : 'Day / Night Map'}
                >
                  {settings.mapStyle === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
                </button>

                <button
                  type="button"
                  onClick={() => onChangeSettings({...settings, offlineCacheOnly: !settings.offlineCacheOnly})}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg cursor-pointer transition-colors ${
                    settings.offlineCacheOnly
                      ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                      : settings.mapStyle === 'street'
                        ? 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50'
                        : 'bg-[#0E172A]/95 border-slate-400/20 text-slate-200 hover:bg-[#172540]'
                  }`}
                  title={isAr ? 'خريطة أوفلاين فقط (بدون شبكة)' : 'Offline-only Cache Mode'}
                >
                  <WifiOff className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCurrentRegionOffline}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg cursor-pointer transition-colors ${
                    offlineDownloadState && !offlineDownloadState.done
                      ? 'bg-emerald-500 border-white/70 text-white animate-pulse'
                      : settings.mapStyle === 'street'
                        ? 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50'
                        : 'bg-[#0E172A]/95 border-slate-400/20 text-slate-200 hover:bg-[#172540]'
                  }`}
                  title={
                    isAr
                      ? 'حفظ المنطقة الظاهرة أوفلاين (حتى 320 تايل)'
                      : 'Download visible region offline (max 320 tiles)'
                  }
                >
                  <Download className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={toggleShareMyGps}
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-xl cursor-pointer transition-colors ${
                    sharingGps
                      ? 'bg-emerald-500 text-white'
                      : 'bg-[#1A73E8] hover:bg-[#1558B0] text-white'
                  }`}
                  title={isAr ? 'مشاركة موقعي / التمركز' : 'Share my GPS'}
                >
                  <Navigation className="w-[18px] h-[18px]" />
                </button>
              </div>

              {/* Compact Google-style Map Layer Switcher */}
              {!editingZone && !(mapReplayUid && mapReplayState) && (
                <div
                  className={`absolute bottom-10 start-3 z-[400] inline-flex items-center gap-0.5 rounded-xl border p-1 shadow-lg backdrop-blur-sm ${
                    settings.mapStyle === 'street'
                      ? 'border-slate-200/90 bg-white/95 text-slate-700'
                      : 'border-slate-400/20 bg-[#0E172A]/92 text-slate-200'
                  }`}
                >
                  {(
                    [
                      {id: 'street', labelAr: 'خريطة', labelEn: 'Map'},
                      {id: 'satellite', labelAr: 'قمر صناعي', labelEn: 'Satellite'},
                      {id: 'dark', labelAr: 'ليلي', labelEn: 'Dark'},
                    ] as const
                  ).map((mode) => {
                    const active = settings.mapStyle === mode.id && !settings.offlineCacheOnly;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          onChangeSettings({
                            ...settings,
                            mapStyle: mode.id,
                            offlineCacheOnly: false,
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#1A73E8] text-white shadow-sm'
                            : settings.mapStyle === 'street'
                              ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                              : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {isAr ? mode.labelAr : mode.labelEn}
                      </button>
                    );
                  })}
                </div>
              )}

              {offlineDownloadState && !offlineDownloadState.done && (
                <div className="absolute bottom-20 start-1/2 -translate-x-1/2 z-[418] rounded-xl border border-sky-400/40 bg-[#0B1220]/95 text-slate-100 px-3.5 py-2 shadow-2xl flex items-center gap-3 text-xs">
                  <Download className="w-3.5 h-3.5 text-sky-400 animate-bounce shrink-0" />
                  <span className="font-mono tabular-nums whitespace-nowrap">
                    {isAr
                      ? `جاري حفظ المنطقة أوفلاين: ${offlineDownloadState.completed}/${offlineDownloadState.total}`
                      : `Caching region offline: ${offlineDownloadState.completed}/${offlineDownloadState.total}`}
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadCurrentRegionOffline}
                    className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 font-semibold cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              )}

              {/* Compact Mobile-Exact On-Map Route Playback Bar */}
              {!editingZone && mapReplayUid && mapReplayState && (
                <div className="absolute bottom-3 start-3 end-3 min-[840px]:start-4 min-[840px]:end-auto min-[840px]:w-[440px] z-[415] rounded-2xl border border-[#2B6EF2]/45 bg-[#101B33] text-slate-100 px-3.5 py-2.5 shadow-2xl space-y-2">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[13px] font-bold text-white truncate">
                        <Play className="w-3.5 h-3.5 text-[#38BDF8] fill-current shrink-0" />
                        <span className="truncate">
                          {isAr ? 'إعادة مسار' : 'Route Playback'}{' '}
                          {mapReplayUnit?.name || (isAr ? 'المعاينة' : 'Corridor')}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300 font-mono tabular-nums mt-0.5 truncate">
                        {formatClockTime(mapReplayState.timestampMillis, lang)}
                        {mapReplayShowSpeed
                          ? ` · ${mapReplayState.speedKmh} km/h`
                          : isAr
                            ? ' · أوبريشن'
                            : ' · Ops'}
                        {` · ${mapReplayState.segmentIndex + 1}/${mapReplayTrail.length}`}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setMapReplaySpeed((prev) =>
                            prev === 1 ? 2 : prev === 2 ? 5 : prev === 5 ? 10 : 1,
                          )
                        }
                        title={isAr ? 'تبديل سرعة العرض' : 'Cycle speed'}
                        className="h-9 px-2.5 rounded-xl border border-white/15 bg-[#0A1224] hover:bg-white/10 text-xs font-mono font-bold text-slate-100 cursor-pointer transition-colors"
                      >
                        {mapReplaySpeed}x
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (mapReplayProgress >= 1) setMapReplayProgress(0);
                          mapReplayAutoFollowRef.current = true;
                          setMapReplayPlaying((p) => !p);
                        }}
                        aria-label={mapReplayPlaying ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تشغيل' : 'Play'}
                        className="w-9 h-9 rounded-full bg-[#2B6EF2] hover:bg-[#1D5AE0] text-white flex items-center justify-center shadow-lg cursor-pointer transition-colors shrink-0"
                      >
                        {mapReplayPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current ms-0.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMapReplayPlaying(false);
                          setMapReplayUid(null);
                        }}
                        className="h-9 px-3 rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/15 text-xs font-semibold text-slate-100 cursor-pointer transition-colors shrink-0"
                      >
                        {isAr ? 'خروج' : 'Exit'}
                      </button>
                    </div>
                  </div>

                  <div className="relative flex flex-col justify-center pt-0.5">
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.001}
                      value={mapReplayProgress}
                      onChange={(e) => {
                        setMapReplayPlaying(false);
                        const val = Number(e.target.value);
                        setMapReplayProgress(val);
                        const idx = Math.round(val * Math.max(0, mapReplayTrail.length - 1));
                        const pt = mapReplayTrail[idx];
                        if (pt && liveMapRef.current) {
                          liveMapRef.current.setCenter([pt.longitude, pt.latitude]);
                        }
                      }}
                      className="w-full h-1.5 accent-[#2B6EF2] cursor-pointer"
                    />
                    {mapReplayMarkers.length > 0 && (
                      <div className="relative h-2 mt-0.5">
                        {mapReplayMarkers.map((mk) => (
                          <button
                            key={mk.id}
                            type="button"
                            onClick={() => {
                              setMapReplayPlaying(false);
                              setMapReplayProgress(mk.pos);
                              const idx = Math.round(mk.pos * Math.max(0, mapReplayTrail.length - 1));
                              const pt = mapReplayTrail[idx];
                              if (pt && liveMapRef.current) {
                                liveMapRef.current.panTo([pt.longitude, pt.latitude], {duration: 280});
                              }
                            }}
                            title={mk.label}
                            style={{left: `${mk.pos * 100}%`, backgroundColor: mk.color}}
                            className="absolute -translate-x-1/2 w-2 h-2 rounded-full border border-white/80 cursor-pointer"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Exact Mobile Bottom Selected Unit Card (toggleable) */}
              {!editingZone && !mapReplayUid && selectedUnit && !showUnitCard && (
                <button
                  type="button"
                  onClick={() => setShowUnitCard(true)}
                  title={isAr ? 'إظهار تفاصيل الوحدة' : 'Show unit card'}
                  className="absolute bottom-4 start-4 z-[410] inline-flex items-center gap-2 rounded-full border border-slate-400/25 bg-[#0E172A]/95 px-3.5 py-2 text-xs font-semibold text-white shadow-xl hover:bg-[#172540] transition-colors cursor-pointer"
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      !selectedUnit.insideZone && selectedUnit.uid !== actorUid
                        ? 'bg-rose-500'
                        : selectedUnit.isLiveNow
                          ? 'bg-emerald-400'
                          : 'bg-slate-400'
                    }`}
                  />
                  <span className="max-w-[160px] truncate">{selectedUnit.name}</span>
                </button>
              )}

              {!editingZone && !mapReplayUid && selectedUnit && showUnitCard && (
                <div className="absolute bottom-3 start-3 end-3 min-[840px]:start-4 min-[840px]:end-auto min-[840px]:w-[420px] z-[410] rounded-2xl border border-slate-400/20 bg-[#101B33] text-slate-100 p-3.5 shadow-2xl space-y-2.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#1B2B4B] border border-sky-400/25 flex items-center justify-center text-sky-300 shrink-0">
                        <AvatarIcon
                          type={resolveUnitAvatarType(selectedUnit.uid, selectedUnit.role, avatarOverrides)}
                          className="w-5 h-5"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-white truncate">{selectedUnit.name}</div>
                        <div className="text-[11px] text-slate-300 truncate mt-0.5">
                          {selectedUnit.addressLabel}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {selectedUnitShowSpeed ? (
                        <div className="text-end shrink-0">
                          <span className={`text-base font-mono font-bold tabular-nums ${(selectedUnit.speedKmh ?? 0) > settings.speedLimitKmh ? 'text-rose-400' : 'text-white'}`}>
                            {selectedUnit.speedKmh ?? 0}
                          </span>
                          <span className="text-[10px] text-slate-400 ms-1">{isAr ? 'كم/س' : 'km/h'}</span>
                        </div>
                      ) : (
                        <span className="rounded-md border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300 whitespace-nowrap">
                          {isAr ? 'أوبريشن • الموقع' : 'Location Only • Ops'}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowUnitCard(false)}
                        title={isAr ? 'إخفاء البطاقة' : 'Hide card'}
                        aria-label={isAr ? 'إخفاء البطاقة' : 'Hide card'}
                        className="w-7 h-7 rounded-full text-slate-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Mobile Compact Status Chips Row */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span
                      className={`rounded-md px-2 py-0.5 border tabular-nums ${
                        selectedUnit.status === 'moving'
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : 'bg-white/[0.06] border-white/10 text-slate-200'
                      }`}
                    >
                      {selectedUnit.status === 'moving'
                        ? isAr
                          ? `يتحرك · ${Math.round(selectedUnit.bearing)}°`
                          : `Moving · ${Math.round(selectedUnit.bearing)}°`
                        : selectedUnit.activeStopMin && selectedUnit.activeStopMin > 5
                          ? isAr
                            ? `توقف ${formatDurationMinutes(selectedUnit.activeStopMin, true)} · ${Math.round(selectedUnit.bearing)}°`
                            : `Stopped ${formatDurationMinutes(selectedUnit.activeStopMin, false)} · ${Math.round(selectedUnit.bearing)}°`
                          : isAr
                            ? `ثابت · ${Math.round(selectedUnit.bearing)}°`
                            : `Stationary · ${Math.round(selectedUnit.bearing)}°`}
                    </span>
                    {selectedUnit.distanceFromStationM !== null && (
                      <span className="rounded-md px-2 py-0.5 border border-sky-400/30 bg-sky-500/12 text-sky-300 tabular-nums">
                        {isAr
                          ? `على بعد ${formatDistanceMeters(selectedUnit.distanceFromStationM, true)}`
                          : `Dist ${formatDistanceMeters(selectedUnit.distanceFromStationM, false)} away`}
                      </span>
                    )}
                    {selectedUnitShowSpeed && (
                      <span
                        className={`rounded-md px-2 py-0.5 border tabular-nums ${
                          selectedUnit.safetyScorePct >= 85
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : selectedUnit.safetyScorePct >= 65
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                              : 'bg-rose-500/18 border-rose-500/45 text-rose-300'
                        }`}
                      >
                        {isAr
                          ? `السلامة ${selectedUnit.safetyScorePct}% · ${selectedUnit.maxLateralG.toFixed(2)}G`
                          : `Safety ${selectedUnit.safetyScorePct}% · Lat ${selectedUnit.maxLateralG.toFixed(2)}G`}
                      </span>
                    )}
                    <span
                      className={`rounded-md px-2 py-0.5 border ${
                        selectedUnit.insideZone
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : 'bg-rose-500/18 border-rose-500/45 text-rose-300'
                      }`}
                    >
                      {selectedUnit.insideZone ? (isAr ? 'داخل المحطة' : 'In Station') : isAr ? 'خارج المحطة' : 'Out of Station'}
                    </span>
                  </div>

                  {/* Exact Mobile 4-Button Action Row */}
                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setFollowSelected((v) => !v)}
                      className={`h-9 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 border cursor-pointer transition-colors ${
                        followSelected
                          ? 'bg-[#2B6EF2]/22 border-[#2B6EF2] text-[#93C5FD]'
                          : 'bg-[#0D1629] border-slate-400/20 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{followSelected ? (isAr ? 'يتابع' : 'Following') : isAr ? 'متابعة' : 'Follow'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeSettings({...settings, isolateSelectedTrace: !settings.isolateSelectedTrace})}
                      className={`h-9 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 border cursor-pointer transition-colors ${
                        settings.isolateSelectedTrace
                          ? 'bg-[#2B6EF2]/22 border-[#2B6EF2] text-[#93C5FD]'
                          : 'bg-[#0D1629] border-slate-400/20 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Route className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {settings.isolateSelectedTrace
                          ? isAr ? 'كل المسارات' : 'Show All Traces'
                          : isAr ? 'عزل المسار' : 'Solo Trace'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startOnMapReplay(selectedUnit.uid)}
                      className="h-9 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 bg-[#2B6EF2] hover:bg-[#1D5AE0] text-white cursor-pointer transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{isAr ? 'إعادة' : 'Replay'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileUid(selectedUnit.uid);
                        setReplayPlaying(false);
                        setReplayProgress(0);
                      }}
                      className="h-9 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 border border-slate-400/20 bg-[#0D1629] text-slate-200 hover:bg-white/10 cursor-pointer transition-colors"
                    >
                      <Info className="w-3.5 h-3.5" />
                      <span>{isAr ? '360°' : '360° Info'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Polygon Editor Bar */}
              {editingZone && (
                <div className="absolute bottom-4 start-1/2 -translate-x-1/2 z-[420] flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-[#0B1220]/96 px-4 py-2.5 shadow-xl max-w-[95vw]">
                  <input type="text" value={zoneNameDraft} onChange={(e) => setZoneNameDraft(e.target.value)} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white w-32 sm:w-40" />
                  <span className="text-xs font-mono tabular-nums text-emerald-400">{zoneVerticesDraft.length}/40</span>
                  <button type="button" onClick={() => setZoneVerticesDraft((p) => p.slice(0, -1))} title={isAr ? 'تراجع نقطة' : 'Undo point'} className="w-8 h-8 rounded-lg border border-white/10 text-slate-200 flex items-center justify-center hover:bg-white/10 cursor-pointer"><Undo2 className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setZoneVerticesDraft([])} title={isAr ? 'مسح النقاط' : 'Clear points'} className="h-8 rounded-lg border border-white/10 text-slate-300 px-2.5 text-[11px] font-medium hover:bg-white/10 cursor-pointer">{isAr ? 'تصفير' : 'Clear'}</button>
                  {primaryZone && (
                    <button type="button" disabled={savingZone} onClick={handleDeletePolygonZone} title={isAr ? 'حذف نطاق المحطة' : 'Delete zone'} className="w-8 h-8 rounded-lg border border-rose-500/30 text-rose-400 flex items-center justify-center hover:bg-rose-500/15 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  )}
                  <button type="button" disabled={savingZone || zoneVerticesDraft.length < 3} onClick={handleSavePolygonZone} className="h-8 inline-flex items-center gap-1 rounded-lg bg-emerald-600 disabled:opacity-40 text-white px-3 text-xs font-medium cursor-pointer"><Save className="w-3.5 h-3.5" />{isAr ? 'حفظ' : 'Save'}</button>
                  <button type="button" onClick={() => { setEditingZone(false); setZoneVerticesDraft([]); }} className="w-8 h-8 rounded-lg border border-white/10 text-slate-200 flex items-center justify-center hover:bg-white/10 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: FLEET */}
          {activeTab === 'FLEET' && (
            <div className="h-full overflow-y-auto px-4 min-[840px]:px-8 py-6 max-w-6xl mx-auto space-y-6 pb-20 min-[840px]:pb-8">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={fleetSearch}
                    onChange={(e) => setFleetSearch(e.target.value)}
                    placeholder={isAr ? 'ابحث باسم الشخص أو المكان...' : 'Search name or location...'}
                    className="w-full h-9 rounded-lg border border-white/10 bg-[#0B1220] text-sm text-white ps-9 pe-3 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg bg-white/5 p-0.5">
                    {(
                      [
                        {id: 'ALL', label: `${isAr ? 'الكل' : 'All'} ${counts.all}`},
                        {id: 'DRIVERS', label: `${isAr ? 'مناديب' : 'Drivers'} ${counts.drivers}`},
                        {id: 'OPERATIONS', label: `${isAr ? 'أوبريشن' : 'Ops'} ${counts.ops}`},
                      ] as const
                    ).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRoleFilter(r.id)}
                        className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          roleFilter === r.id ? 'bg-white text-slate-950' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                    className="h-8 rounded-lg border border-white/10 bg-[#0B1220] px-2.5 text-xs text-slate-200"
                  >
                    <option value="ALL">{isAr ? 'كل الحالات' : 'All status'}</option>
                    <option value="MOVING">{isAr ? 'يتحرك' : 'Moving'}</option>
                    <option value="STOPPED">{isAr ? 'متوقف' : 'Stopped'}</option>
                    <option value="ALERTS">{isAr ? 'تنبيهات' : 'Alerts'}</option>
                    <option value="OUT_OF_STATION">{isAr ? 'خارج المحطة' : 'Out of station'}</option>
                    <option value="OFFLINE">{isAr ? 'أوفلاين' : 'Offline'}</option>
                  </select>

                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    className="h-8 rounded-lg border border-white/10 bg-[#0B1220] px-2.5 text-xs text-slate-200"
                  >
                    <option value="DEFAULT">{isAr ? 'الأحدث' : 'Recent'}</option>
                    <option value="MOST_ALERTS">{isAr ? 'الأكثر تنبيهاً' : 'Most alerts'}</option>
                    <option value="HIGHEST_SPEED">{isAr ? 'الأسرع' : 'Fastest'}</option>
                    <option value="LONGEST_DISTANCE">{isAr ? 'أطول مسافة' : 'Longest distance'}</option>
                  </select>
                </div>
              </div>

              {filteredFleet.length === 0 ? (
                <div className="py-16 text-center space-y-3 border border-dashed border-white/10 rounded-2xl">
                  <Users className="w-7 h-7 mx-auto text-slate-500" />
                  <div className="text-sm text-slate-300">{isAr ? 'لا توجد وحدات مطابقة للبحث' : 'No matching units'}</div>
                  {!simState && !targetUidSet && (
                    <button type="button" onClick={handleToggleSimulation} className="h-9 px-4 rounded-lg bg-[#2B6EF2] hover:bg-[#1D5AE0] text-white text-xs font-semibold cursor-pointer">
                      {isAr ? 'تشغيل محاكاة الطريق' : 'Start simulation'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredFleet.map((u) => {
                    const showSpeed = u.role === 'driver' ? settings.showDriverSpeeds : !settings.operationsLocationOnly;
                    const confirming = confirmDeleteUid === u.uid;
                    const avType = resolveUnitAvatarType(u.uid, u.role, avatarOverrides);
                    return (
                      <div key={u.uid} className="rounded-2xl border border-slate-400/20 bg-[#101B33] p-4 flex flex-col gap-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-white/8 border border-white/10 flex items-center justify-center text-slate-200 shrink-0">
                              <AvatarIcon type={avType} className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-semibold text-white truncate">{u.name}</span>
                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/8 text-slate-300 shrink-0">
                                  {u.role === 'driver' ? (isAr ? 'مندوب' : 'Driver') : isAr ? 'أوبريشن' : 'Ops'}
                                </span>
                              </div>
                              <div className="text-xs text-slate-400 truncate mt-0.5">
                                {u.addressLabel} · {formatClockTime(u.updatedAtMs, lang)}
                              </div>
                            </div>
                          </div>
                          {showSpeed ? (
                            <div className="text-end shrink-0">
                              <div className={`text-lg font-mono font-bold tabular-nums leading-none ${(u.speedKmh ?? 0) > settings.speedLimitKmh ? 'text-rose-400' : 'text-white'}`}>{u.speedKmh ?? 0}</div>
                              <div className="text-[10px] text-slate-400 mt-1">{isAr ? 'كم/س' : 'km/h'}</div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 shrink-0">{isAr ? 'الموقع فقط' : 'Location'}</span>
                          )}
                        </div>

                        <div className="text-xs text-slate-300 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>{u.distanceKm.toFixed(1)} km</span>
                          <span className="text-slate-600">·</span>
                          <span>{u.shipmentsCount} {isAr ? 'شحنة' : 'pkg'}</span>
                          <span className="text-slate-600">·</span>
                          <span>
                            {isAr
                              ? `قيادة ${formatDurationMinutes(u.driveMinutes, true)} / وقوف ${formatDurationMinutes(u.idleMinutes, true)}`
                              : `Drive ${formatDurationMinutes(u.driveMinutes, false)} / Idle ${formatDurationMinutes(u.idleMinutes, false)}`}
                          </span>
                          {(u.activeStopMin ?? 0) > 5 && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="text-orange-400 font-semibold">
                                ⏳ {isAr ? `وقف الآن ${formatDurationMinutes(u.activeStopMin!, true)}` : `Stopped ${formatDurationMinutes(u.activeStopMin!, false)}`}
                              </span>
                            </>
                          )}
                          <span className="text-slate-600">·</span>
                          <span className="font-mono text-[11px] text-slate-400">
                            GPS {u.signalHealth} ±{Math.round(u.accuracyMeters)}m
                          </span>
                          {showSpeed && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="font-mono text-[11px] text-slate-300">
                                {u.maxLateralG.toFixed(2)}G / {u.maxDecelMs2.toFixed(1)}m/s²
                              </span>
                              <span className="text-slate-600">·</span>
                              <span className={u.safetyStatus === 'DANGER' ? 'text-rose-400 font-medium' : u.safetyStatus === 'WARNING' ? 'text-amber-400 font-medium' : 'text-emerald-400 font-medium'}>
                                {isAr ? `أمان ${u.safetyScorePct}%` : `${u.safetyScorePct}% safe`}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="grid grid-cols-3 rounded-lg bg-white/5 p-0.5 gap-0.5">
                          {(['suzuki', 'truck', 'person'] as const).map((type) => {
                            const active = avType === type;
                            return (
                              <button
                                key={type}
                                type="button"
                                onClick={() => handleSetUnitAvatar(u.uid, type)}
                                className={`h-7 rounded-md inline-flex items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                  active ? 'bg-white text-slate-950' : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                <AvatarIcon type={type} className="w-3.5 h-3.5" />
                                <span>{getAvatarLabel(type, isAr)}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className={`grid ${isAdmin && u.uid !== actorUid && !u.isAdminMember ? 'grid-cols-5' : 'grid-cols-4'} gap-1 pt-2.5 border-t border-white/10`}>
                          <button type="button" onClick={() => jumpToMapPoint(u.lat, u.lng, u.uid)} className="h-8 rounded-lg text-[11px] font-semibold text-white bg-[#2B6EF2] hover:bg-[#1D5AE0] flex items-center justify-center gap-1 cursor-pointer"><MapPin className="w-3.5 h-3.5" /><span className="hidden sm:inline">{isAr ? 'تتبع' : 'Map'}</span></button>
                          <button type="button" onClick={() => startOnMapReplay(u.uid)} className="h-8 rounded-lg text-[11px] text-slate-300 hover:bg-white/10 flex items-center justify-center cursor-pointer" title={isAr ? 'إعادة المسار على الخريطة' : 'Map Replay'}><History className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => { setProfileUid(u.uid); setReplayPlaying(false); setReplayProgress(0); }} className="h-8 rounded-lg text-[11px] text-slate-300 hover:bg-white/10 flex items-center justify-center cursor-pointer" title={isAr ? 'ملف 360°' : '360°'}><Info className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => handleCopyShiftReport(u)} className="h-8 rounded-lg text-[11px] text-slate-300 hover:bg-white/10 flex items-center justify-center cursor-pointer" title={isAr ? 'نسخ التقرير' : 'Share'}><Share2 className="w-3.5 h-3.5" /></button>
                          {isAdmin && u.uid !== actorUid && !u.isAdminMember && (
                            <button
                              type="button"
                              onClick={() => (confirming ? handleDeleteLocationOrTrail(u) : setConfirmDeleteUid(u.uid))}
                              className={`h-8 rounded-lg text-[11px] flex items-center justify-center cursor-pointer ${confirming ? 'bg-rose-600 text-white' : 'text-slate-400 hover:bg-rose-500/15 hover:text-rose-400'}`}
                              title={confirming ? (isAr ? 'تأكيد الحذف' : 'Confirm') : isAr ? 'حذف الموقع' : 'Delete Location'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bottom section: Approved members who haven't sent GPS yet */}
              {unlocatedMembers.length > 0 && (
                <div className="space-y-3 pt-4 border-t border-white/10">
                  <div className="text-xs font-semibold text-slate-300">
                    {isAr
                      ? `أعضاء معتمدون بدون موقع مرسل بعد (${unlocatedMembers.length})`
                      : `Approved Members Without Location Yet (${unlocatedMembers.length})`}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {unlocatedMembers.map((m) => (
                      <div
                        key={m.uid}
                        className="rounded-xl border border-white/10 bg-[#0B1220]/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-200 truncate">
                            {m.customName || m.nickname || m.displayName || m.email}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {m.nickname || m.email || m.uid}
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">
                          {isAr ? 'بدون بث' : 'No GPS'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: RADAR */}
          {activeTab === 'RADAR' && (
            <div className="h-full overflow-y-auto px-4 min-[840px]:px-8 py-6 max-w-4xl mx-auto space-y-5 pb-20 min-[840px]:pb-8">
              {/* LiveFleetAlertRadarCard: Top 8 Urgent Prioritized Alerts */}
              {topPriorityAlerts.length > 0 && (
                <div className="rounded-2xl border border-rose-500/35 bg-[#101B33] overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/10 bg-rose-500/10 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-200">
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                      <span>
                        {isAr
                          ? `رادار التنبيهات الفورية (أعلى ${topPriorityAlerts.length})`
                          : `Live Fleet Alert Radar (Top ${topPriorityAlerts.length})`}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-rose-300">LIVE</span>
                  </div>
                  <div className="divide-y divide-white/8">
                    {topPriorityAlerts.map((ev) => (
                      <button
                        key={`top-${ev.id}`}
                        type="button"
                        onClick={() => jumpToMapPoint(ev.lat, ev.lng, ev.uid, 17)}
                        className="w-full text-start px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span
                              className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                                ev.priority === 'CRITICAL'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {ev.priority}
                            </span>
                            <span className="font-semibold text-white truncate">{ev.name}</span>
                          </div>
                          <div className="text-xs text-slate-300 truncate mt-0.5">
                            {isAr ? ev.messageAr : ev.messageEn}
                          </div>
                        </div>
                        <div className="text-end shrink-0">
                          <div className="text-[11px] font-mono tabular-nums text-slate-300">
                            {formatClockTime(ev.timestampMs, lang)}
                          </div>
                          <div className="text-[10px] text-sky-400">{isAr ? 'اقفز' : 'Jump'}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                <h2 className="text-base font-semibold text-white">
                  {isAr ? `سجل التنبيهات والأحداث (${filteredRadar.length})` : `Events & Alerts (${filteredRadar.length})`}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
                    className="h-8 rounded-lg border border-white/10 bg-[#0B1220] px-2.5 text-xs text-slate-200"
                  >
                    <option value="ALL">{isAr ? 'كل الأدوار' : 'All roles'}</option>
                    <option value="DRIVERS">{isAr ? 'المناديب' : 'Drivers'}</option>
                    <option value="OPERATIONS">{isAr ? 'الأوبريشن' : 'Operations'}</option>
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                    className="h-8 rounded-lg border border-white/10 bg-[#0B1220] px-2.5 text-xs text-slate-200"
                  >
                    <option value="ALL">{isAr ? 'كل الحالات' : 'All status'}</option>
                    <option value="MOVING">{isAr ? 'يتحرك' : 'Moving'}</option>
                    <option value="STOPPED">{isAr ? 'متوقف' : 'Stopped'}</option>
                    <option value="ALERTS">{isAr ? 'تنبيهات' : 'Alerts'}</option>
                    <option value="OUT_OF_STATION">{isAr ? 'خارج المحطة' : 'Out of station'}</option>
                    <option value="OFFLINE">{isAr ? 'أوفلاين' : 'Offline'}</option>
                  </select>
                  <div className="flex flex-wrap gap-1 bg-white/5 rounded-lg p-0.5">
                    {(
                      [
                        {id: 'all', label: isAr ? 'الكل' : 'All'},
                        {id: 'speeding', label: isAr ? 'سرعة' : 'Speed'},
                        {id: 'braking', label: isAr ? 'فرملة' : 'Brake'},
                        {id: 'swerving', label: isAr ? 'انحراف' : 'Swerve'},
                        {id: 'stopped', label: isAr ? 'توقف' : 'Stops'},
                        {id: 'outside_zone', label: isAr ? 'خروج' : 'Exit'},
                        {id: 'geofence_in', label: isAr ? 'دخول' : 'Enter'},
                      ] as Array<{id: 'all' | MonitorEvent['type']; label: string}>
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setRadarFilter(t.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                          radarFilter === t.id ? 'bg-white text-slate-950' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredRadar.length === 0 ? (
                <div className="py-16 text-center text-sm text-slate-400 border border-dashed border-white/10 rounded-2xl">
                  {isAr ? 'لا توجد أحداث مطابقة' : 'No matching events'}
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-400/20 bg-[#101B33] divide-y divide-white/8 overflow-hidden">
                  {filteredRadar.slice(0, 120).map((ev) => {
                    const tone =
                      ev.type === 'speeding' || ev.type === 'gps_off'
                        ? 'text-rose-400'
                        : ev.type === 'braking' || ev.type === 'outside_zone'
                          ? 'text-amber-400'
                          : ev.type === 'geofence_in'
                            ? 'text-emerald-400'
                            : 'text-sky-400';
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => jumpToMapPoint(ev.lat, ev.lng, ev.uid, 17)}
                        className="w-full text-start px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.04] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-white truncate">{ev.name}</span>
                            <span className="text-slate-600">·</span>
                            <span className={`font-medium ${tone}`}>{ev.priority}</span>
                            {ev.isActive && (
                              <>
                                <span className="text-slate-600">·</span>
                                <span className="text-amber-300 font-medium">{isAr ? 'نشط الآن' : 'Active'}</span>
                              </>
                            )}
                          </div>
                          <div className="text-xs text-slate-300 truncate">{isAr ? ev.messageAr : ev.messageEn}</div>
                          <div className="text-[11px] text-slate-500 truncate">{ev.addressLabel}</div>
                        </div>
                        <div className="text-end shrink-0">
                          <div className="text-xs font-mono tabular-nums text-slate-200">{formatClockTime(ev.timestampMs, lang)}</div>
                          <div className="text-[11px] text-sky-400 mt-0.5">{isAr ? 'عرض' : 'View'}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: ANALYTICS */}
          {activeTab === 'ANALYTICS' && (
            <div className="h-full overflow-y-auto px-4 min-[840px]:px-8 py-6 max-w-5xl mx-auto space-y-6 pb-20 min-[840px]:pb-8">
              {/* Flat 4-Column KPI Strip */}
              <div className="grid grid-cols-2 min-[840px]:grid-cols-4 rounded-2xl border border-slate-400/20 bg-[#101B33] divide-y min-[840px]:divide-y-0 min-[840px]:divide-x min-[840px]:rtl:divide-x-reverse divide-white/10">
                <div className="p-5">
                  <div className="text-xs text-slate-400">{isAr ? 'إجمالي المسافة' : 'Total distance'}</div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-white mt-1.5">{analytics.totalDist} km</div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-slate-400">{isAr ? 'أقصى سرعة' : 'Peak speed'}</div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-white mt-1.5">{analytics.maxSpd} km/h</div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-slate-400">{isAr ? 'إجمالي الوقوف' : 'Total idle'}</div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-white mt-1.5">{formatDurationMinutes(analytics.totalIdleMin, isAr)}</div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-slate-400">{isAr ? 'مخالفات القيادة' : 'Violations'}</div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-white mt-1.5">{analytics.speeding + analytics.braking + analytics.swerving}</div>
                </div>
              </div>

              {selectedUnit && (
                <div className="rounded-2xl border border-slate-400/20 bg-[#101B33] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-white">{selectedUnit.name}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{selectedUnit.addressLabel}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={selectedUnit.uid}
                        onChange={(e) => setSelectedUid(e.target.value)}
                        className="h-8 rounded-lg border border-white/10 bg-white/5 text-slate-100 px-2.5 text-xs"
                      >
                        {fleetUnits.map((u) => (
                          <option key={u.uid} value={u.uid}>{u.name}</option>
                        ))}
                      </select>
                      <button type="button" onClick={() => exportFleetCsv(fleetUnits)} className="h-8 inline-flex items-center gap-1.5 rounded-lg border border-white/10 text-slate-200 hover:bg-white/10 px-3 text-xs font-medium cursor-pointer">
                        <Download className="w-3.5 h-3.5" /> CSV
                      </button>
                      <button type="button" onClick={() => handleCopyShiftReport(selectedUnit)} className="h-8 inline-flex items-center gap-1.5 rounded-lg bg-[#2B6EF2] text-white hover:bg-[#1D5AE0] px-3 text-xs font-semibold cursor-pointer">
                        <Share2 className="w-3.5 h-3.5" /> {isAr ? 'نسخ التقرير' : 'Report'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-white/10 text-xs tabular-nums">
                    <div><div className="text-slate-400">{isAr ? 'القيادة' : 'Drive'}</div><div className="text-sm font-mono font-semibold text-white mt-0.5">{formatDurationMinutes(selectedUnit.driveMinutes, isAr)}</div></div>
                    <div><div className="text-slate-400">{isAr ? `الوقوف (${selectedUnit.stopsCount})` : `Idle (${selectedUnit.stopsCount})`}</div><div className="text-sm font-mono font-semibold text-white mt-0.5">{formatDurationMinutes(selectedUnit.idleMinutes, isAr)}</div></div>
                    <div><div className="text-slate-400">{isAr ? 'السلامة' : 'Safety'}</div><div className="text-sm font-mono font-semibold text-emerald-400 mt-0.5">{selectedUnit.safetyScorePct}%</div></div>
                    <div><div className="text-slate-400">Lateral G</div><div className="text-sm font-mono font-semibold text-white mt-0.5">{selectedUnit.maxLateralG.toFixed(2)} G</div></div>
                    <div><div className="text-slate-400">{isAr ? 'أقصى فرملة' : 'Max brake'}</div><div className="text-sm font-mono font-semibold text-white mt-0.5">{selectedUnit.maxDecelMs2.toFixed(1)} m/s²</div></div>
                  </div>

                  {selectedUnitShowSpeed && (
                    <SpeedProfileSparkline
                      points={effectiveTrails[selectedUnit.uid] || []}
                      speedLimitKmh={settings.speedLimitKmh}
                      isAr={isAr}
                    />
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-400/20 bg-[#101B33] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">{isAr ? 'ترتيب المناديب' : 'Leaderboard'}</span>
                    <button type="button" onClick={() => setLeaderboardOpen(true)} className="text-xs text-sky-400 hover:text-sky-300 cursor-pointer">{isAr ? 'عرض الكل' : 'View all'}</button>
                  </div>
                  <div className="divide-y divide-white/8">
                    {analytics.leaderboard.map((u, idx) => (
                      <button
                        key={u.uid}
                        type="button"
                        onClick={() => { setSelectedUid(u.uid); setProfileUid(u.uid); }}
                        className="w-full text-start flex items-center justify-between py-2.5 text-xs hover:bg-white/[0.03] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-white truncate">{idx + 1}. {u.name}</div>
                          <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">{u.distanceKm.toFixed(1)} km · {u.shipmentsCount} {isAr ? 'شحنة' : 'pkg'}</div>
                        </div>
                        <span className="font-mono font-semibold tabular-nums text-emerald-400">{u.safetyScorePct}%</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-400/20 bg-[#101B33] p-5 space-y-3.5">
                  <div className="text-sm font-semibold text-white">{isAr ? 'توزيع الأحداث' : 'Event breakdown'}</div>
                  {(
                    [
                      {label: isAr ? 'الوقفات' : 'Stops', count: analytics.stopsEvents, color: 'bg-sky-400'},
                      {label: isAr ? 'سرعة زائدة' : 'Speeding', count: analytics.speeding, color: 'bg-rose-500'},
                      {label: isAr ? 'فرملة حادة' : 'Harsh brake', count: analytics.braking, color: 'bg-amber-400'},
                      {label: isAr ? 'انحراف' : 'Swerving', count: analytics.swerving, color: 'bg-slate-400'},
                      {label: isAr ? 'خروج المحطة' : 'Station exit', count: analytics.outside, color: 'bg-orange-400'},
                      {label: isAr ? 'ضعف GPS' : 'GPS issues', count: analytics.gpsOff, color: 'bg-rose-700'},
                    ] as const
                  ).map((row) => {
                    const maxC = Math.max(1, analytics.stopsEvents, analytics.speeding, analytics.braking, analytics.swerving, analytics.outside, analytics.gpsOff);
                    return (
                      <div key={row.label} className="space-y-1.5">
                        <div className="flex justify-between text-xs"><span className="text-slate-300">{row.label}</span><span className="font-mono tabular-nums text-white">{row.count}</span></div>
                        <div className="h-1.5 rounded-full bg-white/8 overflow-hidden"><div className={`h-full ${row.color}`} style={{width: `${Math.min(100, Math.round((row.count / maxC) * 100))}%`}} /></div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB: FULL DETAILS CONTROL MATRIX */}
          {activeTab === 'DETAILS' && (
            <SmartMonitorDetailsView
              lang={lang}
              fleetUnits={fleetUnits}
              unlocatedMembers={unlocatedMembers}
              stopsByUid={stopsByUid}
              workSnapshotsByUid={workSnapshotsByUid}
              activityLogs={activityLogs}
              tasksList={tasksList}
              membersByUid={membersByUid}
              effectiveZone={effectiveZone}
              settings={settings}
              targetUidSet={targetUidSet}
              nowMs={nowMs}
              onJumpToMap={(lat, lng, uid, zoom) => jumpToMapPoint(lat, lng, uid, zoom)}
              onReplay={(uid) => startOnMapReplay(uid)}
              onOpenProfile={(uid) => {
                setProfileUid(uid);
                setReplayPlaying(false);
                setReplayProgress(0);
              }}
              onCopyReport={handleCopyShiftReport}
              onShareWhatsApp={handleShareWhatsApp}
              onToast={showToast}
            />
          )}
        </div>
      </main>

      {/* Exact Mobile Bottom NavigationBar (< 840px) with active rounded pill */}
      <nav className="min-[840px]:hidden h-16 border-t border-slate-400/15 bg-[#0E172A] grid grid-cols-5 shrink-0 px-1">
        {navTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                className={`w-12 h-7 rounded-full flex items-center justify-center transition-colors ${
                  isActive ? 'bg-[#2B6EF2]/28 text-[#60A5FA]' : ''
                }`}
              >
                {tab.icon}
              </span>
              <span className="truncate max-w-full">
                {tab.id === 'RADAR' && typeof tab.badge === 'number' && tab.badge > 0
                  ? `${isAr ? 'رادار' : 'Radar'} (${tab.badge})`
                  : tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* 4 Exact Mobile Modals */}
      {settingsDialogOpen && (
        <SmartMonitorSettingsDialog
          lang={lang}
          settings={settings}
          onChange={onChangeSettings}
          onDownloadCurrentRegion={handleDownloadCurrentRegionOffline}
          offlineDownloadProgress={offlineDownloadState}
          onClose={() => setSettingsDialogOpen(false)}
        />
      )}

      {leaderboardOpen && (
        <SmartMonitorLeaderboardDialog
          lang={lang}
          units={fleetUnits}
          onSelectUnit={(uid) => {
            setSelectedUid(uid);
            setProfileUid(uid);
          }}
          onClose={() => setLeaderboardOpen(false)}
        />
      )}

      {directoryOpen && (
        <NorthCoastDirectoryDialog
          lang={lang}
          onJumpToPlace={handleJumpToPlace}
          onJumpToOfflineAddress={handleJumpToOfflineAddress}
          onClose={() => setDirectoryOpen(false)}
        />
      )}

      {profileUid && (
        <DriverFullActivityDossierDialog
          lang={lang}
          unit={profileUnit}
          trail={profileTrail}
          stops={stopsByUid[profileUid] || []}
          events={eventsByUid[profileUid] || []}
          workSnapshot={workSnapshotsByUid[profileUid] || emptyWorkSnapshot}
          usingCalibration={profileUsingCalibration}
          replayShowSpeed={replayShowSpeed}
          replayMapRef={replayMapElRef}
          replayState={replayState}
          replayPlaying={replayPlaying}
          replayProgress={replayProgress}
          replaySpeed={replaySpeed}
          speedLimitKmh={settings.speedLimitKmh}
          onTogglePlay={() => {
            if (replayProgress >= 1) setReplayProgress(0);
            setReplayPlaying((p) => !p);
          }}
          onResetReplay={() => {
            setReplayPlaying(false);
            setReplayProgress(0);
          }}
          onScrub={(pos) => {
            setReplayPlaying(false);
            setReplayProgress(pos);
          }}
          onChangeReplaySpeed={setReplaySpeed}
          onSoloTrace={() => {
            setSelectedUid(profileUid);
            onChangeSettings({...settings, isolateSelectedTrace: true});
            setProfileUid(null);
            setActiveTab('LIVE_MAP');
            showToast(isAr ? 'تم عزل مسار العضو' : 'Isolated trace enabled');
          }}
          onOnMapReplay={
            profileUnit
              ? () => startOnMapReplay(profileUnit.uid)
              : undefined
          }
          avatarType={
            profileUnit
              ? resolveUnitAvatarType(profileUnit.uid, profileUnit.role, avatarOverrides)
              : undefined
          }
          onChangeAvatarType={
            profileUnit
              ? (type) => handleSetUnitAvatar(profileUnit.uid, type)
              : undefined
          }
          onJumpMap={(lat, lng, uid) => jumpToMapPoint(lat, lng, uid)}
          onShareReport={() => profileUnit && handleCopyShiftReport(profileUnit)}
          onShareWhatsApp={() => profileUnit && handleShareWhatsApp(profileUnit)}
          onClose={() => {
            setReplayPlaying(false);
            setProfileUid(null);
          }}
        />
      )}
    </div>
  );
};
