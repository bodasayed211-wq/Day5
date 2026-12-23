import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import dotenv from 'dotenv';
import type {NorthCoastPoi} from './src/data/northCoastPois.ts';
import {
  isValidBoundingBox,
  mapOsmTagsToPoiCategory,
  mergeAndDedupePois,
  normalizePoiName,
  POI_SORT_PRIORITY,
  SKIP_RAW_POI_KINDS,
} from './src/lib/poiClassifier.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;
const OSM_USER_AGENT = 'DAY5OpsGridMap/1.0 (+https://opsgrid.local)';

type CacheEntry<T> = {data: T; expiresAt: number};

const poiCache = new Map<string, CacheEntry<{places: NorthCoastPoi[]; sources: string[]; total: number}>>();
const searchCache = new Map<string, CacheEntry<{results: LiveSearchResult[]; sources: string[]}>>();

const POI_CACHE_TTL_MS = 10 * 60 * 1000;
const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_POI_CACHE = 250;
const MAX_SEARCH_CACHE = 300;

interface LiveSearchResult {
  id: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  category: NorthCoastPoi['category'];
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

function getCache<T>(store: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.data;
}

function setCache<T>(store: Map<string, CacheEntry<T>>, key: string, data: T, ttlMs: number, maxEntries: number): void {
  if (store.size >= maxEntries) {
    const firstKey = store.keys().next().value;
    if (firstKey !== undefined) store.delete(firstKey);
  }
  store.set(key, {data, expiresAt: Date.now() + ttlMs});
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number, headers?: Record<string, string>): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': OSM_USER_AGENT,
        ...(headers || {}),
      },
    });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function formatOsmAddress(tags: Record<string, string>): string | undefined {
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:neighbourhood'] || tags['addr:suburb'],
    tags['addr:city'] || tags['addr:town'],
  ].filter(Boolean);
  return parts.length > 0 ? parts.join('، ') : undefined;
}

function osmTagsToPoi(
  id: string,
  lat: number,
  lon: number,
  tags: Record<string, string>,
  source: NonNullable<NorthCoastPoi['source']>,
): NorthCoastPoi | null {
  const rawKind =
    tags.amenity ||
    tags.shop ||
    tags.tourism ||
    tags.healthcare ||
    tags.craft ||
    tags.office ||
    tags.leisure ||
    '';
  if (!rawKind || SKIP_RAW_POI_KINDS.has(rawKind.toLowerCase())) return null;

  const nameAr = (tags['name:ar'] || '').trim() || undefined;
  const nameEn = (tags['name:en'] || '').trim() || undefined;
  const baseName = (tags['name:ar'] || tags.name || tags['name:en'] || tags.brand || tags.operator || '').trim();
  if (!baseName || baseName.length < 2) return null;

  const category = mapOsmTagsToPoiCategory(tags);
  if (category === 'landmark' && !tags.tourism && !tags.historic && !tags.leisure && !tags.name) {
    return null;
  }

  return {
    id,
    name: baseName,
    nameAr,
    nameEn,
    rawKind: rawKind.toLowerCase(),
    category,
    lat,
    lon,
    phone: (tags.phone || tags['contact:phone'] || '').trim() || undefined,
    openingHours: (tags.opening_hours || '').trim() || undefined,
    website: (tags.website || tags['contact:website'] || '').trim() || undefined,
    brand: (tags.brand || tags['brand:ar'] || '').trim() || undefined,
    cuisine: (tags.cuisine || '').trim() || undefined,
    address: formatOsmAddress(tags),
    source,
  };
}

async function fetchFromOsm06(south: number, west: number, north: number, east: number): Promise<NorthCoastPoi[]> {
  const spanLat = north - south;
  const spanLon = east - west;
  if (spanLat > 0.048 || spanLon > 0.058) return [];

  const url = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${west.toFixed(5)},${south.toFixed(5)},${east.toFixed(5)},${north.toFixed(5)}`;
  const json = await fetchJsonWithTimeout<{
    elements?: Array<{
      type: 'node' | 'way' | 'relation';
      id: number;
      lat?: number;
      lon?: number;
      nodes?: number[];
      tags?: Record<string, string>;
    }>;
  }>(url, 6500);

  if (!json?.elements?.length) return [];

  const nodeCoords = new Map<number, [number, number]>();
  for (const el of json.elements) {
    if (el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number') {
      nodeCoords.set(el.id, [el.lat, el.lon]);
    }
  }

  const out: NorthCoastPoi[] = [];
  for (const el of json.elements) {
    const tags = el.tags;
    if (!tags) continue;
    const hasRelevantTag =
      Boolean(tags.amenity) ||
      Boolean(tags.shop) ||
      Boolean(tags.tourism) ||
      Boolean(tags.healthcare) ||
      Boolean(tags.craft) ||
      Boolean(tags.office) ||
      Boolean(tags.leisure);
    if (!hasRelevantTag) continue;

    let lat: number | undefined;
    let lon: number | undefined;
    if (el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number') {
      lat = el.lat;
      lon = el.lon;
    } else if (el.type === 'way' && el.nodes?.length) {
      let sumLat = 0;
      let sumLon = 0;
      let count = 0;
      for (const nid of el.nodes) {
        const pt = nodeCoords.get(nid);
        if (pt) {
          sumLat += pt[0];
          sumLon += pt[1];
          count++;
        }
      }
      if (count > 0) {
        lat = sumLat / count;
        lon = sumLon / count;
      }
    }
    if (typeof lat !== 'number' || typeof lon !== 'number') continue;

    const poi = osmTagsToPoi(`osm-${el.type[0]}${el.id}`, lat, lon, tags, 'osm');
    if (poi) out.push(poi);
  }
  return out;
}

const NOMINATIM_DISCOVERY_TERMS = [
  'restaurant',
  'cafe',
  'supermarket',
  'pharmacy',
  'hotel',
  'bank',
  'fuel',
  'shop',
];

type NominatimItem = {
  place_id: number;
  osm_type?: string;
  osm_id?: number;
  lat: string;
  lon: string;
  name?: string;
  display_name?: string;
  class?: string;
  category?: string;
  type?: string;
  namedetails?: Record<string, string>;
  extratags?: Record<string, string>;
  address?: Record<string, string>;
};

function nominatimToPoi(item: NominatimItem): NorthCoastPoi | null {
  const lat = Number(item.lat);
  const lon = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const cls = (item.class || item.category || '').toLowerCase();
  const type = (item.type || '').toLowerCase();
  if (!type || SKIP_RAW_POI_KINDS.has(type)) return null;

  const nd = item.namedetails || {};
  const extra = item.extratags || {};
  const nameAr = (nd['name:ar'] || '').trim() || undefined;
  const nameEn = (nd['name:en'] || '').trim() || undefined;
  const name = (nameAr || item.name || nd.name || (item.display_name || '').split(',')[0] || '').trim();
  if (!name || name.length < 2) return null;

  const syntheticTags: Record<string, string> = {
    ...extra,
    [cls || 'amenity']: type,
  };
  if (cls === 'shop') syntheticTags.shop = type;
  if (cls === 'amenity') syntheticTags.amenity = type;
  if (cls === 'tourism') syntheticTags.tourism = type;
  if (cls === 'healthcare') syntheticTags.healthcare = type;
  if (cls === 'leisure') syntheticTags.leisure = type;

  const category = mapOsmTagsToPoiCategory(syntheticTags);
  const addrParts = [
    item.address?.road,
    item.address?.neighbourhood || item.address?.suburb,
    item.address?.city || item.address?.town || item.address?.village,
  ].filter(Boolean);

  return {
    id: `nom-${item.osm_type ? item.osm_type[0] : 'p'}${item.osm_id || item.place_id}`,
    name,
    nameAr,
    nameEn,
    rawKind: type,
    category,
    lat,
    lon,
    phone: (extra.phone || extra['contact:phone'] || '').trim() || undefined,
    openingHours: (extra.opening_hours || '').trim() || undefined,
    website: (extra.website || extra['contact:website'] || '').trim() || undefined,
    brand: (extra.brand || '').trim() || undefined,
    cuisine: (extra.cuisine || '').trim() || undefined,
    address: addrParts.length > 0 ? addrParts.join('، ') : undefined,
    source: 'nominatim',
  };
}

async function fetchFromNominatimViewbox(
  south: number,
  west: number,
  north: number,
  east: number,
  explicitQuery?: string,
): Promise<NorthCoastPoi[]> {
  const viewbox = `${west.toFixed(5)},${north.toFixed(5)},${east.toFixed(5)},${south.toFixed(5)}`;
  const terms = explicitQuery ? [explicitQuery] : NOMINATIM_DISCOVERY_TERMS;
  const settled = await Promise.allSettled(
    terms.map((term) => {
      const url =
        `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(term)}` +
        `&viewbox=${viewbox}&bounded=1&limit=${explicitQuery ? 30 : 28}` +
        `&accept-language=ar&addressdetails=1&extratags=1&namedetails=1`;
      return fetchJsonWithTimeout<NominatimItem[]>(url, 4500);
    }),
  );

  const out: NorthCoastPoi[] = [];
  for (const res of settled) {
    if (res.status !== 'fulfilled' || !Array.isArray(res.value)) continue;
    for (const item of res.value) {
      const poi = nominatimToPoi(item);
      if (poi) out.push(poi);
    }
  }
  return out;
}

const OVERPASS_MIRRORS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function fetchFromOverpassFailover(
  south: number,
  west: number,
  north: number,
  east: number,
): Promise<NorthCoastPoi[]> {
  const q = `[out:json][timeout:8];(
    node["amenity"]["name"](${south},${west},${north},${east});
    node["shop"]["name"](${south},${west},${north},${east});
    node["tourism"]["name"](${south},${west},${north},${east});
    node["healthcare"]["name"](${south},${west},${north},${east});
    way["amenity"]["name"](${south},${west},${north},${east});
    way["shop"]["name"](${south},${west},${north},${east});
  );out center 250;`;

  const raceResults = await Promise.allSettled(
    OVERPASS_MIRRORS.slice(0, 2).map((mirror) =>
      fetchJsonWithTimeout<{
        elements?: Array<{
          type: string;
          id: number;
          lat?: number;
          lon?: number;
          center?: {lat: number; lon: number};
          tags?: Record<string, string>;
        }>;
      }>(`${mirror}?data=${encodeURIComponent(q)}`, 2800),
    ),
  );

  for (const res of raceResults) {
    if (res.status !== 'fulfilled' || !res.value?.elements?.length) continue;
    const out: NorthCoastPoi[] = [];
    for (const el of res.value.elements) {
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      if (typeof lat !== 'number' || typeof lon !== 'number' || !el.tags) continue;
      const poi = osmTagsToPoi(`ovp-${el.type[0]}${el.id}`, lat, lon, el.tags, 'overpass');
      if (poi) out.push(poi);
    }
    if (out.length > 0) return out;
  }
  return [];
}

async function fetchGoogleImageUrls(query: string): Promise<string[]> {
  const cleanQuery = query.trim().slice(0, 200);
  if (!cleanQuery) return [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const url = `https://www.google.com/search?tbm=isch&hl=en&safe=active&q=${encodeURIComponent(cleanQuery)}`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,ar;q=0.8',
      },
    });

    if (!response.ok) {
      return [];
    }

    const html = await response.text();
    const candidates: string[] = [];

    // 1. Direct external image URLs embedded in Google Images script payloads
    const directMatches = html.match(/https?:\/\/[^"\\<>\s]+\.(?:jpg|jpeg|png|webp)(?:\?[^"\\<>\s]*)?/gi) || [];
    for (const rawUrl of directMatches) {
      const cleaned = rawUrl.replace(/\\u003d/g, '=').replace(/\\u0026/g, '&');
      if (
        !cleaned.includes('gstatic.com/images/branding') &&
        !cleaned.includes('google.com/images') &&
        !cleaned.includes('googleapis.com') &&
        !candidates.includes(cleaned)
      ) {
        candidates.push(cleaned);
      }
      if (candidates.length >= 6) break;
    }

    // 2. Fallback to gstatic encrypted thumbnail URLs if direct images were sparse
    if (candidates.length < 3) {
      const thumbMatches = html.match(/https:\/\/encrypted-tbn0\.gstatic\.com\/images\?q=tbn:[^"\\<>\s]+/gi) || [];
      for (const rawThumb of thumbMatches) {
        const cleaned = rawThumb.replace(/\\u003d/g, '=').replace(/\\u0026/g, '&');
        if (!candidates.includes(cleaned)) {
          candidates.push(cleaned);
        }
        if (candidates.length >= 6) break;
      }
    }

    return candidates.slice(0, 3);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '2mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  app.get('/api/product-images', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    if (!q.trim()) {
      res.status(400).json({images: [], error: 'Missing query'});
      return;
    }
    const images = await fetchGoogleImageUrls(q);
    res.json({query: q.trim(), images});
  });

  app.get('/api/pois', async (req, res) => {
    const south = Number(req.query.south);
    const west = Number(req.query.west);
    const north = Number(req.query.north);
    const east = Number(req.query.east);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    const force = req.query.force === '1';

    if (!isValidBoundingBox(south, west, north, east)) {
      res.status(400).json({places: [], sources: [], cached: false, total: 0, error: 'Invalid bounding box'});
      return;
    }

    // Cap span so requests stay fast and focused
    if (north - south > 0.35 || east - west > 0.45) {
      res.status(400).json({places: [], sources: [], cached: false, total: 0, error: 'Bounding box too large'});
      return;
    }

    const r = (v: number, fn: (n: number) => number) => (fn(v * 50) / 50).toFixed(2);
    const cacheKey = `${r(south, Math.floor)},${r(west, Math.floor)},${r(north, Math.ceil)},${r(east, Math.ceil)}|${normalizePoiName(q)}`;

    if (!force) {
      const hit = getCache(poiCache, cacheKey);
      if (hit) {
        res.json({...hit, cached: true});
        return;
      }
    }

    const sources: string[] = [];
    const spanLat = north - south;
    const spanLon = east - west;
    const runOsm06 = !q && spanLat <= 0.048 && spanLon <= 0.058;

    const [osm06Res, nominatimRes] = await Promise.allSettled([
      runOsm06 ? fetchFromOsm06(south, west, north, east) : Promise.resolve([]),
      fetchFromNominatimViewbox(south, west, north, east, q || undefined),
    ]);

    let combined: NorthCoastPoi[] = [];
    if (osm06Res.status === 'fulfilled' && osm06Res.value.length > 0) {
      sources.push('osm');
      combined = mergeAndDedupePois(combined, osm06Res.value).merged;
    }
    if (nominatimRes.status === 'fulfilled' && nominatimRes.value.length > 0) {
      sources.push('nominatim');
      combined = mergeAndDedupePois(combined, nominatimRes.value).merged;
    }

    // Fall back to Overpass mirrors only when primary fast sources yielded very sparse coverage
    if (!q && combined.length < 8) {
      const ovpPlaces = await fetchFromOverpassFailover(south, west, north, east);
      if (ovpPlaces.length > 0) {
        sources.push('overpass');
        combined = mergeAndDedupePois(combined, ovpPlaces).merged;
      }
    }

    combined.sort((a, b) => {
      const pa = POI_SORT_PRIORITY[a.category] ?? 10;
      const pb = POI_SORT_PRIORITY[b.category] ?? 10;
      if (pa !== pb) return pa - pb;
      const aRich = (a.phone ? 2 : 0) + (a.openingHours ? 1 : 0);
      const bRich = (b.phone ? 2 : 0) + (b.openingHours ? 1 : 0);
      return bRich - aRich;
    });

    const places = combined.slice(0, 1200);
    const payload = {places, sources, total: places.length};
    if (places.length > 0) {
      setCache(poiCache, cacheKey, payload, POI_CACHE_TTL_MS, MAX_POI_CACHE);
    }
    res.json({...payload, cached: false});
  });

  app.get('/api/search-places', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    if (q.length < 2) {
      res.json({results: [], sources: [], cached: false});
      return;
    }

    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const hasCenter = Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
    const lang = req.query.lang === 'en' ? 'en' : 'ar';
    const centerKey = hasCenter ? `${lat.toFixed(1)},${lon.toFixed(1)}` : 'eg';
    const cacheKey = `${normalizePoiName(q)}|${centerKey}|${lang}`;

    const hit = getCache(searchCache, cacheKey);
    if (hit) {
      res.json({...hit, cached: true});
      return;
    }

    const photonUrl =
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10` +
      (hasCenter ? `&lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}` : '&lat=30.0444&lon=31.2357');
    const nomUrl =
      `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}` +
      `&countrycodes=eg&limit=10&accept-language=${lang}&addressdetails=1&extratags=1&namedetails=1` +
      (hasCenter
        ? `&viewbox=${(lon - 0.6).toFixed(3)},${(lat + 0.4).toFixed(3)},${(lon + 0.6).toFixed(3)},${(lat - 0.4).toFixed(3)}`
        : '');

    const [photonRes, nomRes] = await Promise.allSettled([
      fetchJsonWithTimeout<{
        features?: Array<{
          geometry?: {coordinates?: [number, number]};
          properties?: Record<string, string>;
        }>;
      }>(photonUrl, 3800),
      fetchJsonWithTimeout<NominatimItem[]>(nomUrl, 4000),
    ]);

    const sources: string[] = [];
    const results: LiveSearchResult[] = [];
    const seen = new Set<string>();

    const pushUnique = (item: LiveSearchResult) => {
      const key = `${normalizePoiName(item.name)}|${Math.round(item.lat * 400)}|${Math.round(item.lon * 400)}`;
      if (seen.has(key)) return;
      seen.add(key);
      results.push(item);
    };

    if (nomRes.status === 'fulfilled' && Array.isArray(nomRes.value) && nomRes.value.length > 0) {
      sources.push('nominatim');
      for (const item of nomRes.value) {
        const poi = nominatimToPoi(item);
        if (!poi) continue;
        const isArea = ['city', 'town', 'village', 'suburb', 'administrative', 'county', 'state'].includes(poi.rawKind);
        pushUnique({
          id: poi.id,
          name: poi.name,
          nameAr: poi.nameAr,
          nameEn: poi.nameEn,
          category: poi.category,
          rawKind: poi.rawKind,
          address: poi.address || item.display_name,
          lat: poi.lat,
          lon: poi.lon,
          zoom: isArea ? 13 : 16.5,
          phone: poi.phone,
          openingHours: poi.openingHours,
          website: poi.website,
          brand: poi.brand,
          cuisine: poi.cuisine,
          source: 'nominatim',
        });
      }
    }

    if (photonRes.status === 'fulfilled' && Array.isArray(photonRes.value?.features)) {
      const feats = photonRes.value.features;
      if (feats.length > 0) sources.push('photon');
      for (const f of feats) {
        const coords = f.geometry?.coordinates;
        const p = f.properties || {};
        if (!coords || coords.length < 2) continue;
        const cc = (p.countrycode || '').toUpperCase();
        if (cc && cc !== 'EG') continue;
        const pLon = Number(coords[0]);
        const pLat = Number(coords[1]);
        if (!Number.isFinite(pLat) || !Number.isFinite(pLon)) continue;
        const title = (p.name || p.street || p.city || '').trim();
        if (!title || title.length < 2) continue;
        const osmKey = (p.osm_key || '').toLowerCase();
        const osmVal = (p.osm_value || 'place').toLowerCase();
        const tags: Record<string, string> = osmKey ? {[osmKey]: osmVal} : {};
        const addrParts = [p.street, p.district, p.city, p.state].filter(Boolean);
        const isArea = ['city', 'town', 'village', 'district', 'suburb'].includes(osmVal);
        pushUnique({
          id: `ph-${p.osm_type || 'n'}${p.osm_id || `${Math.round(pLat * 1e5)}-${Math.round(pLon * 1e5)}`}`,
          name: title,
          category: mapOsmTagsToPoiCategory(tags),
          rawKind: osmVal,
          address: addrParts.length > 0 ? addrParts.join('، ') : undefined,
          lat: pLat,
          lon: pLon,
          zoom: isArea ? 13 : 16.5,
          source: 'photon',
        });
      }
    }

    const payload = {results: results.slice(0, 14), sources};
    if (payload.results.length > 0) {
      setCache(searchCache, cacheKey, payload, SEARCH_CACHE_TTL_MS, MAX_SEARCH_CACHE);
    }
    res.json({...payload, cached: false});
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OpsGrid Command Center server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
