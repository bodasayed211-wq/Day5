export type PoiCategory =
  | "restaurant"
  | "cafe"
  | "hotel"
  | "shop"
  | "health"
  | "fuel"
  | "bank"
  | "worship"
  | "education"
  | "landmark"
  | "police"
  | "toll"
  | "turning";

export interface NorthCoastPoi {
  id: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  rawKind: string;
  category: PoiCategory;
  lat: number;
  lon: number;
  phone?: string;
  openingHours?: string;
  website?: string;
  brand?: string;
  cuisine?: string;
  address?: string;
  source?: 'builtin' | 'osm' | 'overpass' | 'nominatim' | 'photon' | 'vector';
}

export interface PoiCategoryMeta {
  color: string;
  textColorLight: string;
  textColorDark: string;
  labelAr: string;
  labelEn: string;
}

export const POI_CATEGORY_META: Record<PoiCategory, PoiCategoryMeta> = {
  restaurant: {
    color: "#EA8600",
    textColorLight: "#C25E00",
    textColorDark: "#FDBA74",
    labelAr: "مطاعم",
    labelEn: "Restaurants",
  },
  cafe: {
    color: "#D97706",
    textColorLight: "#B45309",
    textColorDark: "#FCD34D",
    labelAr: "كافيهات",
    labelEn: "Cafes",
  },
  hotel: {
    color: "#E91E63",
    textColorLight: "#C2185B",
    textColorDark: "#F9A8D4",
    labelAr: "فنادق وقرى",
    labelEn: "Hotels & Resorts",
  },
  shop: {
    color: "#1A73E8",
    textColorLight: "#1557B0",
    textColorDark: "#93C5FD",
    labelAr: "محلات وتسوق",
    labelEn: "Shops & Markets",
  },
  health: {
    color: "#D93025",
    textColorLight: "#B3261E",
    textColorDark: "#FCA5A5",
    labelAr: "صيدلية / صحة",
    labelEn: "Pharmacy / Health",
  },
  fuel: {
    color: "#1A73E8",
    textColorLight: "#1557B0",
    textColorDark: "#7DD3FC",
    labelAr: "محطة وقود",
    labelEn: "Fuel Station",
  },
  bank: {
    color: "#0F766E",
    textColorLight: "#0F766E",
    textColorDark: "#5EEAD4",
    labelAr: "بنك / صراف",
    labelEn: "Bank / ATM",
  },
  worship: {
    color: "#546E7A",
    textColorLight: "#455A64",
    textColorDark: "#CBD5E1",
    labelAr: "مسجد / كنيسة",
    labelEn: "Worship",
  },
  education: {
    color: "#5C6BC0",
    textColorLight: "#3949AB",
    textColorDark: "#A5B4FC",
    labelAr: "تعليم",
    labelEn: "Education",
  },
  landmark: {
    color: "#5F6368",
    textColorLight: "#455A64",
    textColorDark: "#CBD5E1",
    labelAr: "معلم",
    labelEn: "Landmark",
  },
  police: {
    color: "#1E3A8A",
    textColorLight: "#1E40AF",
    textColorDark: "#93C5FD",
    labelAr: "كمين شرطة / نقطة أمنية",
    labelEn: "Police Checkpoint",
  },
  toll: {
    color: "#B45309",
    textColorLight: "#92400E",
    textColorDark: "#FCD34D",
    labelAr: "بوابة تحصيل رسوم (كارته)",
    labelEn: "Toll Booth",
  },
  turning: {
    color: "#475569",
    textColorLight: "#334155",
    textColorDark: "#94A3B8",
    labelAr: "ملاف (دوران للخلف)",
    labelEn: "Turning U-Turn",
  },
};

export const NORTH_COAST_POIS: NorthCoastPoi[] = [
  {
    "id": "nc-poi-n293115702",
    "name": "Alexandria",
    "rawKind": "toll_booth",
    "category": "toll",
    "lat": 30.96942,
    "lon": 29.82784
  },
  {
    "id": "nc-poi-n595353620",
    "name": "Emirates Heights",
    "rawKind": "picnic_site",
    "category": "landmark",
    "lat": 31.06097,
    "lon": 28.24861
  },
  {
    "id": "nc-poi-n676384910",
    "name": "كرير 2",
    "rawKind": "cinema",
    "category": "landmark",
    "lat": 31.01791,
    "lon": 29.63518
  },
  {
    "id": "nc-poi-n676384968",
    "name": "كرير",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 31.01754,
    "lon": 29.63711
  },
  {
    "id": "nc-poi-n676386774",
    "name": "زهران",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 31.01868,
    "lon": 29.63328
  },
  {
    "id": "nc-poi-n676386821",
    "name": "كنتوكي",
    "rawKind": "fast_food",
    "category": "restaurant",
    "lat": 31.0194,
    "lon": 29.63391
  },
  {
    "id": "nc-poi-n684831630",
    "name": "ماك دونالدز",
    "rawKind": "fast_food",
    "category": "restaurant",
    "lat": 31.03116,
    "lon": 29.78536
  },
  {
    "id": "nc-poi-n768835366",
    "name": "سيدي معتوق",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 31.01,
    "lon": 29.73667
  },
  {
    "id": "nc-poi-n769126816",
    "name": "سيدي عبد الباقي",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.86667,
    "lon": 29.75
  },
  {
    "id": "nc-poi-n820771834",
    "name": "موبيل",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 30.94702,
    "lon": 29.84355
  },
  {
    "id": "nc-poi-n892456289",
    "name": "Charme Life Hotel",
    "rawKind": "hotel",
    "category": "hotel",
    "lat": 31.03511,
    "lon": 28.59209
  },
  {
    "id": "nc-poi-n1190059095",
    "name": "كنيسة السيدة العذراء",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.85205,
    "lon": 29.665
  },
  {
    "id": "nc-poi-n1190059182",
    "name": "كاتدرائية مارمينا",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.85155,
    "lon": 29.66617
  },
  {
    "id": "nc-poi-n2327940276",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.84519,
    "lon": 28.95333
  },
  {
    "id": "nc-poi-n2327940317",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.84582,
    "lon": 28.95184
  },
  {
    "id": "nc-poi-n2327940367",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.84668,
    "lon": 28.95042
  },
  {
    "id": "nc-poi-n2411548795",
    "name": "أندريا",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.87685,
    "lon": 29.35985
  },
  {
    "id": "nc-poi-n2411548796",
    "name": "Misr Petroleum",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 30.81848,
    "lon": 29.15737
  },
  {
    "id": "nc-poi-n2412399092",
    "name": "مطاعم وكافيهات بلاتفورم",
    "rawKind": "food_court",
    "category": "restaurant",
    "lat": 30.83243,
    "lon": 28.9643
  },
  {
    "id": "nc-poi-n2412399093",
    "name": "تنورة كافيه",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 30.83186,
    "lon": 28.96365
  },
  {
    "id": "nc-poi-n2412732173",
    "name": "Marseilia Beach 1",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 30.84004,
    "lon": 29.24964
  },
  {
    "id": "nc-poi-n2413609327",
    "name": "سمكمك",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.81452,
    "lon": 29.13242
  },
  {
    "id": "nc-poi-n2725038678",
    "name": "بوابة تحصيل رسوم (كارته)",
    "rawKind": "toll_booth",
    "category": "toll",
    "lat": 30.93718,
    "lon": 29.69497
  },
  {
    "id": "nc-poi-n2916176992",
    "name": "Misr Petroleum",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 30.9333,
    "lon": 29.48561
  },
  {
    "id": "nc-poi-n2916353346",
    "name": "محطة بنزين توتال",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 31.0124,
    "lon": 29.63148
  },
  {
    "id": "nc-poi-n2919534644",
    "name": "السلطان للكهرباء والصحى والحدايد",
    "rawKind": "hardware",
    "category": "shop",
    "lat": 30.95388,
    "lon": 29.5314
  },
  {
    "id": "nc-poi-n2919534645",
    "name": "هاريس كافيه",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 31.00638,
    "lon": 29.63839
  },
  {
    "id": "nc-poi-n2919534648",
    "name": "روبابيكيا للأثاث الراقى",
    "rawKind": "furniture",
    "category": "shop",
    "lat": 30.95624,
    "lon": 29.53194
  },
  {
    "id": "nc-poi-n2921983532",
    "name": "سوبر ماركت الفريد (alfred supermarket)",
    "rawKind": "variety_store",
    "category": "shop",
    "lat": 31.11725,
    "lon": 29.78627
  },
  {
    "id": "nc-poi-n2921983533",
    "name": "سوبر ماركت السلام (al-salam supermarket)",
    "rawKind": "variety_store",
    "category": "shop",
    "lat": 31.11705,
    "lon": 29.78619
  },
  {
    "id": "nc-poi-n2929380305",
    "name": "آجزخانة د عبد الناصر خليل",
    "rawKind": "pharmacy",
    "category": "health",
    "lat": 30.98151,
    "lon": 29.57825
  },
  {
    "id": "nc-poi-n3724731367",
    "name": "Hilton Alexandria King's Ranch",
    "rawKind": "hotel",
    "category": "hotel",
    "lat": 30.98235,
    "lon": 29.69278
  },
  {
    "id": "nc-poi-n3759155379",
    "name": "محطة بنزين النيل",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 30.84497,
    "lon": 29.27334
  },
  {
    "id": "nc-poi-n3761338204",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.82607,
    "lon": 28.99644
  },
  {
    "id": "nc-poi-n3761338207",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.82791,
    "lon": 28.9948
  },
  {
    "id": "nc-poi-n3761338209",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.82757,
    "lon": 28.99276
  },
  {
    "id": "nc-poi-n3761338232",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.831,
    "lon": 29.0136
  },
  {
    "id": "nc-poi-n3761338234",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83067,
    "lon": 29.01519
  },
  {
    "id": "nc-poi-n3761338236",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83045,
    "lon": 29.01665
  },
  {
    "id": "nc-poi-n3761338238",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83032,
    "lon": 29.01808
  },
  {
    "id": "nc-poi-n3761338641",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83848,
    "lon": 28.97806
  },
  {
    "id": "nc-poi-n3761354360",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.85201,
    "lon": 28.96663
  },
  {
    "id": "nc-poi-n3761354384",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.8517,
    "lon": 28.96836
  },
  {
    "id": "nc-poi-n3761354408",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.84733,
    "lon": 28.96563
  },
  {
    "id": "nc-poi-n3804709835",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.84401,
    "lon": 28.95531
  },
  {
    "id": "nc-poi-n3804709836",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.84366,
    "lon": 28.95714
  },
  {
    "id": "nc-poi-n3804709838",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.84337,
    "lon": 28.95892
  },
  {
    "id": "nc-poi-n3804711859",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.84136,
    "lon": 28.966
  },
  {
    "id": "nc-poi-n3804711869",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.84074,
    "lon": 28.96509
  },
  {
    "id": "nc-poi-n4139239331",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83045,
    "lon": 28.9863
  },
  {
    "id": "nc-poi-n4139239460",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83143,
    "lon": 28.97816
  },
  {
    "id": "nc-poi-n4139239464",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.8307,
    "lon": 28.97888
  },
  {
    "id": "nc-poi-n4139239607",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83404,
    "lon": 28.97123
  },
  {
    "id": "nc-poi-n4139239663",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83489,
    "lon": 28.97349
  },
  {
    "id": "nc-poi-n4139239674",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.82886,
    "lon": 28.98833
  },
  {
    "id": "nc-poi-n4139239691",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.8438,
    "lon": 28.93608
  },
  {
    "id": "nc-poi-n4139239720",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.82739,
    "lon": 28.99015
  },
  {
    "id": "nc-poi-n4139239785",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83168,
    "lon": 28.97958
  },
  {
    "id": "nc-poi-n4167860541",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81925,
    "lon": 29.08515
  },
  {
    "id": "nc-poi-n4167860564",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81932,
    "lon": 29.08432
  },
  {
    "id": "nc-poi-n4167860572",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81941,
    "lon": 29.08347
  },
  {
    "id": "nc-poi-n4167861619",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83117,
    "lon": 29.01206
  },
  {
    "id": "nc-poi-n4167861630",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.8314,
    "lon": 29.01061
  },
  {
    "id": "nc-poi-n4167861639",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83168,
    "lon": 29.00917
  },
  {
    "id": "nc-poi-n4167861650",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83188,
    "lon": 29.00776
  },
  {
    "id": "nc-poi-n4167861659",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83213,
    "lon": 29.00635
  },
  {
    "id": "nc-poi-n4167861669",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83239,
    "lon": 29.00476
  },
  {
    "id": "nc-poi-n4168278105",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81492,
    "lon": 29.09927
  },
  {
    "id": "nc-poi-n4168278195",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81536,
    "lon": 29.09996
  },
  {
    "id": "nc-poi-n4168278253",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81559,
    "lon": 29.0988
  },
  {
    "id": "nc-poi-n4168278283",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81577,
    "lon": 29.09631
  },
  {
    "id": "nc-poi-n4168278345",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81612,
    "lon": 29.09961
  },
  {
    "id": "nc-poi-n4168278429",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81654,
    "lon": 29.09621
  },
  {
    "id": "nc-poi-n4168278470",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81675,
    "lon": 29.0992
  },
  {
    "id": "nc-poi-n4168278564",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81702,
    "lon": 29.09788
  },
  {
    "id": "nc-poi-n4168278683",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.8175,
    "lon": 29.09866
  },
  {
    "id": "nc-poi-n4168278801",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81754,
    "lon": 29.10025
  },
  {
    "id": "nc-poi-n4168278858",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81769,
    "lon": 29.0976
  },
  {
    "id": "nc-poi-n4168278957",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81805,
    "lon": 29.09613
  },
  {
    "id": "nc-poi-n4168279235",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81885,
    "lon": 29.09614
  },
  {
    "id": "nc-poi-n4168279260",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81893,
    "lon": 29.09779
  },
  {
    "id": "nc-poi-n4168279307",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.81904,
    "lon": 29.10021
  },
  {
    "id": "nc-poi-n4168280482",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.82514,
    "lon": 29.16732
  },
  {
    "id": "nc-poi-n4168280615",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.82645,
    "lon": 29.16717
  },
  {
    "id": "nc-poi-n4168380848",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.82706,
    "lon": 29.18733
  },
  {
    "id": "nc-poi-n4212007789",
    "name": "مراقيا جاردنز",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.93628,
    "lon": 29.49777
  },
  {
    "id": "nc-poi-n4309999215",
    "name": "6IX degrees",
    "rawKind": "casino",
    "category": "landmark",
    "lat": 30.93555,
    "lon": 28.78903
  },
  {
    "id": "nc-poi-n4348126291",
    "name": "رويال البيطاش",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.12624,
    "lon": 29.78145
  },
  {
    "id": "nc-poi-n4355306753",
    "name": "البنك الأهلي المصري",
    "rawKind": "bank",
    "category": "bank",
    "lat": 30.81899,
    "lon": 29.09272
  },
  {
    "id": "nc-poi-n4360751491",
    "name": "النخيل",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 31.08071,
    "lon": 29.73708
  },
  {
    "id": "nc-poi-n4369891498",
    "name": "بيانكى البلتاجى",
    "rawKind": "camp_site",
    "category": "hotel",
    "lat": 31.12458,
    "lon": 29.77569
  },
  {
    "id": "nc-poi-n4370189399",
    "name": "Beltagi",
    "rawKind": "camp_site",
    "category": "hotel",
    "lat": 31.12486,
    "lon": 29.77578
  },
  {
    "id": "nc-poi-n4379795192",
    "name": "قرية بدر السياحية",
    "rawKind": "community_centre",
    "category": "landmark",
    "lat": 30.8237,
    "lon": 29.17519
  },
  {
    "id": "nc-poi-n4386798505",
    "name": "بيت الحاج توفيق",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 31.09421,
    "lon": 29.77092
  },
  {
    "id": "nc-poi-n4408514993",
    "name": "نقطة تحصيل سوم الطريق السريع",
    "rawKind": "rest_area",
    "category": "landmark",
    "lat": 30.96944,
    "lon": 29.82796
  },
  {
    "id": "nc-poi-n4408516694",
    "name": "نقطة تحصيل رسوم الطريق السريع",
    "rawKind": "rest_area",
    "category": "landmark",
    "lat": 30.96955,
    "lon": 29.82805
  },
  {
    "id": "nc-poi-n4569199291",
    "name": "ميناء الدخيلة",
    "rawKind": "viewpoint",
    "category": "landmark",
    "lat": 31.1406,
    "lon": 29.78646
  },
  {
    "id": "nc-poi-n4575636296",
    "name": "نقطه فوزي معاذ",
    "rawKind": "police",
    "category": "police",
    "lat": 31.09596,
    "lon": 29.76864
  },
  {
    "id": "nc-poi-n4575694301",
    "name": "بنك مصر",
    "rawKind": "bank",
    "category": "bank",
    "lat": 31.10471,
    "lon": 29.76599
  },
  {
    "id": "nc-poi-n4575737289",
    "name": "الاهلي",
    "rawKind": "bank",
    "category": "bank",
    "lat": 31.10323,
    "lon": 29.76737
  },
  {
    "id": "nc-poi-n4575737290",
    "name": "سبيد تاير",
    "rawKind": "tyres",
    "category": "shop",
    "lat": 31.09588,
    "lon": 29.7677
  },
  {
    "id": "nc-poi-n4575737489",
    "name": "قصر القويري",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 31.1061,
    "lon": 29.76462
  },
  {
    "id": "nc-poi-n4734314223",
    "name": "كيلو 21 اكتوبر",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 31.08169,
    "lon": 29.74025
  },
  {
    "id": "nc-poi-n4774166722",
    "name": "مرور ابيس برج العرب",
    "rawKind": "police",
    "category": "police",
    "lat": 30.88689,
    "lon": 29.60175
  },
  {
    "id": "nc-poi-n5026583221",
    "name": "صيدلية العامرية",
    "rawKind": "pharmacy",
    "category": "health",
    "lat": 31.01872,
    "lon": 29.80082
  },
  {
    "id": "nc-poi-n5038716221",
    "name": "e-just",
    "rawKind": "college",
    "category": "education",
    "lat": 30.87561,
    "lon": 29.60793
  },
  {
    "id": "nc-poi-n5112738506",
    "name": "Co-op",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 30.83297,
    "lon": 28.96298
  },
  {
    "id": "nc-poi-n5208119454",
    "name": "محطة وقود",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 31.03057,
    "lon": 29.78565
  },
  {
    "id": "nc-poi-n5208258346",
    "name": "محطة وقود توتال ايجيبت",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 31.00201,
    "lon": 29.72565
  },
  {
    "id": "nc-poi-n5208258347",
    "name": "مدرسة الصفوة",
    "rawKind": "school",
    "category": "education",
    "lat": 31.00242,
    "lon": 29.74267
  },
  {
    "id": "nc-poi-n5208289555",
    "name": "مسجد الصديق",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 31.00966,
    "lon": 29.73358
  },
  {
    "id": "nc-poi-n5208289556",
    "name": "مسجد الهدى",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 31.00923,
    "lon": 29.739
  },
  {
    "id": "nc-poi-n5223461721",
    "name": "محمد فوري نجار",
    "rawKind": "furniture",
    "category": "shop",
    "lat": 31.10182,
    "lon": 29.77323
  },
  {
    "id": "nc-poi-n5356447525",
    "name": "مسجد",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.97246,
    "lon": 29.56767
  },
  {
    "id": "nc-poi-n5356447527",
    "name": "مسجد",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.96834,
    "lon": 29.55727
  },
  {
    "id": "nc-poi-n5356447528",
    "name": "مسجد",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.96228,
    "lon": 29.54886
  },
  {
    "id": "nc-poi-n5356474924",
    "name": "مسجد",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.95949,
    "lon": 29.54297
  },
  {
    "id": "nc-poi-n5356474925",
    "name": "مسجد",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.95736,
    "lon": 29.53247
  },
  {
    "id": "nc-poi-n5356474929",
    "name": "مسجد",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.9272,
    "lon": 29.47547
  },
  {
    "id": "nc-poi-n5356475422",
    "name": "مسجد",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.94276,
    "lon": 29.49977
  },
  {
    "id": "nc-poi-n5356475521",
    "name": "مسجد",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.97413,
    "lon": 29.57566
  },
  {
    "id": "nc-poi-n5356669422",
    "name": "ادفع مال للحكومة",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 30.89838,
    "lon": 29.41036
  },
  {
    "id": "nc-poi-n5595657077",
    "name": "Misr",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 31.11476,
    "lon": 29.79395
  },
  {
    "id": "nc-poi-n5595657345",
    "name": "Pizza Queen",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.12863,
    "lon": 29.78134
  },
  {
    "id": "nc-poi-n5595657353",
    "name": "Macdonald's",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.12845,
    "lon": 29.78024
  },
  {
    "id": "nc-poi-n5595657368",
    "name": "KFC",
    "rawKind": "fast_food",
    "category": "restaurant",
    "lat": 31.12662,
    "lon": 29.78161
  },
  {
    "id": "nc-poi-n5595657369",
    "name": "Al Malky",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.12757,
    "lon": 29.7809
  },
  {
    "id": "nc-poi-n5595657375",
    "name": "Al Noras",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.12361,
    "lon": 29.78371
  },
  {
    "id": "nc-poi-n5595657376",
    "name": "Kanary",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.12348,
    "lon": 29.78341
  },
  {
    "id": "nc-poi-n5613692022",
    "name": "جراند بدوية",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 31.12645,
    "lon": 29.7818
  },
  {
    "id": "nc-poi-n5622410322",
    "name": "Work house",
    "rawKind": "viewpoint",
    "category": "landmark",
    "lat": 30.88738,
    "lon": 29.5788
  },
  {
    "id": "nc-poi-n5650891121",
    "name": "دير الزجاج",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.94869,
    "lon": 29.53067
  },
  {
    "id": "nc-poi-n5711743422",
    "name": "مدخل مدينة الحمام",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 30.881,
    "lon": 29.36951
  },
  {
    "id": "nc-poi-n5894927401",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.06551,
    "lon": 28.35789
  },
  {
    "id": "nc-poi-n6049549884",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07176,
    "lon": 27.91397
  },
  {
    "id": "nc-poi-n6049577760",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.06795,
    "lon": 27.91721
  },
  {
    "id": "nc-poi-n6066055133",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.09084,
    "lon": 27.9636
  },
  {
    "id": "nc-poi-n6066359579",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.09044,
    "lon": 27.97696
  },
  {
    "id": "nc-poi-n6070798868",
    "name": "The Platform",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.83452,
    "lon": 28.95991
  },
  {
    "id": "nc-poi-n6072626641",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83078,
    "lon": 28.97736
  },
  {
    "id": "nc-poi-n6072626645",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83118,
    "lon": 28.98185
  },
  {
    "id": "nc-poi-n6072626648",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83083,
    "lon": 28.98038
  },
  {
    "id": "nc-poi-n6072626649",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83293,
    "lon": 28.97369
  },
  {
    "id": "nc-poi-n6072626651",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83608,
    "lon": 28.97162
  },
  {
    "id": "nc-poi-n6072807446",
    "name": "Porto Marina",
    "rawKind": "marina",
    "category": "landmark",
    "lat": 30.82669,
    "lon": 29.00442
  },
  {
    "id": "nc-poi-n6072807471",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.82377,
    "lon": 28.99018
  },
  {
    "id": "nc-poi-n6072976839",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.8346,
    "lon": 28.97921
  },
  {
    "id": "nc-poi-n6074088470",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83267,
    "lon": 29.00315
  },
  {
    "id": "nc-poi-n6074088471",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83304,
    "lon": 29.00178
  },
  {
    "id": "nc-poi-n6074088587",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83467,
    "lon": 28.99611
  },
  {
    "id": "nc-poi-n6074088597",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83484,
    "lon": 28.99533
  },
  {
    "id": "nc-poi-n6074225848",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.84759,
    "lon": 28.95042
  },
  {
    "id": "nc-poi-n6076058111",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.8354,
    "lon": 28.99223
  },
  {
    "id": "nc-poi-n6085193131",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.83018,
    "lon": 29.18089
  },
  {
    "id": "nc-poi-n6085833001",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.82688,
    "lon": 29.18621
  },
  {
    "id": "nc-poi-n6106673038",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08589,
    "lon": 29.71321
  },
  {
    "id": "nc-poi-n6123817048",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.11269,
    "lon": 29.79504
  },
  {
    "id": "nc-poi-n6128625115",
    "name": "بنزينة إمارات",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 31.1451,
    "lon": 29.83656
  },
  {
    "id": "nc-poi-n6132192488",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.136,
    "lon": 29.84083
  },
  {
    "id": "nc-poi-n6388231146",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.06474,
    "lon": 28.35817
  },
  {
    "id": "nc-poi-n6563047585",
    "name": "محمد ايمن",
    "rawKind": "shower",
    "category": "landmark",
    "lat": 31.13945,
    "lon": 29.78412
  },
  {
    "id": "nc-poi-n6565551187",
    "name": "South Gate（To Old Abu-Mema）",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 30.85012,
    "lon": 29.66361
  },
  {
    "id": "nc-poi-n6596562346",
    "name": "أسماك ناصر",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.8286,
    "lon": 28.9561
  },
  {
    "id": "nc-poi-n6632267385",
    "name": "سوق غذائية",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 30.81882,
    "lon": 29.02726
  },
  {
    "id": "nc-poi-n6879159487",
    "name": "عيش وملح",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.06077,
    "lon": 29.68287
  },
  {
    "id": "nc-poi-n6960680288",
    "name": "Chillout",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 30.89877,
    "lon": 29.41012
  },
  {
    "id": "nc-poi-n6960690786",
    "name": "وسط البلد.",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 30.88356,
    "lon": 29.58082
  },
  {
    "id": "nc-poi-n6960690787",
    "name": "واحة خطاب للمأكولات البدوية.",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.97703,
    "lon": 29.66001
  },
  {
    "id": "nc-poi-n6960690887",
    "name": "مصطفى نصر",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 30.8473,
    "lon": 29.5633
  },
  {
    "id": "nc-poi-n6960690888",
    "name": "قرية هاني للمشويات.",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.03418,
    "lon": 29.7841
  },
  {
    "id": "nc-poi-n6961571885",
    "name": "واحة الجراري للمأكولات البدوية.",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.0698,
    "lon": 29.82604
  },
  {
    "id": "nc-poi-n6976458373",
    "name": "مدرسة الضبعة الفنية المتقدمة لتكنولوجيا الطاقة النووية",
    "rawKind": "school",
    "category": "education",
    "lat": 31.04907,
    "lon": 28.40913
  },
  {
    "id": "nc-poi-n7016975742",
    "name": "Adham Hotel",
    "rawKind": "hotel",
    "category": "hotel",
    "lat": 31.02293,
    "lon": 29.77187
  },
  {
    "id": "nc-poi-n7017551877",
    "name": "Zephere",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.14901,
    "lon": 29.83937
  },
  {
    "id": "nc-poi-n7020346612",
    "name": "Wahet Khtab",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.97758,
    "lon": 29.66123
  },
  {
    "id": "nc-poi-n7021145350",
    "name": "Cleo's Lounge",
    "rawKind": "bar",
    "category": "restaurant",
    "lat": 31.02293,
    "lon": 29.77169
  },
  {
    "id": "nc-poi-n7027812319",
    "name": "Silver Spoons",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.02332,
    "lon": 29.77166
  },
  {
    "id": "nc-poi-n7040094387",
    "name": "قهوة خير زمان",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 31.11903,
    "lon": 29.78929
  },
  {
    "id": "nc-poi-n7040098485",
    "name": "صيدلية صابرين",
    "rawKind": "pharmacy",
    "category": "health",
    "lat": 31.11905,
    "lon": 29.78927
  },
  {
    "id": "nc-poi-n7040100386",
    "name": "قهوة كابوريا",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 31.11735,
    "lon": 29.78654
  },
  {
    "id": "nc-poi-n7077803885",
    "name": "مركز خدمة رينو وكيا",
    "rawKind": "car_repair",
    "category": "shop",
    "lat": 31.06859,
    "lon": 29.82083
  },
  {
    "id": "nc-poi-n7169972790",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.06719,
    "lon": 28.35993
  },
  {
    "id": "nc-poi-n7170070841",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07792,
    "lon": 28.37938
  },
  {
    "id": "nc-poi-n7208623914",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.95401,
    "lon": 28.80333
  },
  {
    "id": "nc-poi-n7232688554",
    "name": "صالون جيليانا",
    "rawKind": "hairdresser",
    "category": "shop",
    "lat": 31.11797,
    "lon": 29.78779
  },
  {
    "id": "nc-poi-n7232697359",
    "name": "محمصة السلام",
    "rawKind": "kiosk",
    "category": "shop",
    "lat": 31.118,
    "lon": 29.78782
  },
  {
    "id": "nc-poi-n7232721370",
    "name": "صيدلية ماهر الشرقاوى",
    "rawKind": "pharmacy",
    "category": "health",
    "lat": 31.11766,
    "lon": 29.78712
  },
  {
    "id": "nc-poi-n7232725188",
    "name": "البربرى",
    "rawKind": "butcher",
    "category": "restaurant",
    "lat": 31.11765,
    "lon": 29.78708
  },
  {
    "id": "nc-poi-n7232725853",
    "name": "الدمنهورى",
    "rawKind": "confectionery",
    "category": "restaurant",
    "lat": 31.11772,
    "lon": 29.7873
  },
  {
    "id": "nc-poi-n7232726816",
    "name": "مسجد النور",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 31.11778,
    "lon": 29.78611
  },
  {
    "id": "nc-poi-n7232727642",
    "name": "عم رجب",
    "rawKind": "variety_store",
    "category": "shop",
    "lat": 31.11746,
    "lon": 29.78676
  },
  {
    "id": "nc-poi-n7232728493",
    "name": "كيزر",
    "rawKind": "bakery",
    "category": "restaurant",
    "lat": 31.11804,
    "lon": 29.78786
  },
  {
    "id": "nc-poi-n7551782993",
    "name": "بنزينة التعاون",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 31.08472,
    "lon": 29.74501
  },
  {
    "id": "nc-poi-n7713147085",
    "name": "شيل أوت",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 30.80754,
    "lon": 28.29675
  },
  {
    "id": "nc-poi-n7972751165",
    "name": "بوابة تحصيل رسوم (كارته)",
    "rawKind": "toll_booth",
    "category": "toll",
    "lat": 30.89861,
    "lon": 29.40996
  },
  {
    "id": "nc-poi-n7972751167",
    "name": "بوابة تحصيل رسوم (كارته)",
    "rawKind": "toll_booth",
    "category": "toll",
    "lat": 30.89796,
    "lon": 29.40946
  },
  {
    "id": "nc-poi-n8072966917",
    "name": "قرية التمساح",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.98049,
    "lon": 29.67185
  },
  {
    "id": "nc-poi-n8155397186",
    "name": "بوابة تحصيل رسوم (كارته)",
    "rawKind": "toll_booth",
    "category": "toll",
    "lat": 30.80817,
    "lon": 28.98274
  },
  {
    "id": "nc-poi-n8442789398",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.00857,
    "lon": 29.61328
  },
  {
    "id": "nc-poi-n8442799304",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.01834,
    "lon": 29.61709
  },
  {
    "id": "nc-poi-n8442799320",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.01888,
    "lon": 29.61789
  },
  {
    "id": "nc-poi-n8676365217",
    "name": "بلو فالى",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.897,
    "lon": 28.84148
  },
  {
    "id": "nc-poi-n8835593515",
    "name": "بنزينة مصر للبترول Misr Petroleum",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 30.88087,
    "lon": 29.36986
  },
  {
    "id": "nc-poi-n8838691411",
    "name": "البنك الأهلي المصري فرع الحمام",
    "rawKind": "bank",
    "category": "bank",
    "lat": 30.84704,
    "lon": 29.38624
  },
  {
    "id": "nc-poi-n8857295893",
    "name": "Shawaya - شوايا",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.87441,
    "lon": 29.34387
  },
  {
    "id": "nc-poi-n8951665021",
    "name": "حلقة السمك اسكندريه",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.09147,
    "lon": 29.75801
  },
  {
    "id": "nc-poi-n8968506449",
    "name": "بنزينة موبيل",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 30.88187,
    "lon": 29.57123
  },
  {
    "id": "nc-poi-n8968577939",
    "name": "مستشفي برج العرب العام",
    "rawKind": "hospital",
    "category": "health",
    "lat": 30.88317,
    "lon": 29.57375
  },
  {
    "id": "nc-poi-n8996850317",
    "name": "مسجد الصابرين",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 31.08828,
    "lon": 29.75209
  },
  {
    "id": "nc-poi-n8996850318",
    "name": "كورنيش المكس",
    "rawKind": "viewpoint",
    "category": "landmark",
    "lat": 31.15203,
    "lon": 29.84244
  },
  {
    "id": "nc-poi-n8996850417",
    "name": "العربي لقطع غيار السيارات الالماني",
    "rawKind": "car_repair",
    "category": "shop",
    "lat": 31.08851,
    "lon": 29.75194
  },
  {
    "id": "nc-poi-n9039136126",
    "name": "Kiosk",
    "rawKind": "fast_food",
    "category": "restaurant",
    "lat": 30.82233,
    "lon": 29.17334
  },
  {
    "id": "nc-poi-n9121977052",
    "name": "Fatalah",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 31.12409,
    "lon": 29.77744
  },
  {
    "id": "nc-poi-n9234999491",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08295,
    "lon": 28.06033
  },
  {
    "id": "nc-poi-n9235052723",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08374,
    "lon": 28.0603
  },
  {
    "id": "nc-poi-n9235360095",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08227,
    "lon": 28.06072
  },
  {
    "id": "nc-poi-n9598479760",
    "name": "معرض الجريدي",
    "rawKind": "car",
    "category": "shop",
    "lat": 30.96355,
    "lon": 28.75194
  },
  {
    "id": "nc-poi-n9871770518",
    "name": "اعلاف وكتاكيت ابو عمار",
    "rawKind": "pet",
    "category": "shop",
    "lat": 31.01228,
    "lon": 29.78677
  },
  {
    "id": "nc-poi-n9974957545",
    "name": "نادى ضباط ق م البيطاش العجمى",
    "rawKind": "camp_site",
    "category": "hotel",
    "lat": 31.14202,
    "lon": 29.78399
  },
  {
    "id": "nc-poi-n10239178965",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07228,
    "lon": 28.3654
  },
  {
    "id": "nc-poi-n10267672326",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.85992,
    "lon": 28.88799
  },
  {
    "id": "nc-poi-n10267672328",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.86067,
    "lon": 28.88686
  },
  {
    "id": "nc-poi-n10269095861",
    "name": "ارض احمد",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 31.06996,
    "lon": 29.71225
  },
  {
    "id": "nc-poi-n10271464962",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.92121,
    "lon": 28.83619
  },
  {
    "id": "nc-poi-n10540990325",
    "name": "جزارة الجريدى",
    "rawKind": "butcher",
    "category": "restaurant",
    "lat": 30.96622,
    "lon": 28.73732
  },
  {
    "id": "nc-poi-n10659888105",
    "name": "واحه ٢",
    "rawKind": "seafood",
    "category": "restaurant",
    "lat": 31.1346,
    "lon": 29.74834
  },
  {
    "id": "nc-poi-n10692998806",
    "name": "West & Mid.Delta",
    "rawKind": "bus_station",
    "category": "landmark",
    "lat": 31.01459,
    "lon": 28.56995
  },
  {
    "id": "nc-poi-n10809773105",
    "name": "Villa Rosana Resort",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 30.91141,
    "lon": 29.43391
  },
  {
    "id": "nc-poi-n10872400587",
    "name": "Chalet , 37 Sinbad , Mena 4 Village",
    "rawKind": "beach_resort",
    "category": "hotel",
    "lat": 30.85394,
    "lon": 29.27879
  },
  {
    "id": "nc-poi-n10905131654",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07808,
    "lon": 28.37832
  },
  {
    "id": "nc-poi-n10937139605",
    "name": "شبكشي شبكشي",
    "rawKind": "post_box",
    "category": "landmark",
    "lat": 31.08214,
    "lon": 29.72486
  },
  {
    "id": "nc-poi-n11070275176",
    "name": "بيتزا علي",
    "rawKind": "fast_food",
    "category": "restaurant",
    "lat": 30.88365,
    "lon": 29.57272
  },
  {
    "id": "nc-poi-n11191429037",
    "name": "مطار الهليف",
    "rawKind": "camp_site",
    "category": "hotel",
    "lat": 30.92851,
    "lon": 28.13442
  },
  {
    "id": "nc-poi-n11272494028",
    "name": "شركة الرحمة لتجارة السيارات و المعدات الثقيلة",
    "rawKind": "car",
    "category": "shop",
    "lat": 30.90839,
    "lon": 29.5548
  },
  {
    "id": "nc-poi-n11274975411",
    "name": "شمندورة",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 30.94558,
    "lon": 28.80102
  },
  {
    "id": "nc-poi-n11367040407",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.95399,
    "lon": 28.80029
  },
  {
    "id": "nc-poi-n11508420851",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.99572,
    "lon": 28.67793
  },
  {
    "id": "nc-poi-n11508420853",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.99431,
    "lon": 28.67815
  },
  {
    "id": "nc-poi-n11581284169",
    "name": "مدخل النهضة اتجاه القاهره",
    "rawKind": "rest_area",
    "category": "landmark",
    "lat": 30.98657,
    "lon": 29.81306
  },
  {
    "id": "nc-poi-n11930587711",
    "name": "مسجد",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 31.07587,
    "lon": 29.83674
  },
  {
    "id": "nc-poi-n12000011369",
    "name": "Rosana Owners Beach",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 30.9155,
    "lon": 29.43146
  },
  {
    "id": "nc-poi-n12000014469",
    "name": "Rosana Rent Beach",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 30.91691,
    "lon": 29.43466
  },
  {
    "id": "nc-poi-n12012031869",
    "name": "Rosana Resort Group K",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 30.91183,
    "lon": 29.43644
  },
  {
    "id": "nc-poi-n12012033069",
    "name": "Rosana Owners Beach",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 30.91567,
    "lon": 29.43205
  },
  {
    "id": "nc-poi-n12087051266",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.85385,
    "lon": 28.95051
  },
  {
    "id": "nc-poi-n12101055269",
    "name": "total merghem",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 31.0724,
    "lon": 29.8316
  },
  {
    "id": "nc-poi-n12392508291",
    "name": "بوابة تحصيل رسوم (كارته)",
    "rawKind": "toll_booth",
    "category": "toll",
    "lat": 30.97702,
    "lon": 28.49671
  },
  {
    "id": "nc-poi-n12392508292",
    "name": "بوابة تحصيل رسوم (كارته)",
    "rawKind": "toll_booth",
    "category": "toll",
    "lat": 30.97706,
    "lon": 28.49645
  },
  {
    "id": "nc-poi-n12424960940",
    "name": "Gomla Market",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 30.82866,
    "lon": 28.97157
  },
  {
    "id": "nc-poi-n12495720003",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07298,
    "lon": 28.36765
  },
  {
    "id": "nc-poi-n12495728272",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07551,
    "lon": 28.36677
  },
  {
    "id": "nc-poi-n12495728273",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.0752,
    "lon": 28.36579
  },
  {
    "id": "nc-poi-n12495812137",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07406,
    "lon": 28.37132
  },
  {
    "id": "nc-poi-n12584497503",
    "name": "مسجد الأشراف",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.85989,
    "lon": 29.58778
  },
  {
    "id": "nc-poi-n12706420092",
    "name": "Bank Of Egypt",
    "rawKind": "bank",
    "category": "bank",
    "lat": 30.84124,
    "lon": 28.94834
  },
  {
    "id": "nc-poi-n12803291068",
    "name": "حديقة آل نمير بسيدي عبد الرحمن",
    "rawKind": "park",
    "category": "landmark",
    "lat": 30.92451,
    "lon": 28.75086
  },
  {
    "id": "nc-poi-n12986846552",
    "name": "واحة خطاب",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.98993,
    "lon": 28.68284
  },
  {
    "id": "nc-poi-n13016279207",
    "name": "Zima Pets Center",
    "rawKind": "pet",
    "category": "shop",
    "lat": 30.95943,
    "lon": 28.75894
  },
  {
    "id": "nc-poi-n13016293201",
    "name": "Vida",
    "rawKind": "hotel",
    "category": "hotel",
    "lat": 30.96458,
    "lon": 28.76357
  },
  {
    "id": "nc-poi-n13074374435",
    "name": "Pizza Hut",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.81653,
    "lon": 29.03854
  },
  {
    "id": "nc-poi-n13120726995",
    "name": "قصر الكبابجي للمشويات",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.83328,
    "lon": 28.9626
  },
  {
    "id": "nc-poi-n13120727296",
    "name": "المركز الفني لزجاج السيارات",
    "rawKind": "car_repair",
    "category": "shop",
    "lat": 30.83266,
    "lon": 28.96375
  },
  {
    "id": "nc-poi-n13123597619",
    "name": "أبو عبده كافية",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 30.83265,
    "lon": 28.96361
  },
  {
    "id": "nc-poi-n13123597620",
    "name": "حسامكو للسيارات الكهربائية",
    "rawKind": "car",
    "category": "shop",
    "lat": 30.83288,
    "lon": 28.96334
  },
  {
    "id": "nc-poi-n13123597621",
    "name": "ملك المانجا",
    "rawKind": "greengrocer",
    "category": "shop",
    "lat": 30.83254,
    "lon": 28.96406
  },
  {
    "id": "nc-poi-n13123597622",
    "name": "شركة أبناء محمد عبده لقطع غيار السيارات",
    "rawKind": "car_parts",
    "category": "shop",
    "lat": 30.83278,
    "lon": 28.96355
  },
  {
    "id": "nc-poi-n13123597623",
    "name": "بوخاريست بلاك",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 30.83399,
    "lon": 28.96421
  },
  {
    "id": "nc-poi-n13123597624",
    "name": "أسماك",
    "rawKind": "seafood",
    "category": "restaurant",
    "lat": 30.83371,
    "lon": 28.96478
  },
  {
    "id": "nc-poi-n13130065598",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.03648,
    "lon": 28.58077
  },
  {
    "id": "nc-poi-n13130065615",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.03669,
    "lon": 28.57955
  },
  {
    "id": "nc-poi-n13130065695",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.03709,
    "lon": 28.57837
  },
  {
    "id": "nc-poi-n13131426684",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.03652,
    "lon": 28.58415
  },
  {
    "id": "nc-poi-n13131426693",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.03668,
    "lon": 28.58308
  },
  {
    "id": "nc-poi-n13336450601",
    "name": "بيت السلام العجمي",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 31.09945,
    "lon": 29.74031
  },
  {
    "id": "nc-poi-n13403261422",
    "name": "قرية بيرلا مارينا",
    "rawKind": "beach_resort",
    "category": "hotel",
    "lat": 30.81485,
    "lon": 29.11251
  },
  {
    "id": "nc-poi-n13403268025",
    "name": "قرية الروضة",
    "rawKind": "beach_resort",
    "category": "hotel",
    "lat": 30.85355,
    "lon": 29.29173
  },
  {
    "id": "nc-poi-n13403407496",
    "name": "قرية دعاء السماء",
    "rawKind": "beach_resort",
    "category": "hotel",
    "lat": 30.88393,
    "lon": 29.37205
  },
  {
    "id": "nc-poi-n13403408549",
    "name": "قرية حورس والرمال الذهبية",
    "rawKind": "beach_resort",
    "category": "hotel",
    "lat": 30.84934,
    "lon": 29.27319
  },
  {
    "id": "nc-poi-n13653615701",
    "name": "سباق قاسي حصاد",
    "rawKind": "guest_house",
    "category": "hotel",
    "lat": 30.9911,
    "lon": 28.66561
  },
  {
    "id": "nc-poi-n13707229601",
    "name": "هشام الحناوي للحدايد و البويات",
    "rawKind": "art",
    "category": "shop",
    "lat": 31.01513,
    "lon": 29.81071
  },
  {
    "id": "nc-poi-n13716069475",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07708,
    "lon": 28.37678
  },
  {
    "id": "nc-poi-n13719041483",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.86162,
    "lon": 28.88742
  },
  {
    "id": "nc-poi-n13720846058",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.8969,
    "lon": 28.87652
  },
  {
    "id": "nc-poi-n13720846066",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.89632,
    "lon": 28.87619
  },
  {
    "id": "nc-poi-n13720846079",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.89534,
    "lon": 28.87551
  },
  {
    "id": "nc-poi-n13720846084",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.89592,
    "lon": 28.87439
  },
  {
    "id": "nc-poi-n13720846090",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.89609,
    "lon": 28.87489
  },
  {
    "id": "nc-poi-n13720849005",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.89672,
    "lon": 28.87553
  },
  {
    "id": "nc-poi-n13725155153",
    "name": "Green Cafe",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 31.06267,
    "lon": 29.73506
  },
  {
    "id": "nc-poi-n13725155156",
    "name": "Saudi German Hospital SGH",
    "rawKind": "hospital",
    "category": "health",
    "lat": 31.05938,
    "lon": 29.71828
  },
  {
    "id": "nc-poi-n13725155157",
    "name": "Arc Mall",
    "rawKind": "mall",
    "category": "shop",
    "lat": 31.06687,
    "lon": 29.73588
  },
  {
    "id": "nc-poi-n13730191338",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.09047,
    "lon": 27.97888
  },
  {
    "id": "nc-poi-n13904518972",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.85183,
    "lon": 28.90184
  },
  {
    "id": "nc-poi-n13942258907",
    "name": "كلية إدارة الأعمال",
    "rawKind": "college",
    "category": "education",
    "lat": 30.81702,
    "lon": 28.92722
  },
  {
    "id": "nc-poi-n13942258908",
    "name": "كلية الدراسات القانونية الدولية",
    "rawKind": "college",
    "category": "education",
    "lat": 30.8169,
    "lon": 28.9266
  },
  {
    "id": "nc-poi-n13964775723",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.87011,
    "lon": 28.87837
  },
  {
    "id": "nc-poi-n13964961231",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.8598,
    "lon": 28.89124
  },
  {
    "id": "nc-poi-n14100060187",
    "name": "مسجد قرية الزهور",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.82128,
    "lon": 29.16143
  },
  {
    "id": "nc-poi-n14100086590",
    "name": "قرية الزهور",
    "rawKind": "beach_resort",
    "category": "hotel",
    "lat": 30.82273,
    "lon": 29.15933
  },
  {
    "id": "nc-poi-n14100109280",
    "name": "موقف سيارات قرية الزهور",
    "rawKind": "parking",
    "category": "landmark",
    "lat": 30.82436,
    "lon": 29.15862
  },
  {
    "id": "nc-poi-n14100109366",
    "name": "موقف سيارات قرية الزهور",
    "rawKind": "parking",
    "category": "landmark",
    "lat": 30.82159,
    "lon": 29.15741
  },
  {
    "id": "nc-poi-n14100121913",
    "name": "متاجر تسوق قرية الزهور",
    "rawKind": "yes",
    "category": "shop",
    "lat": 30.82185,
    "lon": 29.16166
  },
  {
    "id": "nc-poi-n14100156699",
    "name": "موقف سيارات قرية الزهور",
    "rawKind": "parking",
    "category": "landmark",
    "lat": 30.82508,
    "lon": 29.16121
  },
  {
    "id": "nc-poi-n14104969392",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08275,
    "lon": 28.06063
  },
  {
    "id": "nc-poi-n14104969398",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08357,
    "lon": 28.0607
  },
  {
    "id": "nc-poi-n14104969841",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08223,
    "lon": 28.05872
  },
  {
    "id": "nc-poi-n14104969846",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08247,
    "lon": 28.06031
  },
  {
    "id": "nc-poi-n14104969977",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07309,
    "lon": 28.06171
  },
  {
    "id": "nc-poi-n14109766002",
    "name": "شاطئ بليس المتوسط ٢",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 31.13608,
    "lon": 29.78137
  },
  {
    "id": "nc-poi-n14109774101",
    "name": "Oxygen Cafe and Restaurant",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 31.13598,
    "lon": 29.78136
  },
  {
    "id": "nc-poi-n14118091903",
    "name": "محكمة غرب الأسكندرية الإبتدائية",
    "rawKind": "courthouse",
    "category": "landmark",
    "lat": 31.13701,
    "lon": 29.82376
  },
  {
    "id": "nc-poi-n14118094701",
    "name": "محكمة إسكندرية الإقتصادية",
    "rawKind": "courthouse",
    "category": "landmark",
    "lat": 31.13674,
    "lon": 29.82375
  },
  {
    "id": "nc-poi-n14135083206",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07838,
    "lon": 28.38973
  },
  {
    "id": "nc-poi-n14135083208",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07831,
    "lon": 28.39113
  },
  {
    "id": "nc-poi-n14135083228",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07825,
    "lon": 28.3881
  },
  {
    "id": "nc-poi-n14135083230",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07812,
    "lon": 28.38675
  },
  {
    "id": "nc-poi-n14135083320",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08148,
    "lon": 28.38983
  },
  {
    "id": "nc-poi-n14135083372",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08138,
    "lon": 28.38869
  },
  {
    "id": "nc-poi-n14135083373",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08121,
    "lon": 28.38742
  },
  {
    "id": "nc-poi-n14135083375",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.08094,
    "lon": 28.3862
  },
  {
    "id": "nc-poi-n14135096009",
    "name": "Buffalo Burger - Porto Marina",
    "rawKind": "fast_food",
    "category": "restaurant",
    "lat": 30.82568,
    "lon": 29.0058
  },
  {
    "id": "nc-poi-n14135760914",
    "name": "صيدلية د. انتصار رمضان",
    "rawKind": "pharmacy",
    "category": "health",
    "lat": 31.13244,
    "lon": 29.81945
  },
  {
    "id": "nc-poi-n14135860906",
    "name": "صيدلية د. رانيا ابراهيم",
    "rawKind": "pharmacy",
    "category": "health",
    "lat": 31.08795,
    "lon": 29.74638
  },
  {
    "id": "nc-poi-n14136593498",
    "name": "Buffalo Burger - Rivette Mall Amwaj",
    "rawKind": "fast_food",
    "category": "restaurant",
    "lat": 30.99261,
    "lon": 28.67743
  },
  {
    "id": "nc-poi-n14136595892",
    "name": "Buffalo Burger - Zahran North Coast",
    "rawKind": "fast_food",
    "category": "restaurant",
    "lat": 30.8225,
    "lon": 29.17421
  },
  {
    "id": "nc-poi-n14136923800",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.07783,
    "lon": 28.37747
  },
  {
    "id": "nc-poi-n14169536715",
    "name": "استبرق لمستلزمات الكمبيوتر",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 31.13465,
    "lon": 29.82285
  },
  {
    "id": "nc-poi-n14252297718",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.06766,
    "lon": 28.02711
  },
  {
    "id": "nc-poi-n14252297723",
    "name": "ملاف (دوران للخلف)",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.06933,
    "lon": 28.02845
  },
  {
    "id": "nc-poi-n14395829229",
    "name": "مستشفى",
    "rawKind": "hospital",
    "category": "health",
    "lat": 30.89058,
    "lon": 29.57387
  },
  {
    "id": "nc-poi-w103072482",
    "name": "دير مارمينا بمريوط",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.85344,
    "lon": 29.66683
  },
  {
    "id": "nc-poi-w199298087",
    "name": "متحف العلمين العسكري",
    "rawKind": "museum",
    "category": "landmark",
    "lat": 30.84152,
    "lon": 28.94295
  },
  {
    "id": "nc-poi-w202268119",
    "name": "Borg Al-Arab",
    "rawKind": "prison",
    "category": "landmark",
    "lat": 30.89406,
    "lon": 29.49427
  },
  {
    "id": "nc-poi-w255786265",
    "name": "Taposiris Magna",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 30.94619,
    "lon": 29.51868
  },
  {
    "id": "nc-poi-w255811087",
    "name": "Pharos of Abusir",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 30.94788,
    "lon": 29.52356
  },
  {
    "id": "nc-poi-w267020896",
    "name": "مطار برج العرب",
    "rawKind": "parking",
    "category": "landmark",
    "lat": 30.9332,
    "lon": 29.69741
  },
  {
    "id": "nc-poi-w288076090",
    "name": "كارفور مول العروبة برج العرب",
    "rawKind": "mall",
    "category": "shop",
    "lat": 31.00625,
    "lon": 29.63768
  },
  {
    "id": "nc-poi-w288393046",
    "name": "كارفور العروبة مول برج العرب",
    "rawKind": "parking",
    "category": "landmark",
    "lat": 31.00622,
    "lon": 29.63875
  },
  {
    "id": "nc-poi-w288784629",
    "name": "مدرسة البيطاش الابتدائية",
    "rawKind": "school",
    "category": "education",
    "lat": 31.12198,
    "lon": 29.78594
  },
  {
    "id": "nc-poi-w288784634",
    "name": "مسجد الغفران",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 31.12541,
    "lon": 29.78195
  },
  {
    "id": "nc-poi-w288784635",
    "name": "مستوصف الغفران",
    "rawKind": "hospital",
    "category": "health",
    "lat": 31.12531,
    "lon": 29.78182
  },
  {
    "id": "nc-poi-w295142661",
    "name": "550",
    "rawKind": "food_court",
    "category": "restaurant",
    "lat": 30.94642,
    "lon": 28.77806
  },
  {
    "id": "nc-poi-w295557678",
    "name": "فندق العلمين",
    "rawKind": "hotel",
    "category": "hotel",
    "lat": 30.97383,
    "lon": 28.75888
  },
  {
    "id": "nc-poi-w298145686",
    "name": "سيزونس تيراس Seasons Terrace",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.97522,
    "lon": 28.75332
  },
  {
    "id": "nc-poi-w379744528",
    "name": "فندق إيبيروتيل برج العرب",
    "rawKind": "hotel",
    "category": "hotel",
    "lat": 30.93257,
    "lon": 29.47473
  },
  {
    "id": "nc-poi-w397890250",
    "name": "منتجع ستيلا مارينا",
    "rawKind": "hotel",
    "category": "hotel",
    "lat": 30.84399,
    "lon": 28.93427
  },
  {
    "id": "nc-poi-w493188375",
    "name": "موبيل",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 31.08442,
    "lon": 29.84753
  },
  {
    "id": "nc-poi-w493621833",
    "name": "Caltex",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 31.07232,
    "lon": 29.83164
  },
  {
    "id": "nc-poi-w493879059",
    "name": "غبور اوتو",
    "rawKind": "car_repair",
    "category": "shop",
    "lat": 31.0377,
    "lon": 29.78427
  },
  {
    "id": "nc-poi-w537937190",
    "name": "مطعم صقر العرب",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.00789,
    "lon": 29.73653
  },
  {
    "id": "nc-poi-w537961174",
    "name": "المعاهد العليا بكنج مريوط",
    "rawKind": "college",
    "category": "education",
    "lat": 31.0244,
    "lon": 29.77561
  },
  {
    "id": "nc-poi-w585560171",
    "name": "عجمي ستار مول",
    "rawKind": "mall",
    "category": "shop",
    "lat": 31.11089,
    "lon": 29.78712
  },
  {
    "id": "nc-poi-w610858943",
    "name": "Mountain View Mosque",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 31.07804,
    "lon": 28.031
  },
  {
    "id": "nc-poi-w610859371",
    "name": "Mountain View Market",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 31.07812,
    "lon": 28.03112
  },
  {
    "id": "nc-poi-w614255570",
    "name": "Waiting Zone",
    "rawKind": "parking",
    "category": "landmark",
    "lat": 31.12477,
    "lon": 29.80581
  },
  {
    "id": "nc-poi-w653424102",
    "name": "مسجد الحديد والصلب",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 31.11428,
    "lon": 29.79516
  },
  {
    "id": "nc-poi-w770242367",
    "name": "الجامعة المصرية اليابانية للعلوم والتكنولوجيا",
    "rawKind": "university",
    "category": "education",
    "lat": 30.86713,
    "lon": 29.58317
  },
  {
    "id": "nc-poi-w846510985",
    "name": "AAST Alamein",
    "rawKind": "university",
    "category": "education",
    "lat": 30.82799,
    "lon": 28.88183
  },
  {
    "id": "nc-poi-w943908852",
    "name": "Villa 7 & 8",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91242,
    "lon": 29.42786
  },
  {
    "id": "nc-poi-w943908853",
    "name": "Villa 5 & 6",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91257,
    "lon": 29.42808
  },
  {
    "id": "nc-poi-w943908854",
    "name": "Villa 3 & 4",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91281,
    "lon": 29.42817
  },
  {
    "id": "nc-poi-w943908855",
    "name": "Villa 1 & 2",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91288,
    "lon": 29.42839
  },
  {
    "id": "nc-poi-w943908856",
    "name": "Villa 9 & 10",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91244,
    "lon": 29.42758
  },
  {
    "id": "nc-poi-w943908857",
    "name": "Villa 11 & 12",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91263,
    "lon": 29.4274
  },
  {
    "id": "nc-poi-w943908858",
    "name": "Villa 13 & 14",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91284,
    "lon": 29.42732
  },
  {
    "id": "nc-poi-w944110253",
    "name": "Palace 2",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91375,
    "lon": 29.42991
  },
  {
    "id": "nc-poi-w944110254",
    "name": "Palace 3",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91354,
    "lon": 29.42988
  },
  {
    "id": "nc-poi-w944110255",
    "name": "Palace 4",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91333,
    "lon": 29.4298
  },
  {
    "id": "nc-poi-w944110256",
    "name": "Palace 5",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91314,
    "lon": 29.42966
  },
  {
    "id": "nc-poi-w944110257",
    "name": "Palace 6",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91304,
    "lon": 29.42941
  },
  {
    "id": "nc-poi-w944110258",
    "name": "Palace 7",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91309,
    "lon": 29.42915
  },
  {
    "id": "nc-poi-w944110259",
    "name": "Palace 8",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91325,
    "lon": 29.42897
  },
  {
    "id": "nc-poi-w944110260",
    "name": "Palace 9",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91351,
    "lon": 29.42886
  },
  {
    "id": "nc-poi-w944110261",
    "name": "Palace 10",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.9134,
    "lon": 29.42858
  },
  {
    "id": "nc-poi-w944110262",
    "name": "Palace 1",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91399,
    "lon": 29.42988
  },
  {
    "id": "nc-poi-w995458697",
    "name": "محطة وقود الوطنية",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 31.00617,
    "lon": 29.73717
  },
  {
    "id": "nc-poi-w1131416661",
    "name": "Villa 15 & 16",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.9121,
    "lon": 29.4278
  },
  {
    "id": "nc-poi-w1131416662",
    "name": "Villa 17 & 18",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91187,
    "lon": 29.42799
  },
  {
    "id": "nc-poi-w1131416663",
    "name": "Villa 19 & 20",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.9119,
    "lon": 29.42826
  },
  {
    "id": "nc-poi-w1131416665",
    "name": "Villa 21 & 22",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91204,
    "lon": 29.42849
  },
  {
    "id": "nc-poi-w1131416666",
    "name": "Villa 23 & 24",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91224,
    "lon": 29.42857
  },
  {
    "id": "nc-poi-w1131416667",
    "name": "Villa 25 & 26",
    "rawKind": "chalet",
    "category": "hotel",
    "lat": 30.91237,
    "lon": 29.42878
  },
  {
    "id": "nc-poi-w1131416668",
    "name": "Valenica Mosque",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.90855,
    "lon": 29.43025
  },
  {
    "id": "nc-poi-w1131416670",
    "name": "Valencia Mall",
    "rawKind": "mall",
    "category": "shop",
    "lat": 30.90911,
    "lon": 29.43201
  },
  {
    "id": "nc-poi-w1133084453",
    "name": "Sharks Band",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.85744,
    "lon": 28.9501
  },
  {
    "id": "nc-poi-w1156141657",
    "name": "او مول",
    "rawKind": "mall",
    "category": "shop",
    "lat": 30.8558,
    "lon": 28.95064
  },
  {
    "id": "nc-poi-w1180740124",
    "name": "نادى السمك",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.84454,
    "lon": 28.94602
  },
  {
    "id": "nc-poi-w1230425782",
    "name": "مسجد الماسة",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.84915,
    "lon": 28.94876
  },
  {
    "id": "nc-poi-w1271112799",
    "name": "Technology college in borg elarab",
    "rawKind": "university",
    "category": "education",
    "lat": 30.85777,
    "lon": 29.57161
  },
  {
    "id": "nc-poi-w1271115058",
    "name": "Universté Senghor",
    "rawKind": "university",
    "category": "education",
    "lat": 30.86504,
    "lon": 29.56567
  },
  {
    "id": "nc-poi-w1286232715",
    "name": "مدرسة منارة الصحراء الابتدائية المشتركة",
    "rawKind": "school",
    "category": "education",
    "lat": 31.0714,
    "lon": 29.84564
  },
  {
    "id": "nc-poi-w1326381383",
    "name": "جامعة العلمين الدولية",
    "rawKind": "university",
    "category": "education",
    "lat": 30.81412,
    "lon": 28.92965
  },
  {
    "id": "nc-poi-w1512938576",
    "name": "الجامعة المصرية اليابانية للعلوم والتكنولوجيا",
    "rawKind": "university",
    "category": "education",
    "lat": 30.85854,
    "lon": 29.56453
  },
  {
    "id": "nc-poi-w1521207869",
    "name": "فندق أزور وان إليفن",
    "rawKind": "hotel",
    "category": "hotel",
    "lat": 30.86537,
    "lon": 28.87867
  },
  {
    "id": "nc-poi-w1521354975",
    "name": "porto marina Rentals Apartments",
    "rawKind": "apartment",
    "category": "hotel",
    "lat": 30.82422,
    "lon": 29.00592
  },
  {
    "id": "nc-poi-w1525678372",
    "name": "مستشفى العلمين النموذجي",
    "rawKind": "hospital",
    "category": "health",
    "lat": 30.84302,
    "lon": 28.93936
  },
  {
    "id": "nc-poi-w1527872981",
    "name": "فندق ريكسوس بريميوم العلمين",
    "rawKind": "hotel",
    "category": "hotel",
    "lat": 30.85514,
    "lon": 28.95141
  },
  {
    "id": "nc-poi-w1528132403",
    "name": "المسرح المفتوح",
    "rawKind": "theatre",
    "category": "landmark",
    "lat": 30.81718,
    "lon": 28.92849
  },
  {
    "id": "nc-poi-w1530040557",
    "name": "المدينة التراثية",
    "rawKind": "attraction",
    "category": "landmark",
    "lat": 30.85117,
    "lon": 28.90264
  },
  {
    "id": "nc-poi-w1530040572",
    "name": "المسرح الروماني",
    "rawKind": "theatre",
    "category": "landmark",
    "lat": 30.8542,
    "lon": 28.90024
  },
  {
    "id": "nc-poi-w1530040573",
    "name": "متحف العلمين",
    "rawKind": "museum",
    "category": "landmark",
    "lat": 30.85083,
    "lon": 28.89677
  },
  {
    "id": "nc-poi-w1530040574",
    "name": "المكتبة الثقافية",
    "rawKind": "library",
    "category": "landmark",
    "lat": 30.84994,
    "lon": 28.89884
  },
  {
    "id": "nc-poi-w1530040577",
    "name": "أوبرا العلمين",
    "rawKind": "theatre",
    "category": "landmark",
    "lat": 30.84913,
    "lon": 28.90075
  },
  {
    "id": "nc-poi-w1530040580",
    "name": "كنيسة العلمين",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.8475,
    "lon": 28.90282
  },
  {
    "id": "nc-poi-w1530040591",
    "name": "مسجد مالك الملك",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.84931,
    "lon": 28.90779
  },
  {
    "id": "nc-poi-w1581974964",
    "name": "مسجد",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.8892,
    "lon": 29.57281
  },
  {
    "id": "sidi-man-1",
    "name": "مرآسي سيدي عبد الرحمن",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 30.962,
    "lon": 28.785
  },
  {
    "id": "sidi-man-2",
    "name": "هاسيندا باي سيدي عبد الرحمن",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 30.948,
    "lon": 28.792
  },
  {
    "id": "sidi-man-3",
    "name": "أمواج الساحل الشمالي",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 30.971,
    "lon": 28.732
  },
  {
    "id": "sidi-man-4",
    "name": "ستيلا سيدي عبد الرحمن",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 30.958,
    "lon": 28.772
  },
  {
    "id": "sidi-man-5",
    "name": "قرية بالي الساحل الشمالي",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 30.965,
    "lon": 28.712
  },
  {
    "id": "sidi-man-6",
    "name": "قرية بو إيلاند سيدي عبد الرحمن",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 30.968,
    "lon": 28.692
  },
  {
    "id": "sidi-man-7",
    "name": "مجمع سيدي عبد الرحمن التجاري",
    "rawKind": "mall",
    "category": "shop",
    "lat": 30.967,
    "lon": 28.739
  },
  {
    "id": "sidi-man-8",
    "name": "صيدلية العزبي سيدي عبد الرحمن",
    "rawKind": "pharmacy",
    "category": "health",
    "lat": 30.964,
    "lon": 28.745
  },
  {
    "id": "sidi-man-9",
    "name": "صيدلية سيف مراسي",
    "rawKind": "pharmacy",
    "category": "health",
    "lat": 30.961,
    "lon": 28.782
  },
  {
    "id": "sidi-man-10",
    "name": "سوبرماركت سعودي مراسي",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 30.963,
    "lon": 28.783
  },
  {
    "id": "sidi-man-11",
    "name": "مترو ماركت سيدي عبد الرحمن",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 30.966,
    "lon": 28.741
  },
  {
    "id": "sidi-man-12",
    "name": "جزارة اللحوم البلدية سيدي عبد الرحمن",
    "rawKind": "butcher",
    "category": "restaurant",
    "lat": 30.9655,
    "lon": 28.742
  },
  {
    "id": "sidi-man-13",
    "name": "مطعم وفريسكا سيدي عبد الرحمن",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.9685,
    "lon": 28.736
  },
  {
    "id": "sidi-man-14",
    "name": "كمين شرطة سيدي عبد الرحمن الرئيسي",
    "rawKind": "police",
    "category": "police",
    "lat": 30.9692,
    "lon": 28.7335
  },
  {
    "id": "sidi-man-15",
    "name": "ملاف (دوران) سيدي عبد الرحمن الغربي",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.972,
    "lon": 28.724
  },
  {
    "id": "sidi-man-16",
    "name": "ملاف (دوران) مراسي وسيدي عبد الرحمن",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.96,
    "lon": 28.79
  },
  {
    "id": "sidi-man-17",
    "name": "بوابة رسوم (كارته) سيدي عبد الرحمن",
    "rawKind": "toll_booth",
    "category": "toll",
    "lat": 30.975,
    "lon": 28.715
  },
  {
    "id": "sidi-man-18",
    "name": "محطة بنزين وطنية سيدي عبد الرحمن",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 30.968,
    "lon": 28.738
  },
  {
    "id": "sidi-man-19",
    "name": "مسجد سيدي عبد الرحمن الكبير",
    "rawKind": "place_of_worship",
    "category": "worship",
    "lat": 30.9675,
    "lon": 28.7405
  },
  {
    "id": "sidi-man-20",
    "name": "بنك مصر - فرع سيدي عبد الرحمن",
    "rawKind": "bank",
    "category": "bank",
    "lat": 30.966,
    "lon": 28.743
  },
  {
    "id": "mat-1",
    "name": "مرسى مطروح - المدينة الرئيسية",
    "rawKind": "city",
    "category": "landmark",
    "lat": 31.3543,
    "lon": 27.2373
  },
  {
    "id": "mat-2",
    "name": "شاطئ عجيبة",
    "rawKind": "beach",
    "category": "landmark",
    "lat": 31.412,
    "lon": 27.085
  },
  {
    "id": "mat-3",
    "name": "شاطئ الغرام",
    "rawKind": "beach",
    "category": "landmark",
    "lat": 31.385,
    "lon": 27.162
  },
  {
    "id": "mat-4",
    "name": "شاطئ الأبيض",
    "rawKind": "beach",
    "category": "landmark",
    "lat": 31.425,
    "lon": 27.112
  },
  {
    "id": "mat-5",
    "name": "شاطئ الليدو",
    "rawKind": "beach",
    "category": "landmark",
    "lat": 31.358,
    "lon": 27.242
  },
  {
    "id": "mat-6",
    "name": "مطعم حسني مرسى مطروح",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.351,
    "lon": 27.24
  },
  {
    "id": "mat-7",
    "name": "مطعم العمدة للمأكولات البدوية",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 31.353,
    "lon": 27.235
  },
  {
    "id": "mat-8",
    "name": "صيدلية العزبي مرسى مطروح",
    "rawKind": "pharmacy",
    "category": "health",
    "lat": 31.352,
    "lon": 27.238
  },
  {
    "id": "mat-9",
    "name": "كمين شرطة مطروح الغربي",
    "rawKind": "police",
    "category": "police",
    "lat": 31.365,
    "lon": 27.19
  },
  {
    "id": "mat-10",
    "name": "بوابة رسوم (كارته) مطروح",
    "rawKind": "toll_booth",
    "category": "toll",
    "lat": 31.33,
    "lon": 27.35
  },
  {
    "id": "ras-1",
    "name": "خليج رأس الحكمة الرئيسي",
    "rawKind": "bay",
    "category": "landmark",
    "lat": 31.135,
    "lon": 27.912
  },
  {
    "id": "ras-2",
    "name": "مفارق فوكا ورأس الحكمة",
    "rawKind": "highway",
    "category": "turning",
    "lat": 31.095,
    "lon": 28.312
  },
  {
    "id": "ras-3",
    "name": "كمين شرطة رأس الحكمة",
    "rawKind": "police",
    "category": "police",
    "lat": 31.11,
    "lon": 28.15
  },
  {
    "id": "ras-4",
    "name": "ملاف (دوران) رأس الحكمة 1",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.12,
    "lon": 28.05
  },
  {
    "id": "ras-5",
    "name": "ملاف (دوران) رأس الحكمة 2",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.128,
    "lon": 27.98
  },
  {
    "id": "ras-6",
    "name": "قرية سيلفر ساندس رأس الحكمة",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 31.115,
    "lon": 28.21
  },
  {
    "id": "ras-7",
    "name": "قرية سول رأس الحكمة (Soul)",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 31.125,
    "lon": 28.08
  },
  {
    "id": "ras-8",
    "name": "قرية جيفيرا رأس الحكمة",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 31.108,
    "lon": 28.45
  },
  {
    "id": "ras-9",
    "name": "قرية ماونتن فيو راس الحكمة",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 31.102,
    "lon": 28.52
  },
  {
    "id": "ras-10",
    "name": "قرية سوان ليك الساحل الشمالي",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 31.078,
    "lon": 28.065
  },
  {
    "id": "dab-1",
    "name": "مدينة الضبعة",
    "rawKind": "town",
    "category": "landmark",
    "lat": 31.025,
    "lon": 28.412
  },
  {
    "id": "dab-2",
    "name": "محطة نووية الضبعة",
    "rawKind": "works",
    "category": "landmark",
    "lat": 31.045,
    "lon": 28.485
  },
  {
    "id": "dab-3",
    "name": "طريق فوكا الرئيسي",
    "rawKind": "highway",
    "category": "turning",
    "lat": 30.82,
    "lon": 28.92
  },
  {
    "id": "dab-4",
    "name": "كمين شرطة الضبعة",
    "rawKind": "police",
    "category": "police",
    "lat": 31.03,
    "lon": 28.38
  },
  {
    "id": "dab-5",
    "name": "ملاف (دوران) الضبعة",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.02,
    "lon": 28.43
  },
  {
    "id": "dab-6",
    "name": "محطة بنزين وطنية الضبعة",
    "rawKind": "fuel",
    "category": "fuel",
    "lat": 31.022,
    "lon": 28.418
  },
  {
    "id": "alm-1",
    "name": "مدينة العلمين الجديدة وأبراجها",
    "rawKind": "city",
    "category": "landmark",
    "lat": 30.865,
    "lon": 28.952
  },
  {
    "id": "alm-2",
    "name": "مارينا العلمين (بوابة 1 الي 7)",
    "rawKind": "resort",
    "category": "hotel",
    "lat": 30.835,
    "lon": 28.975
  },
  {
    "id": "alm-3",
    "name": "متحف العلمين العسكري",
    "rawKind": "museum",
    "category": "landmark",
    "lat": 30.842,
    "lon": 28.961
  },
  {
    "id": "alm-4",
    "name": "كمين شرطة مارينا والعلمين",
    "rawKind": "police",
    "category": "police",
    "lat": 30.85,
    "lon": 28.98
  },
  {
    "id": "alm-5",
    "name": "بوابة رسوم (كارته) العلمين",
    "rawKind": "toll_booth",
    "category": "toll",
    "lat": 30.838,
    "lon": 29.02
  },
  {
    "id": "alm-6",
    "name": "ملاف (دوران) مارينا العلمين",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.84,
    "lon": 28.99
  },
  {
    "id": "alm-7",
    "name": "باسم ماركت مارينا",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 30.836,
    "lon": 28.972
  },
  {
    "id": "ham-1",
    "name": "مدينة الحمام",
    "rawKind": "town",
    "category": "landmark",
    "lat": 30.852,
    "lon": 29.382
  },
  {
    "id": "ham-2",
    "name": "كمين شرطة الحمام",
    "rawKind": "police",
    "category": "police",
    "lat": 30.86,
    "lon": 29.37
  },
  {
    "id": "ham-3",
    "name": "ملاف (دوران) الحمام",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 30.855,
    "lon": 29.39
  },
  {
    "id": "kri-1",
    "name": "منطقة كرير وأبو تلات",
    "rawKind": "suburb",
    "category": "landmark",
    "lat": 31.078,
    "lon": 29.734
  },
  {
    "id": "kri-2",
    "name": "كمين كارته الكيلو 21 (العجمي)",
    "rawKind": "police",
    "category": "police",
    "lat": 31.082,
    "lon": 29.742
  },
  {
    "id": "kri-3",
    "name": "بوابة رسوم الكيلو 21",
    "rawKind": "toll_booth",
    "category": "toll",
    "lat": 31.083,
    "lon": 29.745
  },
  {
    "id": "kri-4",
    "name": "ملاف (دوران) الكيلو 21",
    "rawKind": "turning_circle",
    "category": "turning",
    "lat": 31.075,
    "lon": 29.728
  },
  {
    "id": "kri-5",
    "name": "سوبرماركت زهران الكيلو 21",
    "rawKind": "supermarket",
    "category": "shop",
    "lat": 31.018,
    "lon": 29.633
  },
  {
    "id": "kri-6",
    "name": "صيدلية العزبي الكيلو 21",
    "rawKind": "pharmacy",
    "category": "health",
    "lat": 31.076,
    "lon": 29.732
  },
  {
    "id": "req-1",
    "name": "شارع 20 - سيدي عبد الرحمن",
    "rawKind": "residential",
    "category": "shop",
    "lat": 30.9645,
    "lon": 28.7489
  },
  {
    "id": "req-2",
    "name": "شارع سيدي عبد الرحمن الرئيسي",
    "rawKind": "primary",
    "category": "shop",
    "lat": 30.967,
    "lon": 28.741
  },
  {
    "id": "req-3",
    "name": "مطعم وجزارة فرج (سيدي عبد الرحمن)",
    "rawKind": "butcher",
    "category": "restaurant",
    "lat": 30.9662,
    "lon": 28.7445
  },
  {
    "id": "req-4",
    "name": "Sorriso Italian Cafe & Restaurant",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.968,
    "lon": 28.739
  },
  {
    "id": "req-5",
    "name": "كافيه الجن (سيدي عبد الرحمن)",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 30.9652,
    "lon": 28.7425
  },
  {
    "id": "req-6",
    "name": "مطعم ع الرايق",
    "rawKind": "restaurant",
    "category": "restaurant",
    "lat": 30.969,
    "lon": 28.735
  },
  {
    "id": "req-7",
    "name": "كافية فيكتوريا",
    "rawKind": "cafe",
    "category": "cafe",
    "lat": 30.9635,
    "lon": 28.747
  }
];
