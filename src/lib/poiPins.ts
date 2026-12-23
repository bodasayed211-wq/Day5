import type {FilterSpecification, GeoJSONSource, Map as MLMap} from 'maplibre-gl';
import {
  NORTH_COAST_POIS,
  POI_CATEGORY_META,
  type NorthCoastPoi,
  type PoiCategory,
} from '../data/northCoastPois';
import {VECTOR_POI_LAYER_IDS, type GeoJsonFeatureCollection} from './map3d';
import {
  buildGoogleMapsLinks,
  buildViewportGridCells,
  formatRawPoiKind,
  mergeAndDedupePois,
  POI_SORT_PRIORITY,
  TRAFFIC_POI_CATEGORIES,
  type PoiFilterCategory,
} from './poiClassifier';
import type {MonitorMapStyle} from './smartMonitor';

export const NC_POI_SOURCE_ID = 'day5-nc-pois';
export const NC_POI_LAYER_ID = 'day5-nc-pois-symbol';
export const NC_POI_DOT_LAYER_ID = 'day5-nc-pois-dot';

const PIN_PREFIX = 'day5-poi-pin-';
const LIVE_CACHE_STORAGE_KEY = 'day5_live_pois_v1';
const MAX_STORED_LIVE_POIS = 2200;

export interface LiveSearchPlace {
  id: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  category: PoiCategory;
  rawKind: string;
  address?: string;
  lat: number;
  lon: number;
  zoom: number;
  phone?: string;
  openingHours?: string;
  website?: string;
  brand?: string;
  cuisine?: string;
  source: 'nominatim' | 'photon';
}

const ICON_SVG_PATHS: Record<PoiCategory, string> = {
  restaurant:
    '<path d="M9.5 6.5v5.2c0 1 .7 1.8 1.5 2v6.3h1.6v-6.3c.8-.2 1.5-1 1.5-2V6.5h-1.2v4h-.7v-4h-1v4H11v-4H9.5zm8.2 0c-1.7.4-2.8 2.2-2.8 4.4v3.1h1.6V20H18V6.5h-.3z" fill="#fff"/>',
  cafe: '<path d="M7.5 9.2h8.8v4.3c0 2.3-1.8 4.1-4.1 4.1h-.6c-2.3 0-4.1-1.8-4.1-4.1V9.2zm8.8 1.1h1.3c1.1 0 1.9.8 1.9 1.9s-.8 1.9-1.9 1.9h-1.3v-1.2h1.2c.4 0 .7-.3.7-.7s-.3-.7-.7-.7h-1.2v-1.2zM6.8 18.6h10.2v1.3H6.8v-1.3z" fill="#fff"/>',
  hotel:
    '<path d="M6.2 10.2h1.5v3.2h10.1v-2c0-1-.8-1.8-1.8-1.8H11v3.2h-.2a1.7 1.7 0 1 0-1.6-2.2H7.7v-.4H6.2v8h1.5v-1.8h10.1V18h1.5v-4.6c0-1.7-1.4-3-3-3H11v.1h-.1v-.3H6.2z" fill="#fff"/>',
  shop: '<path d="M9.2 9.4V8.3a2.8 2.8 0 0 1 5.6 0v1.1h2.4l.7 9.1H6.1l.7-9.1h2.4zm1.5 0h2.6V8.3a1.3 1.3 0 0 0-2.6 0v1.1z" fill="#fff"/>',
  health:
    '<path d="M10.4 7.5h3.2v3.7h3.7v3.2h-3.7v3.7h-3.2v-3.7H6.7v-3.2h3.7V7.5z" fill="#fff"/>',
  fuel: '<path d="M7.5 6.8h6.4c.6 0 1.1.5 1.1 1.1v10.4H6.4V7.9c0-.6.5-1.1 1.1-1.1zm.6 1.7v3.1h5.2V8.5H8.1zm8.4-.7l1.8 1.8v6.2a1.5 1.5 0 1 1-3 0v-2.6h-.3v-1.2h.3c.7 0 1.2.5 1.2 1.2v2.6c0 .2.2.4.4.4s.4-.2.4-.4v-5.7l-1.5-1.5.7-.8z" fill="#fff"/>',
  bank: '<path d="M12 6.4l6 3.2v1.3H6V9.6l6-3.2zm-4.5 5.8h1.8v4.8H7.5v-4.8zm3.6 0h1.8v4.8h-1.8v-4.8zm3.6 0h1.8v4.8h-1.8v-4.8zM6 18.2h12v1.4H6v-1.4z" fill="#fff"/>',
  worship:
    '<path d="M13.8 7.5a5.3 5.3 0 1 0 3.7 8.4 4.3 4.3 0 1 1-3.7-8.4z" fill="#fff"/><circle cx="15.7" cy="10.4" r="1.15" fill="#fff"/>',
  education:
    '<path d="M12 7.2l6.8 3.2L12 13.6 5.2 10.4 12 7.2zm-4.2 5v2.7c0 1.2 1.9 2.2 4.2 2.2s4.2-1 4.2-2.2v-2.7L12 14.3l-4.2-2.1z" fill="#fff"/>',
  landmark: '<circle cx="12" cy="12" r="4.1" fill="#fff"/>',
  police: '<path d="M12 6L6 8.5v4.5c0 3.3 2.3 6.4 6 7.3 3.7-.9 6-4 6-7.3V8.5L12 6z" fill="#fff"/>',
  toll: '<path d="M7.5 7.5h9v9h-9z" fill="#fff"/>',
  turning: '<path d="M9 7.5L5.5 11l3.5 3.5v-2.5h6.5v-2H9V7.5z" fill="#fff"/>',
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.toString();
    return null;
  } catch {
    return null;
  }
}

function renderTeardropImage(category: PoiCategory): Promise<HTMLCanvasElement> {
  const color = POI_CATEGORY_META[category].color;
  const w = 48;
  const h = 60;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(canvas);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 24 30">
    <defs>
      <filter id="s" x="-20%" y="-10%" width="140%" height="140%">
        <feDropShadow dx="0" dy="1.2" stdDeviation="1.1" flood-color="#000" flood-opacity="0.32"/>
      </filter>
    </defs>
    <g filter="url(#s)">
      <path d="M12 1.5C6.5 1.5 2 6 2 11.5C2 18.6 12 27.6 12 27.6S22 18.6 22 11.5C22 6 17.5 1.5 12 1.5Z" fill="${color}" stroke="#FFFFFF" stroke-width="1.7"/>
    </g>
    <g transform="translate(0, -1.2) scale(0.92)" transform-origin="12 12">
      ${ICON_SVG_PATHS[category]}
    </g>
  </svg>`;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas);
    };
    img.onerror = () => resolve(canvas);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

const iconLoadPromiseByMap = new WeakMap<MLMap, Promise<void>>();

export function ensureGoogleStylePoiIcons(map: MLMap): Promise<void> {
  const existing = iconLoadPromiseByMap.get(map);
  if (existing && map.hasImage(`${PIN_PREFIX}restaurant`)) return existing;

  const promise = (async () => {
    const categories = Object.keys(POI_CATEGORY_META) as PoiCategory[];
    await Promise.all(
      categories.map(async (cat) => {
        const imageId = `${PIN_PREFIX}${cat}`;
        if (map.hasImage(imageId)) return;
        const canvas = await renderTeardropImage(cat);
        const ctx = canvas.getContext('2d');
        if (!ctx || map.hasImage(imageId)) return;
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        map.addImage(
          imageId,
          {width: canvas.width, height: canvas.height, data: data.data},
          {pixelRatio: 2},
        );
      }),
    );
  })();
  iconLoadPromiseByMap.set(map, promise);
  return promise;
}

const fetchedGridCells = new Set<string>();
let mergedPois: NorthCoastPoi[] = NORTH_COAST_POIS.map((p) => ({...p, source: p.source || 'builtin'}));
let liveCacheHydrated = false;
let activeScanCount = 0;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

let currentFilter: PoiFilterCategory = 'ALL';
let currentShowTraffic = false;

function notifyListeners() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  }
}

export function subscribePoiUpdates(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isPoiScanning(): boolean {
  return activeScanCount > 0;
}

function hydrateLivePoiCache() {
  if (liveCacheHydrated || typeof window === 'undefined') return;
  liveCacheHydrated = true;
  try {
    const raw = window.localStorage.getItem(LIVE_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as NorthCoastPoi[];
    if (!Array.isArray(parsed) || parsed.length === 0) return;
    const {merged, addedCount} = mergeAndDedupePois(mergedPois, parsed);
    if (addedCount > 0) {
      mergedPois = merged;
    }
  } catch {
    // ignore corrupt cache
  }
}

function schedulePersistLivePois() {
  if (typeof window === 'undefined') return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const liveOnly = mergedPois
        .filter((p) => p.source && p.source !== 'builtin')
        .slice(-MAX_STORED_LIVE_POIS);
      window.localStorage.setItem(LIVE_CACHE_STORAGE_KEY, JSON.stringify(liveOnly));
    } catch {
      // quota exceeded — keep in-memory store intact
    }
  }, 800);
}

export function getAllMergedPois(): NorthCoastPoi[] {
  hydrateLivePoiCache();
  return mergedPois;
}

export function upsertSinglePoi(poi: NorthCoastPoi): void {
  hydrateLivePoiCache();
  const {merged, addedCount} = mergeAndDedupePois(mergedPois, [poi]);
  if (addedCount > 0) {
    mergedPois = merged;
    schedulePersistLivePois();
    notifyListeners();
  }
}

export function getPoiCategoryCountsInBounds(bounds: {
  south: number;
  west: number;
  north: number;
  east: number;
}): Record<PoiFilterCategory | 'traffic', number> {
  hydrateLivePoiCache();
  const counts: Record<PoiFilterCategory | 'traffic', number> = {
    ALL: 0,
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
  for (const p of mergedPois) {
    if (
      p.lat < bounds.south ||
      p.lat > bounds.north ||
      p.lon < bounds.west ||
      p.lon > bounds.east
    ) {
      continue;
    }
    if (TRAFFIC_POI_CATEGORIES.has(p.category)) {
      counts.traffic += 1;
    } else {
      counts.ALL += 1;
      if (p.category in counts) {
        counts[p.category as PoiFilterCategory] += 1;
      }
    }
  }
  return counts;
}

function buildPoiFeatureCollection(): GeoJsonFeatureCollection {
  hydrateLivePoiCache();
  return {
    type: 'FeatureCollection',
    features: mergedPois.map((p) => {
      const meta = POI_CATEGORY_META[p.category] || POI_CATEGORY_META.landmark;
      return {
        type: 'Feature',
        geometry: {type: 'Point', coordinates: [p.lon, p.lat]},
        properties: {
          id: p.id,
          name: p.name,
          nameAr: p.nameAr || '',
          nameEn: p.nameEn || '',
          rawKind: p.rawKind,
          category: p.category,
          color: meta.color,
          iconId: `${PIN_PREFIX}${p.category}`,
          categoryLabelAr: meta.labelAr,
          categoryLabelEn: meta.labelEn,
          textColorLight: meta.textColorLight,
          textColorDark: meta.textColorDark,
          phone: p.phone || '',
          openingHours: p.openingHours || '',
          website: p.website || '',
          brand: p.brand || '',
          cuisine: p.cuisine || '',
          address: p.address || '',
          source: p.source || 'builtin',
          priority: POI_SORT_PRIORITY[p.category] ?? 10,
        },
      };
    }),
  };
}

function buildNcPoiFilter(filter: PoiFilterCategory, showTraffic: boolean): FilterSpecification {
  if (filter !== 'ALL') {
    return ['==', ['get', 'category'], filter];
  }
  if (!showTraffic) {
    return ['!', ['in', ['get', 'category'], ['literal', ['turning', 'toll', 'police']]]];
  }
  return ['has', 'id'];
}

const VECTOR_CLASS_GROUPS: Partial<Record<PoiFilterCategory, string[]>> = {
  restaurant: ['restaurant', 'fast_food', 'food_court', 'bar', 'pub', 'bbq', 'bakery', 'butcher', 'seafood', 'pastry', 'confectionery', 'biergarten'],
  cafe: ['cafe', 'ice_cream'],
  shop: [
    'shop', 'grocery', 'supermarket', 'mall', 'marketplace', 'convenience', 'department_store',
    'clothes', 'shoes', 'electronics', 'hardware', 'furniture', 'car', 'car_repair', 'hairdresser',
    'beauty', 'greengrocer', 'optician', 'books', 'gift', 'jewelry', 'kiosk', 'laundry', 'variety_store',
    'pet', 'sports', 'stationery', 'florist',
  ],
  health: ['hospital', 'pharmacy', 'doctors', 'clinic', 'dentist', 'veterinary'],
  hotel: ['lodging', 'hotel', 'motel', 'hostel', 'guest_house', 'campsite', 'resort', 'chalet'],
  fuel: ['fuel', 'charging_station', 'car_wash'],
  bank: ['bank', 'atm'],
  worship: ['place_of_worship', 'worship'],
  education: ['school', 'university', 'college', 'kindergarten', 'library'],
};

/**
 * Applies active category filter & traffic toggle consistently across both our custom teardrop/dot
 * layers AND OpenMapTiles vector POI layers.
 */
export function applyPoiCategoryFilter(
  map: MLMap,
  filter: PoiFilterCategory,
  showTraffic: boolean,
): void {
  currentFilter = filter;
  currentShowTraffic = showTraffic;

  const ncFilter = buildNcPoiFilter(filter, showTraffic);
  if (map.getLayer(NC_POI_LAYER_ID)) {
    map.setFilter(NC_POI_LAYER_ID, ncFilter);
  }
  if (map.getLayer(NC_POI_DOT_LAYER_ID)) {
    map.setFilter(NC_POI_DOT_LAYER_ID, ncFilter);
  }

  const allowedClasses = VECTOR_CLASS_GROUPS[filter];
  for (const layerId of VECTOR_POI_LAYER_IDS) {
    if (!map.getLayer(layerId)) continue;
    try {
      if (filter === 'ALL') {
        map.setLayoutProperty(layerId, 'visibility', 'visible');
        if (layerId !== 'poi_transit') {
          map.setFilter(layerId, null);
        }
      } else if (filter === 'landmark') {
        map.setLayoutProperty(layerId, 'visibility', layerId === 'poi_transit' ? 'visible' : 'none');
      } else if (allowedClasses) {
        if (layerId === 'poi_transit') {
          map.setLayoutProperty(layerId, 'visibility', 'none');
        } else {
          map.setLayoutProperty(layerId, 'visibility', 'visible');
          map.setFilter(layerId, ['in', ['get', 'class'], ['literal', allowedClasses]]);
        }
      }
    } catch {
      // ignore if style layer doesn't accept filter change mid-load
    }
  }
}

export async function syncNorthCoastPoiLayer(
  map: MLMap,
  style: MonitorMapStyle,
): Promise<void> {
  try {
    await ensureGoogleStylePoiIcons(map);
  } catch {
    return;
  }
  const isDark = style === 'dark' || style === 'satellite';
  const data = buildPoiFeatureCollection();

  const existingSrc = map.getSource(NC_POI_SOURCE_ID) as GeoJSONSource | undefined;
  if (existingSrc) {
    existingSrc.setData(data);
  } else {
    map.addSource(NC_POI_SOURCE_ID, {type: 'geojson', data});
  }

  const hasGlyphs = Boolean(map.getStyle()?.glyphs);
  const paint = hasGlyphs
    ? {
        'text-color': ['get', isDark ? 'textColorDark' : 'textColorLight'],
        'text-halo-color': isDark ? 'rgba(9,15,28,0.95)' : 'rgba(255,255,255,0.97)',
        'text-halo-width': isDark ? 2.05 : 2.15,
        'text-halo-blur': 0.2,
      }
    : {};

  // Layer 1: High-density clickable GPU dot backing so every registered place is always visible & clickable
  if (!map.getLayer(NC_POI_DOT_LAYER_ID)) {
    map.addLayer({
      id: NC_POI_DOT_LAYER_ID,
      type: 'circle',
      source: NC_POI_SOURCE_ID,
      minzoom: 10.6,
      filter: buildNcPoiFilter(currentFilter, currentShowTraffic),
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 10.6, 2.8, 13, 3.8, 16, 4.6],
        'circle-color': ['get', 'color'],
        'circle-stroke-width': 1.2,
        'circle-stroke-color': isDark ? '#0B1220' : '#FFFFFF',
        'circle-opacity': ['interpolate', ['linear'], ['zoom'], 10.6, 0.78, 13.5, 0.92],
      },
    });
  } else {
    map.setPaintProperty(NC_POI_DOT_LAYER_ID, 'circle-stroke-color', isDark ? '#0B1220' : '#FFFFFF');
  }

  // Layer 2: Google Maps-style teardrop pins + crisp Arabic labels sorted by priority
  if (map.getLayer(NC_POI_LAYER_ID)) {
    if (hasGlyphs && paint['text-color']) {
      map.setPaintProperty(NC_POI_LAYER_ID, 'text-color', paint['text-color'] as unknown as string);
      map.setPaintProperty(NC_POI_LAYER_ID, 'text-halo-color', paint['text-halo-color']);
      map.setPaintProperty(NC_POI_LAYER_ID, 'text-halo-width', paint['text-halo-width']);
    }
    applyPoiCategoryFilter(map, currentFilter, currentShowTraffic);
    return;
  }

  map.addLayer({
    id: NC_POI_LAYER_ID,
    type: 'symbol',
    source: NC_POI_SOURCE_ID,
    minzoom: 11.4,
    filter: buildNcPoiFilter(currentFilter, currentShowTraffic),
    layout: {
      'icon-image': ['get', 'iconId'],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 11.4, 0.7, 14, 0.88, 17, 1.02],
      'icon-anchor': 'bottom',
      'icon-allow-overlap': false,
      'icon-padding': 1.5,
      ...(hasGlyphs
        ? {
            'text-field': ['get', 'name'],
            'text-font': ['Noto Sans Bold'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 11.4, 9.6, 14, 11.1, 17, 12.5],
            'text-variable-anchor': ['right', 'left', 'top', 'bottom'],
            'text-radial-offset': 0.72,
            'text-justify': 'auto',
            'text-letter-spacing': 0,
            'text-max-width': 11,
            'text-optional': true,
            'text-padding': 1.5,
          }
        : {}),
      'symbol-sort-key': ['get', 'priority'],
    },
    paint: paint as unknown as Record<string, unknown>,
  });

  applyPoiCategoryFilter(map, currentFilter, currentShowTraffic);
}

let inFlightAbort: AbortController | null = null;

/**
 * Fetches live registered places (restaurants, cafes, shops, pharmacies, hotels, banks, fuel, mosques, crafts)
 * from the multi-source backend `/api/pois` endpoint for the visible viewport (`zoom >= 11.8`).
 * Never drops wide desktop viewports and never permanently locks failed cells.
 */
export async function fetchAndMergeViewportPois(
  map: MLMap,
  style: MonitorMapStyle,
  options?: {force?: boolean},
): Promise<{added: number}> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return {added: 0};
  const zoom = map.getZoom();
  if (zoom < 11.8 && !options?.force) return {added: 0};

  hydrateLivePoiCache();

  const b = map.getBounds();
  const cellSize = zoom >= 14 ? 0.03 : 0.045;
  const cells = buildViewportGridCells(
    {
      south: b.getSouth(),
      west: b.getWest(),
      north: b.getNorth(),
      east: b.getEast(),
    },
    cellSize,
    options?.force ? 4 : 3,
  );

  const pendingCells = options?.force
    ? cells
    : cells.filter((c) => !fetchedGridCells.has(c.key));
  if (pendingCells.length === 0) return {added: 0};

  for (const c of pendingCells) fetchedGridCells.add(c.key);

  inFlightAbort?.abort();
  const controller = new AbortController();
  inFlightAbort = controller;

  activeScanCount += 1;
  notifyListeners();

  let totalAdded = 0;
  try {
    const results = await Promise.allSettled(
      pendingCells.map(async (cell) => {
        const params = new URLSearchParams({
          south: cell.south.toFixed(5),
          west: cell.west.toFixed(5),
          north: cell.north.toFixed(5),
          east: cell.east.toFixed(5),
        });
        if (options?.force) params.set('force', '1');
        const res = await fetch(`/api/pois?${params.toString()}`, {
          signal: controller.signal,
          headers: {Accept: 'application/json'},
        });
        if (!res.ok) {
          fetchedGridCells.delete(cell.key);
          return [] as NorthCoastPoi[];
        }
        const json = (await res.json()) as {places?: NorthCoastPoi[]};
        return Array.isArray(json.places) ? json.places : [];
      }),
    );

    const incomingAll: NorthCoastPoi[] = [];
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if (r.status === 'fulfilled') {
        incomingAll.push(...r.value);
      } else {
        fetchedGridCells.delete(pendingCells[i].key);
      }
    }

    if (incomingAll.length > 0) {
      const {merged, addedCount} = mergeAndDedupePois(mergedPois, incomingAll);
      if (addedCount > 0) {
        mergedPois = merged;
        totalAdded = addedCount;
        schedulePersistLivePois();
        if (map.getSource(NC_POI_SOURCE_ID)) {
          await syncNorthCoastPoiLayer(map, style);
        }
      } else {
        // Still refresh source so enriched phones/hours appear on popups
        if (map.getSource(NC_POI_SOURCE_ID)) {
          await syncNorthCoastPoiLayer(map, style);
        }
      }
    }
    return {added: totalAdded};
  } catch {
    for (const c of pendingCells) fetchedGridCells.delete(c.key);
    return {added: 0};
  } finally {
    activeScanCount = Math.max(0, activeScanCount - 1);
    notifyListeners();
  }
}

export async function searchLivePlaces(
  query: string,
  lat?: number,
  lon?: number,
  lang: 'ar' | 'en' = 'ar',
  signal?: AbortSignal,
): Promise<LiveSearchPlace[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];
  try {
    const params = new URLSearchParams({q: clean, lang});
    if (typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon)) {
      params.set('lat', lat.toFixed(4));
      params.set('lon', lon.toFixed(4));
    }
    const res = await fetch(`/api/search-places?${params.toString()}`, {
      signal,
      headers: {Accept: 'application/json'},
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {results?: LiveSearchPlace[]};
    return Array.isArray(json.results) ? json.results : [];
  } catch {
    return [];
  }
}

export function buildRichPoiPopupHtml(poi: NorthCoastPoi, isAr: boolean): string {
  const meta = POI_CATEGORY_META[poi.category] || POI_CATEGORY_META.landmark;
  const catLabel = isAr ? meta.labelAr : meta.labelEn;
  const subLabel = formatRawPoiKind(poi.rawKind, isAr);
  const links = buildGoogleMapsLinks(poi.lat, poi.lon, poi.name);
  const secondaryName =
    isAr && poi.nameEn && poi.nameEn.toLowerCase() !== poi.name.toLowerCase()
      ? poi.nameEn
      : !isAr && poi.nameAr && poi.nameAr !== poi.name
        ? poi.nameAr
        : '';

  const websiteHref = poi.website ? safeHref(poi.website) : null;
  const phoneClean = poi.phone ? poi.phone.replace(/[^\d+]/g, '') : '';

  const detailRows: string[] = [];
  if (poi.brand) {
    detailRows.push(
      `<div style="font-size:10.5px;color:#CBD5E1;display:flex;align-items:center;gap:5px"><span style="color:#94A3B8">${isAr ? 'العلامة:' : 'Brand:'}</span><strong style="color:#F8FAFC">${escapeHtml(poi.brand)}</strong></div>`,
    );
  }
  if (poi.cuisine) {
    detailRows.push(
      `<div style="font-size:10.5px;color:#CBD5E1;display:flex;align-items:center;gap:5px"><span style="color:#94A3B8">${isAr ? 'المطبخ:' : 'Cuisine:'}</span><span>${escapeHtml(poi.cuisine.replace(/;/g, '، '))}</span></div>`,
    );
  }
  if (poi.address) {
    detailRows.push(
      `<div style="font-size:10.5px;color:#CBD5E1;line-height:1.4">📍 ${escapeHtml(poi.address)}</div>`,
    );
  }
  if (poi.openingHours) {
    detailRows.push(
      `<div style="font-size:10.5px;color:#A7F3D0;direction:ltr;text-align:${isAr ? 'right' : 'left'}">🕒 ${escapeHtml(poi.openingHours)}</div>`,
    );
  }
  if (poi.phone && phoneClean) {
    detailRows.push(
      `<div style="font-size:10.5px"><a href="tel:${escapeHtml(phoneClean)}" style="color:#38BDF8;text-decoration:none;font-weight:700;direction:ltr;display:inline-block">📞 ${escapeHtml(poi.phone)}</a></div>`,
    );
  }
  if (websiteHref) {
    detailRows.push(
      `<div style="font-size:10.5px"><a href="${escapeHtml(websiteHref)}" target="_blank" rel="noopener noreferrer" style="color:#60A5FA;text-decoration:underline">🌐 ${isAr ? 'الموقع الرسمي' : 'Website'}</a></div>`,
    );
  }

  return `<div style="min-width:210px;max-width:270px;direction:${isAr ? 'rtl' : 'ltr'};font-family:inherit;line-height:1.45">
    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px">
      <span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;background:${meta.color};color:#fff;font-size:10px;font-weight:800">${escapeHtml(catLabel)}</span>
      ${subLabel && subLabel !== catLabel ? `<span style="display:inline-flex;padding:2px 7px;border-radius:999px;background:rgba(148,163,184,0.22);color:#E2E8F0;font-size:9.5px;font-weight:700">${escapeHtml(subLabel)}</span>` : ''}
    </div>
    <div style="font-weight:900;font-size:13.5px;color:#FFFFFF;line-height:1.35">${escapeHtml(poi.name)}</div>
    ${secondaryName ? `<div style="font-size:10.5px;color:#94A3B8;margin-top:1px">${escapeHtml(secondaryName)}</div>` : ''}
    ${detailRows.length > 0 ? `<div style="margin-top:7px;padding-top:7px;border-top:1px solid rgba(148,163,184,0.2);display:flex;flex-direction:column;gap:4px">${detailRows.join('')}</div>` : ''}
    <div style="margin-top:7px;font-size:9.5px;color:#64748B;font-family:monospace;direction:ltr;text-align:${isAr ? 'right' : 'left'}">${poi.lat.toFixed(5)}, ${poi.lon.toFixed(5)}</div>
    <div style="display:flex;gap:6px;margin-top:9px">
      <a href="${escapeHtml(links.placeUrl)}" target="_blank" rel="noopener noreferrer" style="flex:1;display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:6px 8px;border-radius:8px;background:#2563EB;color:#FFFFFF;font-size:10.5px;font-weight:800;text-decoration:none;white-space:nowrap">
        ${isAr ? 'خرائط جوجل' : 'Google Maps'}
      </a>
      <a href="${escapeHtml(links.directionsUrl)}" target="_blank" rel="noopener noreferrer" style="flex:1;display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:6px 8px;border-radius:8px;background:#059669;color:#FFFFFF;font-size:10.5px;font-weight:800;text-decoration:none;white-space:nowrap">
        ${isAr ? 'اتجاهات' : 'Directions'}
      </a>
    </div>
  </div>`;
}
