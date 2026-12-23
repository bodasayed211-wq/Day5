import type {Timestamp} from 'firebase/firestore';

export type FeatureKey =
  | 'fdds'
  | 'fdps'
  | 'rate_sheet'
  | 'sheet'
  | 'portal'
  | 'portal_spectator'
  | 'tools'
  | 'monitor';

export const ALL_FEATURES: FeatureKey[] = [
  'fdds',
  'fdps',
  'rate_sheet',
  'sheet',
  'portal',
  'portal_spectator',
  'tools',
  'monitor',
];

/** Standard features granted when allowedFeatures is missing or null (excludes rate_sheet & portal_spectator) */
export const DEFAULT_STANDARD_FEATURES: FeatureKey[] = [
  'fdds',
  'fdps',
  'sheet',
  'portal',
  'tools',
];

export type MemberStatus = 'pending' | 'approved' | 'kicked' | 'blocked';
export type MemberRole = 'admin' | 'member';
export type AccentTheme = 'emerald' | 'amber' | 'crimson' | 'cobalt';

export interface TeamMember {
  uid: string;
  userId?: string;
  email: string;
  displayName?: string;
  customName?: string;
  nickname?: string;
  photoURL?: string;
  status: MemberStatus;
  role: MemberRole;
  allowedFeatures?: FeatureKey[] | null;
  monitorTargetUids?: string[] | null;
  monitorTargetNames?: Record<string, string> | null;
  portalHostUid?: string;
  portalHostName?: string;
  lastAction?: string;
  archivedShipmentsCount?: number;
  createdAt?: Timestamp | number | string | null;
  updatedAt?: Timestamp | number | string | null;
  lastSeenAt?: Timestamp | number | string | null;
}

/** Normalized UI driver metric supporting both exact mobile FDDS/FDPS schemas and legacy imports */
export interface LiveDriverMetric {
  driverName: string;
  name?: string;
  username?: string;
  routeCode?: string;
  totalShipments: number;
  delivered: number;
  pending: number;
  failed: number;
  returned?: number;
  closedCount?: number;
  inStreetCount?: number;
  pickupFailedCount?: number;
  rate: number;
  targetRate?: number;
  rank?: number;
  [key: string]: unknown;
}

export interface FddsBoardDriver {
  name: string;
  delivered: number;
  inStreet: number;
  failedOrRejected: number;
  total: number;
  deliveryPct: number;
}

export interface FdpsBoardDriver {
  driverName: string;
  totalShipments: number;
  closedCount: number;
  inStreetCount: number;
  pickupFailedCount: number;
  ratePct: number;
}

export interface FddsDashboardDoc {
  boardId: 'fdds';
  hasData: boolean;
  totalDelivered: number;
  totalFailedOrRejected: number;
  totalDeliveryFailed: number;
  totalDeliveryRejected: number;
  totalInStreet: number;
  totalAll: number;
  overallPct: number;
  driversCount: number;
  targetRatePct: number;
  drivers: FddsBoardDriver[];
  updatedByName: string;
  updatedAt?: Timestamp | number | string | null;
}

export interface FdpsDashboardDoc {
  boardId: 'fdps';
  hasData: boolean;
  numerator: number;
  denominator: number;
  pct: number;
  inStreet: number;
  pickupFailed: number;
  totalAll: number;
  closedDriversCount: number;
  sourceLabel: string;
  drivers: FdpsBoardDriver[];
  updatedByName: string;
  updatedAt?: Timestamp | number | string | null;
}

/** Flexible union for reading liveDashboard/fdds or liveDashboard/fdps */
export interface LiveDashboardDoc {
  boardId?: 'fdds' | 'fdps';
  hasData?: boolean;
  stationName?: string;
  sourceLabel?: string;
  dateKey?: string;
  targetRate?: number;
  targetRatePct?: number;
  overallRate?: number;
  overallPct?: number;
  pct?: number;
  totalShipments?: number;
  totalAll?: number;
  totalDelivered?: number;
  totalPending?: number;
  totalInStreet?: number;
  inStreet?: number;
  totalFailed?: number;
  totalFailedOrRejected?: number;
  totalDeliveryFailed?: number;
  totalDeliveryRejected?: number;
  pickupFailed?: number;
  numerator?: number;
  denominator?: number;
  driversCount?: number;
  closedDriversCount?: number;
  drivers?: Array<Record<string, unknown>>;
  failedItems?: Array<Record<string, unknown>>;
  closedItems?: Array<Record<string, unknown>>;
  pickupFailedItems?: Array<Record<string, unknown>>;
  unassignedItems?: Array<Record<string, unknown>>;
  notAssignedItems?: Array<Record<string, unknown>>;
  pendingItems?: Array<Record<string, unknown>>;
  updatedAt?: Timestamp | number | string | null;
  updatedByName?: string;
  updatedByUid?: string;
}

export type ItemType = 'SHIPMENT' | 'RETURN';

export interface Shipment {
  id: string;
  trackingId: string;
  mobilePhone: string;
  itemType: ItemType;
  routeCode: string;
  customerName: string;
  customerAddress: string;
  status: string;
  statusReason: string;
  driverName: string;
  receivableAmount: number | string;
  itemDescription: string;
  note: string;
  lookupFailed: boolean;
  failReason: string;
  hiddenForAdmin: boolean;
  createdByUid: string;
  createdByName: string;
  updatedByName: string;
  createdAt?: Timestamp | number | string | null;
  updatedAt?: Timestamp | number | string | null;
  statusChangedAt?: Timestamp | number | string | null;
  refreshRequestedAt?: Timestamp | number | string | null;
  portalSyncedAt?: Timestamp | number | string | null;
}

export interface PortalRelayResultItem {
  trackingId: string;
  itemType?: ItemType;
  routeCode?: string;
  customerName?: string;
  customerAddress?: string;
  mobilePhone?: string;
  status?: string;
  statusReason?: string;
  driverName?: string;
  receivableAmount?: number | string;
  itemDescription?: string;
  lookupFailed?: boolean;
  failReason?: string;
}

export type PortalRelayStatus =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'session_expired'
  | 'error'
  | 'cancelled'
  | 'failed';

export interface PortalRelayRequest {
  id: string;
  // Exact mobile fields
  requesterUid?: string;
  requesterName?: string;
  targetHostUid?: string;
  trackingIds: string[];
  returnMode?: boolean;
  status: PortalRelayStatus;
  doneCount?: number;
  totalCount?: number;
  resultsJson?: string;
  errorMessage?: string;
  // Legacy optional compatibility fields
  itemType?: ItemType;
  hostUid?: string;
  hostName?: string;
  requestedByUid?: string;
  requestedByName?: string;
  results?: PortalRelayResultItem[] | Record<string, PortalRelayResultItem>;
  total?: number;
  processed?: number;
  error?: string;
  createdAt?: Timestamp | number | string | null;
  updatedAt?: Timestamp | number | string | null;
}

export interface PortalHost {
  uid: string;
  // Exact mobile fields
  hostUid?: string;
  displayName?: string;
  email?: string;
  isHosting?: boolean;
  portalLoggedIn?: boolean;
  localIp?: string;
  localPort?: number;
  activeUrl?: string;
  frameBase64?: string;
  frameSeq?: number;
  updatedAt?: Timestamp | number | string | null;
  // Legacy optional compatibility fields
  hostName?: string;
  status?: string;
  online?: boolean;
  currentUrl?: string;
  lastHeartbeat?: Timestamp | number | string | null;
  lastFrameBase64?: string;
  frameUpdatedAt?: Timestamp | number | string | null;
  extensionVersion?: string;
}

export interface DriverDirectoryEntry {
  id: string;
  driverName: string;
  username: string;
  defaultArea?: string;
  phone?: string;
  notes?: string;
  createdByUid?: string;
  createdByName?: string;
  updatedByName?: string;
  createdAt?: Timestamp | number | string | null;
  updatedAt?: Timestamp | number | string | null;
}

export interface DriverDailyAssignment {
  id: string;
  dateKey: string;
  driverId?: string;
  driverName: string;
  username: string;
  destination: string;
  phone?: string;
  note?: string;
  createdByUid?: string;
  createdByName?: string;
  updatedByName?: string;
  createdAt?: Timestamp | number | string | null;
  updatedAt?: Timestamp | number | string | null;
}

export type ActivityAction =
  | 'ADD'
  | 'BULK_ADD'
  | 'EDIT'
  | 'FETCH'
  | 'DELETE'
  | 'APPROVE'
  | 'KICK'
  | 'BLOCK'
  | 'UNBLOCK'
  | 'PERMISSIONS'
  | 'RENAME';

export interface ActivityLog {
  id: string;
  actorUid?: string;
  actorName?: string;
  actorEmail?: string;
  action: ActivityAction | string;
  trackingId?: string;
  target?: string;
  details?: string;
  createdAt?: Timestamp | number | string | null;
}

export interface MemberLocation {
  uid: string;
  // Exact mobile fields
  userId?: string;
  displayName?: string;
  email?: string;
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  speedMps?: number;
  bearing?: number;
  provider?: string;
  trackingEnabled?: boolean;
  addressLabel?: string;
  updatedAt?: Timestamp | number | string | null;
  // Legacy fallback compatibility
  lat?: number;
  lng?: number;
  accuracy?: number;
  speed?: number;
}

export interface MemberTrailPoint {
  latitude: number;
  longitude: number;
  timestampMillis: number;
  speedMps: number;
  bearing: number;
  accuracyMeters: number;
}

export interface ZoneVertex {
  lat: number;
  lon: number;
}

export interface StationZone {
  id: string;
  name: string;
  vertices?: ZoneVertex[];
  updatedByUid?: string;
  updatedByName?: string;
  updatedAt?: Timestamp | number | string | null;
  // Legacy circle fallback
  lat?: number;
  lng?: number;
  radiusMeters?: number;
}

export interface TaskChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TeamTask {
  id: string;
  title: string;
  assigneeUid: string;
  assigneeName: string;
  createdByUid?: string;
  createdByName?: string;
  status: 'pending' | 'acknowledged' | 'completed';
  acknowledged: boolean;
  items: TaskChecklistItem[];
  notes?: string;
  // Legacy optional compatibility
  description?: string;
  assignedToUid?: string;
  assignedToName?: string;
  mandatory?: boolean;
  dueDate?: string;
  createdAt?: Timestamp | number | string | null;
  updatedAt?: Timestamp | number | string | null;
  acknowledgedAt?: Timestamp | number | string | null;
  completedAt?: Timestamp | number | string | null;
}

export type NavSection =
  | 'fdds'
  | 'fdps'
  | 'followup'
  | 'alerts'
  | 'portal'
  | 'gridmaster';
