import {addDoc, collection, serverTimestamp, Timestamp} from 'firebase/firestore';
import {db} from './firebase';
import type {ActivityAction, PortalRelayRequest, PortalRelayResultItem, ZoneVertex} from '../types/ops';

export function toMillis(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    const sec = Number((val as {seconds: number}).seconds);
    return Number.isFinite(sec) ? sec * 1000 : 0;
  }
  if (typeof val === 'number') return val < 1e12 ? val * 1000 : val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function formatTimeAgo(val: unknown, lang: 'en' | 'ar' = 'en'): string {
  const ms = toMillis(val);
  if (!ms) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return lang === 'ar' ? 'الآن' : 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return lang === 'ar' ? `منذ ${diffMin} د` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return lang === 'ar' ? `منذ ${diffHr} س` : `${diffHr}h ago`;
  const d = new Date(ms);
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDateTime(val: unknown): string {
  const ms = toMillis(val);
  if (!ms) return '—';
  return new Date(ms).toLocaleString('en-GB', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function parseTrackingIds(raw: string): string[] {
  const tokens = raw
    .split(/[\s,;\t\n\r]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);
  return Array.from(new Set(tokens));
}

export function normalizeDriverKey(name?: string | null): string {
  return (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function routeCodeSortValue(routeCode?: string | null): number {
  const code = (routeCode || '').trim().toUpperCase();
  const match = code.match(/^AS(\d+)$/);
  if (match) {
    return parseInt(match[1], 10);
  }
  if (!code) return 99999;
  return 10000 + code.charCodeAt(0);
}

export function todayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Parses portalRelayRequests results from either exact mobile `resultsJson`
 * string or legacy `results` array/object map.
 */
export function parseRelayResults(req: Partial<PortalRelayRequest> | null | undefined): PortalRelayResultItem[] {
  if (!req) return [];
  if (typeof req.resultsJson === 'string' && req.resultsJson.trim()) {
    try {
      const parsed = JSON.parse(req.resultsJson) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.map((item) => normalizeRelayResultItem(item as Record<string, unknown>));
      }
      if (parsed && typeof parsed === 'object') {
        return Object.entries(parsed as Record<string, Record<string, unknown>>).map(([tid, item]) =>
          normalizeRelayResultItem(item, tid),
        );
      }
    } catch {
      // Fallback to results field below
    }
  }
  if (Array.isArray(req.results)) {
    return req.results.map((item) => normalizeRelayResultItem(item as unknown as Record<string, unknown>));
  }
  if (req.results && typeof req.results === 'object') {
    return Object.entries(req.results).map(([tid, item]) =>
      normalizeRelayResultItem(item as unknown as Record<string, unknown>, tid),
    );
  }
  return [];
}

function normalizeRelayResultItem(raw: Record<string, unknown>, fallbackTid = ''): PortalRelayResultItem {
  return {
    trackingId: String(raw.trackingId || raw.tracking_id || raw.awb || fallbackTid || '').trim(),
    itemType:
      raw.itemType === 'RETURN' || raw.returnMode === true || String(raw.itemType || '').toUpperCase() === 'RETURN'
        ? 'RETURN'
        : 'SHIPMENT',
    routeCode: String(raw.routeCode || raw.route || '').trim(),
    customerName: String(raw.customerName || raw.customer || '').trim(),
    customerAddress: String(raw.customerAddress || raw.address || '').trim(),
    mobilePhone: String(raw.mobilePhone || raw.phone || '').trim(),
    status: String(raw.status || raw.shipmentStatus || '').trim(),
    statusReason: String(raw.statusReason || raw.reason || '').trim(),
    driverName: String(raw.driverName || raw.driver || '').trim(),
    receivableAmount: (raw.receivableAmount ?? raw.amount ?? raw.cod ?? '') as string | number,
    itemDescription: String(raw.itemDescription || raw.description || '').trim(),
    lookupFailed: Boolean(raw.lookupFailed),
    failReason: String(raw.failReason || raw.error || '').trim(),
  };
}

/**
 * Ray-casting point-in-polygon check for mobile `stationZones/primary` polygon vertices.
 */
export function isPointInPolygon(lat: number, lon: number, vertices: ZoneVertex[]): boolean {
  if (!vertices || vertices.length < 3) return false;
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const xi = vertices[i].lat;
    const yi = vertices[i].lon;
    const xj = vertices[j].lat;
    const yj = vertices[j].lon;
    const intersect =
      yi > lon !== yj > lon && lat < ((xj - xi) * (lon - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

const VALID_ACTIONS = new Set<ActivityAction>([
  'ADD',
  'BULK_ADD',
  'EDIT',
  'FETCH',
  'DELETE',
  'APPROVE',
  'KICK',
  'BLOCK',
  'UNBLOCK',
  'PERMISSIONS',
  'RENAME',
]);

function mapToValidActivityAction(action: string): ActivityAction {
  const upper = action.toUpperCase();
  if (VALID_ACTIONS.has(upper as ActivityAction)) return upper as ActivityAction;
  if (upper.includes('BULK') || upper.includes('IMPORT')) return 'BULK_ADD';
  if (upper.includes('APPROVE')) return 'APPROVE';
  if (upper.includes('KICK')) return 'KICK';
  if (upper.includes('UNBLOCK')) return 'UNBLOCK';
  if (upper.includes('BLOCK')) return 'BLOCK';
  if (upper.includes('DELETE') || upper.includes('HIDE') || upper.includes('ARCHIVE')) return 'DELETE';
  if (upper.includes('PERM') || upper.includes('ROLE')) return 'PERMISSIONS';
  if (upper.includes('RENAME')) return 'RENAME';
  if (upper.includes('FETCH') || upper.includes('PARROT') || upper.includes('REFRESH')) return 'FETCH';
  if (upper.includes('ADD') || upper.includes('ASSIGN') || upper.includes('CREATE')) return 'ADD';
  return 'EDIT';
}

export async function logActivity(
  actorUid: string,
  actorName: string,
  action: string,
  trackingIdOrTarget = '',
  details = '',
  actorEmail = '',
) {
  try {
    await addDoc(collection(db, 'activityLogs'), {
      actorUid,
      actorName: actorName.slice(0, 80),
      actorEmail: (actorEmail || '').slice(0, 120),
      action: mapToValidActivityAction(action),
      trackingId: (trackingIdOrTarget || '').slice(0, 64),
      details: (details || '').slice(0, 220),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log
  }
}
