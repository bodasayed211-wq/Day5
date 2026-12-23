export type NorthCoastSectorId =
  | 'ALEX_PRE_KRIR'
  | 'KRIR'
  | 'HAMMAM_WEST'
  | 'HAMMAM_AREA'
  | 'MARINA_ALAMEIN'
  | 'SIDI_ABD_EL_RAHMAN'
  | 'DABAA';

export type CoastSide = 'BAHARI' | 'QIBLI';

export interface NorthCoastSectorMeta {
  id: NorthCoastSectorId;
  nameAr: string;
  nameEn: string;
  kmRange: string;
  color: string;
  expectedCount: number;
}

export const NORTH_COAST_SECTORS: NorthCoastSectorMeta[] = [
  {
    id: 'ALEX_PRE_KRIR',
    nameAr: 'الإسكندرية والعجمي والعامرية (قبل الكارته)',
    nameEn: 'Alex, Agami & Amriya (Pre-Gate)',
    kmRange: 'كم 0 – 20',
    color: '#0284C7',
    expectedCount: 7,
  },
  {
    id: 'KRIR',
    nameAr: 'منطقة كرير وأبو تلات',
    nameEn: 'Krir & Abu Talat',
    kmRange: 'كم 21 – 48',
    color: '#1F6FB2',
    expectedCount: 21,
  },
  {
    id: 'HAMMAM_WEST',
    nameAr: 'الحمام وغرب البرانيات',
    nameEn: 'El-Hammam West',
    kmRange: 'كم 51 – 79',
    color: '#4D7A1C',
    expectedCount: 13,
  },
  {
    id: 'HAMMAM_AREA',
    nameAr: 'منطقة الحمام',
    nameEn: 'El-Hammam Area',
    kmRange: 'كم 82 – 102',
    color: '#B5651D',
    expectedCount: 20,
  },
  {
    id: 'MARINA_ALAMEIN',
    nameAr: 'مارينا والعلمين',
    nameEn: 'Marina & Alamein',
    kmRange: 'كم 103 – 119',
    color: '#6A4FC0',
    expectedCount: 12,
  },
  {
    id: 'SIDI_ABD_EL_RAHMAN',
    nameAr: 'سيدي عبد الرحمن',
    nameEn: 'Sidi Abd El-Rahman',
    kmRange: 'كم 124 – 154',
    color: '#0F7A6A',
    expectedCount: 18,
  },
  {
    id: 'DABAA',
    nameAr: 'منطقة الضبعة ورأس الحكمة',
    nameEn: 'El-Dabaa & Ras El-Hekma',
    kmRange: 'كم 155 – 212',
    color: '#B02A3A',
    expectedCount: 29,
  },
];

export const SECTOR_COLOR_BY_ID: Record<NorthCoastSectorId, string> = NORTH_COAST_SECTORS.reduce(
  (acc, s) => {
    acc[s.id] = s.color;
    return acc;
  },
  {} as Record<NorthCoastSectorId, string>,
);

export const SECTOR_BY_ID: Record<NorthCoastSectorId, NorthCoastSectorMeta> = NORTH_COAST_SECTORS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<NorthCoastSectorId, NorthCoastSectorMeta>,
);

export interface CoastWaypoint {
  km: number;
  lat: number;
  lon: number;
  tiltDeg: number;
}

/**
 * 37 exact coastline reference waypoints from KM 12 (El-Bitash) to KM 212 (Fouka).
 */
export const COAST_WAYPOINTS: CoastWaypoint[] = [
  {km: 12.0, lat: 31.1232, lon: 29.7874, tiltDeg: 30},
  {km: 21.0, lat: 31.0780, lon: 29.7348, tiltDeg: 32},
  {km: 22.0, lat: 31.0636, lon: 29.6968, tiltDeg: 30},
  {km: 26.0, lat: 31.0370, lon: 29.6570, tiltDeg: 30},
  {km: 29.0, lat: 31.0115, lon: 29.6104, tiltDeg: 29},
  {km: 40.0, lat: 30.9850, lon: 29.5665, tiltDeg: 28},
  {km: 48.0, lat: 30.9675, lon: 29.5390, tiltDeg: 27},
  {km: 58.0, lat: 30.9614, lon: 29.5317, tiltDeg: 26},
  {km: 62.0, lat: 30.9522, lon: 29.5153, tiltDeg: 25},
  {km: 71.0, lat: 30.9361, lon: 29.4814, tiltDeg: 24},
  {km: 75.0, lat: 30.9258, lon: 29.4581, tiltDeg: 24},
  {km: 76.0, lat: 30.9142, lon: 29.4369, tiltDeg: 24},
  {km: 82.0, lat: 30.9045, lon: 29.4155, tiltDeg: 22},
  {km: 94.0, lat: 30.8931, lon: 29.3897, tiltDeg: 20},
  {km: 98.0, lat: 30.8892, lon: 29.3803, tiltDeg: 19},
  {km: 102.0, lat: 30.8825, lon: 29.3655, tiltDeg: 16},
  {km: 103.5, lat: 30.8219, lon: 29.1556, tiltDeg: 2},
  {km: 106.0, lat: 30.8295, lon: 28.9880, tiltDeg: -10},
  {km: 110.0, lat: 30.8400, lon: 28.9247, tiltDeg: -14},
  {km: 115.0, lat: 30.8650, lon: 28.8553, tiltDeg: -18},
  {km: 120.0, lat: 30.9520, lon: 28.7880, tiltDeg: -28},
  {km: 124.0, lat: 30.9580, lon: 28.7745, tiltDeg: -26},
  {km: 129.0, lat: 30.9718, lon: 28.7451, tiltDeg: -24},
  {km: 136.0, lat: 31.0010, lon: 28.6880, tiltDeg: -22},
  {km: 140.0, lat: 31.0165, lon: 28.6020, tiltDeg: -20},
  {km: 143.0, lat: 31.0286, lon: 28.5919, tiltDeg: -18},
  {km: 150.0, lat: 31.0370, lon: 28.5436, tiltDeg: -15},
  {km: 157.0, lat: 31.0482, lon: 28.4958, tiltDeg: -14},
  {km: 166.0, lat: 31.0640, lon: 28.4150, tiltDeg: -10},
  {km: 170.0, lat: 31.0686, lon: 28.3528, tiltDeg: 6},
  {km: 173.0, lat: 31.0615, lon: 28.3270, tiltDeg: 8},
  {km: 178.0, lat: 31.0665, lon: 28.2700, tiltDeg: -4},
  {km: 180.0, lat: 31.0680, lon: 28.2350, tiltDeg: -8},
  {km: 185.0, lat: 31.0760, lon: 28.1850, tiltDeg: -12},
  {km: 190.0, lat: 31.0678, lon: 28.1241, tiltDeg: -6},
  {km: 200.0, lat: 31.0824, lon: 28.0276, tiltDeg: -10},
  {km: 212.0, lat: 31.0756, lon: 27.9167, tiltDeg: -8},
];

export interface NorthCoastPlace {
  id: string;
  nameAr: string;
  nameEn: string;
  sectorId: NorthCoastSectorId;
  kmLabel: string;
  km: number;
  coastSide: CoastSide;
  /** Alias matching older call sites */
  side: CoastSide;
  isMajorHub: boolean;
  lat: number;
  lon: number;
  halfW: number;
  halfD: number;
  coastTiltDeg: number;
  /** 10-point rotated polygon [lat, lon][] */
  polygon: Array<[number, number]>;
}

export interface CoastLandmark {
  id: string;
  nameAr: string;
  nameEn: string;
  lat: number;
  lng: number;
  kmMark: string;
  category: 'nuclear' | 'city' | 'bay' | 'cape' | 'highway';
}

export interface MapViewportBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export const NORTH_COAST_CORRIDOR_NAME = {
  ar: 'خط الساحل الشمالي المرجعي (كم 12 البيطاش ← كم 212 فوكة)',
  en: 'North Coast Reference Coastline (KM 12 El-Bitash → KM 212 Fouka)',
};

const LOCAL_POLYGON_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-0.88, 1.0],
  [0.0, 1.06],
  [0.88, 1.0],
  [1.06, 0.45],
  [1.06, -0.45],
  [0.88, -1.0],
  [0.0, -1.06],
  [-0.88, -1.0],
  [-1.06, -0.45],
  [-1.06, 0.45],
];

/**
 * Interpolates coastline reference position & tilt angle by kilometer marker.
 */
export function interpolateCoastAtKm(km: number): {lat: number; lon: number; tiltDeg: number} {
  if (km <= COAST_WAYPOINTS[0].km) {
    return {
      lat: COAST_WAYPOINTS[0].lat,
      lon: COAST_WAYPOINTS[0].lon,
      tiltDeg: COAST_WAYPOINTS[0].tiltDeg,
    };
  }
  const last = COAST_WAYPOINTS[COAST_WAYPOINTS.length - 1];
  if (km >= last.km) {
    return {lat: last.lat, lon: last.lon, tiltDeg: last.tiltDeg};
  }
  for (let i = 1; i < COAST_WAYPOINTS.length; i++) {
    const prev = COAST_WAYPOINTS[i - 1];
    const curr = COAST_WAYPOINTS[i];
    if (km <= curr.km) {
      const t = (km - prev.km) / Math.max(0.0001, curr.km - prev.km);
      return {
        lat: prev.lat + (curr.lat - prev.lat) * t,
        lon: prev.lon + (curr.lon - prev.lon) * t,
        tiltDeg: prev.tiltDeg + (curr.tiltDeg - prev.tiltDeg) * t,
      };
    }
  }
  return {lat: last.lat, lon: last.lon, tiltDeg: last.tiltDeg};
}

/**
 * Generates the exact 10-point rotated polygon footprint for a North Coast place.
 */
export function buildPlacePolygon(
  lat: number,
  lon: number,
  halfW: number,
  halfD: number,
  coastTiltDeg: number,
): Array<[number, number]> {
  const latPerM = 1 / 110870;
  const lonPerM = 1 / (111320 * Math.max(0.4, Math.cos((lat * Math.PI) / 180)));
  const rad = (coastTiltDeg * Math.PI) / 180;
  return LOCAL_POLYGON_OFFSETS.map(([ux, uy]) => {
    const mx = ux * halfW;
    const my = uy * halfD;
    const rotEast = mx * Math.cos(rad) - my * Math.sin(rad);
    const rotNorth = mx * Math.sin(rad) + my * Math.cos(rad);
    return [lat + rotNorth * latPerM, lon + rotEast * lonPerM];
  });
}

type RawPlaceEntry = [
  id: string,
  nameAr: string,
  sectorId: NorthCoastSectorId,
  kmLabel: string,
  km: number,
  coastSide: CoastSide,
  isMajorHub: boolean,
  latOverride: number | null,
  lonOverride: number | null,
  halfW?: number,
  halfD?: number,
];

/**
 * Complete 120-place North Coast catalog across all 7 sectors (KM 0 – 212).
 */
const RAW_PLACES: RawPlaceEntry[] = [
  // أ) قطاع ALEX_PRE_KRIR — الإسكندرية والعجمي والعامرية قبل الكارته (7 أماكن)
  ['nc_101', 'المكس', 'ALEX_PRE_KRIR', 'كم ٥', 5.0, 'BAHARI', true, 31.1638, 29.8632, 560, 340],
  ['nc_102', 'الدخيلة', 'ALEX_PRE_KRIR', 'كم ٨', 8.0, 'BAHARI', true, 31.1328, 29.8182, 560, 340],
  ['nc_103', 'البيطاش', 'ALEX_PRE_KRIR', 'كم ١٢', 12.0, 'BAHARI', true, 31.1232, 29.7874, 560, 340],
  ['nc_104', 'الهانوفيل', 'ALEX_PRE_KRIR', 'كم ١٤', 14.0, 'BAHARI', true, 31.1050, 29.7580, 560, 340],
  ['nc_105', 'أبو يوسف', 'ALEX_PRE_KRIR', 'كم ١٦', 16.0, 'BAHARI', false, 31.0930, 29.7475, 300, 220],
  ['nc_106', 'كارته الإسكندرية (بوابة الرسوم)', 'ALEX_PRE_KRIR', 'الكارته', 18.0, 'QIBLI', true, 31.0547, 29.8019, 560, 340],
  ['nc_107', 'كينج مريوط', 'ALEX_PRE_KRIR', 'كينج مريوط', 19.0, 'QIBLI', true, 31.0450, 29.7680, 560, 340],

  // ب) قطاع KRIR — منطقة كرير وأبو تلات (21 مكان)
  ['nc_1', 'مساكن الكيلو 21', 'KRIR', 'كم 21', 21.0, 'QIBLI', true, 31.0780, 29.7348, 560, 340],
  ['nc_2', 'أبو تلات', 'KRIR', 'كم 21', 21.0, 'BAHARI', true, 31.0636, 29.6968, 560, 340],
  ['nc_3', 'الصفا', 'KRIR', 'كم 21', 21.0, 'QIBLI', false, 31.0610, 29.7010, 300, 220],
  ['nc_4', 'الشروق', 'KRIR', 'كم 21', 21.0, 'QIBLI', false, 31.0575, 29.6920, 300, 220],
  ['nc_5', 'Alex West', 'KRIR', 'موازي لكم 21–23', 22.0, 'QIBLI', true, 31.0558, 29.7197, 560, 340],
  ['nc_6', 'العروبة – عند كارفور', 'KRIR', 'موازي لكم 23', 23.0, 'QIBLI', true, 31.0495, 29.7115, 560, 340],
  ['nc_108', 'كارفور مول العروبة (محور برج العرب)', 'KRIR', 'برج العرب', 24.0, 'QIBLI', true, 31.0063, 29.6377, 560, 340],
  ['nc_7', 'لؤلؤة كرير', 'KRIR', 'كم 23', 23.0, 'BAHARI', false, 31.0510, 29.6790, 300, 220],
  ['nc_8', 'كرير لاجون', 'KRIR', 'كم 25', 25.0, 'BAHARI', false, 31.0440, 29.6680, 300, 220],
  ['nc_9', 'كرير جاردنز', 'KRIR', 'كم 26', 26.0, 'BAHARI', false, 31.0370, 29.6570, 300, 220],
  ['nc_10', 'مساكن 26', 'KRIR', 'كم 26', 26.0, 'QIBLI', false, 31.0335, 29.6550, 300, 220],
  ['nc_11', 'سيدرا', 'KRIR', 'كم 29', 29.0, 'BAHARI', true, 31.0115, 29.6104, 560, 340],
  ['nc_12', 'أمون', 'KRIR', 'كم 32', 32.0, 'BAHARI', false, 31.0175, 29.6290, 300, 220],
  ['nc_13', 'فخر البحار', 'KRIR', 'كم 34', 34.0, 'BAHARI', false, 31.0243, 29.6390, 300, 220],
  ['nc_14', 'سيدرا امتداد', 'KRIR', 'كم 35', 35.0, 'BAHARI', false, 31.0065, 29.6020, 300, 220],
  ['nc_15', 'داليا', 'KRIR', 'كم 36', 36.0, 'BAHARI', false, 31.0005, 29.5920, 300, 220],
  ['nc_16', 'مايوركا', 'KRIR', 'كم 38', 38.0, 'BAHARI', false, 30.9920, 29.5780, 300, 220],
  ['nc_17', 'مصر للتعمير', 'KRIR', 'كم 40', 40.0, 'BAHARI', true, 30.9850, 29.5665, 560, 340],
  ['nc_18', 'الفيروز', 'KRIR', 'كم 42', 42.0, 'BAHARI', false, 30.9790, 29.5565, 300, 220],
  ['nc_19', 'الأطباء', 'KRIR', 'كم 45', 45.0, 'BAHARI', false, 30.9730, 29.5470, 300, 220],
  ['nc_20', 'السراب', 'KRIR', 'كم 48', 48.0, 'BAHARI', false, 30.9675, 29.5390, 300, 220],

  // ج) قطاع HAMMAM_WEST — الحمام وغرب البرانيات (13 مكان)
  ['nc_21', 'اللوتس للمحامين', 'HAMMAM_WEST', 'كم 51', 51.0, 'BAHARI', false, 30.9655, 29.5360, 300, 220],
  ['nc_22', 'جامعة القاهرة 2', 'HAMMAM_WEST', 'كم 53', 53.0, 'BAHARI', false, 30.9635, 29.5338, 300, 220],
  ['nc_23', 'الدبلوماسيين 1', 'HAMMAM_WEST', 'كم 56', 56.0, 'BAHARI', false, 30.9625, 29.5326, 300, 220],
  ['nc_24', 'رمسيس', 'HAMMAM_WEST', 'كم 58', 58.0, 'BAHARI', false, 30.9614, 29.5317, 300, 220],
  ['nc_25', 'كازابلانكا', 'HAMMAM_WEST', 'كم 60', 60.0, 'BAHARI', true, 30.9568, 29.5235, 560, 340],
  ['nc_26', 'جولدن بيتش', 'HAMMAM_WEST', 'كم 62', 62.0, 'BAHARI', false, 30.9522, 29.5153, 300, 220],
  ['nc_27', 'فينوس', 'HAMMAM_WEST', 'كم 65', 65.0, 'BAHARI', false, 30.9455, 29.5010, 300, 220],
  ['nc_28', 'هليو بيتش', 'HAMMAM_WEST', 'كم 67', 67.0, 'BAHARI', false, 30.9405, 29.4905, 300, 220],
  ['nc_29', 'مراقيا', 'HAMMAM_WEST', 'كم 71', 71.0, 'BAHARI', true, 30.9361, 29.4814, 560, 340],
  ['nc_30', 'ديبلو الدبلوماسيين 2', 'HAMMAM_WEST', 'كم 73', 73.0, 'BAHARI', false, 30.9310, 29.4695, 300, 220],
  ['nc_31', 'زمردة', 'HAMMAM_WEST', 'كم 75', 75.0, 'BAHARI', false, 30.9258, 29.4581, 300, 220],
  ['nc_32', 'غرناطة', 'HAMMAM_WEST', 'كم 76', 76.0, 'BAHARI', false, 30.9142, 29.4369, 300, 220],
  ['nc_33', 'روزانا ريزورت', 'HAMMAM_WEST', 'كم 79', 79.0, 'BAHARI', false, 30.9085, 29.4245, 300, 220],

  // د) قطاع HAMMAM_AREA — منطقة الحمام (20 مكان)
  ['nc_35', 'فالنسيا', 'HAMMAM_AREA', 'كم 82', 82.0, 'BAHARI', false, 30.9045, 29.4155, 300, 220],
  ['nc_36', 'الحمام البلد', 'HAMMAM_AREA', 'كم 83–84', 83.0, 'QIBLI', true, 30.8419, 29.3940, 950, 520],
  ['nc_37', 'مدينة الحمام', 'HAMMAM_AREA', 'كم 83–84', 83.5, 'QIBLI', true, 30.8465, 29.3720, 850, 480],
  ['nc_38', 'ديانا بيتش', 'HAMMAM_AREA', 'كم 84', 84.0, 'BAHARI', false, 30.9022, 29.4105, 300, 220],
  ['nc_39', 'دعاء السماء', 'HAMMAM_AREA', 'كم 84–88', 86.0, 'BAHARI', true, 30.8868, 29.3750, 560, 340],
  ['nc_40', 'سيلا', 'HAMMAM_AREA', 'كم 85', 85.0, 'BAHARI', false, 30.9000, 29.4055, 300, 220],
  ['nc_41', 'لاجولي بلاج', 'HAMMAM_AREA', 'كم 87', 87.0, 'BAHARI', false, 30.8980, 29.4010, 300, 220],
  ['nc_42', 'هايدي', 'HAMMAM_AREA', 'كم 90', 90.0, 'BAHARI', true, 30.8962, 29.3970, 560, 340],
  ['nc_43', 'الريفيرا', 'HAMMAM_AREA', 'كم 92', 92.0, 'BAHARI', false, 30.8946, 29.3932, 300, 220],
  ['nc_44', 'تيباروز', 'HAMMAM_AREA', 'كم 94', 94.0, 'BAHARI', false, 30.8931, 29.3897, 300, 220],
  ['nc_45', 'سلسبيل', 'HAMMAM_AREA', 'كم 95', 95.0, 'BAHARI', false, 30.8910, 29.3848, 300, 220],
  ['nc_46', 'المروة', 'HAMMAM_AREA', 'كم 98', 98.0, 'BAHARI', false, 30.8892, 29.3803, 300, 220],
  ['nc_47', 'تاهيتي', 'HAMMAM_AREA', 'كم 101', 101.0, 'BAHARI', false, 30.8848, 29.3705, 300, 220],
  ['nc_48', 'التجاريين', 'HAMMAM_AREA', 'كم 102', 102.0, 'BAHARI', false, 30.8825, 29.3655, 300, 220],
  ['nc_109', 'الرواد', 'HAMMAM_AREA', 'كم ٦٨ (قديم)', 102.5, 'BAHARI', true, 30.8650, 29.3180, 560, 340],
  ['nc_110', 'مينا 4', 'HAMMAM_AREA', 'كم ٧٢ (قديم)', 102.8, 'BAHARI', false, 30.8520, 29.2760, 300, 220],
  ['nc_111', 'مينا 3', 'HAMMAM_AREA', 'كم ٧٨ (قديم)', 103.1, 'BAHARI', false, 30.8365, 29.2180, 300, 220],
  ['nc_112', 'مينا 1 و 2', 'HAMMAM_AREA', 'كم ٨٤–٨٥ (قديم)', 103.5, 'BAHARI', true, 30.8219, 29.1556, 560, 340],
  ['nc_113', 'مارينا صن شاين', 'HAMMAM_AREA', 'كم ٨٥ (قديم)', 103.7, 'BAHARI', false, 30.8220, 29.1438, 300, 220],
  ['nc_114', 'اللوتس (قبل مارينا)', 'HAMMAM_AREA', 'كم ٩١ (قديم)', 104.0, 'BAHARI', true, 30.8205, 29.0850, 560, 340],

  // هـ) قطاع MARINA_ALAMEIN — مارينا والعلمين (12 مكان)
  ['nc_49', 'مارينا – البوابات من 1 إلى 7', 'MARINA_ALAMEIN', 'كم 94 إلى 111', 106.0, 'BAHARI', true, 30.8295, 28.9880, 4200, 900],
  ['nc_50', 'العلمين القديمة', 'MARINA_ALAMEIN', 'كم 106', 106.0, 'QIBLI', false, 30.8240, 28.9560, 300, 220],
  ['nc_51', 'متحف العلمين العسكري', 'MARINA_ALAMEIN', 'كم 106', 106.0, 'QIBLI', false, 30.8339, 28.9493, 300, 220],
  ['nc_52', 'مقابر العلمين – الحرب العالمية الثانية', 'MARINA_ALAMEIN', 'كم 106–107', 106.5, 'QIBLI', false, 30.8382, 28.9471, 300, 220],
  ['nc_53', 'أبراج العلمين الجديدة', 'MARINA_ALAMEIN', 'كم 107–108', 115.0, 'BAHARI', true, 30.8650, 28.8553, 1100, 520],
  ['nc_54', 'داون تاون العلمين', 'MARINA_ALAMEIN', 'كم 108', 114.0, 'QIBLI', true, 30.8572, 28.8625, 560, 340],
  ['nc_55', 'لاجون العلمين الجديدة', 'MARINA_ALAMEIN', 'كم 108', 116.5, 'BAHARI', false, 30.8790, 28.8390, 300, 220],
  ['nc_56', 'الحي اللاتيني', 'MARINA_ALAMEIN', 'كم 108–109', 111.5, 'QIBLI', false, 30.8586, 28.8997, 300, 220],
  ['nc_57', 'بورتو جولف مارينا', 'MARINA_ALAMEIN', 'كم 110', 110.0, 'QIBLI', true, 30.8400, 28.9247, 560, 340],
  ['nc_58', 'سكن مصر', 'MARINA_ALAMEIN', 'كم 110–115', 112.0, 'QIBLI', false, 30.8485, 28.8940, 300, 220],
  ['nc_59', 'الإسكان الاجتماعي', 'MARINA_ALAMEIN', 'كم 110–115', 112.5, 'QIBLI', false, 30.8505, 28.8850, 300, 220],
  ['nc_60', 'سكن لكل المصريين', 'MARINA_ALAMEIN', 'كم 110–115', 113.0, 'QIBLI', false, 30.8525, 28.8760, 300, 220],

  // و) قطاع SIDI_ABD_EL_RAHMAN — سيدي عبد الرحمن (18 مكان)
  ['nc_61', 'بو آيلاند', 'SIDI_ABD_EL_RAHMAN', 'كم 120', 120.0, 'BAHARI', true, 30.9520, 28.7880, 560, 340],
  ['nc_62', 'بو ساندس', 'SIDI_ABD_EL_RAHMAN', 'كم 120', 120.0, 'QIBLI', false, 30.9470, 28.7850, 300, 220],
  ['nc_63', 'هاسيندا باي', 'SIDI_ABD_EL_RAHMAN', 'كم 124', 124.0, 'BAHARI', true, 30.9580, 28.7745, 560, 340],
  ['nc_64', 'سيدي عبد الرحمن البلد', 'SIDI_ABD_EL_RAHMAN', 'كم 124–125', 124.5, 'QIBLI', false, 30.9637, 28.7291, 300, 220],
  ['nc_65', 'لازوردي باي', 'SIDI_ABD_EL_RAHMAN', 'كم 125', 125.0, 'BAHARI', false, 30.9555, 28.7805, 300, 220],
  ['nc_66', 'ستيلا سيدي عبد الرحمن', 'SIDI_ABD_EL_RAHMAN', 'كم 126', 126.0, 'BAHARI', false, 30.9615, 28.7685, 300, 220],
  ['nc_67', 'مراسي', 'SIDI_ABD_EL_RAHMAN', 'كم 129', 129.0, 'BAHARI', true, 30.9718, 28.7451, 1650, 780],
  ['nc_68', 'ستيلا هايتس', 'SIDI_ABD_EL_RAHMAN', 'كم 133–134', 133.0, 'BAHARI', false, 30.9866, 28.7120, 300, 220],
  ['nc_69', 'بيانكي', 'SIDI_ABD_EL_RAHMAN', 'كم 134–135', 134.0, 'BAHARI', false, 30.9960, 28.7005, 300, 220],
  ['nc_70', 'هاسيندا وايت', 'SIDI_ABD_EL_RAHMAN', 'كم 135–137', 135.0, 'BAHARI', true, 31.0030, 28.6619, 560, 340],
  ['nc_71', 'أمواج', 'SIDI_ABD_EL_RAHMAN', 'كم 136', 136.0, 'BAHARI', false, 31.0010, 28.6880, 300, 220],
  ['nc_72', 'هاسيندا ريد', 'SIDI_ABD_EL_RAHMAN', 'كم 137', 137.0, 'BAHARI', false, 31.0015, 28.6580, 300, 220],
  ['nc_73', 'تلال العلمين', 'SIDI_ABD_EL_RAHMAN', 'كم 140–141', 140.0, 'BAHARI', true, 31.0165, 28.6020, 560, 340],
  ['nc_74', 'غزالة الوادي', 'SIDI_ABD_EL_RAHMAN', 'كم 142', 142.0, 'QIBLI', false, 31.0105, 28.5860, 300, 220],
  ['nc_75', 'زويا غزالة باي', 'SIDI_ABD_EL_RAHMAN', 'كم 142', 142.0, 'BAHARI', false, 31.0235, 28.5960, 300, 220],
  ['nc_76', 'خليج غزالة', 'SIDI_ABD_EL_RAHMAN', 'كم 142–143', 142.5, 'BAHARI', true, 31.0286, 28.5919, 560, 340],
  ['nc_77', 'بلاج (Plage)', 'SIDI_ABD_EL_RAHMAN', 'كم 143', 143.0, 'BAHARI', false, 31.0265, 28.5845, 300, 220],
  ['nc_78', 'شماسي', 'SIDI_ABD_EL_RAHMAN', 'كم 134', 134.5, 'BAHARI', true, 30.9935, 28.6970, 560, 340],

  // ز) قطاع DABAA — منطقة الضبعة ورأس الحكمة (29 مكان)
  ['nc_115', 'قرية غزال', 'DABAA', 'كم 150', 150.0, 'QIBLI', false, 31.0095, 28.5544, 750, 420],
  ['nc_80', 'دي باي (D-Bay)', 'DABAA', 'كم 165 (غزال)', 151.0, 'BAHARI', true, 31.0370, 28.5436, 620, 360],
  ['nc_79', 'نطاق محطة الضبعة النووية', 'DABAA', 'كم 155–160', 157.0, 'BAHARI', true, 31.0482, 28.4958, 1850, 780],
  ['nc_116', 'سواني سمالوس', 'DABAA', 'جنوب الضبعة', 158.0, 'QIBLI', false, 30.9545, 28.4953, 850, 450],
  ['nc_81', 'الضبعة البلد', 'DABAA', 'كم 165–167', 165.0, 'QIBLI', true, 31.0284, 28.4452, 1550, 900],
  ['nc_85', 'ساوث ميد (SouthMED)', 'DABAA', 'كم 165–167', 166.0, 'BAHARI', true, 31.0640, 28.4150, 1900, 920],
  ['nc_117', 'نجع جميمة', 'DABAA', 'كم 166–168', 166.5, 'QIBLI', false, 31.0460, 28.4050, 700, 380],
  ['nc_118', 'لافيستا باي (La Vista Bay)', 'DABAA', 'كم 169', 169.0, 'BAHARI', true, 31.0678, 28.3601, 520, 320],
  ['nc_82', 'سيزن (Seazen)', 'DABAA', 'كم 170–171', 170.5, 'BAHARI', true, 31.0686, 28.3528, 520, 320],
  ['nc_119', 'سواني جابر', 'DABAA', 'كم 171–172', 171.5, 'BAHARI', false, 31.0610, 28.3401, 620, 340],
  ['nc_83', 'واتر واي (The Waterway)', 'DABAA', 'كم 173', 173.0, 'BAHARI', false, 31.0615, 28.3270, 450, 280],
  ['nc_120', 'دوس (D.O.S.E)', 'DABAA', 'كم 174', 174.0, 'BAHARI', false, 31.0605, 28.3150, 420, 260],
  ['nc_121', 'نجع الحرابي', 'DABAA', 'كم 174–175', 174.5, 'QIBLI', false, 31.0500, 28.3145, 650, 360],
  ['nc_122', 'سيدي شبيب', 'DABAA', 'كم 176', 176.0, 'QIBLI', false, 31.0318, 28.2852, 800, 450],
  ['nc_123', 'ساحل سيدي شبيب', 'DABAA', 'كم 177', 177.0, 'BAHARI', false, 31.0645, 28.2780, 550, 300],
  ['nc_86', 'نهاية النطاق', 'DABAA', 'كم 178', 178.0, 'BAHARI', true, 31.0665, 28.2700, 480, 280],
  ['nc_84', 'لفلز ماونتن فيو (Lvls)', 'DABAA', 'كم 179', 179.0, 'BAHARI', true, 31.0660, 28.2620, 560, 320],
  ['nc_124', 'شاطئ الإمارات', 'DABAA', 'كم 179–180', 179.5, 'BAHARI', false, 31.0655, 28.2483, 460, 260],
  ['nc_125', 'سول (Soul إعمار)', 'DABAA', 'كم 180', 180.0, 'BAHARI', true, 31.0680, 28.2350, 620, 340],
  ['nc_126', 'قرية الياسمين', 'DABAA', 'كم 181', 181.0, 'BAHARI', false, 31.0700, 28.2256, 420, 260],
  ['nc_127', 'قطامية كوست / سولت', 'DABAA', 'كم 183–185', 184.0, 'BAHARI', true, 31.0760, 28.1850, 750, 380],
  ['nc_128', 'قرية جلال', 'DABAA', 'كم 185', 185.0, 'QIBLI', true, 31.0395, 28.1816, 900, 500],
  ['nc_129', 'الجفيرة (Jefaira)', 'DABAA', 'كم 188–192', 190.0, 'BAHARI', true, 31.0678, 28.1241, 1100, 520],
  ['nc_130', 'قرية الزيتون', 'DABAA', 'كم 196', 196.0, 'QIBLI', false, 31.0580, 28.0493, 800, 420],
  ['nc_131', 'ماونتن فيو رأس الحكمة', 'DABAA', 'كم 200', 200.0, 'BAHARI', true, 31.0824, 28.0276, 950, 480],
  ['nc_132', 'قيصر باي (Caesar Bay)', 'DABAA', 'كم 202', 202.0, 'BAHARI', false, 31.0839, 28.0167, 520, 300],
  ['nc_133', 'قرية المعلمين', 'DABAA', 'كم 203', 203.0, 'BAHARI', false, 31.0837, 28.0085, 480, 280],
  ['nc_134', 'زاوية العوامة', 'DABAA', 'كم 204', 204.0, 'QIBLI', false, 31.0621, 28.0097, 850, 460],
  ['nc_135', 'فوكة (مخرج طريق فوكة)', 'DABAA', 'كم 212', 212.0, 'QIBLI', true, 31.0756, 27.9167, 1100, 580],
];

export const NORTH_COAST_PLACES: NorthCoastPlace[] = RAW_PLACES.map(
  ([id, nameAr, sectorId, kmLabel, km, coastSide, isMajorHub, latOverride, lonOverride, customHalfW, customHalfD]) => {
    const wp = interpolateCoastAtKm(km);
    let lat = latOverride;
    let lon = lonOverride;

    // Fallback perpendicular offset from interpolated coast waypoint if override is absent
    if (lat === null || lon === null) {
      const offsetM = coastSide === 'BAHARI' ? 80 : -580;
      const rad = (wp.tiltDeg * Math.PI) / 180;
      const latPerM = 1 / 110870;
      const lonPerM = 1 / (111320 * Math.max(0.4, Math.cos((wp.lat * Math.PI) / 180)));
      const dEast = -offsetM * Math.sin(rad);
      const dNorth = offsetM * Math.cos(rad);
      lat = wp.lat + dNorth * latPerM;
      lon = wp.lon + dEast * lonPerM;
    }

    const halfW = customHalfW ?? (isMajorHub ? 560 : 300);
    const halfD = customHalfD ?? (isMajorHub ? 340 : 220);
    const polygon = buildPlacePolygon(lat, lon, halfW, halfD, wp.tiltDeg);

    return {
      id,
      nameAr,
      nameEn: nameAr,
      sectorId,
      kmLabel,
      km,
      coastSide,
      side: coastSide,
      isMajorHub,
      lat,
      lon,
      halfW,
      halfD,
      coastTiltDeg: wp.tiltDeg,
      polygon,
    };
  },
);

/**
 * Arabic query normalization matching the mobile catalog spec:
 * أ/إ/آ -> ا, ى -> ي, ة -> ه, Eastern Arabic digits ٠..٩ -> 0..9.
 */
export function normalizeArabicQuery(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/**
 * Exact catalog display format: `${nameAr} (${kmLabel} • بحري/قبلي)`.
 */
export function formatPlaceFullName(place: NorthCoastPlace, isAr: boolean = true): string {
  if (isAr) {
    return `${place.nameAr} (${place.kmLabel} • ${place.coastSide === 'BAHARI' ? 'بحري' : 'قبلي'})`;
  }
  return `${place.nameEn} (${place.kmLabel} • ${place.coastSide === 'BAHARI' ? 'Seaward' : 'Inland'})`;
}

/**
 * Nearest village/landmark search (`lat ∈ [30.65, 31.30]`, `lon ∈ [27.85, 29.95]`, `maxDistance = 4500m`).
 */
export function resolveNearestPlace(
  lat: number,
  lon: number,
  maxDistanceMeters: number = 4500,
): {place: NorthCoastPlace; distanceMeters: number} | null {
  if (lat < 30.65 || lat > 31.30 || lon < 27.85 || lon > 29.95) return null;
  let best: NorthCoastPlace | null = null;
  let bestDist = Infinity;

  const toRad = (d: number) => (d * Math.PI) / 180;
  for (const p of NORTH_COAST_PLACES) {
    const dLat = toRad(p.lat - lat);
    const dLon = toRad(p.lon - lon);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat)) * Math.cos(toRad(p.lat)) * Math.sin(dLon / 2) ** 2;
    const dist = 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (dist < bestDist) {
      bestDist = dist;
      best = p;
    }
  }

  if (!best || bestDist > maxDistanceMeters) return null;
  return {place: best, distanceMeters: Math.round(bestDist)};
}

/** Alias preserving existing imports across the codebase. */
export const findNearestNorthCoastPlace = resolveNearestPlace;

/**
 * Viewport culling for smooth map rendering:
 * - Margins: lat ±0.08, lon ±0.09
 * - zoom < 6.5: major hubs + selectedPlaceId only
 * - zoom >= 6.5: all places inside viewport
 */
export function placesForMapViewport(
  bounds: MapViewportBounds,
  zoom: number,
  selectedPlaceId?: string | null,
): NorthCoastPlace[] {
  const minLat = bounds.south - 0.08;
  const maxLat = bounds.north + 0.08;
  const minLon = bounds.west - 0.09;
  const maxLon = bounds.east + 0.09;

  return NORTH_COAST_PLACES.filter((p) => {
    const inView = p.lat >= minLat && p.lat <= maxLat && p.lon >= minLon && p.lon <= maxLon;
    if (!inView && p.id !== selectedPlaceId) return false;
    if (zoom < 6.5) return p.isMajorHub || p.id === selectedPlaceId;
    return true;
  });
}

export const NORTH_COAST_LANDMARKS: CoastLandmark[] = [
  {id: 'dabaa-npp', nameAr: 'نطاق محطة الضبعة النووية', nameEn: 'El-Dabaa NPP', lat: 31.0482, lng: 28.4958, kmMark: 'كم 155–160', category: 'nuclear'},
  {id: 'dabaa-city', nameAr: 'الضبعة البلد', nameEn: 'El-Dabaa City', lat: 31.0284, lng: 28.4452, kmMark: 'كم 165–167', category: 'city'},
  {id: 'southmed', nameAr: 'ساوث ميد (SouthMED)', nameEn: 'SouthMED', lat: 31.0640, lng: 28.4150, kmMark: 'كم 165–167', category: 'bay'},
  {id: 'jefaira', nameAr: 'الجفيرة (Jefaira)', nameEn: 'Jefaira', lat: 31.0678, lng: 28.1241, kmMark: 'كم 188–192', category: 'bay'},
  {id: 'mv-hekma', nameAr: 'ماونتن فيو رأس الحكمة', nameEn: 'Mountain View Ras El-Hekma', lat: 31.0824, lng: 28.0276, kmMark: 'كم 200', category: 'cape'},
  {id: 'fouka-exit', nameAr: 'فوكة (مخرج طريق فوكة)', nameEn: 'Fouka Highway Exit', lat: 31.0756, lng: 27.9167, kmMark: 'كم 212', category: 'highway'},
];

/**
 * Full 37-point coastline path derived from COAST_WAYPOINTS (KM 12 → KM 212).
 */
export const CORRECTED_COASTLINE_PATH: Array<[number, number]> = COAST_WAYPOINTS.map((wp) => [
  wp.lat,
  wp.lon,
]);

export const COASTAL_HIGHWAY_PATH: Array<[number, number]> = [
  [31.0315, 28.4978],
  [31.0284, 28.4452],
  [31.0318, 28.2852],
  [31.0395, 28.1816],
  [31.0580, 28.0493],
  [31.0621, 28.0097],
  [31.0756, 27.9167],
];

export interface CorridorSamplePoint {
  lat: number;
  lng: number;
  speedKmh: number;
  timestampMs: number;
  label?: string;
}

export function buildCorridorCalibrationPoints(baseTimeMs: number): CorridorSamplePoint[] {
  const waypoints: Array<{lat: number; lng: number; speedKmh: number; label?: string}> = [
    {lat: 31.0482, lng: 28.4958, speedKmh: 42, label: 'نطاق محطة الضبعة النووية'},
    {lat: 31.0284, lng: 28.4452, speedKmh: 68, label: 'الضبعة البلد'},
    {lat: 31.0640, lng: 28.4150, speedKmh: 84, label: 'ساوث ميد (SouthMED)'},
    {lat: 31.0678, lng: 28.3601, speedKmh: 96, label: 'لافيستا باي'},
    {lat: 31.0686, lng: 28.3528, speedKmh: 108, label: 'سيزن (Seazen)'},
    {lat: 31.0615, lng: 28.3270, speedKmh: 71, label: 'واتر واي'},
    {lat: 31.0665, lng: 28.2700, speedKmh: 82, label: 'نهاية النطاق'},
    {lat: 31.0660, lng: 28.2620, speedKmh: 88, label: 'لفلز ماونتن فيو'},
    {lat: 31.0680, lng: 28.2350, speedKmh: 79, label: 'سول (Soul إعمار)'},
    {lat: 31.0760, lng: 28.1850, speedKmh: 74, label: 'قطامية كوست / سولت'},
    {lat: 31.0678, lng: 28.1241, speedKmh: 66, label: 'الجفيرة (Jefaira)'},
    {lat: 31.0824, lng: 28.0276, speedKmh: 58, label: 'ماونتن فيو رأس الحكمة'},
    {lat: 31.0839, lng: 28.0167, speedKmh: 62, label: 'قيصر باي'},
    {lat: 31.0756, lng: 27.9167, speedKmh: 38, label: 'فوكة (مخرج طريق فوكة)'},
  ];

  return waypoints.map((wp, idx) => ({
    ...wp,
    timestampMs: baseTimeMs + idx * 45_000,
  }));
}
