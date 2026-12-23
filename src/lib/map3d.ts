import {
  getRTLTextPluginStatus,
  setRTLTextPlugin,
  setWorkerUrl,
  type GeoJSONSourceSpecification,
  type StyleSpecification,
  type Map as MLMap,
} from 'maplibre-gl';
import {
  OFFLINE_LANDCOVER_GEOJSON,
  OFFLINE_ROADS_GEOJSON,
  OFFLINE_URBAN_GEOJSON,
  OFFLINE_WATERWAY_GEOJSON,
  OFFLINE_WATER_GEOJSON,
} from '../data/offlineEgyptMapGeo';
import {ensureOfflineTileProtocolConfigured} from './offlineTileManager';
import type {MonitorMapStyle, UnitAvatarType} from './smartMonitor';

let workerConfigured = false;

/**
 * Points MapLibre GL v6 to the self-contained module worker served from `/maplibre-gl-worker.mjs`,
 * loads `/mapbox-gl-rtl-text.js` for connected WebGL Arabic labels,
 * and registers the `day5tile://` offline tile cache & DarkMapFilter protocol.
 */
export function ensureMapLibreWorkerConfigured(): void {
  if (typeof window === 'undefined') return;
  ensureOfflineTileProtocolConfigured();
  if (workerConfigured) return;
  workerConfigured = true;
  setWorkerUrl(`${window.location.origin}/maplibre-gl-worker.mjs`);
  try {
    if (getRTLTextPluginStatus() === 'unavailable') {
      void setRTLTextPlugin(`${window.location.origin}/mapbox-gl-rtl-text.js`, false).catch(() => {});
    }
  } catch {
    // ignore if already registered
  }
}

export type MapBoundsTuple = [[number, number], [number, number]];

export const OPENFREEMAP_STYLES = {
  street: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/liberty',
} as const;

export const VECTOR_POI_DOT_LAYER_ID = 'ops-vector-poi-dots';
export const VECTOR_POI_LAYER_IDS = [
  'poi_r1',
  'poi_r7',
  'poi_r20',
  'poi_transit',
  VECTOR_POI_DOT_LAYER_ID,
] as const;

export function getFastMapOptions() {
  return {
    fadeDuration: 0,
    renderWorldCopies: false,
    refreshExpiredTiles: false,
    maxTileCacheSize: 64,
    pixelRatio: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.5) : 1,
    canvasContextAttributes: {
      antialias: false,
      powerPreference: 'high-performance' as const,
    },
  };
}

export function buildSatelliteStyle(): StyleSpecification {
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      'esri-imagery': {
        type: 'raster',
        tiles: ['day5tile://esri/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Tiles &copy; Esri',
      },
      'esri-roads': {
        type: 'raster',
        tiles: [
          'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
      },
      'esri-labels': {
        type: 'raster',
        tiles: [
          'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 18,
      },
    },
    layers: [
      {
        id: 'satellite-base',
        type: 'raster',
        source: 'esri-imagery',
        paint: {
          'raster-fade-duration': 0,
          'raster-brightness-max': 1,
          'raster-contrast': 0.08,
          'raster-saturation': 0.12,
        },
      },
      {
        id: 'satellite-roads',
        type: 'raster',
        source: 'esri-roads',
        paint: {
          'raster-fade-duration': 0,
          'raster-opacity': 0.72,
        },
      },
      {
        id: 'satellite-labels',
        type: 'raster',
        source: 'esri-labels',
        paint: {
          'raster-fade-duration': 0,
          'raster-opacity': 0.94,
        },
      },
    ],
  };
}

export function buildOfflineStyle(
  theme: 'dark' | 'light' = 'dark',
  options?: {
    overlayKind?: 'osm' | 'osm-dark' | 'esri' | 'esri-street' | 'esri-street-dark' | 'none';
    offlineOnly?: boolean;
  },
): StyleSpecification {
  const isLight = theme === 'light';
  const overlayKind = options?.overlayKind ?? 'none';
  const offlineSuffix = options?.offlineOnly ? '?offline=1' : '';
  const toGeoJsonSrc = (data: GeoJsonFeatureCollection): GeoJSONSourceSpecification => ({
    type: 'geojson',
    data: data as unknown as GeoJSONSourceSpecification['data'],
  });

  const sources: StyleSpecification['sources'] = {
    'offline-landcover': toGeoJsonSrc(OFFLINE_LANDCOVER_GEOJSON),
    'offline-urban': toGeoJsonSrc(OFFLINE_URBAN_GEOJSON),
    'offline-water': toGeoJsonSrc(OFFLINE_WATER_GEOJSON),
    'offline-waterway': toGeoJsonSrc(OFFLINE_WATERWAY_GEOJSON),
    'offline-roads': toGeoJsonSrc(OFFLINE_ROADS_GEOJSON),
  };

  if (overlayKind !== 'none') {
    const usesZYX =
      overlayKind === 'esri' ||
      overlayKind === 'esri-street' ||
      overlayKind === 'esri-street-dark';
    const tileUrl = usesZYX
      ? `day5tile://${overlayKind}/{z}/{y}/{x}${offlineSuffix}`
      : `day5tile://${overlayKind}/{z}/{x}/{y}${offlineSuffix}`;
    sources['day5-raster-tiles'] = {
      type: 'raster',
      tiles: [tileUrl],
      tileSize: 256,
      minzoom: usesZYX ? 0 : 4,
      maxzoom: 19,
      attribution: usesZYX
        ? '&copy; Esri, HERE, Garmin, OpenStreetMap'
        : '&copy; OpenStreetMap contributors',
    };
  }

  return {
    version: 8,
    sources,
    layers: [
      {
        id: 'offline-bg',
        type: 'background',
        paint: {'background-color': isLight ? '#F1F3F4' : '#1A2337'},
      },
      {
        id: 'offline-landcover-fill',
        type: 'fill',
        source: 'offline-landcover',
        filter: ['!=', ['get', 'kind'], 'park'],
        paint: {
          'fill-color': isLight ? '#CBEAC9' : '#16313A',
          'fill-opacity': isLight ? 0.82 : 0.62,
        },
      },
      {
        id: 'offline-park-fill',
        type: 'fill',
        source: 'offline-landcover',
        filter: ['==', ['get', 'kind'], 'park'],
        paint: {
          'fill-color': isLight ? '#C1E6C3' : '#134E4A',
          'fill-opacity': isLight ? 0.9 : 0.72,
        },
      },
      {
        id: 'offline-urban-fill',
        type: 'fill',
        source: 'offline-urban',
        paint: {
          'fill-color': isLight ? '#ECEFF1' : '#212D46',
          'fill-opacity': isLight ? 0.85 : 0.68,
        },
      },
      {
        id: 'offline-water-fill',
        type: 'fill',
        source: 'offline-water',
        paint: {
          'fill-antialias': true,
          'fill-color': isLight ? '#9FD1FF' : '#111E36',
        },
      },
      {
        id: 'offline-water-shoreline',
        type: 'line',
        source: 'offline-water',
        paint: {
          'line-color': isLight ? '#64B5F6' : '#25416E',
          'line-width': 1.5,
          'line-opacity': 0.85,
        },
      },
      {
        id: 'offline-waterway-line',
        type: 'line',
        source: 'offline-waterway',
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {
          'line-color': isLight ? '#9FD1FF' : '#17335C',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.4, 10, 2.8, 14, 4.5],
          'line-opacity': 0.9,
        },
      },
      {
        id: 'offline-grid-line',
        type: 'line',
        source: 'offline-roads',
        filter: ['==', ['get', 'tier'], 'grid'],
        paint: {
          'line-color': isLight ? 'rgba(100,116,139,0.08)' : 'rgba(148,163,184,0.06)',
          'line-width': 1,
        },
      },
      {
        id: 'offline-rail-line',
        type: 'line',
        source: 'offline-roads',
        filter: ['==', ['get', 'tier'], 'rail'],
        paint: {
          'line-color': isLight ? '#9AA0A6' : '#475569',
          'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.9, 10, 1.6, 14, 2.4],
          'line-dasharray': [3, 3],
          'line-opacity': 0.78,
        },
      },
      {
        id: 'offline-secondary-line',
        type: 'line',
        source: 'offline-roads',
        filter: ['==', ['get', 'tier'], 'secondary'],
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {
          'line-color': isLight ? '#FFFFFF' : '#243757',
          'line-width': ['interpolate', ['linear'], ['zoom'], 7, 1, 11, 2.5, 15, 5],
          'line-opacity': 0.96,
        },
      },
      {
        id: 'offline-primary-casing',
        type: 'line',
        source: 'offline-roads',
        filter: ['==', ['get', 'tier'], 'primary'],
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {
          'line-color': isLight ? '#E5BE5C' : '#111929',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.8, 10, 4.2, 15, 8.5],
        },
      },
      {
        id: 'offline-primary-inner',
        type: 'line',
        source: 'offline-roads',
        filter: ['==', ['get', 'tier'], 'primary'],
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {
          'line-color': isLight ? '#FEF0A8' : '#294266',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1, 10, 2.6, 15, 5.8],
        },
      },
      {
        id: 'offline-motorway-casing',
        type: 'line',
        source: 'offline-roads',
        filter: ['==', ['get', 'tier'], 'motorway'],
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {
          'line-color': isLight ? '#E0A419' : '#101826',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 2.8, 10, 5.6, 15, 11],
        },
      },
      {
        id: 'offline-motorway-inner',
        type: 'line',
        source: 'offline-roads',
        filter: ['==', ['get', 'tier'], 'motorway'],
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {
          'line-color': isLight ? '#FBD04C' : '#335887',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.6, 10, 3.6, 15, 7.6],
        },
      },
      ...(overlayKind !== 'none'
        ? [
            {
              id: 'day5-raster-layer',
              type: 'raster' as const,
              source: 'day5-raster-tiles',
              paint: {
                'raster-fade-duration': 0,
                'raster-opacity': 1,
                ...(overlayKind === 'esri-street'
                  ? {
                      'raster-saturation': 0.14,
                      'raster-contrast': 0.08,
                    }
                  : overlayKind === 'esri-street-dark'
                    ? {
                        'raster-saturation': -0.45,
                        'raster-contrast': 0.16,
                        'raster-brightness-min': 0.04,
                        'raster-brightness-max': 0.96,
                      }
                    : {}),
              },
            },
          ]
        : []),
    ],
  };
}

export function resolveMapStyle(
  style: MonitorMapStyle,
  offlineCacheOnly: boolean,
): string | StyleSpecification {
  const isBrowserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const offlineOnly = offlineCacheOnly || isBrowserOffline;

  if (style === 'satellite') {
    return offlineOnly
      ? buildOfflineStyle('dark', {overlayKind: 'esri', offlineOnly: true})
      : buildSatelliteStyle();
  }
  if (style === 'dark') {
    return offlineOnly
      ? buildOfflineStyle('dark', {overlayKind: 'osm-dark', offlineOnly: true})
      : OPENFREEMAP_STYLES.dark;
  }
  return offlineOnly
    ? buildOfflineStyle('light', {overlayKind: 'osm', offlineOnly: true})
    : OPENFREEMAP_STYLES.street;
}

const ARABIC_TEXT_EXPR = [
  'coalesce',
  ['get', 'name:ar'],
  ['get', 'name'],
  ['get', 'name:nonlatin'],
  ['get', 'name:latin'],
  ['get', 'name:en'],
];

const GOOGLE_LIGHT_PAINTS: Record<string, Record<string, unknown>> = {
  background: {'background-color': '#F1F3F4'},
  natural_earth: {'raster-opacity': 0.25},
  landuse_residential: {'fill-color': '#F4F5F6', 'fill-opacity': 0.72},
  landuse_hospital: {'fill-color': '#FCE2DF', 'fill-opacity': 0.92},
  landuse_school: {'fill-color': '#F6EFE0', 'fill-opacity': 0.85},
  landuse_cemetery: {'fill-color': '#DAE7DA', 'fill-opacity': 0.82},
  landuse_pitch: {'fill-color': '#BFE6C2', 'fill-opacity': 0.86},
  landuse_track: {'fill-color': '#D7E7D5', 'fill-opacity': 0.8},
  park: {'fill-color': '#C5E8C8', 'fill-opacity': 0.92},
  park_outline: {'line-color': '#A8D8AC'},
  landcover_wood: {'fill-color': '#B6DFB9', 'fill-opacity': 0.86},
  landcover_grass: {'fill-color': '#CBEAC9', 'fill-opacity': 0.88},
  landcover_sand: {'fill-color': '#FCECC8', 'fill-opacity': 0.82},
  water: {'fill-color': '#9CD1FF'},
  waterway_river: {'line-color': '#9CD1FF'},
  waterway_other: {'line-color': '#A8D6FF'},
  waterway_tunnel: {'line-color': '#AED8FF'},
  aeroway_fill: {'fill-color': '#E8EAED'},
  aeroway_runway: {'line-color': '#D3D7DE'},
  aeroway_taxiway: {'line-color': '#DCE0E6'},
  building: {'fill-color': '#E3E7EC', 'fill-outline-color': '#D5DAE2', 'fill-opacity': 0.9},
  road_motorway_casing: {'line-color': '#E0A82E'},
  road_motorway: {'line-color': '#FDD663'},
  road_motorway_link_casing: {'line-color': '#E0A82E'},
  road_motorway_link: {'line-color': '#FDD663'},
  bridge_motorway_casing: {'line-color': '#D69E24'},
  bridge_motorway: {'line-color': '#FDD663'},
  bridge_motorway_link_casing: {'line-color': '#D69E24'},
  bridge_motorway_link: {'line-color': '#FDD663'},
  tunnel_motorway_casing: {'line-color': '#DFB654'},
  tunnel_motorway: {'line-color': '#FBE49B'},
  tunnel_motorway_link_casing: {'line-color': '#DFB654'},
  tunnel_motorway_link: {'line-color': '#FBE49B'},
  road_trunk_primary_casing: {'line-color': '#E4BA54'},
  road_trunk_primary: {'line-color': '#FDE293'},
  bridge_trunk_primary_casing: {'line-color': '#DCAC3C'},
  bridge_trunk_primary: {'line-color': '#FDE293'},
  tunnel_trunk_primary_casing: {'line-color': '#E5C675'},
  tunnel_trunk_primary: {'line-color': '#FCEBB8'},
  road_secondary_tertiary_casing: {'line-color': '#CFD4DC'},
  road_secondary_tertiary: {'line-color': '#FFFFFF'},
  bridge_secondary_tertiary_casing: {'line-color': '#C5CBD4'},
  bridge_secondary_tertiary: {'line-color': '#FFFFFF'},
  tunnel_secondary_tertiary_casing: {'line-color': '#D5DAE1'},
  tunnel_secondary_tertiary: {'line-color': '#F8F9FA'},
  road_minor_casing: {'line-color': '#D7DBE2'},
  road_minor: {'line-color': '#FFFFFF'},
  bridge_street_casing: {'line-color': '#CDD2DA'},
  bridge_street: {'line-color': '#FFFFFF'},
  tunnel_minor: {'line-color': '#F8F9FA'},
  road_service_track_casing: {'line-color': '#DFE2E8'},
  road_service_track: {'line-color': '#FFFFFF'},
  bridge_service_track_casing: {'line-color': '#D4D8DF'},
  bridge_service_track: {'line-color': '#FFFFFF'},
  tunnel_service_track_casing: {'line-color': '#E0E3E8'},
  tunnel_service_track: {'line-color': '#F8F9FA'},
  road_link_casing: {'line-color': '#D2D6DE'},
  road_link: {'line-color': '#FFFFFF'},
  bridge_link_casing: {'line-color': '#C9CFD8'},
  bridge_link: {'line-color': '#FFFFFF'},
  road_path_pedestrian: {'line-color': '#ECEFF2'},
  bridge_path_pedestrian: {'line-color': '#ECEFF2'},
  tunnel_path_pedestrian: {'line-color': '#F2F4F7'},
  road_major_rail: {'line-color': '#C4CAD3'},
  road_major_rail_hatching: {'line-color': '#D5DAE2'},
  road_transit_rail: {'line-color': '#C4CAD3'},
  road_transit_rail_hatching: {'line-color': '#D5DAE2'},
  water_name_point_label: {'text-color': '#1B73B8', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.8},
  water_name_line_label: {'text-color': '#1B73B8', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.8},
  waterway_line_label: {'text-color': '#1B73B8', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.8},
  label_city: {'text-color': '#202124', 'text-halo-color': '#FFFFFF', 'text-halo-width': 2.3},
  label_city_capital: {'text-color': '#202124', 'text-halo-color': '#FFFFFF', 'text-halo-width': 2.5},
  label_town: {'text-color': '#3C4043', 'text-halo-color': '#FFFFFF', 'text-halo-width': 2.1},
  label_village: {'text-color': '#3C4043', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.9},
  label_state: {'text-color': '#5F6368', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.9},
  label_other: {'text-color': '#5F6368', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.8},
  poi_r20: {'text-color': '#3C4043', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.8},
  poi_r7: {'text-color': '#3C4043', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.8},
  poi_r1: {'text-color': '#3C4043', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.8},
  poi_transit: {'text-color': '#1A73E8', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.9},
  airport: {'text-color': '#1A73E8', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.9},
};

const VIDEO_DARK_PAINTS: Record<string, Record<string, unknown>> = {
  background: {'background-color': '#1A2337'},
  water: {'fill-antialias': false, 'fill-color': '#111E36'},
  landcover_ice_shelf: {'fill-color': '#1D2940', 'fill-opacity': 0.4},
  landuse_residential: {'fill-color': '#212D46', 'fill-opacity': 0.56},
  landcover_wood: {'fill-color': '#183C45'},
  park: {'fill-color': '#19454A', 'fill-opacity': 0.48},
  park_outline: {'line-color': '#226167'},
  waterway: {'line-color': '#1B3E6E', 'line-opacity': 0.9},
  building: {'fill-antialias': false, 'fill-color': '#283A5C', 'fill-opacity': 0.56},
  tunnel_motorway_casing: {'line-color': '#111929'},
  tunnel_motorway_inner: {'line-color': '#2E4C79'},
  aeroway_area: {'fill-color': '#21304C'},
  'aeroway-area': {'fill-color': '#21304C'},
  'aeroway-runway': {'line-color': '#283E63'},
  'aeroway-taxiway': {'line-color': '#2F4870'},
  'aeroway-runway-casing': {'line-color': '#2F4870'},
  road_area_pier: {'fill-color': '#1D2A42'},
  road_pier: {'line-color': '#1D2A42'},
  highway_path: {'line-color': '#253654'},
  highway_minor: {'line-color': '#2A4066', 'line-opacity': 0.95},
  highway_major_casing: {'line-color': '#121C2E'},
  highway_major_inner: {'line-color': '#355482'},
  highway_major_subtle: {'line-color': '#304A73', 'line-opacity': 0.78},
  highway_motorway_casing: {'line-color': '#0F1826'},
  highway_motorway_inner: {'line-color': '#426CA3'},
  highway_motorway_subtle: {'line-color': 'rgba(79,156,249,0.45)'},
  railway_transit: {'line-color': '#1B283F'},
  railway_transit_dashline: {'line-color': '#324B73'},
  railway_service: {'line-color': '#1B283F'},
  railway_service_dashline: {'line-color': '#324B73'},
  railway: {'line-color': '#1B283F'},
  railway_dashline: {'line-color': '#324B73'},
  boundary_state: {'line-color': 'rgba(96,165,250,0.34)'},
  'boundary_country_z0-4': {'line-color': 'rgba(125,211,252,0.52)'},
  'boundary_country_z5-': {'line-color': 'rgba(125,211,252,0.52)'},
  water_name: {'text-color': '#6096DB', 'text-halo-color': '#111E36', 'text-halo-width': 1.5},
  highway_name_other: {'text-color': '#A8C5E8', 'text-halo-color': '#121B2B', 'text-halo-width': 1.9},
  highway_ref: {'text-color': '#99F6E4', 'text-halo-color': '#0F3D3E', 'text-halo-width': 2.4},
  place_other: {'text-color': '#8BC1F2', 'text-halo-color': '#0D1526', 'text-halo-width': 1.5, 'text-opacity': 0.9},
  place_suburb: {'text-color': '#8BC1F2', 'text-halo-color': '#0D1526', 'text-halo-width': 1.5},
  place_village: {'text-color': '#D8E1EC', 'text-halo-color': '#0D1526', 'text-halo-width': 1.6},
  place_town: {'text-color': '#E2E8F0', 'text-halo-color': '#0D1526', 'text-halo-width': 1.7},
  place_city: {'text-color': '#F1F5F9', 'text-halo-color': '#0D1526', 'text-halo-width': 1.9},
  place_city_large: {'text-color': '#FFFFFF', 'text-halo-color': '#0D1526', 'text-halo-width': 2.1},
  place_state: {'text-color': '#7EB6E8', 'text-halo-color': '#0D1526', 'text-halo-width': 1.6},
  place_country_other: {'text-color': '#A8B8CD', 'text-halo-color': '#0D1526', 'text-halo-width': 1.7},
  place_country_minor: {'text-color': '#A8B8CD', 'text-halo-color': '#0D1526', 'text-halo-width': 1.7},
  place_country_major: {'text-color': '#DCE5F0', 'text-halo-color': '#0D1526', 'text-halo-width': 1.7},
  place_continent: {'text-color': '#E2E8F0', 'text-halo-color': '#0D1526', 'text-halo-width': 1.7},
};

const LIBERTY_DARK_PAINTS: Record<string, Record<string, unknown>> = {
  background: {'background-color': '#0F172A'},
  natural_earth: {'raster-opacity': 0.16},
  'landcover_ice_shelf': {'fill-color': '#1E293B', 'fill-opacity': 0.45},
  'landcover_glacier': {'fill-color': '#1E293B', 'fill-opacity': 0.45},
  'landuse_residential': {'fill-color': '#172033', 'fill-opacity': 0.72},
  'landcover_wood': {'fill-color': '#123334', 'fill-opacity': 0.78},
  'landcover_grass': {'fill-color': '#133A36', 'fill-opacity': 0.66},
  'landcover_sand': {'fill-color': '#2B2A23', 'fill-opacity': 0.55},
  'landcover_ice': {'fill-color': '#1E293B', 'fill-opacity': 0.45},
  'landuse_pitch': {'fill-color': '#163D38', 'fill-opacity': 0.7},
  'landuse_track': {'fill-color': '#1C3538', 'fill-opacity': 0.7},
  'landuse_cemetery': {'fill-color': '#1B2E2C', 'fill-opacity': 0.72},
  'landuse_hospital': {'fill-color': '#3B1E2A', 'fill-opacity': 0.72},
  'landuse_school': {'fill-color': '#262C3D', 'fill-opacity': 0.78},
  park: {'fill-color': '#13423D', 'fill-opacity': 0.78},
  park_outline: {'line-color': '#1F6058'},
  water: {'fill-color': '#0D2140'},
  water_intermittent: {'fill-color': '#132A4F'},
  waterway: {'line-color': '#163869'},
  waterway_river: {'line-color': '#163869'},
  waterway_other: {'line-color': '#183C70'},
  waterway_tunnel: {'line-color': '#132C52'},
  building: {'fill-color': '#1E293B', 'fill-opacity': 0.9},
  'building-3d': {'fill-extrusion-color': '#24344D', 'fill-extrusion-opacity': 0.68},
  aeroway_fill: {'fill-color': '#18243A'},
  aeroway_runway: {'line-color': '#2B3E5E'},
  aeroway_taxiway: {'line-color': '#243652'},
  road_minor: {'line-color': '#26354D'},
  road_minor_casing: {'line-color': '#131C2E'},
  road_secondary_tertiary: {'line-color': '#324666'},
  road_secondary_tertiary_casing: {'line-color': '#111A2B'},
  road_trunk_primary: {'line-color': '#445F8A'},
  road_trunk_primary_casing: {'line-color': '#0F172A'},
  road_motorway: {'line-color': '#5274A8'},
  road_motorway_casing: {'line-color': '#0B1220'},
  road_link: {'line-color': '#334868'},
  road_path_pedestrian: {'line-color': '#223149'},
  road_rail: {'line-color': '#2C3F5E'},
  road_rail_hatching: {'line-color': '#1B2840'},
  bridge_minor: {'line-color': '#293952'},
  bridge_street: {'line-color': '#2A3B56'},
  bridge_street_casing: {'line-color': '#111A2B'},
  bridge_service_track: {'line-color': '#24344D'},
  bridge_service_track_casing: {'line-color': '#111A2B'},
  bridge_path_pedestrian: {'line-color': '#223149'},
  bridge_path_pedestrian_casing: {'line-color': '#111A2B'},
  bridge_link: {'line-color': '#354A6B'},
  bridge_link_casing: {'line-color': '#111A2B'},
  bridge_motorway_link: {'line-color': '#496999'},
  bridge_motorway_link_casing: {'line-color': '#0F172A'},
  bridge_secondary_tertiary: {'line-color': '#364B6E'},
  bridge_secondary_tertiary_casing: {'line-color': '#111A2B'},
  bridge_trunk_primary: {'line-color': '#4A6896'},
  bridge_trunk_primary_casing: {'line-color': '#0F172A'},
  bridge_motorway: {'line-color': '#597DB5'},
  bridge_motorway_casing: {'line-color': '#0B1220'},
  bridge_major_rail: {'line-color': '#2C3F5E'},
  bridge_major_rail_hatching: {'line-color': '#1B2840'},
  bridge_transit_rail: {'line-color': '#2C3F5E'},
  bridge_transit_rail_hatching: {'line-color': '#1B2840'},
  tunnel_minor: {'line-color': '#1C283D'},
  tunnel_service_track: {'line-color': '#1A2538'},
  tunnel_service_track_casing: {'line-color': '#0F172A'},
  tunnel_path_pedestrian: {'line-color': '#1C283D'},
  tunnel_secondary_tertiary: {'line-color': '#24334D'},
  tunnel_trunk_primary: {'line-color': '#2F4466'},
  tunnel_motorway: {'line-color': '#38527A'},
  road_one_way_arrow: {'icon-opacity': 0.4},
  boundary_2: {'line-color': 'rgba(125,211,252,0.46)'},
  boundary_3: {'line-color': 'rgba(96,165,250,0.32)'},
  water_name_point_label: {'text-color': '#7DD3FC', 'text-halo-color': '#0D2140', 'text-halo-width': 1.8},
  water_name_line_label: {'text-color': '#7DD3FC', 'text-halo-color': '#0D2140', 'text-halo-width': 1.8},
  highway_name_other: {'text-color': '#CBD5E1', 'text-halo-color': '#0B1220', 'text-halo-width': 1.9},
  highway_name_major: {'text-color': '#FDE68A', 'text-halo-color': '#0B1220', 'text-halo-width': 2.1},
  'highway-name-minor': {'text-color': '#CBD5E1', 'text-halo-color': '#0B1220', 'text-halo-width': 1.9},
  'highway-name-major': {'text-color': '#FDE68A', 'text-halo-color': '#0B1220', 'text-halo-width': 2.1},
  label_city: {'text-color': '#FFFFFF', 'text-halo-color': '#0B1220', 'text-halo-width': 2.2},
  label_city_capital: {'text-color': '#FFFFFF', 'text-halo-color': '#0B1220', 'text-halo-width': 2.4},
  label_town: {'text-color': '#F1F5F9', 'text-halo-color': '#0B1220', 'text-halo-width': 2},
  label_village: {'text-color': '#E2E8F0', 'text-halo-color': '#0B1220', 'text-halo-width': 1.8},
  label_state: {'text-color': '#93C5FD', 'text-halo-color': '#0B1220', 'text-halo-width': 1.8},
  label_other: {'text-color': '#93C5FD', 'text-halo-color': '#0B1220', 'text-halo-width': 1.7},
  poi_r1: {'text-color': '#F8FAFC', 'text-halo-color': '#0B1220', 'text-halo-width': 1.9},
  poi_r7: {'text-color': '#E2E8F0', 'text-halo-color': '#0B1220', 'text-halo-width': 1.8},
  poi_r20: {'text-color': '#CBD5E1', 'text-halo-color': '#0B1220', 'text-halo-width': 1.7},
  poi_transit: {'text-color': '#7DD3FC', 'text-halo-color': '#0B1220', 'text-halo-width': 1.9},
  airport: {'text-color': '#7DD3FC', 'text-halo-color': '#0B1220', 'text-halo-width': 1.9},
};

/**
 * Enhances OpenFreeMap Liberty vector style with:
 * - Pure Arabic RTL labels (`name:ar` -> `name` -> `name:nonlatin` -> `name:latin`)
 * - Every street, restaurant, cafe, bakery, shop, mall, pharmacy, bank, hotel, mosque, hospital, school, gas station, parking
 * - Building / house numbers (`housenumber` source-layer from z16+)
 * - Vibrant Google-Maps-like light palette or crisp midnight-navy dark palette
 */
export function transformMonitorStyle(
  nextStyle: StyleSpecification,
  targetStyle?: MonitorMapStyle,
): StyleSpecification {
  if (!nextStyle?.layers?.length) return nextStyle;
  if (nextStyle.sources?.['esri-imagery'] || nextStyle.layers[0]?.id === 'offline-bg') {
    return nextStyle;
  }

  const styleName = (nextStyle.name || '').toLowerCase();
  const isDarkMode =
    targetStyle === 'dark' ||
    styleName.includes('fiord') ||
    nextStyle.layers.some(
      (l) =>
        l.id === 'background' &&
        String((l.paint as Record<string, unknown> | undefined)?.['background-color'] || '')
          .toUpperCase() === '#45516E',
    );

  const layers = nextStyle.layers.map((layer) => {
    const l = {...layer} as StyleSpecification['layers'][number] & {
      'source-layer'?: string;
      minzoom?: number;
      layout?: Record<string, unknown>;
      paint?: Record<string, unknown>;
    };

    const idLower = l.id.toLowerCase();
    const sl = l['source-layer'] || '';

    // Hide noisy US-only shield filter warnings
    if (
      idLower === 'highway-shield-us-interstate' ||
      idLower === 'road_shield_us' ||
      idLower === 'highway-shield-non-us'
    ) {
      l.layout = {...(l.layout || {}), visibility: 'none'} as typeof l.layout;
      return l;
    }

    // Soften 3D buildings so tall walls never cast harsh dark shadows over restaurant/shop labels
    if (idLower === 'building-3d') {
      l.minzoom = 14.5;
      l.paint = {
        ...(l.paint || {}),
        'fill-extrusion-color': isDarkMode ? '#24344D' : '#DFE5EC',
        'fill-extrusion-opacity': isDarkMode ? 0.66 : 0.62,
      } as typeof l.paint;
      return l;
    }

    // Boost all POI layers so restaurants, cafes, shops, pharmacies, banks, hotels & mosques appear richly
    if (sl === 'poi' || idLower === 'poi_r1' || idLower === 'poi_r7' || idLower === 'poi_r20') {
      if (idLower === 'poi_r1') {
        l.minzoom = 12;
      } else if (idLower === 'poi_r7') {
        l.minzoom = 13;
      } else if (idLower === 'poi_r20') {
        l.minzoom = 13.8;
      }
      l.layout = {
        ...(l.layout || {}),
        'text-field': ARABIC_TEXT_EXPR,
        'text-font': idLower === 'poi_r1' ? ['Noto Sans Bold'] : ['Noto Sans Regular'],
        'text-size':
          idLower === 'poi_r1'
            ? ['interpolate', ['linear'], ['zoom'], 12, 9.8, 15, 11.2, 18, 12.6]
            : idLower === 'poi_r7'
              ? ['interpolate', ['linear'], ['zoom'], 13, 9.4, 16, 10.8, 18, 12]
              : ['interpolate', ['linear'], ['zoom'], 13.8, 9, 17, 10.8],
        'icon-size': idLower === 'poi_r1' ? 0.96 : idLower === 'poi_r7' ? 0.88 : 0.82,
        'text-padding': 1.5,
        'icon-padding': 1.5,
        'text-letter-spacing': 0,
        'text-optional': true,
      } as typeof l.layout;
      l.paint = {
        ...(l.paint || {}),
        'text-color':
          idLower === 'poi_transit'
            ? isDarkMode
              ? '#7DD3FC'
              : '#1A73E8'
            : [
                'match',
                ['get', 'class'],
                ['restaurant', 'fast_food', 'cafe', 'ice_cream', 'bakery', 'bar', 'pub', 'bbq', 'food_court'],
                isDarkMode ? '#FDBA74' : '#C25E00',
                ['lodging', 'hotel', 'motel', 'hostel', 'guest_house', 'campsite', 'resort'],
                isDarkMode ? '#F9A8D4' : '#C2185B',
                ['hospital', 'pharmacy', 'doctors', 'clinic', 'dentist'],
                isDarkMode ? '#FCA5A5' : '#B3261E',
                ['shop', 'grocery', 'supermarket', 'mall', 'marketplace', 'convenience', 'department_store', 'fuel'],
                isDarkMode ? '#93C5FD' : '#1557B0',
                ['bank', 'atm'],
                isDarkMode ? '#5EEAD4' : '#0F766E',
                ['place_of_worship', 'worship'],
                isDarkMode ? '#6EE7B7' : '#047857',
                ['park', 'garden', 'nature_reserve'],
                isDarkMode ? '#86EFAC' : '#1E8E3E',
                isDarkMode ? '#E2E8F0' : '#3C4043',
              ],
        'text-halo-color': isDarkMode ? 'rgba(11,18,32,0.95)' : 'rgba(255,255,255,0.96)',
        'text-halo-width': isDarkMode ? 2.0 : 1.9,
      } as typeof l.paint;
      return l;
    }

    if (l.type === 'symbol') {
      if (
        (idLower === 'highway-name-major' ||
          idLower === 'highway-name-minor' ||
          idLower === 'highway-name-path') &&
        sl === 'transportation_name'
      ) {
        const isMajor = idLower === 'highway-name-major';
        const isMinor = idLower === 'highway-name-minor';
        l.minzoom = isMajor ? 9 : isMinor ? 12.5 : 15;
        if (isMajor) {
          l.filter = [
            'match',
            ['get', 'class'],
            ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'],
            true,
            false,
          ] as typeof l.filter;
        } else if (isMinor) {
          l.filter = [
            'all',
            ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
            [
              'match',
              ['get', 'class'],
              ['minor', 'service', 'track', 'residential', 'living_street', 'unclassified', 'pedestrian'],
              true,
              false,
            ],
          ] as typeof l.filter;
        }
        const nextLayout: Record<string, unknown> = {
          ...(l.layout || {}),
          'text-field': ARABIC_TEXT_EXPR,
          'text-font': isMajor ? ['Noto Sans Bold'] : ['Noto Sans Regular'],
          'symbol-placement': 'line',
          'symbol-spacing': isMajor ? 360 : isMinor ? 280 : 280,
          'symbol-avoid-edges': false,
          'text-keep-upright': true,
          'text-max-angle': isMajor ? 38 : 42,
          'text-rotation-alignment': 'map',
          'text-letter-spacing': 0,
          'text-padding': isMajor ? 3 : 2,
          'text-size': isMajor
            ? ['interpolate', ['linear'], ['zoom'], 9, 10.5, 13, 12, 17, 13.5]
            : isMinor
              ? ['interpolate', ['linear'], ['zoom'], 12.5, 9.5, 15, 10.8, 18, 12.2]
              : ['interpolate', ['linear'], ['zoom'], 15, 9, 18, 10.6],
        };
        delete nextLayout['text-transform'];
        l.layout = nextLayout as typeof l.layout;
        l.paint = {
          ...(l.paint || {}),
          'text-color': isDarkMode
            ? isMajor
              ? '#FDE68A'
              : isMinor
                ? '#E2E8F0'
                : '#CBD5E1'
            : isMajor
              ? '#202124'
              : isMinor
                ? '#3C4043'
                : '#5F6368',
          'text-halo-color': isDarkMode ? '#0B1220' : '#FFFFFF',
          'text-halo-width': isMajor ? 2.4 : 2.1,
          'text-halo-blur': 0.2,
        } as typeof l.paint;
        return l;
      }

      if (
        (sl === 'place' ||
          sl === 'water_name' ||
          sl === 'waterway' ||
          sl === 'transportation_name' ||
          sl === 'aerodrome_label') &&
        !idLower.includes('ref') &&
        !idLower.includes('shield') &&
        !idLower.includes('oneway')
      ) {
        const nextLayout: Record<string, unknown> = {...(l.layout || {})};
        nextLayout['text-field'] = ARABIC_TEXT_EXPR;
        nextLayout['text-letter-spacing'] = 0;
        delete nextLayout['text-transform'];
        l.layout = nextLayout as typeof l.layout;
      }
    }

    if (isDarkMode) {
      const darkOverride = LIBERTY_DARK_PAINTS[l.id] || VIDEO_DARK_PAINTS[l.id];
      if (darkOverride) {
        l.paint = {...(l.paint || {}), ...darkOverride} as typeof l.paint;
      } else if (l.type === 'line' && idLower.includes('road')) {
        l.paint = {
          ...(l.paint || {}),
          'line-color': idLower.includes('casing')
            ? '#111A2B'
            : idLower.includes('motorway') || idLower.includes('trunk')
              ? '#496999'
              : idLower.includes('primary') || idLower.includes('secondary')
                ? '#364B6E'
                : '#26354D',
        } as typeof l.paint;
      } else if (l.type === 'symbol' && (sl === 'transportation_name' || sl === 'place')) {
        l.paint = {
          ...(l.paint || {}),
          'text-color': idLower.includes('major') || sl === 'place' ? '#F1F5F9' : '#CBD5E1',
          'text-halo-color': '#0B1220',
          'text-halo-width': 1.9,
        } as typeof l.paint;
      }
    } else {
      const lightOverride = GOOGLE_LIGHT_PAINTS[l.id];
      if (lightOverride) {
        l.paint = {...(l.paint || {}), ...lightOverride} as typeof l.paint;
      }
    }

    return l;
  });

  // Add building/house numbers (street addresses) at close zooms if the vector source supports them
  const vectorSourceId = Object.entries(nextStyle.sources || {}).find(
    ([, src]) => (src as {type?: string}).type === 'vector',
  )?.[0];
  if (vectorSourceId && !layers.some((l) => l.id === 'highway-name-inner-all')) {
    layers.push({
      id: 'highway-name-inner-all',
      type: 'symbol',
      source: vectorSourceId,
      'source-layer': 'transportation_name',
      minzoom: 14,
      filter: [
        'all',
        ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
        [
          '!',
          [
            'match',
            ['get', 'class'],
            [
              'motorway',
              'trunk',
              'primary',
              'secondary',
              'tertiary',
              'minor',
              'service',
              'track',
              'residential',
              'living_street',
              'unclassified',
              'pedestrian',
              'path',
            ],
            true,
            false,
          ],
        ],
      ],
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 280,
        'symbol-avoid-edges': false,
        'text-keep-upright': true,
        'text-max-angle': 42,
        'text-rotation-alignment': 'map',
        'text-letter-spacing': 0,
        'text-padding': 2,
        'text-field': ARABIC_TEXT_EXPR,
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 14, 9.5, 18, 11.5],
      },
      paint: {
        'text-color': isDarkMode ? '#CBD5E1' : '#3C4043',
        'text-halo-color': isDarkMode ? '#0B1220' : '#FFFFFF',
        'text-halo-width': 2.0,
      },
    } as unknown as StyleSpecification['layers'][number]);
  }

  if (vectorSourceId && !layers.some((l) => l.id === 'building-housenumbers')) {
    layers.push({
      id: 'building-housenumbers',
      type: 'symbol',
      source: vectorSourceId,
      'source-layer': 'housenumber',
      minzoom: 16,
      layout: {
        'text-field': ['to-string', ['get', 'housenumber']],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 16, 8.5, 19, 11],
        'text-allow-overlap': false,
      },
      paint: {
        'text-color': isDarkMode ? '#94A3B8' : '#5F6368',
        'text-halo-color': isDarkMode ? '#0F172A' : '#FFFFFF',
        'text-halo-width': 1.25,
      },
    } as StyleSpecification['layers'][number]);
  }

  if (vectorSourceId && !layers.some((l) => l.id === 'landuse_commercial_retail')) {
    const landuseInsertIdx = layers.findIndex(
      (l) => l.id === 'building' || l.type === 'line' || l.type === 'symbol',
    );
    const commercialLayer = {
      id: 'landuse_commercial_retail',
      type: 'fill',
      source: vectorSourceId,
      'source-layer': 'landuse',
      minzoom: 11,
      filter: ['in', ['get', 'class'], ['literal', ['commercial', 'retail']]],
      paint: {
        'fill-color': isDarkMode ? '#292536' : '#FDF1DF',
        'fill-opacity': isDarkMode ? 0.52 : 0.72,
      },
    } as unknown as StyleSpecification['layers'][number];
    if (landuseInsertIdx >= 0) {
      layers.splice(landuseInsertIdx, 0, commercialLayer);
    } else {
      layers.unshift(commercialLayer);
    }
  }

  if (vectorSourceId && !layers.some((l) => l.id === VECTOR_POI_DOT_LAYER_ID)) {
    const firstPoiSymbolIdx = layers.findIndex(
      (l) => l.id === 'poi_r1' || l.id === 'poi_r7' || l.id === 'poi_r20',
    );
    const poiDotsLayer = {
      id: VECTOR_POI_DOT_LAYER_ID,
      type: 'circle',
      source: vectorSourceId,
      'source-layer': 'poi',
      minzoom: 12.2,
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 12.2, 2.4, 15, 3.6, 18, 4.8],
        'circle-color': [
          'match',
          ['get', 'class'],
          ['restaurant', 'fast_food', 'food_court', 'bar', 'pub', 'bbq', 'bakery', 'butcher', 'seafood', 'pastry', 'confectionery'],
          '#EA580C',
          ['cafe', 'ice_cream'],
          '#D97706',
          ['lodging', 'hotel', 'motel', 'hostel', 'guest_house', 'campsite', 'resort'],
          '#DB2777',
          ['hospital', 'pharmacy', 'doctors', 'clinic', 'dentist'],
          '#DC2626',
          ['shop', 'grocery', 'supermarket', 'mall', 'marketplace', 'convenience', 'department_store', 'clothes', 'shoes', 'electronics', 'hardware', 'furniture', 'car', 'car_repair', 'hairdresser', 'beauty', 'greengrocer', 'optician', 'books', 'gift', 'jewelry', 'kiosk', 'laundry', 'variety_store'],
          '#2563EB',
          ['fuel', 'charging_station', 'car_wash'],
          '#0284C7',
          ['bank', 'atm'],
          '#0F766E',
          ['place_of_worship', 'worship'],
          '#059669',
          ['school', 'university', 'college', 'kindergarten', 'library'],
          '#4F46E5',
          '#64748B',
        ],
        'circle-stroke-width': 1.25,
        'circle-stroke-color': isDarkMode ? '#0B1220' : '#FFFFFF',
        'circle-opacity': ['interpolate', ['linear'], ['zoom'], 12.2, 0.72, 14.5, 0.92],
      },
    } as unknown as StyleSpecification['layers'][number];
    if (firstPoiSymbolIdx >= 0) {
      layers.splice(firstPoiSymbolIdx, 0, poiDotsLayer);
    } else {
      layers.push(poiDotsLayer);
    }
  }

  return {
    ...nextStyle,
    layers,
  };
}

/**
 * Adds lightweight directional sunlight & 3D extruded buildings at closer zooms for vector styles.
 * Satellite mode skips 3D extrusion so it never downloads duplicate planet vector tiles.
 */
export function apply3DAtmosphereAndBuildings(map: MLMap, style: MonitorMapStyle): void {
  if (style === 'satellite') return;

  try {
    map.setLight({
      anchor: 'viewport',
      color: style === 'dark' ? '#C7D2FE' : '#FFFFFF',
      intensity: style === 'dark' ? 0.42 : 0.35,
      position: [1.3, 210, 32],
    });
  } catch {
    // ignore if unsupported by current style state
  }

  const layers = map.getStyle()?.layers || [];
  if (layers.some((l) => l.id === 'ops-3d-buildings')) return;

  const sources = map.getStyle()?.sources || {};
  let buildingSourceId: string | null = null;
  for (const [id, src] of Object.entries(sources)) {
    if ((src as {type?: string}).type === 'vector') {
      buildingSourceId = id;
      break;
    }
  }
  if (!buildingSourceId) return;

  const firstSymbolLayerId = layers.find((l) => l.type === 'symbol')?.id;
  const isDark = style === 'dark';

  try {
    map.addLayer(
      {
        id: 'ops-3d-buildings',
        source: buildingSourceId,
        'source-layer': 'building',
        type: 'fill-extrusion',
        minzoom: 14.2,
        filter: ['!=', ['get', 'hide_3d'], true],
        paint: {
          'fill-extrusion-color': isDark ? '#273449' : '#CBD5E1',
          'fill-extrusion-height': [
            'interpolate',
            ['linear'],
            ['zoom'],
            14.2,
            0,
            15,
            ['coalesce', ['get', 'render_height'], 10],
          ],
          'fill-extrusion-base': [
            'interpolate',
            ['linear'],
            ['zoom'],
            14.2,
            0,
            15,
            ['coalesce', ['get', 'render_min_height'], 0],
          ],
          'fill-extrusion-opacity': isDark ? 0.8 : 0.76,
        },
      },
      firstSymbolLayerId,
    );
  } catch {
    // ignore if source layer is missing
  }
}

export interface GeoJsonFeature {
  type: 'Feature';
  properties: Record<string, unknown>;
  geometry:
    | {type: 'Point'; coordinates: [number, number]}
    | {type: 'LineString'; coordinates: Array<[number, number]>}
    | {type: 'Polygon'; coordinates: Array<Array<[number, number]>>};
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}

/**
 * Generates an accurate closed GeoJSON polygon ring approximating a geodesic circle.
 */
export function circleToGeoJsonPolygon(
  lat: number,
  lng: number,
  radiusMeters: number,
  steps = 48,
): GeoJsonFeature {
  const coords: Array<[number, number]> = [];
  const latRad = (lat * Math.PI) / 180;
  const metersPerDegLat = 111_320;
  const metersPerDegLng = Math.max(1, 111_320 * Math.cos(latRad));

  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const dLat = (radiusMeters * Math.sin(angle)) / metersPerDegLat;
    const dLng = (radiusMeters * Math.cos(angle)) / metersPerDegLng;
    coords.push([lng + dLng, lat + dLat]);
  }

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [coords],
    },
  };
}

/**
 * Stunning futuristic delivery vehicle & agent SVGs designed for MapLibre 3D pitch & rotation.
 * Features aerodynamic body styling, glowing LED headlights, carbon accents, alloy wheels, and dynamic status rings.
 */
export function buildRealisticUnitSvg(
  type: UnitAvatarType,
  statusColor: string,
  selected: boolean,
  options?: {moving?: boolean; braking?: boolean},
): string {
  const moving = Boolean(options?.moving);
  const braking = Boolean(options?.braking);
  const uidSuffix = `${type}_${selected ? 's' : 'n'}_${statusColor.replace('#', '')}`;

  if (type === 'suzuki') {
    const w = selected ? 48 : 42;
    const h = selected ? 64 : 56;
    return `<svg width="${w}" height="${h}" viewBox="0 0 52 70" fill="none" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
      <defs>
        <linearGradient id="vanBody_${uidSuffix}" x1="8" y1="8" x2="44" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="45%" stop-color="#E2E8F0"/>
          <stop offset="100%" stop-color="#64748B"/>
        </linearGradient>
        <linearGradient id="vanGlass_${uidSuffix}" x1="12" y1="12" x2="40" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.85"/>
          <stop offset="50%" stop-color="#0F172A"/>
          <stop offset="100%" stop-color="#020617"/>
        </linearGradient>
        <linearGradient id="headlightBeam_${uidSuffix}" x1="26" y1="8" x2="26" y2="-22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.75"/>
          <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
        </linearGradient>
        <radialGradient id="shadow_${uidSuffix}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.65"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </radialGradient>
      </defs>
      ${moving ? `<polygon points="12,12 2,-18 50,-18 40,12" fill="url(#headlightBeam_${uidSuffix})"/>` : ''}
      ${selected ? `<circle cx="26" cy="35" r="26" stroke="#38BDF8" stroke-width="2.2" stroke-opacity="0.95" fill="rgba(56,189,248,0.14)" filter="drop-shadow(0 0 8px rgba(56,189,248,0.6))"/>` : ''}
      <ellipse cx="28" cy="38" rx="16" ry="25" fill="url(#shadow_${uidSuffix})"/>
      <!-- Alloy Wheels -->
      <rect x="7.5" y="15" width="4.5" height="11" rx="2" fill="#0F172A" stroke="#334155" stroke-width="0.8"/>
      <rect x="40" y="15" width="4.5" height="11" rx="2" fill="#0F172A" stroke="#334155" stroke-width="0.8"/>
      <rect x="7.5" y="44" width="4.5" height="11" rx="2" fill="#0F172A" stroke="#334155" stroke-width="0.8"/>
      <rect x="40" y="44" width="4.5" height="11" rx="2" fill="#0F172A" stroke="#334155" stroke-width="0.8"/>
      <!-- Aerodynamic Delivery Van Body -->
      <rect x="10.5" y="8" width="31" height="50" rx="9" fill="url(#vanBody_${uidSuffix})" stroke="${selected ? '#38BDF8' : '#475569'}" stroke-width="${selected ? 2 : 1.2}" filter="drop-shadow(0 3px 6px rgba(0,0,0,0.3))"/>
      <!-- Panoramic Windshield -->
      <path d="M14 13.5H38C39.5 13.5 40 14.5 39.5 16.5L37 25H15L12.5 16.5C12 14.5 12.5 13.5 14 13.5Z" fill="url(#vanGlass_${uidSuffix})"/>
      <path d="M17 15L23 15L20 22.5H16.5Z" fill="#FFFFFF" fill-opacity="0.3"/>
      <!-- Cargo Roof Box / Branding Panel -->
      <rect x="13.5" y="28" width="25" height="22" rx="4" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1"/>
      <line x1="17" y1="34" x2="35" y2="34" stroke="#E2E8F0" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="17" y1="40" x2="35" y2="40" stroke="#E2E8F0" stroke-width="1.5" stroke-linecap="round"/>
      <!-- Status Beacon / Core Orb -->
      <circle cx="26" cy="39" r="6" fill="#0F172A" stroke="#334155" stroke-width="1.2"/>
      <circle cx="26" cy="39" r="4" fill="${statusColor}" filter="drop-shadow(0 0 4px ${statusColor})"/>
      <!-- Front LED Headlamps -->
      <rect x="12" y="6.5" width="6" height="2.5" rx="1.25" fill="#38BDF8" filter="drop-shadow(0 0 5px #38BDF8)"/>
      <rect x="34" y="6.5" width="6" height="2.5" rx="1.25" fill="#38BDF8" filter="drop-shadow(0 0 5px #38BDF8)"/>
      <!-- Rear Brake Lights -->
      <rect x="11.5" y="57" width="7" height="3" rx="1.5" fill="${braking ? '#EF4444' : '#991B1B'}" filter="${braking ? 'drop-shadow(0 0 6px #EF4444)' : ''}"/>
      <rect x="33.5" y="57" width="7" height="3" rx="1.5" fill="${braking ? '#EF4444' : '#991B1B'}" filter="${braking ? 'drop-shadow(0 0 6px #EF4444)' : ''}"/>
    </svg>`;
  }

  if (type === 'truck') {
    const w = selected ? 50 : 44;
    const h = selected ? 72 : 64;
    return `<svg width="${w}" height="${h}" viewBox="0 0 56 80" fill="none" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
      <defs>
        <linearGradient id="trBox_${uidSuffix}" x1="8" y1="20" x2="48" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="55%" stop-color="#E2E8F0"/>
          <stop offset="100%" stop-color="#64748B"/>
        </linearGradient>
        <linearGradient id="trCab_${uidSuffix}" x1="12" y1="4" x2="44" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0F172A"/>
          <stop offset="100%" stop-color="#334155"/>
        </linearGradient>
        <linearGradient id="trBeam_${uidSuffix}" x1="28" y1="6" x2="28" y2="-20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.75"/>
          <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
        </linearGradient>
        <radialGradient id="trShadow_${uidSuffix}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.68"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
        </radialGradient>
      </defs>
      ${moving ? `<polygon points="16,6 4,-20 52,-20 40,6" fill="url(#trBeam_${uidSuffix})"/>` : ''}
      ${selected ? `<circle cx="28" cy="41" r="28" stroke="#38BDF8" stroke-width="2.2" fill="rgba(56,189,248,0.14)" filter="drop-shadow(0 0 8px rgba(56,189,248,0.6))"/>` : ''}
      <ellipse cx="30" cy="43" rx="18" ry="31" fill="url(#trShadow_${uidSuffix})"/>
      <!-- Heavy Truck Wheels -->
      <rect x="7" y="12" width="4.5" height="11" rx="2" fill="#0F172A" stroke="#334155" stroke-width="0.8"/>
      <rect x="44.5" y="12" width="4.5" height="11" rx="2" fill="#0F172A" stroke="#334155" stroke-width="0.8"/>
      <rect x="6.5" y="50" width="5" height="14" rx="2.2" fill="#0F172A" stroke="#334155" stroke-width="0.8"/>
      <rect x="44.5" y="50" width="5" height="14" rx="2.2" fill="#0F172A" stroke="#334155" stroke-width="0.8"/>
      <!-- Cab -->
      <rect x="11" y="5" width="34" height="19" rx="5" fill="url(#trCab_${uidSuffix})" stroke="${selected ? '#38BDF8' : '#475569'}" stroke-width="${selected ? 2 : 1.2}"/>
      <rect x="14" y="7.5" width="28" height="7.5" rx="2.5" fill="#38BDF8" fill-opacity="0.85"/>
      <path d="M16 8.5L23 8.5L20 14L15 14Z" fill="#FFFFFF" fill-opacity="0.28"/>
      <!-- Cargo Box -->
      <rect x="9.5" y="23" width="37" height="49" rx="5" fill="url(#trBox_${uidSuffix})" stroke="${selected ? '#38BDF8' : '#475569'}" stroke-width="${selected ? 2 : 1.2}"/>
      <line x1="12" y1="32" x2="44" y2="32" stroke="#CBD5E1" stroke-width="1.2"/>
      <line x1="12" y1="42" x2="44" y2="42" stroke="#CBD5E1" stroke-width="1.2"/>
      <line x1="12" y1="52" x2="44" y2="52" stroke="#CBD5E1" stroke-width="1.2"/>
      <line x1="12" y1="62" x2="44" y2="62" stroke="#CBD5E1" stroke-width="1.2"/>
      <!-- Status Orb -->
      <circle cx="28" cy="47" r="6.5" fill="#0F172A" stroke="#334155" stroke-width="1.2"/>
      <circle cx="28" cy="47" r="4.5" fill="${statusColor}" filter="drop-shadow(0 0 5px ${statusColor})"/>
      <!-- Headlights -->
      <rect x="12" y="4" width="6" height="2.5" rx="1.25" fill="#38BDF8" filter="drop-shadow(0 0 5px #38BDF8)"/>
      <rect x="38" y="4" width="6" height="2.5" rx="1.25" fill="#38BDF8" filter="drop-shadow(0 0 5px #38BDF8)"/>
      <!-- Tail lights -->
      <rect x="11.5" y="71" width="7" height="3" rx="1.5" fill="${braking ? '#EF4444' : '#991B1B'}" filter="${braking ? 'drop-shadow(0 0 6px #EF4444)' : ''}"/>
      <rect x="37.5" y="71" width="7" height="3" rx="1.5" fill="${braking ? '#EF4444' : '#991B1B'}" filter="${braking ? 'drop-shadow(0 0 6px #EF4444)' : ''}"/>
    </svg>`;
  }

  // High-tech futuristic beacon pin for agent / operations
  const size = selected ? 46 : 40;
  return `<svg width="${size}" height="${size + 10}" viewBox="0 0 48 56" fill="none" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
    <defs>
      <radialGradient id="pinHalo_${uidSuffix}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${statusColor}" stop-opacity="0.75"/>
        <stop offset="100%" stop-color="${statusColor}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="pinSphere_${uidSuffix}" x1="12" y1="6" x2="36" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#1E293B"/>
        <stop offset="100%" stop-color="#020617"/>
      </linearGradient>
    </defs>
    <ellipse cx="24" cy="48" rx="15" ry="6" fill="url(#pinHalo_${uidSuffix})"/>
    <ellipse cx="24" cy="48" rx="6" ry="2.6" fill="rgba(0,0,0,0.5)"/>
    <path d="M24 47C24 47 40 31.8 40 20.5C40 11.9396 32.8366 5 24 5C15.1634 5 8 11.9396 8 20.5C8 31.8 24 47 24 47Z" fill="url(#pinSphere_${uidSuffix})" stroke="${selected ? '#38BDF8' : statusColor}" stroke-width="${selected ? 2.6 : 2}" filter="drop-shadow(0 4px 10px rgba(0,0,0,0.4))"/>
    <circle cx="24" cy="18" r="5.5" fill="${statusColor}" filter="drop-shadow(0 0 6px ${statusColor})"/>
    <circle cx="22" cy="16" r="1.8" fill="#FFFFFF" fill-opacity="0.8"/>
    <path d="M15.5 30C15.5 25.5 19.2 23.5 24 23.5C28.8 23.5 32.5 25.5 32.5 30" stroke="#F8FAFC" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}
