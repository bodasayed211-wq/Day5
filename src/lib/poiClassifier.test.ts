import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleMapsLinks,
  buildViewportGridCells,
  extractVectorFeaturePoi,
  filterPoisByCategory,
  formatRawPoiKind,
  isValidBoundingBox,
  mapOsmTagsToPoiCategory,
  mergeAndDedupePois,
  normalizePoiName,
  searchPoisList,
} from './poiClassifier';
import type {NorthCoastPoi} from '../data/northCoastPois';

test('mapOsmTagsToPoiCategory classifies restaurants, cafes, shops, health, hotels, fuel, banks, worship, turning', () => {
  assert.equal(mapOsmTagsToPoiCategory({amenity: 'restaurant'}), 'restaurant');
  assert.equal(mapOsmTagsToPoiCategory({amenity: 'fast_food'}), 'restaurant');
  assert.equal(mapOsmTagsToPoiCategory({shop: 'butcher'}), 'restaurant');
  assert.equal(mapOsmTagsToPoiCategory({shop: 'bakery'}), 'restaurant');
  assert.equal(mapOsmTagsToPoiCategory({amenity: 'cafe'}), 'cafe');
  assert.equal(mapOsmTagsToPoiCategory({amenity: 'ice_cream'}), 'cafe');
  assert.equal(mapOsmTagsToPoiCategory({shop: 'supermarket'}), 'shop');
  assert.equal(mapOsmTagsToPoiCategory({shop: 'mobile_phone'}), 'shop');
  assert.equal(mapOsmTagsToPoiCategory({amenity: 'car_repair'}), 'shop');
  assert.equal(mapOsmTagsToPoiCategory({craft: 'carpenter'}), 'shop');
  assert.equal(mapOsmTagsToPoiCategory({amenity: 'pharmacy'}), 'health');
  assert.equal(mapOsmTagsToPoiCategory({healthcare: 'clinic'}), 'health');
  assert.equal(mapOsmTagsToPoiCategory({tourism: 'hotel'}), 'hotel');
  assert.equal(mapOsmTagsToPoiCategory({leisure: 'beach_resort'}), 'hotel');
  assert.equal(mapOsmTagsToPoiCategory({amenity: 'fuel'}), 'fuel');
  assert.equal(mapOsmTagsToPoiCategory({amenity: 'atm'}), 'bank');
  assert.equal(mapOsmTagsToPoiCategory({amenity: 'place_of_worship'}), 'worship');
  assert.equal(mapOsmTagsToPoiCategory({highway: 'turning_circle'}), 'turning');
  assert.equal(mapOsmTagsToPoiCategory({barrier: 'toll_booth'}), 'toll');
  assert.equal(mapOsmTagsToPoiCategory({amenity: 'police'}), 'police');
});

test('normalizePoiName handles Arabic alef/teh marbuta/diacritics consistently', () => {
  assert.equal(normalizePoiName('أبو عبده كافية'), normalizePoiName('ابو عبده كافيه'));
  assert.equal(normalizePoiName('مَطْعَمٌ أسماك'), 'مطعم اسماك');
});

test('mergeAndDedupePois deduplicates nearby identical names and enriches metadata', () => {
  const base: NorthCoastPoi[] = [
    {
      id: 'b1',
      name: 'أسماك ناصر',
      rawKind: 'restaurant',
      category: 'restaurant',
      lat: 30.8286,
      lon: 28.9561,
    },
  ];
  const incoming: NorthCoastPoi[] = [
    {
      id: 'i1',
      name: 'اسماك ناصر',
      rawKind: 'restaurant',
      category: 'restaurant',
      lat: 30.82865,
      lon: 28.95615,
      phone: '+201000000000',
      openingHours: 'Mo-Su 10:00-23:00',
    },
    {
      id: 'i2',
      name: 'تنورة كافيه',
      rawKind: 'cafe',
      category: 'cafe',
      lat: 30.83186,
      lon: 28.96365,
    },
  ];

  const {merged, addedCount} = mergeAndDedupePois(base, incoming);
  assert.equal(addedCount, 1);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].phone, '+201000000000');
  assert.equal(merged[0].openingHours, 'Mo-Su 10:00-23:00');
});

test('filterPoisByCategory hides traffic clutter by default when ALL is selected unless enabled', () => {
  const sample: NorthCoastPoi[] = [
    {id: '1', name: 'مطعم', rawKind: 'restaurant', category: 'restaurant', lat: 30.8, lon: 28.9},
    {id: '2', name: 'ملاف', rawKind: 'turning_circle', category: 'turning', lat: 30.81, lon: 28.91},
    {id: '3', name: 'بوابة', rawKind: 'toll_booth', category: 'toll', lat: 30.82, lon: 28.92},
    {id: '4', name: 'زهران', rawKind: 'supermarket', category: 'shop', lat: 30.83, lon: 28.93},
  ];
  assert.equal(filterPoisByCategory(sample, 'ALL', false).length, 2);
  assert.equal(filterPoisByCategory(sample, 'ALL', true).length, 4);
  assert.equal(filterPoisByCategory(sample, 'shop', false).length, 1);
  assert.equal(filterPoisByCategory(sample, 'restaurant', false).length, 1);
});

test('isValidBoundingBox and buildViewportGridCells validate and prioritize center cells', () => {
  assert.equal(isValidBoundingBox(30.8, 28.9, 30.9, 29.0), true);
  assert.equal(isValidBoundingBox(31.0, 28.9, 30.9, 29.0), false);
  assert.equal(isValidBoundingBox(NaN, 28.9, 30.9, 29.0), false);

  const cells = buildViewportGridCells({south: 30.8, west: 28.9, north: 30.89, east: 28.99}, 0.03, 4);
  assert.equal(cells.length, 4);
  assert.ok(cells[0].south >= 30.8 && cells[0].north <= 30.9);
});

test('extractVectorFeaturePoi converts OpenMapTiles vector POI features accurately', () => {
  const poi = extractVectorFeaturePoi(
    {'name:ar': 'مطعم قصر الكبابجي', class: 'restaurant', subclass: 'restaurant'},
    30.83,
    28.96,
  );
  assert.ok(poi);
  assert.equal(poi?.name, 'مطعم قصر الكبابجي');
  assert.equal(poi?.category, 'restaurant');
  assert.equal(poi?.source, 'vector');

  const empty = extractVectorFeaturePoi({class: 'restaurant'}, 30.83, 28.96);
  assert.equal(empty, null);
});

test('formatRawPoiKind and searchPoisList and buildGoogleMapsLinks work as expected', () => {
  assert.equal(formatRawPoiKind('supermarket', true), 'سوبر ماركت');
  assert.equal(formatRawPoiKind('pharmacy', false), 'Pharmacy');

  const links = buildGoogleMapsLinks(30.8286, 28.9561, 'أسماك ناصر');
  assert.ok(links.placeUrl.includes('google.com/maps/search/'));
  assert.ok(links.directionsUrl.includes('30.828600,28.956100'));

  const results = searchPoisList(
    [
      {id: '1', name: 'أسماك ناصر', rawKind: 'restaurant', category: 'restaurant', lat: 30.8, lon: 28.9},
      {id: '2', name: 'ملاف (دوران للخلف)', rawKind: 'turning_circle', category: 'turning', lat: 30.8, lon: 28.9},
      {id: '3', name: 'سوبر ماركت زهران', rawKind: 'supermarket', category: 'shop', lat: 30.8, lon: 28.9},
    ],
    'ماركت',
    10,
  );
  assert.equal(results.length, 1);
  assert.equal(results[0].id, '3');
});
