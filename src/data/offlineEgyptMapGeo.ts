import type {GeoJsonFeatureCollection} from '../lib/map3d';

export type OfflineLabelKind =
  | 'sea'
  | 'lake'
  | 'city'
  | 'town'
  | 'district'
  | 'suburb'
  | 'street'
  | 'hub'
  | 'airport'
  | 'gate'
  | 'highway'
  | 'region';

export interface OfflineMapLabel {
  id: string;
  nameAr: string;
  nameEn: string;
  governorateAr: string;
  governorateEn: string;
  lat: number;
  lon: number;
  kind: OfflineLabelKind;
  minZoom: number;
  priority: number;
}

/**
 * Complete Mediterranean Sea, Red Sea, Gulfs, and Egyptian Lakes polygons
 * extending across all of Egypt (21.5°N – 37.2°N, 24.2°E – 37.2°E) and hugging
 * all 120 North Coast beach villages accurately.
 */
export const OFFLINE_WATER_GEOJSON: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    // Mediterranean Sea
    {
      type: 'Feature',
      properties: {name: 'البحر المتوسط', kind: 'sea'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [24.2, 31.65],
            [25.16, 31.56],
            [25.24, 31.53],
            [25.55, 31.59],
            [25.92, 31.62],
            [26.35, 31.53],
            [26.82, 31.43],
            [27.24, 31.37],
            [27.55, 31.26],
            [27.84, 31.23],
            [27.88, 31.12],
            [27.9167, 31.087],
            [28.0276, 31.094],
            [28.1241, 31.079],
            [28.185, 31.086],
            [28.262, 31.075],
            [28.327, 31.069],
            [28.353, 31.075],
            [28.415, 31.081],
            [28.4958, 31.064],
            [28.5436, 31.045],
            [28.5919, 31.038],
            [28.6619, 31.013],
            [28.7451, 30.98],
            [28.7745, 30.968],
            [28.8553, 30.878],
            [28.9247, 30.855],
            [28.988, 30.849],
            [29.1438, 30.831],
            [29.218, 30.844],
            [29.318, 30.875],
            [29.3897, 30.901],
            [29.4369, 30.923],
            [29.4814, 30.944],
            [29.547, 30.982],
            [29.639, 31.033],
            [29.7348, 31.089],
            [29.7874, 31.129],
            [29.825, 31.147],
            [29.865, 31.175],
            [29.878, 31.196],
            [29.905, 31.213],
            [29.946, 31.233],
            [30.008, 31.278],
            [30.068, 31.326],
            [30.09, 31.29],
            [30.22, 31.35],
            [30.365, 31.475],
            [30.58, 31.475],
            [30.96, 31.595],
            [31.12, 31.585],
            [31.52, 31.535],
            [31.835, 31.525],
            [32.06, 31.43],
            [32.315, 31.272],
            [32.55, 31.11],
            [33.05, 31.18],
            [33.48, 31.14],
            [33.805, 31.145],
            [34.22, 31.32],
            [35.2, 33.4],
            [35.2, 37.2],
            [24.2, 37.2],
            [24.2, 31.65],
          ],
        ],
      },
    },
    // Red Sea, Gulf of Suez & Gulf of Aqaba
    {
      type: 'Feature',
      properties: {name: 'البحر الأحمر وخليج السويس', kind: 'sea'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [32.54, 29.96],
            [32.42, 29.85],
            [32.35, 29.55],
            [32.68, 29.05],
            [33.05, 28.45],
            [33.55, 27.85],
            [33.85, 27.2],
            [34.02, 26.6],
            [34.4, 25.8],
            [34.86, 25.06],
            [35.48, 23.85],
            [36.8, 21.8],
            [38.5, 21.8],
            [36.5, 27.8],
            [34.95, 29.55],
            [34.72, 29.45],
            [34.48, 28.52],
            [34.32, 27.88],
            [34.25, 27.72],
            [33.82, 28.18],
            [33.22, 28.88],
            [32.72, 29.55],
            [32.56, 29.95],
            [32.54, 29.96],
          ],
        ],
      },
    },
    // Lake Maryout
    {
      type: 'Feature',
      properties: {name: 'بحيرة مريوط', kind: 'lake'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [29.79, 31.115],
            [29.86, 31.148],
            [29.935, 31.158],
            [29.94, 31.125],
            [29.895, 31.085],
            [29.825, 31.068],
            [29.775, 31.088],
            [29.79, 31.115],
          ],
        ],
      },
    },
    // Lake Idku
    {
      type: 'Feature',
      properties: {name: 'بحيرة إدكو', kind: 'lake'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [30.14, 31.265],
            [30.26, 31.285],
            [30.31, 31.245],
            [30.25, 31.215],
            [30.145, 31.228],
            [30.14, 31.265],
          ],
        ],
      },
    },
    // Lake Burullus
    {
      type: 'Feature',
      properties: {name: 'بحيرة البرلس', kind: 'lake'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [30.58, 31.425],
            [30.86, 31.525],
            [31.07, 31.545],
            [31.09, 31.485],
            [30.92, 31.435],
            [30.65, 31.385],
            [30.58, 31.425],
          ],
        ],
      },
    },
    // Lake Manzala
    {
      type: 'Feature',
      properties: {name: 'بحيرة المنزلة', kind: 'lake'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [31.83, 31.37],
            [32.18, 31.27],
            [32.26, 31.14],
            [32.14, 31.04],
            [31.89, 31.14],
            [31.79, 31.26],
            [31.83, 31.37],
          ],
        ],
      },
    },
    // Lake Bardawil (North Sinai)
    {
      type: 'Feature',
      properties: {name: 'بحيرة البردويل', kind: 'lake'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [32.82, 31.12],
            [33.25, 31.16],
            [33.42, 31.1],
            [33.1, 31.06],
            [32.8, 31.08],
            [32.82, 31.12],
          ],
        ],
      },
    },
    // Great Bitter Lakes
    {
      type: 'Feature',
      properties: {name: 'البحيرات المرة', kind: 'lake'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [32.33, 30.42],
            [32.42, 30.36],
            [32.45, 30.22],
            [32.34, 30.24],
            [32.3, 30.36],
            [32.33, 30.42],
          ],
        ],
      },
    },
    // Lake Qarun
    {
      type: 'Feature',
      properties: {name: 'بحيرة قارون', kind: 'lake'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [30.45, 29.46],
            [30.76, 29.51],
            [30.82, 29.48],
            [30.65, 29.43],
            [30.44, 29.43],
            [30.45, 29.46],
          ],
        ],
      },
    },
    // Lake Nasser (Aswan)
    {
      type: 'Feature',
      properties: {name: 'بحيرة ناصر', kind: 'lake'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [32.78, 23.96],
            [32.96, 23.65],
            [32.55, 23.02],
            [31.82, 22.36],
            [31.26, 22.02],
            [31.12, 22.12],
            [31.68, 22.65],
            [32.4, 23.38],
            [32.7, 23.95],
            [32.78, 23.96],
          ],
        ],
      },
    },
  ],
};

/**
 * Full Nile River (Aswan to Mediterranean), Delta branches, Suez Canal, Irrigation Canals & Marina Lagoons
 */
export const OFFLINE_WATERWAY_GEOJSON: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    // Main Nile (Aswan -> Cairo)
    {
      type: 'Feature',
      properties: {kind: 'river'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [32.89, 24.09],
          [32.92, 24.98],
          [32.64, 25.69],
          [32.71, 26.16],
          [31.7, 26.56],
          [31.18, 27.18],
          [30.76, 28.1],
          [31.1, 29.08],
          [31.28, 29.55],
          [31.23, 30.04],
          [31.15, 30.18],
        ],
      },
    },
    // Rosetta Branch
    {
      type: 'Feature',
      properties: {kind: 'branch'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [31.15, 30.18],
          [30.85, 30.45],
          [30.79, 30.81],
          [30.68, 31.12],
          [30.42, 31.4],
          [30.365, 31.475],
        ],
      },
    },
    // Damietta Branch
    {
      type: 'Feature',
      properties: {kind: 'branch'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [31.15, 30.18],
          [31.18, 30.46],
          [31.25, 30.74],
          [31.38, 31.04],
          [31.55, 31.24],
          [31.82, 31.42],
          [31.835, 31.525],
        ],
      },
    },
    // Suez Canal
    {
      type: 'Feature',
      properties: {kind: 'canal'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [32.315, 31.27],
          [32.31, 30.95],
          [32.32, 30.6],
          [32.35, 30.32],
          [32.55, 29.96],
        ],
      },
    },
    // El-Mahmoudiyah & Nubaria Canals
    {
      type: 'Feature',
      properties: {kind: 'canal'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [30.48, 31.18],
          [30.22, 31.17],
          [29.92, 31.19],
        ],
      },
    },
    // Ismailia Canal
    {
      type: 'Feature',
      properties: {kind: 'canal'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [31.25, 30.13],
          [31.68, 30.36],
          [32.27, 30.58],
        ],
      },
    },
    // Marina El-Alamein Coastal Lagoons
    {
      type: 'Feature',
      properties: {kind: 'lagoon'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [28.88, 30.858],
          [28.91, 30.844],
          [28.945, 30.836],
          [28.978, 30.834],
          [29.01, 30.832],
          [29.05, 30.828],
        ],
      },
    },
  ],
};

/**
 * Fertile Nile Delta, Nile Valley, Fayoum, Nubaria & Urban Parks
 */
export const OFFLINE_LANDCOVER_GEOJSON: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    // Nile Delta Basin
    {
      type: 'Feature',
      properties: {kind: 'delta'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [31.12, 30.08],
            [30.72, 30.45],
            [30.18, 30.78],
            [30.02, 31.15],
            [30.14, 31.26],
            [30.37, 31.46],
            [30.95, 31.54],
            [31.52, 31.52],
            [31.83, 31.51],
            [32.28, 31.25],
            [32.27, 30.58],
            [31.95, 30.38],
            [31.45, 30.15],
            [31.12, 30.08],
          ],
        ],
      },
    },
    // Nile Valley Strip (Cairo -> Qena)
    {
      type: 'Feature',
      properties: {kind: 'delta'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [31.15, 30.02],
            [31.34, 30.02],
            [31.22, 29.02],
            [30.92, 28.05],
            [31.35, 27.14],
            [32.1, 26.42],
            [32.85, 26.15],
            [32.68, 25.65],
            [32.45, 25.7],
            [32.55, 26.2],
            [31.8, 26.55],
            [31.05, 27.2],
            [30.65, 28.08],
            [30.96, 29.05],
            [31.15, 30.02],
          ],
        ],
      },
    },
    // West Nubaria Agricultural Belt
    {
      type: 'Feature',
      properties: {kind: 'agriculture'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [29.9, 30.95],
            [30.22, 30.98],
            [30.36, 30.65],
            [30.12, 30.55],
            [29.88, 30.76],
            [29.9, 30.95],
          ],
        ],
      },
    },
    // Fayoum Green Basin
    {
      type: 'Feature',
      properties: {kind: 'agriculture'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [30.55, 29.43],
            [30.95, 29.44],
            [30.98, 29.18],
            [30.58, 29.18],
            [30.55, 29.43],
          ],
        ],
      },
    },
    // El-Montaza & Antoniadis Green Parks (Alexandria)
    {
      type: 'Feature',
      properties: {kind: 'park'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [30.005, 31.292],
            [30.028, 31.292],
            [30.028, 31.278],
            [30.005, 31.278],
            [30.005, 31.292],
          ],
        ],
      },
    },
  ],
};

/**
 * Urban city & district polygons across Egypt
 */
export const OFFLINE_URBAN_GEOJSON: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    // Greater Alexandria (Agami -> Downtown -> Montaza)
    {
      type: 'Feature',
      properties: {name: 'الإسكندرية'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [29.74, 31.08],
            [29.86, 31.16],
            [29.94, 31.22],
            [30.05, 31.3],
            [30.06, 31.22],
            [29.96, 31.16],
            [29.84, 31.11],
            [29.74, 31.08],
          ],
        ],
      },
    },
    // Amriya Industrial & Residential
    {
      type: 'Feature',
      properties: {name: 'العامرية'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [29.77, 31.06],
            [29.86, 31.06],
            [29.86, 30.98],
            [29.77, 30.98],
            [29.77, 31.06],
          ],
        ],
      },
    },
    // Borg El-Arab New City
    {
      type: 'Feature',
      properties: {name: 'برج العرب الجديدة'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [29.52, 30.91],
            [29.66, 30.91],
            [29.67, 30.83],
            [29.53, 30.83],
            [29.52, 30.91],
          ],
        ],
      },
    },
    // New Alamein City & Marina
    {
      type: 'Feature',
      properties: {name: 'مدينة العلمين الجديدة'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [28.83, 30.865],
            [28.99, 30.835],
            [29.01, 30.785],
            [28.85, 30.8],
            [28.83, 30.865],
          ],
        ],
      },
    },
    // El-Hammam
    {
      type: 'Feature',
      properties: {name: 'الحمام'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [29.36, 30.865],
            [29.43, 30.865],
            [29.43, 30.82],
            [29.36, 30.82],
            [29.36, 30.865],
          ],
        ],
      },
    },
    // Sidi Abdel Rahman
    {
      type: 'Feature',
      properties: {name: 'سيدي عبد الرحمن'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [28.69, 30.985],
            [28.77, 30.965],
            [28.76, 30.93],
            [28.68, 30.95],
            [28.69, 30.985],
          ],
        ],
      },
    },
    // El-Dabaa
    {
      type: 'Feature',
      properties: {name: 'الضبعة'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [28.41, 31.045],
            [28.5, 31.045],
            [28.5, 31.01],
            [28.41, 31.01],
            [28.41, 31.045],
          ],
        ],
      },
    },
    // Marsa Matrouh
    {
      type: 'Feature',
      properties: {name: 'مرسى مطروح'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [27.18, 31.365],
            [27.29, 31.365],
            [27.29, 31.32],
            [27.18, 31.32],
            [27.18, 31.365],
          ],
        ],
      },
    },
    // Greater Cairo & Giza
    {
      type: 'Feature',
      properties: {name: 'القاهرة الكبرى'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [31.12, 30.16],
            [31.42, 30.18],
            [31.54, 30.02],
            [31.34, 29.85],
            [31.12, 29.95],
            [31.12, 30.16],
          ],
        ],
      },
    },
    // 6th of October & Sheikh Zayed
    {
      type: 'Feature',
      properties: {name: '6 أكتوبر'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [30.86, 30.07],
            [31.05, 30.07],
            [31.04, 29.91],
            [30.86, 29.92],
            [30.86, 30.07],
          ],
        ],
      },
    },
    // New Administrative Capital
    {
      type: 'Feature',
      properties: {name: 'العاصمة الإدارية الجديدة'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [31.62, 30.08],
            [31.86, 30.08],
            [31.86, 29.92],
            [31.62, 29.92],
            [31.62, 30.08],
          ],
        ],
      },
    },
    // 10th of Ramadan
    {
      type: 'Feature',
      properties: {name: 'العاشر من رمضان'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [31.68, 30.35],
            [31.82, 30.35],
            [31.82, 30.24],
            [31.68, 30.24],
            [31.68, 30.35],
          ],
        ],
      },
    },
    // Tanta
    {
      type: 'Feature',
      properties: {name: 'طنطا'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [30.96, 30.81],
            [31.03, 30.81],
            [31.03, 30.76],
            [30.96, 30.76],
            [30.96, 30.81],
          ],
        ],
      },
    },
    // Damanhur
    {
      type: 'Feature',
      properties: {name: 'دمنهور'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [30.43, 31.06],
            [30.5, 31.06],
            [30.5, 31.01],
            [30.43, 31.01],
            [30.43, 31.06],
          ],
        ],
      },
    },
    // El-Mansoura
    {
      type: 'Feature',
      properties: {name: 'المنصورة'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [31.34, 31.06],
            [31.42, 31.06],
            [31.42, 31.01],
            [31.34, 31.01],
            [31.34, 31.06],
          ],
        ],
      },
    },
    // Port Said / Ismailia / Suez
    {
      type: 'Feature',
      properties: {name: 'بورسعيد'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [32.25, 31.28],
            [32.35, 31.28],
            [32.35, 31.22],
            [32.25, 31.22],
            [32.25, 31.28],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {name: 'السويس'},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [32.48, 30.01],
            [32.58, 30.01],
            [32.58, 29.94],
            [32.48, 29.94],
            [32.48, 30.01],
          ],
        ],
      },
    },
  ],
};

/**
 * Comprehensive Multi-Tier Egyptian Road, Arterial, Local Street Grid & Railway Network
 */
export const OFFLINE_ROADS_GEOJSON: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    // --- TIER 1: MOTORWAYS & EXPRESSWAYS ---
    {
      type: 'Feature',
      properties: {tier: 'motorway', name: 'الطريق الدولي الساحلي'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [25.17, 31.545],
          [25.92, 31.6],
          [26.82, 31.41],
          [27.24, 31.345],
          [27.65, 31.215],
          [27.85, 31.11],
          [27.9167, 31.072],
          [28.0097, 31.0621],
          [28.0493, 31.058],
          [28.1816, 31.0395],
          [28.2852, 31.0318],
          [28.4452, 31.0284],
          [28.4978, 31.0315],
          [28.5919, 31.018],
          [28.6619, 30.996],
          [28.7451, 30.961],
          [28.8553, 30.858],
          [28.9247, 30.832],
          [28.988, 30.822],
          [29.1556, 30.816],
          [29.3655, 30.875],
          [29.4814, 30.928],
          [29.5665, 30.976],
          [29.6968, 31.055],
          [29.7874, 31.106],
          [29.885, 31.158],
          [29.96, 31.195],
          [30.08, 31.25],
          [30.39, 31.4],
          [30.75, 31.41],
          [31.12, 31.545],
          [31.53, 31.495],
          [31.82, 31.425],
          [32.3, 31.255],
          [32.62, 31.05],
          [33.15, 31.09],
          [33.81, 31.125],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'motorway', name: 'محور التعمير'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [29.885, 31.162],
          [29.83, 31.125],
          [29.76, 31.078],
          [29.64, 31.005],
          [29.5665, 30.976],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'motorway', name: 'طريق الإسكندرية الصحراوي'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [29.93, 31.175],
          [29.825, 31.05],
          [29.865, 30.92],
          [29.98, 30.78],
          [30.34, 30.42],
          [30.58, 30.33],
          [30.88, 30.12],
          [31.05, 30.055],
          [31.17, 30.02],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'motorway', name: 'محور الضبعة الإقليمي'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [28.4452, 31.0284],
          [28.56, 30.82],
          [28.92, 30.56],
          [29.62, 30.28],
          [30.28, 30.12],
          [30.86, 30.06],
          [31.06, 30.09],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'motorway', name: 'طريق القاهرة - الإسماعيلية'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [31.4, 30.15],
          [31.74, 30.28],
          [32.27, 30.59],
          [32.3, 31.255],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'motorway', name: 'طريق القاهرة - السويس'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [31.42, 30.06],
          [31.95, 30.05],
          [32.54, 29.97],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'motorway', name: 'الطريق الدائري الإقليمي'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [30.88, 30.12],
          [31.18, 30.28],
          [31.52, 30.22],
          [31.68, 30.0],
          [31.35, 29.82],
          [30.92, 29.89],
          [30.88, 30.12],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'motorway', name: 'الطريق الصحراوي الغربي للصعيد'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [31.05, 29.94],
          [30.95, 29.25],
          [30.55, 28.05],
          [30.85, 27.1],
          [31.4, 26.4],
          [32.4, 25.55],
          [32.75, 24.1],
        ],
      },
    },

    // --- TIER 2: PRIMARY HIGHWAYS ---
    {
      type: 'Feature',
      properties: {tier: 'primary', name: 'طريق العلمين - وادي النطرون'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [28.9247, 30.832],
          [29.22, 30.68],
          [29.68, 30.56],
          [30.12, 30.48],
          [30.34, 30.42],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'primary', name: 'طريق الإسكندرية الزراعي'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [29.93, 31.175],
          [30.13, 31.13],
          [30.47, 31.035],
          [30.79, 30.815],
          [31.0, 30.785],
          [31.11, 30.55],
          [31.18, 30.46],
          [31.23, 30.26],
          [31.24, 30.1],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'primary', name: 'طريق برج العرب - الكافوري'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [29.825, 31.05],
          [29.68, 30.94],
          [29.58, 30.875],
          [29.3655, 30.875],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'primary', name: 'طريق فوكة - الضبعة'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [27.9167, 31.072],
          [27.96, 30.92],
          [28.18, 30.65],
          [28.56, 30.82],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'primary', name: 'محور طنطا - المنصورة - دمياط'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [31.0, 30.785],
          [31.18, 30.96],
          [31.38, 31.045],
          [31.66, 31.24],
          [31.82, 31.425],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'primary'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [30.95, 31.11],
          [31.0, 30.785],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'primary', name: 'طريق مرسى مطروح - سيوة'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [27.24, 31.345],
          [26.65, 30.65],
          [25.95, 29.85],
          [25.52, 29.2],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'primary', name: 'طريق السويس - الغردقة الساحلي'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [32.54, 29.97],
          [32.34, 29.58],
          [32.65, 29.06],
          [33.04, 28.35],
          [33.82, 27.24],
          [33.94, 26.73],
          [34.89, 25.07],
        ],
      },
    },

    // --- TIER 3: ALEXANDRIA, NORTH COAST & CAIRO ARTERIALS & LOCAL STREET GRIDS ---
    // Alexandria Corniche (El-Geish Rd)
    {
      type: 'Feature',
      properties: {tier: 'secondary', name: 'طريق الجيش (الكورنيش)'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [29.878, 31.196],
          [29.908, 31.209],
          [29.922, 31.216],
          [29.946, 31.23],
          [29.968, 31.245],
          [29.992, 31.262],
          [30.008, 31.275],
          [30.065, 31.32],
        ],
      },
    },
    // Alexandria Abu Qir Rd (El-Horreya) & Gamal Abdel Nasser
    {
      type: 'Feature',
      properties: {tier: 'secondary', name: 'شارع أبو قير (الحرية)'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [29.905, 31.198],
          [29.945, 31.215],
          [29.975, 31.234],
          [30.008, 31.258],
          [30.045, 31.288],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'secondary', name: 'شارع جمال عبد الناصر'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [29.965, 31.241],
          [29.992, 31.256],
          [30.015, 31.269],
        ],
      },
    },
    // Alexandria Mahmoudia Axis & Smouha
    {
      type: 'Feature',
      properties: {tier: 'secondary', name: 'محور المحمودية'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [29.885, 31.162],
          [29.925, 31.186],
          [29.962, 31.208],
          [30.005, 31.23],
          [30.048, 31.248],
        ],
      },
    },
    // Alexandria Agami / Hanoville / Bitash / Abu Talat Coastal Grid
    {
      type: 'Feature',
      properties: {tier: 'secondary', name: 'طريق العجمي البيطاش - الهانوفيل'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [29.835, 31.138],
          [29.787, 31.115],
          [29.762, 31.095],
          [29.735, 31.078],
          [29.697, 31.055],
        ],
      },
    },
    // Borg El-Arab Airport & Industrial Grid
    {
      type: 'Feature',
      properties: {tier: 'secondary'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [29.697, 30.922],
          [29.62, 30.89],
          [29.55, 30.86],
          [29.58, 30.84],
          [29.64, 30.86],
        ],
      },
    },
    // New Alamein & Marina Corniche + Towers + Ring Grid
    {
      type: 'Feature',
      properties: {tier: 'secondary'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [28.835, 30.862],
          [28.865, 30.858],
          [28.9, 30.84],
          [28.945, 30.83],
          [28.995, 30.824],
          [29.055, 30.818],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'secondary'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [28.855, 30.858],
          [28.86, 30.825],
          [28.905, 30.81],
          [28.96, 30.805],
          [28.988, 30.822],
        ],
      },
    },
    // Sidi Abdel Rahman & Marassi Service Loops
    {
      type: 'Feature',
      properties: {tier: 'secondary'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [28.69, 30.98],
          [28.745, 30.968],
          [28.775, 30.955],
          [28.745, 30.945],
          [28.69, 30.965],
        ],
      },
    },
    // El-Dabaa Coastal & Station Service Loop
    {
      type: 'Feature',
      properties: {tier: 'secondary'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [28.41, 31.032],
          [28.445, 31.028],
          [28.475, 31.042],
          [28.502, 31.048],
          [28.498, 31.031],
          [28.445, 31.015],
        ],
      },
    },
    // Cairo 26th of July Axis, Salah Salem, Ring Rd
    {
      type: 'Feature',
      properties: {tier: 'secondary'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [30.94, 30.04],
          [31.06, 30.055],
          [31.19, 30.062],
          [31.26, 30.065],
          [31.34, 30.08],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'secondary'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [31.16, 29.99],
          [31.24, 30.03],
          [31.31, 30.07],
          [31.39, 30.12],
        ],
      },
    },

    // --- TIER 4: RAILWAY LINE (Alexandria -> Borg El-Arab -> Alamein -> Dabaa -> Matrouh & Alex -> Cairo) ---
    {
      type: 'Feature',
      properties: {tier: 'rail', name: 'خط سكة حديد مطروح'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [27.24, 31.34],
          [27.91, 31.06],
          [28.445, 31.02],
          [28.74, 30.95],
          [28.95, 30.82],
          [29.36, 30.865],
          [29.59, 30.91],
          [29.82, 31.045],
          [29.908, 31.193],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {tier: 'rail', name: 'خط سكة حديد القاهرة - الإسكندرية'},
      geometry: {
        type: 'LineString',
        coordinates: [
          [29.908, 31.193],
          [30.13, 31.132],
          [30.47, 31.038],
          [31.0, 30.785],
          [31.18, 30.46],
          [31.248, 30.063],
        ],
      },
    },

    // --- SUBTLE GRATICULE GRID ---
    ...[-1, 0, 1, 2, 3, 4].map((step) => {
      const lat = 28.25 + step * 0.75;
      return {
        type: 'Feature' as const,
        properties: {tier: 'grid'},
        geometry: {
          type: 'LineString' as const,
          coordinates: [
            [24.5, lat],
            [35.0, lat],
          ] as Array<[number, number]>,
        },
      };
    }),
    ...[25, 26, 27, 28, 29, 30, 31, 32, 33, 34].map((lon) => ({
      type: 'Feature' as const,
      properties: {tier: 'grid'},
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [lon, 22.0],
          [lon, 33.0],
        ] as Array<[number, number]>,
      },
    })),
  ],
};

/**
 * 165+ Egyptian Cities, Alexandria Neighborhoods, North Coast Hubs/Gates/Airports,
 * Cairo & Delta Districts, Major Streets & Highways — 100% Offline Geocoding & Map Labels
 */
export const OFFLINE_MAP_LABELS: OfflineMapLabel[] = [
  // Seas, Lakes & Regions
  {id: 'sea-med', nameAr: 'البحر المتوسط', nameEn: 'Mediterranean Sea', governorateAr: 'البحر المتوسط', governorateEn: 'Mediterranean', lat: 31.68, lon: 29.15, kind: 'sea', minZoom: 4, priority: 100},
  {id: 'sea-red', nameAr: 'البحر الأحمر', nameEn: 'Red Sea', governorateAr: 'البحر الأحمر', governorateEn: 'Red Sea', lat: 27.6, lon: 34.4, kind: 'sea', minZoom: 4.5, priority: 95},
  {id: 'region-delta', nameAr: 'دلتا نهر النيل', nameEn: 'Nile Delta', governorateAr: 'الدلتا', governorateEn: 'Nile Delta', lat: 30.96, lon: 31.14, kind: 'region', minZoom: 5.5, priority: 78},
  {id: 'lake-maryout', nameAr: 'بحيرة مريوط', nameEn: 'Lake Maryout', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.115, lon: 29.875, kind: 'lake', minZoom: 9.5, priority: 72},
  {id: 'lake-idku', nameAr: 'بحيرة إدكو', nameEn: 'Lake Idku', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 31.248, lon: 30.22, kind: 'lake', minZoom: 9, priority: 70},
  {id: 'lake-burullus', nameAr: 'بحيرة البرلس', nameEn: 'Lake Burullus', governorateAr: 'كفر الشيخ', governorateEn: 'Kafr El-Sheikh', lat: 31.475, lon: 30.86, kind: 'lake', minZoom: 8, priority: 74},
  {id: 'lake-manzala', nameAr: 'بحيرة المنزلة', nameEn: 'Lake Manzala', governorateAr: 'بورسعيد', governorateEn: 'Port Said', lat: 31.2, lon: 32.04, kind: 'lake', minZoom: 8, priority: 73},

  // Major Highways
  {id: 'hwy-coastal', nameAr: 'الطريق الدولي الساحلي', nameEn: 'Int. Coastal Hwy', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.995, lon: 28.56, kind: 'highway', minZoom: 7.5, priority: 82},
  {id: 'hwy-coastal-east', nameAr: 'الطريق الدولي الساحلي', nameEn: 'Int. Coastal Hwy', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 30.89, lon: 29.43, kind: 'highway', minZoom: 8.5, priority: 78},
  {id: 'hwy-desert', nameAr: 'طريق الإسكندرية الصحراوي', nameEn: 'Alex-Cairo Desert Rd', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 30.62, lon: 30.15, kind: 'highway', minZoom: 7.2, priority: 80},
  {id: 'hwy-dabaa', nameAr: 'محور الضبعة الإقليمي', nameEn: 'El-Dabaa Axis', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.52, lon: 29.02, kind: 'highway', minZoom: 7.2, priority: 79},
  {id: 'hwy-alamein', nameAr: 'طريق العلمين - وادي النطرون', nameEn: 'Alamein - Natrun Rd', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.62, lon: 29.48, kind: 'highway', minZoom: 7.5, priority: 77},
  {id: 'hwy-tameer', nameAr: 'محور التعمير (أبو ذكري)', nameEn: 'El-Tameer Axis', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.045, lon: 29.7, kind: 'highway', minZoom: 9.8, priority: 76},
  {id: 'hwy-agri', nameAr: 'طريق الإسكندرية الزراعي', nameEn: 'Alex-Cairo Agri Rd', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 30.92, lon: 30.64, kind: 'highway', minZoom: 8, priority: 74},

  // Primary Cities & Governorates
  {id: 'city-cairo', nameAr: 'القاهرة', nameEn: 'Cairo', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 30.044, lon: 31.235, kind: 'city', minZoom: 4.5, priority: 99},
  {id: 'city-alex', nameAr: 'الإسكندرية', nameEn: 'Alexandria', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.205, lon: 29.92, kind: 'city', minZoom: 4.8, priority: 98},
  {id: 'city-alamein', nameAr: 'مدينة العلمين الجديدة', nameEn: 'New Alamein City', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.892, lon: 28.915, kind: 'city', minZoom: 5.8, priority: 96},
  {id: 'city-matrouh', nameAr: 'مرسى مطروح', nameEn: 'Marsa Matrouh', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.352, lon: 27.237, kind: 'city', minZoom: 5, priority: 93},
  {id: 'city-giza', nameAr: 'الجيزة', nameEn: 'Giza', governorateAr: 'الجيزة', governorateEn: 'Giza', lat: 30.013, lon: 31.208, kind: 'city', minZoom: 6.5, priority: 91},
  {id: 'city-tanta', nameAr: 'طنطا', nameEn: 'Tanta', governorateAr: 'الغربية', governorateEn: 'Gharbia', lat: 30.786, lon: 31.0, kind: 'city', minZoom: 6.2, priority: 90},
  {id: 'city-mansoura', nameAr: 'المنصورة', nameEn: 'Mansoura', governorateAr: 'الدقهلية', governorateEn: 'Dakahlia', lat: 31.04, lon: 31.378, kind: 'city', minZoom: 6.5, priority: 89},
  {id: 'city-portsaid', nameAr: 'بورسعيد', nameEn: 'Port Said', governorateAr: 'بورسعيد', governorateEn: 'Port Said', lat: 31.265, lon: 32.301, kind: 'city', minZoom: 6.2, priority: 88},
  {id: 'city-damanhur', nameAr: 'دمنهور', nameEn: 'Damanhur', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 31.036, lon: 30.468, kind: 'city', minZoom: 6.8, priority: 87},
  {id: 'city-suez', nameAr: 'السويس', nameEn: 'Suez', governorateAr: 'السويس', governorateEn: 'Suez', lat: 29.966, lon: 32.549, kind: 'city', minZoom: 6.2, priority: 86},
  {id: 'city-ismailia', nameAr: 'الإسماعيلية', nameEn: 'Ismailia', governorateAr: 'الإسماعيلية', governorateEn: 'Ismailia', lat: 30.596, lon: 32.271, kind: 'city', minZoom: 6.5, priority: 85},
  {id: 'city-damietta', nameAr: 'دمياط', nameEn: 'Damietta', governorateAr: 'دمياط', governorateEn: 'Damietta', lat: 31.417, lon: 31.814, kind: 'city', minZoom: 6.8, priority: 84},
  {id: 'city-kafr', nameAr: 'كفر الشيخ', nameEn: 'Kafr El-Sheikh', governorateAr: 'كفر الشيخ', governorateEn: 'Kafr El-Sheikh', lat: 31.11, lon: 30.94, kind: 'city', minZoom: 6.8, priority: 84},
  {id: 'city-zagazig', nameAr: 'الزقازيق', nameEn: 'Zagazig', governorateAr: 'الشرقية', governorateEn: 'Sharqia', lat: 30.587, lon: 31.502, kind: 'city', minZoom: 6.8, priority: 83},
  {id: 'city-banha', nameAr: 'بنها', nameEn: 'Banha', governorateAr: 'القليوبية', governorateEn: 'Qalyubia', lat: 30.466, lon: 31.184, kind: 'city', minZoom: 7.2, priority: 82},
  {id: 'city-shibin', nameAr: 'شبين الكوم', nameEn: 'Shibin El-Kom', governorateAr: 'المنوفية', governorateEn: 'Monufia', lat: 30.552, lon: 31.01, kind: 'city', minZoom: 7.2, priority: 81},

  // North Coast Cities, Gates, Airports & Hubs
  {id: 'town-dabaa', nameAr: 'الضبعة البلد', nameEn: 'El-Dabaa', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.028, lon: 28.445, kind: 'town', minZoom: 6.8, priority: 92},
  {id: 'hub-dabaa-npp', nameAr: 'محطة الضبعة النووية', nameEn: 'El-Dabaa NPP', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.048, lon: 28.496, kind: 'hub', minZoom: 8.8, priority: 89},
  {id: 'town-sidi', nameAr: 'سيدي عبد الرحمن', nameEn: 'Sidi Abdel Rahman', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.955, lon: 28.725, kind: 'town', minZoom: 7.2, priority: 90},
  {id: 'town-borg', nameAr: 'برج العرب الجديدة', nameEn: 'New Borg El-Arab', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 30.878, lon: 29.575, kind: 'town', minZoom: 7, priority: 89},
  {id: 'town-borg-old', nameAr: 'برج العرب القديم', nameEn: 'Old Borg El-Arab', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 30.912, lon: 29.545, kind: 'town', minZoom: 9.2, priority: 80},
  {id: 'air-borg', nameAr: 'مطار برج العرب الدولي', nameEn: 'Borg El-Arab Airport', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 30.917, lon: 29.696, kind: 'airport', minZoom: 8.5, priority: 84},
  {id: 'air-alamein', nameAr: 'مطار العلمين الدولي', nameEn: 'El-Alamein Airport', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.923, lon: 28.46, kind: 'airport', minZoom: 8.2, priority: 83},
  {id: 'town-hammam', nameAr: 'الحمام', nameEn: 'El-Hammam', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.842, lon: 29.392, kind: 'town', minZoom: 7.8, priority: 85},
  {id: 'town-rashekma', nameAr: 'رأس الحكمة', nameEn: 'Ras El-Hekma', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.145, lon: 27.86, kind: 'town', minZoom: 7.2, priority: 86},
  {id: 'town-fuka', nameAr: 'فوكة', nameEn: 'Fouka', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.065, lon: 27.917, kind: 'town', minZoom: 8.2, priority: 81},
  {id: 'town-haneish', nameAr: 'سيدي حنيش', nameEn: 'Sidi Heneish', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.165, lon: 27.62, kind: 'town', minZoom: 8, priority: 80},
  {id: 'town-almaza', nameAr: 'ألماظة باي', nameEn: 'Almaza Bay', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.225, lon: 27.54, kind: 'hub', minZoom: 8.8, priority: 79},
  {id: 'town-ageeba', nameAr: 'هضبة عجيبة', nameEn: 'Ageeba Plateau', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.414, lon: 27.008, kind: 'hub', minZoom: 8.5, priority: 77},
  {id: 'town-barrani', nameAr: 'سيدي براني', nameEn: 'Sidi Barrani', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.611, lon: 25.925, kind: 'town', minZoom: 7, priority: 78},
  {id: 'town-sallum', nameAr: 'السلوم', nameEn: 'Sallum', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.552, lon: 25.158, kind: 'town', minZoom: 6.8, priority: 79},
  {id: 'town-siwa', nameAr: 'واحة سيوة', nameEn: 'Siwa Oasis', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 29.203, lon: 25.519, kind: 'town', minZoom: 6.5, priority: 80},
  {id: 'hub-alamein-towers', nameAr: 'أبراج العلمين الجديدة', nameEn: 'New Alamein Towers', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.862, lon: 28.86, kind: 'hub', minZoom: 10.2, priority: 83},
  {id: 'hub-alamein-heritage', nameAr: 'المدينة التراثية بالعلمين', nameEn: 'Alamein Heritage City', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.842, lon: 28.875, kind: 'district', minZoom: 10.8, priority: 78},
  {id: 'hub-alamein-uni', nameAr: 'جامعة العلمين الدولية', nameEn: 'Alamein Int. University', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.822, lon: 28.895, kind: 'hub', minZoom: 10.8, priority: 77},
  {id: 'hub-latin-quarter', nameAr: 'الحي اللاتيني - العلمين', nameEn: 'Latin Quarter Alamein', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.835, lon: 28.918, kind: 'district', minZoom: 10.8, priority: 76},
  {id: 'hub-porto-marina', nameAr: 'بورتو جولف مارينا', nameEn: 'Porto Golf Marina', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.823, lon: 28.958, kind: 'hub', minZoom: 10.5, priority: 78},
  {id: 'gate-krir', nameAr: 'بوابة كارته الساحل (سيدي كرير)', nameEn: 'North Coast Toll Gate', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.028, lon: 29.635, kind: 'gate', minZoom: 9.5, priority: 82},
  {id: 'gate-alamein', nameAr: 'بوابة كارته العلمين - وادي النطرون', nameEn: 'Alamein Toll Gate', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.805, lon: 28.98, kind: 'gate', minZoom: 9.8, priority: 80},
  {id: 'gate-dabaa', nameAr: 'بوابة كارته محور الضبعة', nameEn: 'Dabaa Axis Toll Gate', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.985, lon: 28.47, kind: 'gate', minZoom: 9.5, priority: 81},
  {id: 'gate-alex-desert', nameAr: 'بوابة رسوم الإسكندرية الصحراوي', nameEn: 'Alex Desert Toll Gate', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.055, lon: 29.835, kind: 'gate', minZoom: 9.2, priority: 83},
  {id: 'hub-borg-ind', nameAr: 'المنطقة الصناعية ببرج العرب', nameEn: 'Borg El-Arab Industrial Zone', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 30.858, lon: 29.59, kind: 'district', minZoom: 9.8, priority: 77},

  // Km 21 → Ras El Hekma Detailed Streets, Axes, Coastal Segments & Entrances
  {id: 'nc-rd-km21', nameAr: 'طريق إسكندرية - مطروح الدولي (كم 21)', nameEn: 'Coastal Hwy (KM 21)', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.0745, lon: 29.722, kind: 'street', minZoom: 9.6, priority: 84},
  {id: 'nc-rd-abutal', nameAr: 'شارع أبو تلات الرئيسي', nameEn: 'Abu Talat Main St', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.066, lon: 29.699, kind: 'street', minZoom: 11.2, priority: 79},
  {id: 'nc-rd-kafoury', nameAr: 'طريق الكافوري - كينج مريوط', nameEn: 'Kafoury - King Mariout Rd', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.022, lon: 29.766, kind: 'street', minZoom: 10.6, priority: 78},
  {id: 'nc-rd-orouba', nameAr: 'محور برج العرب - كارفور العروبة', nameEn: 'Borg El-Arab - Orouba Axis', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.008, lon: 29.644, kind: 'street', minZoom: 10.2, priority: 80},
  {id: 'nc-rd-krir', nameAr: 'الطريق الدولي الساحلي (سيدي كرير كم 34)', nameEn: 'Coastal Hwy (Sidi Krir KM 34)', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.02, lon: 29.625, kind: 'street', minZoom: 9.8, priority: 82},
  {id: 'nc-rd-amria-coast', nameAr: 'طريق سيدي كرير - مصر للتعمير (كم 40)', nameEn: 'Krir - Misr El-Taamir Rd', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 30.988, lon: 29.57, kind: 'street', minZoom: 10.8, priority: 76},
  {id: 'nc-rd-casa', nameAr: 'الطريق الساحلي (كازابلانكا كم 60)', nameEn: 'Coastal Hwy (Casablanca KM 60)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.955, lon: 29.521, kind: 'street', minZoom: 10.8, priority: 76},
  {id: 'nc-rd-marakia', nameAr: 'الطريق الساحلي (مراقيا كم 71)', nameEn: 'Coastal Hwy (Marakia KM 71)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.933, lon: 29.478, kind: 'street', minZoom: 10.2, priority: 79},
  {id: 'nc-rd-hammam', nameAr: 'طريق الحمام - الساحل (كم 83)', nameEn: 'El-Hammam Coast Rd (KM 83)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.873, lon: 29.383, kind: 'street', minZoom: 9.8, priority: 81},
  {id: 'nc-rd-mina', nameAr: 'الطريق الساحلي (الرواد - مينا 1–4)', nameEn: 'Coastal Hwy (Mina 1-4)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.838, lon: 29.215, kind: 'street', minZoom: 10.5, priority: 78},
  {id: 'nc-rd-marina', nameAr: 'محور مارينا 1 – 7 (البوابة الرئيسية)', nameEn: 'Marina 1-7 Main Gate Rd', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.829, lon: 28.994, kind: 'street', minZoom: 9.4, priority: 84},
  {id: 'nc-rd-alamein-corniche', nameAr: 'كورنيش العلمين الجديدة السياحي', nameEn: 'New Alamein Corniche', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.869, lon: 28.862, kind: 'street', minZoom: 10.2, priority: 82},
  {id: 'nc-rd-alamein-dt', nameAr: 'طريق أبراج العلمين - داون تاون', nameEn: 'Alamein Towers - Downtown Rd', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.858, lon: 28.866, kind: 'street', minZoom: 11.2, priority: 79},
  {id: 'nc-rd-alamein-uni', nameAr: 'طريق الحي اللاتيني - جامعة العلمين', nameEn: 'Latin Quarter - AIU Rd', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.842, lon: 28.902, kind: 'street', minZoom: 11.0, priority: 78},
  {id: 'nc-rd-natrun-jct', nameAr: 'مخرج طريق العلمين - وادي النطرون (كم 110)', nameEn: 'Alamein - Natrun Exit (KM 110)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.818, lon: 28.948, kind: 'gate', minZoom: 10.2, priority: 80},
  {id: 'nc-rd-bo', nameAr: 'الطريق الساحلي (بو آيلاند كم 120)', nameEn: 'Coastal Hwy (Bo Island KM 120)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.949, lon: 28.784, kind: 'street', minZoom: 10.4, priority: 80},
  {id: 'nc-rd-sidi', nameAr: 'الطريق الساحلي (سيدي عبد الرحمن كم 125)', nameEn: 'Coastal Hwy (Sidi Abdel Rahman)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.958, lon: 28.745, kind: 'street', minZoom: 9.6, priority: 83},
  {id: 'nc-rd-marassi', nameAr: 'مدخل مراسي - طريق سيدي عبد الرحمن', nameEn: 'Marassi Entrance Rd', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.968, lon: 28.738, kind: 'street', minZoom: 10.8, priority: 81},
  {id: 'nc-rd-amwaj', nameAr: 'الطريق الساحلي (أمواج - هاسيندا وايت كم 135)', nameEn: 'Coastal Hwy (Amwaj - Hacienda White)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 30.998, lon: 28.676, kind: 'street', minZoom: 10.5, priority: 79},
  {id: 'nc-rd-ghazala', nameAr: 'طريق تلال - غزالة باي (كم 142)', nameEn: 'Telal - Ghazala Bay Rd (KM 142)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.02, lon: 28.594, kind: 'street', minZoom: 10.4, priority: 79},
  {id: 'nc-rd-dabaa-coast', nameAr: 'الطريق الساحلي (دي باي - الضبعة كم 155–165)', nameEn: 'Coastal Hwy (D-Bay - Dabaa)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.044, lon: 28.482, kind: 'street', minZoom: 9.8, priority: 82},
  {id: 'nc-rd-dabaa-exit', nameAr: 'مخرج محور الضبعة الجديد', nameEn: 'El-Dabaa Axis Exit', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.015, lon: 28.462, kind: 'gate', minZoom: 10.0, priority: 81},
  {id: 'nc-rd-lavista', nameAr: 'الطريق الساحلي (لافيستا - سيزن كم 170)', nameEn: 'Coastal Hwy (La Vista - Seazen)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.063, lon: 28.354, kind: 'street', minZoom: 10.4, priority: 79},
  {id: 'nc-rd-soul', nameAr: 'الطريق الساحلي (سول - ماونتن فيو كم 180–200)', nameEn: 'Coastal Hwy (Soul - Mountain View)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.072, lon: 28.18, kind: 'street', minZoom: 10.0, priority: 81},
  {id: 'nc-rd-fouka', nameAr: 'طريق فوكا الجديد - رأس الحكمة', nameEn: 'New Fouka Rd - Ras El-Hekma', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.062, lon: 27.942, kind: 'street', minZoom: 9.2, priority: 84},
  {id: 'nc-rd-rashekma-bay', nameAr: 'طريق خليج رأس الحكمة السياحي', nameEn: 'Ras El-Hekma Bay Rd', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.088, lon: 27.92, kind: 'street', minZoom: 9.6, priority: 82},
  {id: 'nc-gate-km21', nameAr: 'نقطة الكيلو 21', nameEn: 'KM 21 Junction', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.078, lon: 29.735, kind: 'gate', minZoom: 9.2, priority: 85},
  {id: 'nc-gate-rashekma', nameAr: 'مدخل رأس الحكمة (كم 212)', nameEn: 'Ras El-Hekma Gate (KM 212)', governorateAr: 'مطروح', governorateEn: 'Matrouh', lat: 31.076, lon: 27.916, kind: 'gate', minZoom: 9.2, priority: 85},

  // Alexandria Neighborhoods, Districts, Hubs & Streets (40+ Addresses)
  {id: 'alex-amriya', nameAr: 'العامرية', nameEn: 'El-Amriya', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.024, lon: 29.805, kind: 'district', minZoom: 8.8, priority: 85},
  {id: 'alex-king-mariout', nameAr: 'كنج مريوط', nameEn: 'King Mariout', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 30.985, lon: 29.74, kind: 'suburb', minZoom: 9.5, priority: 80},
  {id: 'alex-kafoury', nameAr: 'الكافوري', nameEn: 'El-Kafoury', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 30.995, lon: 29.81, kind: 'suburb', minZoom: 10.2, priority: 75},
  {id: 'alex-margham', nameAr: 'مرغم', nameEn: 'Margham', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.068, lon: 29.825, kind: 'district', minZoom: 10.2, priority: 76},
  {id: 'alex-agami', nameAr: 'العجمي', nameEn: 'El-Agami', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.098, lon: 29.768, kind: 'district', minZoom: 9.2, priority: 86},
  {id: 'alex-hanoville', nameAr: 'الهانوفيل', nameEn: 'Hanoville', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.106, lon: 29.764, kind: 'suburb', minZoom: 10.5, priority: 81},
  {id: 'alex-bitash', nameAr: 'البيطاش', nameEn: 'El-Bitash', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.123, lon: 29.787, kind: 'suburb', minZoom: 10.5, priority: 80},
  {id: 'alex-abutal', nameAr: 'أبو تلات', nameEn: 'Abu Talat', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.078, lon: 29.735, kind: 'suburb', minZoom: 10.5, priority: 78},
  {id: 'alex-dekheila', nameAr: 'الدخيلة وميناء الدخيلة', nameEn: 'El-Dekheila Port', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.135, lon: 29.818, kind: 'district', minZoom: 10, priority: 81},
  {id: 'alex-max', nameAr: 'المكس', nameEn: 'El-Max', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.158, lon: 29.855, kind: 'district', minZoom: 10.5, priority: 76},
  {id: 'alex-wardiyan', nameAr: 'الورديان والقباري', nameEn: 'Wardiyan & Qabbari', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.174, lon: 29.882, kind: 'district', minZoom: 10.8, priority: 75},
  {id: 'alex-bahari', nameAr: 'بحري ورأس التين', nameEn: 'Bahari & Ras El-Tin', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.209, lon: 29.884, kind: 'district', minZoom: 10.8, priority: 78},
  {id: 'alex-mansheya', nameAr: 'المنشية ومحطة الرمل', nameEn: 'Mansheya & Raml Station', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.201, lon: 29.898, kind: 'district', minZoom: 10.5, priority: 84},
  {id: 'alex-moharam', nameAr: 'محرم بك', nameEn: 'Moharram Bek', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.186, lon: 29.914, kind: 'district', minZoom: 10.5, priority: 82},
  {id: 'alex-carrefour', nameAr: 'كارفور سيتي سنتر الإسكندرية', nameEn: 'City Centre Alexandria', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.167, lon: 29.932, kind: 'hub', minZoom: 10.2, priority: 83},
  {id: 'alex-smouha', nameAr: 'سموحة', nameEn: 'Smouha', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.213, lon: 29.946, kind: 'district', minZoom: 9.8, priority: 86},
  {id: 'alex-sidigaber', nameAr: 'سيدي جابر', nameEn: 'Sidi Gaber', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.219, lon: 29.943, kind: 'district', minZoom: 10.5, priority: 84},
  {id: 'alex-shatby', nameAr: 'الشاطبي والإبراهيمية', nameEn: 'Shatby & Ibrahimia', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.212, lon: 29.921, kind: 'district', minZoom: 11.2, priority: 77},
  {id: 'alex-sporting', nameAr: 'سبورتنج وكليوباترا', nameEn: 'Sporting & Cleopatra', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.22, lon: 29.936, kind: 'district', minZoom: 11.5, priority: 75},
  {id: 'alex-roushdy', nameAr: 'رشدي وكفر عبده', nameEn: 'Roushdy & Kafr Abdu', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.227, lon: 29.951, kind: 'district', minZoom: 11.2, priority: 78},
  {id: 'alex-stanley', nameAr: 'ستانلي وجليم', nameEn: 'Stanley & Glim', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.236, lon: 29.955, kind: 'district', minZoom: 10.8, priority: 80},
  {id: 'alex-sanstefano', nameAr: 'سان ستيفانو ولوران', nameEn: 'San Stefano & Louran', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.245, lon: 29.969, kind: 'district', minZoom: 10.5, priority: 82},
  {id: 'alex-victoria', nameAr: 'فيكتوريا والسيوف', nameEn: 'Victoria & El-Soyouf', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.248, lon: 29.985, kind: 'district', minZoom: 10.8, priority: 77},
  {id: 'alex-sidibishr', nameAr: 'سيدي بشر وميامي', nameEn: 'Sidi Bishr & Miami', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.262, lon: 29.992, kind: 'district', minZoom: 10.2, priority: 83},
  {id: 'alex-asafra', nameAr: 'العصافرة والمندرة', nameEn: 'El-Asafra & Mandara', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.275, lon: 30.012, kind: 'district', minZoom: 10.5, priority: 79},
  {id: 'alex-montaza', nameAr: 'المنتزه والمعمورة', nameEn: 'Montaza & Maamoura', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.288, lon: 30.024, kind: 'district', minZoom: 9.8, priority: 82},
  {id: 'alex-abuqir', nameAr: 'أبو قير', nameEn: 'Abu Qir', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.321, lon: 30.064, kind: 'town', minZoom: 9.2, priority: 81},
  {id: 'alex-abees', nameAr: 'أبيس', nameEn: 'Abees', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.196, lon: 29.995, kind: 'suburb', minZoom: 10.8, priority: 74},
  {id: 'alex-st-corniche', nameAr: 'طريق الجيش (كورنيش الإسكندرية)', nameEn: 'Alexandria Corniche Rd', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.23, lon: 29.946, kind: 'street', minZoom: 11.2, priority: 74},
  {id: 'alex-st-abuqir', nameAr: 'شارع أبو قير (طريق الحرية)', nameEn: 'El-Horreya / Abu Qir St', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.216, lon: 29.95, kind: 'street', minZoom: 11.4, priority: 73},
  {id: 'alex-st-mahmoudia', nameAr: 'محور المحمودية', nameEn: 'Mahmoudia Axis', governorateAr: 'الإسكندرية', governorateEn: 'Alexandria', lat: 31.19, lon: 29.955, kind: 'street', minZoom: 10.8, priority: 76},

  // Beheira & Delta Cities
  {id: 'beh-nubaria', nameAr: 'النوبارية الجديدة', nameEn: 'New Nubaria', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 30.675, lon: 30.065, kind: 'town', minZoom: 7.4, priority: 83},
  {id: 'beh-natrun', nameAr: 'وادي النطرون', nameEn: 'Wadi El-Natrun', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 30.39, lon: 30.34, kind: 'town', minZoom: 7, priority: 82},
  {id: 'beh-kafrdawar', nameAr: 'كفر الدوار', nameEn: 'Kafr El-Dawar', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 31.132, lon: 30.13, kind: 'town', minZoom: 8.2, priority: 81},
  {id: 'beh-abuhoms', nameAr: 'أبو حمص', nameEn: 'Abu Homs', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 31.099, lon: 30.312, kind: 'town', minZoom: 9.2, priority: 75},
  {id: 'beh-itay', nameAr: 'إيتاي البارود', nameEn: 'Itay El-Barud', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 30.885, lon: 30.665, kind: 'town', minZoom: 9.2, priority: 76},
  {id: 'beh-rashid', nameAr: 'رشيد', nameEn: 'Rosetta (Rashid)', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 31.404, lon: 30.416, kind: 'town', minZoom: 8.2, priority: 80},
  {id: 'beh-edku', nameAr: 'إدكو', nameEn: 'Idku', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 31.307, lon: 30.298, kind: 'town', minZoom: 9, priority: 76},
  {id: 'beh-hosh', nameAr: 'حوش عيسى', nameEn: 'Hosh Essa', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 30.913, lon: 30.289, kind: 'town', minZoom: 9.5, priority: 74},
  {id: 'beh-badr', nameAr: 'مركز بدر (مديرية التحرير)', nameEn: 'Badr Center', governorateAr: 'البحيرة', governorateEn: 'Beheira', lat: 30.573, lon: 30.713, kind: 'town', minZoom: 9.5, priority: 74},
  {id: 'delta-mahalla', nameAr: 'المحلة الكبرى', nameEn: 'El-Mahalla El-Kubra', governorateAr: 'الغربية', governorateEn: 'Gharbia', lat: 30.97, lon: 31.166, kind: 'city', minZoom: 7.5, priority: 84},
  {id: 'delta-kafrzayat', nameAr: 'كفر الزيات', nameEn: 'Kafr El-Zayat', governorateAr: 'الغربية', governorateEn: 'Gharbia', lat: 30.824, lon: 30.818, kind: 'town', minZoom: 8.8, priority: 77},
  {id: 'delta-desouk', nameAr: 'دسوق', nameEn: 'Desouk', governorateAr: 'كفر الشيخ', governorateEn: 'Kafr El-Sheikh', lat: 31.132, lon: 30.648, kind: 'town', minZoom: 8.8, priority: 77},
  {id: 'delta-baltim', nameAr: 'بلطيم', nameEn: 'Baltim', governorateAr: 'كفر الشيخ', governorateEn: 'Kafr El-Sheikh', lat: 31.553, lon: 31.093, kind: 'town', minZoom: 8.2, priority: 78},
  {id: 'delta-gamasa', nameAr: 'جمصة', nameEn: 'Gamasa', governorateAr: 'الدقهلية', governorateEn: 'Dakahlia', lat: 31.441, lon: 31.531, kind: 'town', minZoom: 8.5, priority: 77},
  {id: 'delta-talkha', nameAr: 'طلخا', nameEn: 'Talkha', governorateAr: 'الدقهلية', governorateEn: 'Dakahlia', lat: 31.054, lon: 31.375, kind: 'town', minZoom: 9.5, priority: 75},
  {id: 'delta-mitghamr', nameAr: 'ميت غمر', nameEn: 'Mit Ghamr', governorateAr: 'الدقهلية', governorateEn: 'Dakahlia', lat: 30.716, lon: 31.26, kind: 'town', minZoom: 9, priority: 76},
  {id: 'delta-raselbar', nameAr: 'رأس البر', nameEn: 'Ras El-Bar', governorateAr: 'دمياط', governorateEn: 'Damietta', lat: 31.512, lon: 31.832, kind: 'town', minZoom: 8.8, priority: 78},
  {id: 'delta-newdamietta', nameAr: 'دمياط الجديدة', nameEn: 'New Damietta', governorateAr: 'دمياط', governorateEn: 'Damietta', lat: 31.442, lon: 31.673, kind: 'town', minZoom: 8.8, priority: 77},
  {id: 'delta-sadat', nameAr: 'مدينة السادات', nameEn: 'Sadat City', governorateAr: 'المنوفية', governorateEn: 'Monufia', lat: 30.365, lon: 30.525, kind: 'town', minZoom: 7.5, priority: 82},
  {id: 'delta-menouf', nameAr: 'منوف', nameEn: 'Menouf', governorateAr: 'المنوفية', governorateEn: 'Monufia', lat: 30.466, lon: 30.931, kind: 'town', minZoom: 9, priority: 75},
  {id: 'delta-10ramadan', nameAr: 'العاشر من رمضان', nameEn: '10th of Ramadan', governorateAr: 'الشرقية', governorateEn: 'Sharqia', lat: 30.295, lon: 31.741, kind: 'town', minZoom: 7.5, priority: 82},
  {id: 'delta-bilbeis', nameAr: 'بلبيس', nameEn: 'Bilbeis', governorateAr: 'الشرقية', governorateEn: 'Sharqia', lat: 30.42, lon: 31.563, kind: 'town', minZoom: 9, priority: 75},

  // Greater Cairo & Giza Districts & Hubs (25+ Addresses)
  {id: 'cai-downtown', nameAr: 'وسط البلد (ميدان التحرير)', nameEn: 'Downtown Cairo', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 30.044, lon: 31.236, kind: 'district', minZoom: 9.5, priority: 88},
  {id: 'cai-zamalek', nameAr: 'الزمالك', nameEn: 'Zamalek', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 30.061, lon: 31.219, kind: 'district', minZoom: 10.5, priority: 82},
  {id: 'cai-nasrcity', nameAr: 'مدينة نصر', nameEn: 'Nasr City', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 30.056, lon: 31.33, kind: 'district', minZoom: 8.8, priority: 86},
  {id: 'cai-heliopolis', nameAr: 'مصر الجديدة', nameEn: 'Heliopolis', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 30.091, lon: 31.322, kind: 'district', minZoom: 9, priority: 85},
  {id: 'cai-airport', nameAr: 'مطار القاهرة الدولي', nameEn: 'Cairo Int. Airport', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 30.112, lon: 31.401, kind: 'airport', minZoom: 8.2, priority: 86},
  {id: 'cai-newcairo', nameAr: 'القاهرة الجديدة (التجمع الخامس)', nameEn: 'New Cairo (5th Settlement)', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 30.008, lon: 31.438, kind: 'district', minZoom: 8.2, priority: 86},
  {id: 'cai-rehab', nameAr: 'الرحاب ومدينتي', nameEn: 'El-Rehab & Madinaty', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 30.06, lon: 31.495, kind: 'suburb', minZoom: 9.5, priority: 79},
  {id: 'cai-newcap', nameAr: 'العاصمة الإدارية الجديدة', nameEn: 'New Administrative Capital', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 30.015, lon: 31.74, kind: 'city', minZoom: 7.4, priority: 85},
  {id: 'cai-shorouk', nameAr: 'الشروق وبدر', nameEn: 'El-Shorouk & Badr', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 30.141, lon: 31.631, kind: 'town', minZoom: 8.8, priority: 79},
  {id: 'cai-obour', nameAr: 'مدينة العبور', nameEn: 'Obour City', governorateAr: 'القليوبية', governorateEn: 'Qalyubia', lat: 30.228, lon: 31.482, kind: 'town', minZoom: 8.8, priority: 80},
  {id: 'cai-maadi', nameAr: 'المعادي', nameEn: 'Maadi', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 29.96, lon: 31.258, kind: 'district', minZoom: 9, priority: 84},
  {id: 'cai-helwan', nameAr: 'حلوان والتبين', nameEn: 'Helwan', governorateAr: 'القاهرة', governorateEn: 'Cairo', lat: 29.842, lon: 31.334, kind: 'district', minZoom: 8.8, priority: 80},
  {id: 'cai-shubra', nameAr: 'شبرا وشبرا الخيمة', nameEn: 'Shubra El-Kheima', governorateAr: 'القليوبية', governorateEn: 'Qalyubia', lat: 30.128, lon: 31.242, kind: 'district', minZoom: 8.8, priority: 82},
  {id: 'giz-mohandessin', nameAr: 'المهندسين والدقي', nameEn: 'Mohandessin & Dokki', governorateAr: 'الجيزة', governorateEn: 'Giza', lat: 30.056, lon: 31.201, kind: 'district', minZoom: 9.8, priority: 83},
  {id: 'giz-haram', nameAr: 'الهرم وفيصل', nameEn: 'Haram & Faisal', governorateAr: 'الجيزة', governorateEn: 'Giza', lat: 29.992, lon: 31.158, kind: 'district', minZoom: 9.2, priority: 82},
  {id: 'giz-october', nameAr: 'مدينة 6 أكتوبر', nameEn: '6th of October City', governorateAr: 'الجيزة', governorateEn: 'Giza', lat: 29.965, lon: 30.94, kind: 'town', minZoom: 7.2, priority: 85},
  {id: 'giz-zayed', nameAr: 'الشيخ زايد', nameEn: 'Sheikh Zayed City', governorateAr: 'الجيزة', governorateEn: 'Giza', lat: 30.042, lon: 30.975, kind: 'town', minZoom: 8.2, priority: 83},
  {id: 'giz-smart', nameAr: 'القرية الذكية وبوابات الصحراوي', nameEn: 'Smart Village', governorateAr: 'الجيزة', governorateEn: 'Giza', lat: 30.072, lon: 31.018, kind: 'hub', minZoom: 9.2, priority: 81},

  // Canal, Sinai, Upper Egypt & Red Sea Cities
  {id: 'can-fayed', nameAr: 'فايد', nameEn: 'Fayed', governorateAr: 'الإسماعيلية', governorateEn: 'Ismailia', lat: 30.326, lon: 32.301, kind: 'town', minZoom: 8.8, priority: 75},
  {id: 'can-sokhna', nameAr: 'العين السخنة', nameEn: 'Ain Sokhna', governorateAr: 'السويس', governorateEn: 'Suez', lat: 29.596, lon: 32.34, kind: 'town', minZoom: 7.2, priority: 81},
  {id: 'sin-arish', nameAr: 'العريش', nameEn: 'El-Arish', governorateAr: 'شمال سيناء', governorateEn: 'North Sinai', lat: 31.132, lon: 33.803, kind: 'city', minZoom: 6.5, priority: 82},
  {id: 'sin-sharm', nameAr: 'شرم الشيخ', nameEn: 'Sharm El-Sheikh', governorateAr: 'جنوب سيناء', governorateEn: 'South Sinai', lat: 27.915, lon: 34.33, kind: 'city', minZoom: 6, priority: 86},
  {id: 'sin-dahab', nameAr: 'دهب', nameEn: 'Dahab', governorateAr: 'جنوب سيناء', governorateEn: 'South Sinai', lat: 28.509, lon: 34.513, kind: 'town', minZoom: 7.2, priority: 78},
  {id: 'sin-taba', nameAr: 'طابا ونويبع', nameEn: 'Taba & Nuweiba', governorateAr: 'جنوب سيناء', governorateEn: 'South Sinai', lat: 29.492, lon: 34.896, kind: 'town', minZoom: 7.2, priority: 76},
  {id: 'upp-fayoum', nameAr: 'الفيوم', nameEn: 'Fayoum', governorateAr: 'الفيوم', governorateEn: 'Fayoum', lat: 29.308, lon: 30.843, kind: 'city', minZoom: 6.5, priority: 83},
  {id: 'upp-benisuef', nameAr: 'بني سويف', nameEn: 'Beni Suef', governorateAr: 'بني سويف', governorateEn: 'Beni Suef', lat: 29.066, lon: 31.099, kind: 'city', minZoom: 6.5, priority: 82},
  {id: 'upp-minya', nameAr: 'المنيا', nameEn: 'Minya', governorateAr: 'المنيا', governorateEn: 'Minya', lat: 28.109, lon: 30.75, kind: 'city', minZoom: 6, priority: 83},
  {id: 'upp-assiut', nameAr: 'أسيوط', nameEn: 'Assiut', governorateAr: 'أسيوط', governorateEn: 'Assiut', lat: 27.181, lon: 31.184, kind: 'city', minZoom: 5.8, priority: 85},
  {id: 'upp-sohag', nameAr: 'سوهاج', nameEn: 'Sohag', governorateAr: 'سوهاج', governorateEn: 'Sohag', lat: 26.557, lon: 31.695, kind: 'city', minZoom: 6, priority: 82},
  {id: 'upp-qena', nameAr: 'قنا', nameEn: 'Qena', governorateAr: 'قنا', governorateEn: 'Qena', lat: 26.155, lon: 32.716, kind: 'city', minZoom: 6, priority: 81},
  {id: 'upp-luxor', nameAr: 'الأقصر', nameEn: 'Luxor', governorateAr: 'الأقصر', governorateEn: 'Luxor', lat: 25.687, lon: 32.639, kind: 'city', minZoom: 5.5, priority: 87},
  {id: 'upp-aswan', nameAr: 'أسوان', nameEn: 'Aswan', governorateAr: 'أسوان', governorateEn: 'Aswan', lat: 24.088, lon: 32.899, kind: 'city', minZoom: 5.5, priority: 86},
  {id: 'red-hurghada', nameAr: 'الغردقة', nameEn: 'Hurghada', governorateAr: 'البحر الأحمر', governorateEn: 'Red Sea', lat: 27.257, lon: 33.812, kind: 'city', minZoom: 6, priority: 86},
  {id: 'red-safaga', nameAr: 'سفاجا', nameEn: 'Safaga', governorateAr: 'البحر الأحمر', governorateEn: 'Red Sea', lat: 26.749, lon: 33.936, kind: 'town', minZoom: 7, priority: 78},
  {id: 'red-marsaalam', nameAr: 'مرسى علم', nameEn: 'Marsa Alam', governorateAr: 'البحر الأحمر', governorateEn: 'Red Sea', lat: 25.068, lon: 34.89, kind: 'town', minZoom: 6.8, priority: 79},
];

const NON_PLACE_KINDS = new Set<OfflineLabelKind>(['sea', 'lake', 'region']);

function toRad(d: number): number {
  return (d * Math.PI) / 180;
}

function quickHaversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Offline reverse-geocoder across all Egyptian cities, Alexandria neighborhoods,
 * North Coast hubs/gates, Delta towns, and Cairo districts.
 */
export function resolveNearestOfflineDistrict(
  lat: number,
  lon: number,
  maxDistanceMeters: number = 35_000,
): {label: OfflineMapLabel; distanceMeters: number} | null {
  let best: OfflineMapLabel | null = null;
  let bestDist = Infinity;
  for (const item of OFFLINE_MAP_LABELS) {
    if (NON_PLACE_KINDS.has(item.kind)) continue;
    const d = quickHaversineMeters(lat, lon, item.lat, item.lon);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  if (!best || bestDist > maxDistanceMeters) return null;
  return {label: best, distanceMeters: Math.round(bestDist)};
}
