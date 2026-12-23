import {addProtocol} from 'maplibre-gl';
import {NORTH_COAST_PLACES} from '../data/northCoastGeo';
import {
  OFFLINE_LANDCOVER_GEOJSON,
  OFFLINE_MAP_LABELS,
  OFFLINE_ROADS_GEOJSON,
  OFFLINE_URBAN_GEOJSON,
  OFFLINE_WATERWAY_GEOJSON,
  OFFLINE_WATER_GEOJSON,
} from '../data/offlineEgyptMapGeo';

export const OFFLINE_TILE_CACHE_NAME = 'day5-offline-map-tiles-v1';
export const OFFLINE_MAX_CACHE_BYTES = 512 * 1024 * 1024; // 512 MB cap matching OfflineOsmMapManager.kt
export const OFFLINE_MAX_BATCH_TILES = 320; // exact Android 320-tile batch cap
export const OSM_MIN_ZOOM = 4;
export const OSM_MAX_ZOOM = 19;
export const OFFLINE_DOWNLOAD_MIN_ZOOM = 5;
export const OFFLINE_DOWNLOAD_MAX_ZOOM = 17;

export type TileSourceKind = 'osm' | 'esri' | 'esri-street';

export interface TileCoord {
  z: number;
  x: number;
  y: number;
  kind: TileSourceKind;
}

export interface OfflineTileCacheStats {
  totalTiles: number;
  osmTiles: number;
  esriTiles: number;
  approxBytes: number;
  approxMb: number;
}

export interface OfflineDownloadProgress {
  completed: number;
  total: number;
  downloadedNow: number;
  skippedCached: number;
  failed: number;
  done: boolean;
}

function isValidRasterImageBuffer(buf: ArrayBuffer): boolean {
  if (!buf || buf.byteLength < 12) return false;
  const v = new Uint8Array(buf, 0, 12);
  // PNG: 89 50 4E 47
  if (v[0] === 0x89 && v[1] === 0x50 && v[2] === 0x4e && v[3] === 0x47) return true;
  // JPEG: FF D8 FF
  if (v[0] === 0xff && v[1] === 0xd8 && v[2] === 0xff) return true;
  // WebP: RIFF....WEBP
  if (
    v[0] === 0x52 &&
    v[1] === 0x49 &&
    v[2] === 0x46 &&
    v[3] === 0x46 &&
    v[8] === 0x57 &&
    v[9] === 0x45 &&
    v[10] === 0x42 &&
    v[11] === 0x50
  ) {
    return true;
  }
  return false;
}

const ESRI_UNAVAILABLE_TILE_BYTES = 2521;
const ESRI_UNAVAILABLE_TILE_SHA256 =
  '9eafd300d61393184a4abc1d458564cfd1cd9b6f9c4e9c74687045c0a0e5b858';

async function isEsriUnavailableTile(buf: ArrayBuffer): Promise<boolean> {
  if (!buf || buf.byteLength !== ESRI_UNAVAILABLE_TILE_BYTES) return false;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', buf);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return hex === ESRI_UNAVAILABLE_TILE_SHA256;
    }
  } catch {
    // Fallback if SubtleCrypto is unavailable
  }
  return true;
}

let protocolRegistered = false;

export function buildRemoteTileUrl(kind: TileSourceKind, z: number, x: number, y: number): string {
  if (kind === 'esri') {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
  }
  if (kind === 'esri-street') {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`;
  }
  return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

let transparentImageData: ImageData | null = null;

async function createTransparentTileBitmap(): Promise<ImageBitmap> {
  if (!transparentImageData && typeof ImageData !== 'undefined') {
    transparentImageData = new ImageData(1, 1);
  }
  if (transparentImageData && typeof createImageBitmap === 'function') {
    return createImageBitmap(transparentImageData);
  }
  const c = document.createElement('canvas');
  c.width = 1;
  c.height = 1;
  return createImageBitmap(c);
}

/**
 * Decodes a cached/fetched PNG or JPEG tile buffer into a GPU-ready ImageBitmap,
 * optionally applying the exact DarkMapFilter from OfflineTeamMapView.kt:
 * invert(90%) hue-rotate(180deg) brightness(95%) contrast(90%)
 */
async function decodeBufferToTileBitmap(
  rawBuffer: ArrayBuffer,
  applyDarkFilter: boolean,
): Promise<ImageBitmap | null> {
  if (!isValidRasterImageBuffer(rawBuffer)) return null;
  if (typeof createImageBitmap !== 'function') return null;
  try {
    const blob = new Blob([rawBuffer]);
    const bitmap = await createImageBitmap(blob);
    if (!applyDarkFilter) {
      return bitmap;
    }

    const w = bitmap.width || 256;
    const h = bitmap.height || 256;

    if (typeof OffscreenCanvas !== 'undefined') {
      const canvas = new OffscreenCanvas(w, h);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.filter = 'invert(90%) hue-rotate(180deg) brightness(95%) contrast(90%)';
        ctx.drawImage(bitmap, 0, 0, w, h);
        bitmap.close();
        return canvas.transferToImageBitmap();
      }
    }

    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.filter = 'invert(90%) hue-rotate(180deg) brightness(95%) contrast(90%)';
        ctx.drawImage(bitmap, 0, 0, w, h);
        bitmap.close();
        return createImageBitmap(canvas);
      }
    }

    return bitmap;
  } catch {
    return null;
  }
}

async function decodeAndCropParentTileBitmap(
  rawBuffer: ArrayBuffer,
  shift: number,
  x: number,
  y: number,
  applyDarkFilter: boolean,
): Promise<ImageBitmap | null> {
  if (!isValidRasterImageBuffer(rawBuffer)) return null;
  if (typeof createImageBitmap !== 'function') return null;
  try {
    const bitmap = await createImageBitmap(new Blob([rawBuffer]));
    const bw = bitmap.width || 256;
    const bh = bitmap.height || 256;
    const scale = 1 << shift;
    const subW = bw / scale;
    const subH = bh / scale;
    const sx = (x & (scale - 1)) * subW;
    const sy = (y & (scale - 1)) * subH;
    const filterCss = applyDarkFilter
      ? 'invert(90%) hue-rotate(180deg) brightness(95%) contrast(90%)'
      : 'none';

    if (typeof OffscreenCanvas !== 'undefined') {
      const canvas = new OffscreenCanvas(256, 256);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.filter = filterCss;
        ctx.drawImage(bitmap, sx, sy, subW, subH, 0, 0, 256, 256);
        bitmap.close();
        return canvas.transferToImageBitmap();
      }
    }

    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.filter = filterCss;
        ctx.drawImage(bitmap, sx, sy, subW, subH, 0, 0, 256, 256);
        bitmap.close();
        return createImageBitmap(canvas);
      }
    }

    bitmap.close();
    return null;
  } catch {
    return null;
  }
}

async function openTileCache(): Promise<Cache | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    return await caches.open(OFFLINE_TILE_CACHE_NAME);
  } catch {
    return null;
  }
}

async function fetchAndStoreTile(
  remoteUrl: string,
  cache: Cache | null,
  signal?: AbortSignal,
): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(remoteUrl, {mode: 'cors', credentials: 'omit', signal});
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct && !ct.startsWith('image/')) return null;
    const cloneForCache = res.clone();
    const buf = await res.arrayBuffer();
    if (!isValidRasterImageBuffer(buf) || buf.byteLength <= 100) return null;
    if (remoteUrl.includes('arcgisonline.com') && (await isEsriUnavailableTile(buf))) {
      return null;
    }
    if (cache) {
      void cache.put(remoteUrl, cloneForCache).catch(() => {});
    }
    return buf;
  } catch {
    return null;
  }
}

async function resolveParentTileFallback(
  kind: 'esri' | 'esri-street',
  z: number,
  x: number,
  y: number,
  isDarkFiltered: boolean,
  cache: Cache | null,
  offlineOnly: boolean,
  signal?: AbortSignal,
): Promise<ImageBitmap | null> {
  const maxShift = Math.min(5, Math.max(0, z - 10));
  for (let shift = 1; shift <= maxShift; shift++) {
    const pz = z - shift;
    const px = x >> shift;
    const py = y >> shift;
    const parentUrl = buildRemoteTileUrl(kind, pz, px, py);

    if (cache) {
      const hit = await cache.match(parentUrl);
      if (hit) {
        const pBuf = await hit.arrayBuffer();
        if (await isEsriUnavailableTile(pBuf)) {
          void cache.delete(parentUrl).catch(() => {});
        } else {
          const bmp = await decodeAndCropParentTileBitmap(pBuf, shift, x, y, isDarkFiltered);
          if (bmp) return bmp;
          void cache.delete(parentUrl).catch(() => {});
        }
      }
    }

    if (offlineOnly || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      continue;
    }

    const fetchedParent = await fetchAndStoreTile(parentUrl, cache, signal);
    if (fetchedParent && fetchedParent.byteLength > 100) {
      const bmp = await decodeAndCropParentTileBitmap(fetchedParent, shift, x, y, isDarkFiltered);
      if (bmp) return bmp;
    }
  }
  return null;
}

/**
 * Registers MapLibre custom protocol `day5tile://` supporting:
 * - day5tile://osm/{z}/{x}/{y}
 * - day5tile://osm-dark/{z}/{x}/{y} (DarkMapFilter)
 * - day5tile://esri/{z}/{y}/{x}
 * Always serves from CacheStorage first; returns a transparent 1x1 ImageBitmap when offline & uncached
 * so the embedded Egypt Offline Vector GeoJSON basemap renders cleanly underneath with zero decode errors.
 */
export function ensureOfflineTileProtocolConfigured(): void {
  if (protocolRegistered || typeof window === 'undefined') return;
  protocolRegistered = true;

  addProtocol('day5tile', async (params, abortController) => {
    try {
      const parsed = new URL(params.url.replace('day5tile://', 'https://'));
      const segments = parsed.pathname.split('/').filter(Boolean);
      const channel = parsed.hostname; // 'osm' | 'osm-dark' | 'esri'
      const offlineOnly = parsed.searchParams.get('offline') === '1';

      if (segments.length < 3) {
        return {data: await createTransparentTileBitmap()};
      }

      const z = Number(segments[0]);
      const a = Number(segments[1]);
      const b = Number(segments[2]);
      if (!Number.isFinite(z) || !Number.isFinite(a) || !Number.isFinite(b)) {
        return {data: await createTransparentTileBitmap()};
      }

      const isEsriImagery = channel === 'esri';
      const isEsriStreet = channel === 'esri-street' || channel === 'esri-street-dark';
      const isEsri = isEsriImagery || isEsriStreet;
      const isDarkFiltered = channel === 'osm-dark' || channel === 'esri-street-dark';
      const tx = isEsri ? b : a;
      const ty = isEsri ? a : b;
      const esriKind: 'esri' | 'esri-street' = isEsriImagery ? 'esri' : 'esri-street';
      const remoteUrl = isEsri
        ? buildRemoteTileUrl(esriKind, z, tx, ty)
        : buildRemoteTileUrl('osm', z, tx, ty);

      const cache = await openTileCache();
      if (cache) {
        const hit = await cache.match(remoteUrl);
        if (hit) {
          const buf = await hit.arrayBuffer();
          if (isEsri && (await isEsriUnavailableTile(buf))) {
            void cache.delete(remoteUrl).catch(() => {});
          } else {
            const bmp = await decodeBufferToTileBitmap(buf, isDarkFiltered);
            if (bmp) {
              return {data: bmp};
            }
            void cache.delete(remoteUrl).catch(() => {});
          }
        }
      }

      const isOffline = offlineOnly || (typeof navigator !== 'undefined' && navigator.onLine === false);
      if (isOffline) {
        if (isEsri && z > 10) {
          const fallback = await resolveParentTileFallback(
            esriKind,
            z,
            tx,
            ty,
            isDarkFiltered,
            cache,
            true,
            abortController.signal,
          );
          if (fallback) return {data: fallback};
        }
        return {data: await createTransparentTileBitmap()};
      }

      const fetched = await fetchAndStoreTile(remoteUrl, cache, abortController.signal);
      if (!fetched || fetched.byteLength <= 100) {
        if (isEsri && z > 10) {
          const fallback = await resolveParentTileFallback(
            esriKind,
            z,
            tx,
            ty,
            isDarkFiltered,
            cache,
            false,
            abortController.signal,
          );
          if (fallback) return {data: fallback};
        }
        return {data: await createTransparentTileBitmap()};
      }

      const bmp = await decodeBufferToTileBitmap(fetched, isDarkFiltered);
      return {data: bmp ?? (await createTransparentTileBitmap())};
    } catch {
      return {data: await createTransparentTileBitmap()};
    }
  });
}

// ==============================
// Web Mercator Slippy-Tile Calculations (OfflineMapData.kt)
// ==============================
export function lonToTileX(lon: number, zoom: number): number {
  const n = Math.pow(2, zoom);
  return Math.max(0, Math.min(n - 1, Math.floor(((lon + 180) / 360) * n)));
}

export function latToTileY(lat: number, zoom: number): number {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const rad = (clampedLat * Math.PI) / 180;
  const n = Math.pow(2, zoom);
  const y = Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
  );
  return Math.max(0, Math.min(n - 1, y));
}

export function computeRegionTileQueue(
  bounds: {north: number; south: number; east: number; west: number},
  currentZoom: number,
  kinds: TileSourceKind[],
  maxTiles: number = OFFLINE_MAX_BATCH_TILES,
): TileCoord[] {
  const baseZ = Math.max(
    OFFLINE_DOWNLOAD_MIN_ZOOM,
    Math.min(OFFLINE_DOWNLOAD_MAX_ZOOM, Math.floor(currentZoom)),
  );
  const targetMaxZ = Math.min(OFFLINE_DOWNLOAD_MAX_ZOOM, baseZ + 3);
  const queue: TileCoord[] = [];

  for (let z = baseZ; z <= targetMaxZ; z++) {
    const xMin = lonToTileX(bounds.west, z);
    const xMax = lonToTileX(bounds.east, z);
    const yMin = latToTileY(bounds.north, z);
    const yMax = latToTileY(bounds.south, z);

    for (const kind of kinds) {
      for (let x = xMin; x <= xMax; x++) {
        for (let y = yMin; y <= yMax; y++) {
          queue.push({z, x, y, kind});
          if (queue.length >= maxTiles) return queue;
        }
      }
    }
  }
  return queue;
}

export async function downloadRegionTilesOffline(
  bounds: {north: number; south: number; east: number; west: number},
  currentZoom: number,
  kinds: TileSourceKind[],
  onProgress?: (p: OfflineDownloadProgress) => void,
  signal?: AbortSignal,
): Promise<OfflineDownloadProgress> {
  const queue = computeRegionTileQueue(bounds, currentZoom, kinds, OFFLINE_MAX_BATCH_TILES);
  const total = queue.length;
  const cache = await openTileCache();

  let completed = 0;
  let downloadedNow = 0;
  let skippedCached = 0;
  let failed = 0;

  const report = (done: boolean) => {
    onProgress?.({completed, total, downloadedNow, skippedCached, failed, done});
  };
  report(false);

  const CONCURRENCY = 6;
  let cursor = 0;

  const worker = async () => {
    while (cursor < queue.length && !signal?.aborted) {
      const idx = cursor++;
      const tile = queue[idx];
      const remoteUrl = buildRemoteTileUrl(tile.kind, tile.z, tile.x, tile.y);
      try {
        if (cache) {
          const exists = await cache.match(remoteUrl);
          if (exists) {
            skippedCached++;
            completed++;
            report(false);
            continue;
          }
        }
        const buf = await fetchAndStoreTile(remoteUrl, cache, signal);
        if (buf && buf.byteLength > 100) {
          downloadedNow++;
        } else {
          failed++;
        }
      } catch {
        failed++;
      }
      completed++;
      report(false);
    }
  };

  await Promise.all(Array.from({length: CONCURRENCY}, () => worker()));
  const finalState: OfflineDownloadProgress = {
    completed,
    total,
    downloadedNow,
    skippedCached,
    failed,
    done: true,
  };
  onProgress?.(finalState);
  return finalState;
}

export async function getTileCacheStats(): Promise<OfflineTileCacheStats> {
  const cache = await openTileCache();
  if (!cache) {
    return {totalTiles: 0, osmTiles: 0, esriTiles: 0, approxBytes: 0, approxMb: 0};
  }
  try {
    const keys = await cache.keys();
    let osmTiles = 0;
    let esriTiles = 0;
    for (const req of keys) {
      if (req.url.includes('arcgisonline.com')) esriTiles++;
      else osmTiles++;
    }
    // Average OSM/Esri 256px tile ~ 24 KB if Content-Length isn't present
    let approxBytes = 0;
    const sampleKeys = keys.slice(0, 40);
    if (sampleKeys.length > 0) {
      let sampleBytes = 0;
      for (const req of sampleKeys) {
        const res = await cache.match(req);
        if (res) {
          const len = Number(res.headers.get('content-length') || 0);
          sampleBytes += len > 0 ? len : (await res.clone().arrayBuffer()).byteLength;
        }
      }
      const avg = sampleBytes / sampleKeys.length;
      approxBytes = Math.round(avg * keys.length);
    }
    return {
      totalTiles: keys.length,
      osmTiles,
      esriTiles,
      approxBytes,
      approxMb: Number((approxBytes / (1024 * 1024)).toFixed(1)),
    };
  } catch {
    return {totalTiles: 0, osmTiles: 0, esriTiles: 0, approxBytes: 0, approxMb: 0};
  }
}

export async function clearOfflineTileCache(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    await caches.delete(OFFLINE_TILE_CACHE_NAME);
  } catch {
    // ignore
  }
}

export function exportOfflineGeoJsonBundle(kind: 'egypt' | 'north_coast'): void {
  const payload =
    kind === 'north_coast'
      ? {
          generatedAt: new Date().toISOString(),
          totalPlaces: NORTH_COAST_PLACES.length,
          places: NORTH_COAST_PLACES,
        }
      : {
          generatedAt: new Date().toISOString(),
          water: OFFLINE_WATER_GEOJSON,
          waterways: OFFLINE_WATERWAY_GEOJSON,
          landcover: OFFLINE_LANDCOVER_GEOJSON,
          urban: OFFLINE_URBAN_GEOJSON,
          roads: OFFLINE_ROADS_GEOJSON,
          labels: OFFLINE_MAP_LABELS,
        };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = kind === 'north_coast' ? 'north_coast_places.json' : 'offline_map_geo.json';
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
