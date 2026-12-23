import type {NorthCoastPoi, PoiCategory} from '../data/northCoastPois';

export type PoiFilterCategory =
  | 'ALL'
  | 'restaurant'
  | 'cafe'
  | 'shop'
  | 'health'
  | 'hotel'
  | 'fuel'
  | 'bank'
  | 'worship'
  | 'education'
  | 'landmark';

export const TRAFFIC_POI_CATEGORIES: ReadonlySet<PoiCategory> = new Set<PoiCategory>([
  'turning',
  'toll',
  'police',
]);

export const SKIP_RAW_POI_KINDS: ReadonlySet<string> = new Set([
  'grave_yard',
  'bench',
  'waste_basket',
  'toilets',
  'parking_space',
  'drinking_water',
  'pitch',
  'fountain',
  'swimming_pool',
  'recycling',
  'vending_machine',
  'post_box',
  'bicycle_parking',
  'shelter',
  'yes',
]);

export const POI_SORT_PRIORITY: Record<PoiCategory, number> = {
  restaurant: 1,
  cafe: 2,
  shop: 3,
  health: 4,
  hotel: 5,
  fuel: 6,
  bank: 7,
  worship: 8,
  education: 9,
  landmark: 10,
  police: 11,
  toll: 12,
  turning: 13,
};

export interface GeoBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

/**
 * Validates geographic bounding box coordinates safely.
 */
export function isValidBoundingBox(
  south: number,
  west: number,
  north: number,
  east: number,
): boolean {
  if (
    !Number.isFinite(south) ||
    !Number.isFinite(west) ||
    !Number.isFinite(north) ||
    !Number.isFinite(east)
  ) {
    return false;
  }
  if (south < -90 || north > 90 || west < -180 || east > 180) return false;
  if (north <= south || east <= west) return false;
  return true;
}

/**
 * Normalizes Arabic & Latin names for resilient spatial deduplication and search.
 */
export function normalizePoiName(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[.,\-_/\\()[\]{}"'`~!@#$%^&*+=:;|<>?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Classifies OSM / Photon / Nominatim tags into unified DAY5 map POI categories.
 */
export function mapOsmTagsToPoiCategory(tags: Record<string, string | undefined>): PoiCategory {
  const a = (tags.amenity || '').toLowerCase();
  const s = (tags.shop || '').toLowerCase();
  const tr = (tags.tourism || '').toLowerCase();
  const hc = (tags.healthcare || '').toLowerCase();
  const le = (tags.leisure || '').toLowerCase();
  const hw = (tags.highway || '').toLowerCase();
  const br = (tags.barrier || '').toLowerCase();
  const cr = (tags.craft || '').toLowerCase();
  const of = (tags.office || '').toLowerCase();

  if (hw === 'turning_circle' || hw === 'turning_loop') return 'turning';
  if (br === 'toll_booth') return 'toll';
  if (a === 'police' || a === 'checkpoint') return 'police';

  if (
    ['restaurant', 'fast_food', 'food_court', 'bar', 'pub', 'bbq', 'biergarten'].includes(a) ||
    ['butcher', 'seafood', 'bakery', 'pastry', 'confectionery', 'deli', 'spices', 'chocolate'].includes(s)
  ) {
    return 'restaurant';
  }

  if (['cafe', 'ice_cream', 'tea'].includes(a) || ['coffee', 'tea', 'ice_cream'].includes(s)) {
    return 'cafe';
  }

  if (
    ['hotel', 'motel', 'hostel', 'guest_house', 'chalet', 'apartment', 'camp_site', 'resort'].includes(tr) ||
    ['beach_resort', 'resort'].includes(le)
  ) {
    return 'hotel';
  }

  if (
    ['hospital', 'clinic', 'doctors', 'dentist', 'pharmacy', 'veterinary', 'nursing_home'].includes(a) ||
    Boolean(hc) ||
    ['medical_supply', 'chemist', 'herbalist', 'optician', 'hearing_aids'].includes(s)
  ) {
    return 'health';
  }

  if (['fuel', 'charging_station', 'car_wash', 'car_rental'].includes(a)) return 'fuel';
  if (['bank', 'atm', 'bureau_de_change', 'money_transfer'].includes(a)) return 'bank';
  if (a === 'place_of_worship' || Boolean(tags.religion)) return 'worship';
  if (['school', 'university', 'college', 'kindergarten', 'language_school', 'driving_school', 'library'].includes(a)) {
    return 'education';
  }

  if (
    Boolean(s) ||
    a === 'marketplace' ||
    a === 'car_repair' ||
    a === 'tyres' ||
    Boolean(cr) ||
    ['company', 'estate_agent', 'insurance', 'travel_agent', 'telecommunication', 'lawyer'].includes(of)
  ) {
    return 'shop';
  }

  return 'landmark';
}

const RAW_KIND_LABELS_AR: Record<string, string> = {
  restaurant: 'مطعم',
  fast_food: 'وجبات سريعة',
  food_court: 'منطقة مطاعم',
  cafe: 'كافيه / قهوة',
  ice_cream: 'آيس كريم',
  bar: 'بار / لاونج',
  pub: 'لاونج',
  bbq: 'مشويات',
  bakery: 'مخبز / فرن',
  pastry: 'حلواني',
  confectionery: 'حلويات',
  butcher: 'جزارة',
  seafood: 'أسماك',
  greengrocer: 'خضار وفواكه',
  deli: 'أطعمة ومعلبات',
  coffee: 'محمصة بن / كافيه',
  supermarket: 'سوبر ماركت',
  convenience: 'بقالة / ماركت',
  variety_store: 'ماركت / أدوات منزلية',
  marketplace: 'سوق',
  mall: 'مول تجاري',
  department_store: 'متجر كبير',
  clothes: 'ملابس',
  shoes: 'أحذية',
  boutique: 'بوتيك',
  electronics: 'إلكترونيات',
  mobile_phone: 'موبايلات وإكسسوارات',
  computer: 'كمبيوتر',
  hardware: 'حدايد وبويات',
  furniture: 'أثاث ومفروشات',
  car: 'معرض سيارات',
  car_repair: 'مركز صيانة سيارات',
  car_parts: 'قطع غيار سيارات',
  car_wash: 'مغسلة سيارات',
  tyres: 'إطارات وكاوتش',
  hairdresser: 'حلاق / صالون',
  beauty: 'تجميل وعناية',
  cosmetics: 'مستحضرات تجميل',
  perfumery: 'عطور',
  optician: 'بصريات ونظارات',
  jewelry: 'مجوهرات',
  gift: 'هدايا',
  stationery: 'مكتبة وأدوات مكتبية',
  books: 'مكتبة كتب',
  kiosk: 'كشك',
  florist: 'زهور',
  pet: 'مستلزمات حيوانات',
  sports: 'رياضة',
  laundry: 'مغسلة ملابس',
  dry_cleaning: 'دراي كلين',
  pharmacy: 'صيدلية',
  hospital: 'مستشفى',
  clinic: 'عيادة / مركز طبي',
  doctors: 'عيادة طبيب',
  dentist: 'طبيب أسنان',
  veterinary: 'عيادة بيطرية',
  fuel: 'محطة وقود',
  charging_station: 'شحن كهرباء',
  bank: 'بنك',
  atm: 'ماكينة ATM',
  bureau_de_change: 'صرافة',
  hotel: 'فندق',
  resort: 'قرية / منتجع',
  beach_resort: 'منتجع شاطئي',
  motel: 'موتيل',
  hostel: 'نزل',
  guest_house: 'بيت ضيافة',
  chalet: 'شاليه',
  apartment: 'شقق فندقية',
  camp_site: 'مخيم',
  place_of_worship: 'مسجد / كنيسة',
  school: 'مدرسة',
  university: 'جامعة',
  college: 'كلية / معهد',
  kindergarten: 'حضانة',
  library: 'مكتبة',
  cinema: 'سينما',
  theatre: 'مسرح',
  museum: 'متحف',
  attraction: 'معلم سياحي',
  viewpoint: 'نقطة مشاهدة',
  park: 'حديقة',
  beach: 'شاطئ',
  marina: 'مارينا / مرسى',
  fitness_centre: 'جيم / لياقة',
  sports_centre: 'مركز رياضي',
  police: 'نقطة شرطة / كمين',
  toll_booth: 'بوابة رسوم',
  turning_circle: 'ملاف (دوران)',
  parking: 'موقف سيارات',
  post_office: 'مكتب بريد',
  travel_agent: 'شركة سياحة',
  estate_agent: 'عقارات',
  company: 'شركة',
  telecommunication: 'اتصالات',
};

const RAW_KIND_LABELS_EN: Record<string, string> = {
  restaurant: 'Restaurant',
  fast_food: 'Fast Food',
  food_court: 'Food Court',
  cafe: 'Cafe',
  ice_cream: 'Ice Cream',
  bakery: 'Bakery',
  pastry: 'Pastry',
  confectionery: 'Sweets',
  butcher: 'Butcher',
  seafood: 'Seafood',
  greengrocer: 'Greengrocer',
  supermarket: 'Supermarket',
  convenience: 'Convenience Store',
  variety_store: 'Variety Store',
  marketplace: 'Market',
  mall: 'Shopping Mall',
  department_store: 'Department Store',
  clothes: 'Clothing',
  shoes: 'Shoes',
  electronics: 'Electronics',
  mobile_phone: 'Mobile Phones',
  hardware: 'Hardware',
  furniture: 'Furniture',
  car: 'Car Dealer',
  car_repair: 'Car Repair',
  car_parts: 'Auto Parts',
  car_wash: 'Car Wash',
  tyres: 'Tyres',
  hairdresser: 'Barber / Salon',
  beauty: 'Beauty Salon',
  cosmetics: 'Cosmetics',
  optician: 'Optician',
  jewelry: 'Jewelry',
  stationery: 'Stationery',
  books: 'Bookshop',
  kiosk: 'Kiosk',
  pharmacy: 'Pharmacy',
  hospital: 'Hospital',
  clinic: 'Clinic',
  doctors: 'Doctors',
  dentist: 'Dentist',
  fuel: 'Fuel Station',
  bank: 'Bank',
  atm: 'ATM',
  hotel: 'Hotel',
  resort: 'Resort',
  beach_resort: 'Beach Resort',
  chalet: 'Chalet',
  place_of_worship: 'Worship',
  school: 'School',
  university: 'University',
  college: 'College',
  police: 'Police Checkpoint',
  toll_booth: 'Toll Booth',
  turning_circle: 'U-Turn',
  parking: 'Parking',
};

export function formatRawPoiKind(rawKind: string, isAr: boolean): string {
  const key = (rawKind || '').toLowerCase().trim();
  if (isAr) {
    return RAW_KIND_LABELS_AR[key] || key.replace(/_/g, ' ') || 'مكان';
  }
  return RAW_KIND_LABELS_EN[key] || key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || 'Place';
}

export function buildPoiDedupKey(name: string, lat: number, lon: number): string {
  const norm = normalizePoiName(name);
  // ~110m grid cell for fuzzy coordinate deduplication
  return `${norm}|${Math.round(lat * 900)}|${Math.round(lon * 900)}`;
}

function isNearCoords(aLat: number, aLon: number, bLat: number, bLon: number, maxDeg = 0.0011): boolean {
  const dLat = Math.abs(aLat - bLat);
  if (dLat > maxDeg) return false;
  const dLon = Math.abs(aLon - bLon);
  return dLon <= maxDeg * 1.25;
}

/**
 * Merges incoming live POIs into an existing base list, deduplicating spatially (~120m) + by normalized name
 * and enriching existing records when the incoming record carries richer metadata.
 */
export function mergeAndDedupePois(
  base: NorthCoastPoi[],
  incoming: NorthCoastPoi[],
): {merged: NorthCoastPoi[]; addedCount: number} {
  const byName = new Map<string, NorthCoastPoi[]>();
  const byId = new Map<string, NorthCoastPoi>();
  const ordered: NorthCoastPoi[] = [];

  const registerName = (poi: NorthCoastPoi) => {
    const norm = normalizePoiName(poi.name);
    if (!norm) return;
    const list = byName.get(norm);
    if (list) list.push(poi);
    else byName.set(norm, [poi]);
  };

  for (const p of base) {
    registerName(p);
    byId.set(p.id, p);
    ordered.push(p);
  }

  let addedCount = 0;
  for (const inc of incoming) {
    if (!inc.name || inc.name.trim().length < 2) continue;
    if (!Number.isFinite(inc.lat) || !Number.isFinite(inc.lon)) continue;
    if (byId.has(inc.id)) continue;

    const norm = normalizePoiName(inc.name);
    const candidates = norm ? byName.get(norm) : undefined;
    const existing = candidates?.find((c) => isNearCoords(c.lat, c.lon, inc.lat, inc.lon));
    if (existing) {
      // Enrich missing metadata without duplicating pin
      if (!existing.phone && inc.phone) existing.phone = inc.phone;
      if (!existing.openingHours && inc.openingHours) existing.openingHours = inc.openingHours;
      if (!existing.website && inc.website) existing.website = inc.website;
      if (!existing.brand && inc.brand) existing.brand = inc.brand;
      if (!existing.cuisine && inc.cuisine) existing.cuisine = inc.cuisine;
      if (!existing.address && inc.address) existing.address = inc.address;
      if (!existing.nameEn && inc.nameEn) existing.nameEn = inc.nameEn;
      if (!existing.nameAr && inc.nameAr) existing.nameAr = inc.nameAr;
      continue;
    }

    const cloned: NorthCoastPoi = {...inc};
    registerName(cloned);
    byId.set(cloned.id, cloned);
    ordered.push(cloned);
    addedCount++;
  }

  return {merged: ordered, addedCount};
}

/**
 * Filters POIs by active category chip and whether road-traffic utility pins (U-turns/tolls/police) are shown.
 */
export function filterPoisByCategory(
  pois: NorthCoastPoi[],
  filter: PoiFilterCategory,
  includeTraffic: boolean,
): NorthCoastPoi[] {
  return pois.filter((p) => {
    if (filter === 'ALL') {
      if (!includeTraffic && TRAFFIC_POI_CATEGORIES.has(p.category)) return false;
      return true;
    }
    return p.category === filter;
  });
}

/**
 * Builds a concise list of non-overlapping grid cells covering a viewport bounding box.
 * Ensures large monitors or wide zooms fetch clean small chunks without skipping.
 */
export function buildViewportGridCells(
  bounds: GeoBounds,
  cellSizeDeg = 0.03,
  maxCells = 6,
): Array<GeoBounds & {key: string}> {
  const {south, west, north, east} = bounds;
  if (!isValidBoundingBox(south, west, north, east)) return [];

  const inv = 1 / cellSizeDeg;
  const sIdx = Math.floor(south * inv);
  const nIdx = Math.ceil(north * inv);
  const wIdx = Math.floor(west * inv);
  const eIdx = Math.ceil(east * inv);

  const centerLat = (south + north) / 2;
  const centerLon = (west + east) / 2;

  const cells: Array<GeoBounds & {key: string; dist: number}> = [];
  for (let latI = sIdx; latI < nIdx; latI++) {
    for (let lonI = wIdx; lonI < eIdx; lonI++) {
      const s = Number((latI * cellSizeDeg).toFixed(4));
      const n = Number(((latI + 1) * cellSizeDeg).toFixed(4));
      const w = Number((lonI * cellSizeDeg).toFixed(4));
      const e = Number(((lonI + 1) * cellSizeDeg).toFixed(4));
      const midLat = (s + n) / 2;
      const midLon = (w + e) / 2;
      const dist = (midLat - centerLat) ** 2 + (midLon - centerLon) ** 2;
      cells.push({
        south: s,
        west: w,
        north: n,
        east: e,
        key: `${s.toFixed(3)},${w.toFixed(3)},${n.toFixed(3)},${e.toFixed(3)}`,
        dist,
      });
    }
  }

  // Prioritize cells closest to the screen center so the user sees immediate results!
  cells.sort((a, b) => a.dist - b.dist);
  return cells.slice(0, maxCells).map(({south: s, west: w, north: n, east: e, key}) => ({
    south: s,
    west: w,
    north: n,
    east: e,
    key,
  }));
}

/**
 * Converts a raw OpenMapTiles vector tile `poi` feature into a normalized NorthCoastPoi.
 */
export function extractVectorFeaturePoi(
  props: Record<string, unknown>,
  lat: number,
  lon: number,
): NorthCoastPoi | null {
  const nameAr = typeof props['name:ar'] === 'string' ? props['name:ar'].trim() : '';
  const nameEn = typeof props['name:en'] === 'string' ? props['name:en'].trim() : '';
  const nameRaw =
    typeof props.name === 'string'
      ? props.name.trim()
      : typeof props['name:nonlatin'] === 'string'
        ? props['name:nonlatin'].trim()
        : typeof props['name:latin'] === 'string'
          ? props['name:latin'].trim()
          : '';
  const name = nameAr || nameRaw || nameEn;
  if (!name || name.length < 2) return null;

  const cls = String(props.class || '').toLowerCase();
  const sub = String(props.subclass || '').toLowerCase();
  const rawKind = sub || cls || 'place';

  let category: PoiCategory = 'landmark';
  if (
    ['restaurant', 'fast_food', 'food_court', 'bar', 'pub', 'biergarten', 'bakery', 'butcher', 'seafood', 'pastry', 'confectionery', 'bbq'].includes(cls) ||
    ['restaurant', 'fast_food', 'food_court', 'bakery', 'butcher', 'seafood', 'pastry', 'confectionery'].includes(sub)
  ) {
    category = 'restaurant';
  } else if (['cafe', 'ice_cream'].includes(cls) || ['cafe', 'ice_cream', 'coffee'].includes(sub)) {
    category = 'cafe';
  } else if (
    ['lodging', 'hotel', 'motel', 'hostel', 'guest_house', 'campsite', 'resort'].includes(cls) ||
    ['hotel', 'motel', 'hostel', 'guest_house', 'chalet', 'resort'].includes(sub)
  ) {
    category = 'hotel';
  } else if (
    ['hospital', 'pharmacy', 'doctors', 'clinic', 'dentist', 'veterinary'].includes(cls) ||
    ['hospital', 'pharmacy', 'doctors', 'clinic', 'dentist'].includes(sub)
  ) {
    category = 'health';
  } else if (['fuel', 'charging_station', 'car_wash'].includes(cls) || ['fuel', 'car_wash'].includes(sub)) {
    category = 'fuel';
  } else if (['bank', 'atm'].includes(cls) || ['bank', 'atm'].includes(sub)) {
    category = 'bank';
  } else if (cls === 'place_of_worship' || sub === 'place_of_worship' || cls === 'worship') {
    category = 'worship';
  } else if (['school', 'college', 'university', 'kindergarten', 'library'].includes(cls)) {
    category = 'education';
  } else if (
    ['shop', 'grocery', 'supermarket', 'mall', 'marketplace', 'convenience', 'department_store', 'clothes', 'shoes', 'hardware', 'furniture', 'car', 'car_repair', 'electronics', 'hairdresser', 'beauty', 'florist', 'jewelry', 'books', 'gift', 'laundry', 'kiosk', 'alcohol_shop', 'greengrocer', 'optician', 'stationery', 'sports', 'pet', 'variety_store'].includes(cls) ||
    Boolean(sub && !['park', 'garden', 'museum', 'attraction', 'viewpoint', 'beach', 'airport', 'bus', 'rail'].includes(sub))
  ) {
    category = 'shop';
  }

  return {
    id: `vec-${normalizePoiName(name).slice(0, 18)}-${Math.round(lat * 10000)}-${Math.round(lon * 10000)}`,
    name,
    nameAr: nameAr || undefined,
    nameEn: nameEn || undefined,
    rawKind,
    category,
    lat,
    lon,
    source: 'vector',
  };
}

/**
 * Generates Google Maps & Directions deep links for any registered place.
 */
export function buildGoogleMapsLinks(lat: number, lon: number, name?: string): {
  placeUrl: string;
  directionsUrl: string;
} {
  const query = name ? `${name} ${lat.toFixed(6)},${lon.toFixed(6)}` : `${lat.toFixed(6)},${lon.toFixed(6)}`;
  return {
    placeUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
    directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}`,
  };
}

/**
 * Searches all in-memory POIs (builtin + live) with Arabic normalization and category priority.
 */
export function searchPoisList(
  pois: NorthCoastPoi[],
  query: string,
  limit = 12,
): NorthCoastPoi[] {
  const q = normalizePoiName(query);
  if (!q) return [];
  const scored: Array<{score: number; poi: NorthCoastPoi}> = [];
  for (const p of pois) {
    if (p.category === 'turning') continue;
    const hay = normalizePoiName(
      `${p.name} ${p.nameAr || ''} ${p.nameEn || ''} ${p.brand || ''} ${p.cuisine || ''} ${formatRawPoiKind(p.rawKind, true)} ${formatRawPoiKind(p.rawKind, false)}`,
    );
    if (!hay.includes(q)) continue;
    const normTitle = normalizePoiName(p.name);
    let score = 40;
    if (normTitle === q) score = 120;
    else if (normTitle.startsWith(q)) score = 95;
    else if (normTitle.includes(q)) score = 75;
    // Boost food, cafes, shops, pharmacies
    score += Math.max(0, 14 - (POI_SORT_PRIORITY[p.category] || 10));
    if (p.phone || p.openingHours) score += 4;
    scored.push({score, poi: p});
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.poi);
}
