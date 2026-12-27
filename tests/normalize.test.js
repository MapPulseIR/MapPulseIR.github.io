'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const norm = require('../src/shared/normalize.js');
const exporters = require('../src/shared/exporters.js');
const i18n = require('../src/shared/i18n.js');

test('toLatinDigits converts Persian and Arabic numerals', () => {
  assert.equal(norm.toLatinDigits('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789');
  assert.equal(norm.toLatinDigits('٠٢١-٨٨٧٧٦٦٥٥'), '021-88776655');
});

test('normalizePhone and classifyPhone handle mobile and landline formats', () => {
  assert.equal(norm.normalizePhone('+98 912 345 6789'), '09123456789');
  assert.equal(norm.normalizePhone('00989123456789'), '09123456789');
  assert.equal(norm.normalizePhone('۰۲۱-۸۸۷۷۶۶۵۵'), '02188776655');
  assert.equal(norm.normalizePhone('9123456789'), '09123456789');
  assert.equal(norm.normalizePhone('123'), '');

  assert.equal(norm.classifyPhone('09123456789'), 'mobile');
  assert.equal(norm.classifyPhone('02188776655'), 'landline');
  assert.equal(norm.classifyPhone(''), 'none');
});

test('extractPhones finds multiple unique phones in text', () => {
  const phones = norm.extractPhones('تماس: ۰۲۱-۲۲۳۳۴۴۵۵ یا +98 912 111 2233 و 02122334455');
  assert.deepEqual(phones, ['02122334455', '09121112233']);
});

test('parseRating and parseReviewsCount handle Persian and English values', () => {
  assert.equal(norm.parseRating('۴٫۶ از ۵'), 4.6);
  assert.equal(norm.parseRating('4.8 stars'), 4.8);
  assert.equal(norm.parseRating('9.9'), null);

  assert.equal(norm.parseReviewsCount('(۱,۲۳۴)'), 1234);
  assert.equal(norm.parseReviewsCount('1.5K reviews'), 1500);
  assert.equal(norm.parseReviewsCount('۴۵ نظر'), 45);
});

test('parseCoordinatesFromUrl parses Google Maps, Neshan, Balad, and OSM URLs', () => {
  const gmPin = norm.parseCoordinatesFromUrl(
    'https://www.google.com/maps/place/Test/@35.7000,51.4000,15z/data=!3d35.757512!4d51.410023'
  );
  assert.deepEqual(gmPin, { latitude: 35.757512, longitude: 51.410023 });

  const gmAt = norm.parseCoordinatesFromUrl('https://www.google.com/maps/search/cafe/@35.7219,51.3347,13z');
  assert.deepEqual(gmAt, { latitude: 35.7219, longitude: 51.3347 });

  const neshan = norm.parseCoordinatesFromUrl('https://neshan.org/maps#c35.6892-51.3890-14z-0p');
  assert.deepEqual(neshan, { latitude: 35.6892, longitude: 51.389 });

  const balad = norm.parseCoordinatesFromUrl('https://balad.ir/p/test#15/35.715298/51.404343');
  assert.deepEqual(balad, { latitude: 35.715298, longitude: 51.404343 });

  const osm = norm.parseCoordinatesFromUrl('https://www.openstreetmap.org/#map=16/35.7219/51.3347');
  assert.deepEqual(osm, { latitude: 35.7219, longitude: 51.3347 });
});

test('extractContactInfoFromHtml extracts email, Instagram, Telegram, and WhatsApp', () => {
  const html = `
    <a href="mailto:info@tehrancafe.ir">Email</a>
    <a href="https://www.instagram.com/tehran_cafe/">IG</a>
    <a href="https://t.me/tehran_cafe_channel">TG</a>
    <a href="https://wa.me/+989123456789">WA</a>
  `;
  const found = norm.extractContactInfoFromHtml(html);
  assert.equal(found.email, 'info@tehrancafe.ir');
  assert.equal(found.instagram, 'https://instagram.com/tehran_cafe');
  assert.equal(found.telegram, 'https://t.me/tehran_cafe_channel');
  assert.equal(found.whatsapp, 'https://wa.me/989123456789');
});

test('detectProviderFromUrl recognizes Google Maps, Neshan, Balad, and OSM', () => {
  assert.equal(norm.detectProviderFromUrl('https://www.google.com/maps/search/cafe').id, 'google_maps');
  assert.equal(norm.detectProviderFromUrl('https://neshan.org/maps/search/cafe').id, 'neshan');
  assert.equal(norm.detectProviderFromUrl('https://balad.ir/search?query=cafe').id, 'balad');
  assert.equal(norm.detectProviderFromUrl('https://www.openstreetmap.org/search?query=cafe').id, 'osm');
  assert.equal(norm.detectProviderFromUrl('https://example.com'), null);
});

test('generateGridPoints and buildQueueTasks create cross-platform grid queue', () => {
  const pts = norm.generateGridPoints(35.6892, 51.389, 4, 2);
  assert.equal(pts.length, 4);

  const tasks = norm.buildQueueTasks({
    keywords: ['کافه'],
    providerIds: ['google_maps', 'neshan', 'balad'],
    gridEnabled: true,
    centerLat: 35.6892,
    centerLng: 51.389,
    radiusKm: 4,
    gridSize: 2
  });
  assert.equal(tasks.length, 12);
  assert.ok(tasks[0].url.includes('google.com/maps/search'));
  assert.ok(tasks[4].url.includes('neshan.org/maps/search'));
  assert.ok(tasks[8].url.includes('balad.ir/search'));
});

test('dedupePlaces merges richer details instead of duplicating', () => {
  const first = norm.finalizePlace({
    name: 'کافه نمونه',
    phone: '09123456789',
    rating: 4.5,
    platform: 'google_maps'
  });
  const second = norm.finalizePlace({
    name: 'کافه نمونه',
    phone: '+98 912 345 6789',
    email: 'hello@namoone.ir',
    address: 'تهران، خیابان ولیعصر، پلاک ۱۰',
    website: 'https://instagram.com/namoone_cafe',
    platform: 'neshan'
  });

  const res = norm.dedupePlaces([first], [second]);
  assert.equal(res.places.length, 1);
  assert.equal(res.added, 0);
  assert.equal(res.updated, 1);
  assert.equal(res.places[0].email, 'hello@namoone.ir');
  assert.equal(res.places[0].instagram, 'https://instagram.com/namoone_cafe');
  assert.ok(res.places[0].leadScore > first.leadScore);
});

test('computeStats accurately summarizes platforms, phones, and ratings', () => {
  const p1 = norm.finalizePlace({ name: 'A', phone: '09123456789', rating: 4.7, platform: 'google_maps' });
  const p2 = norm.finalizePlace({ name: 'B', phone: '02188776655', email: 'b@test.ir', rating: 4.2, platform: 'neshan' });
  const s = norm.computeStats([p1, p2]);
  assert.equal(s.total, 2);
  assert.equal(s.mobile, 1);
  assert.equal(s.landline, 1);
  assert.equal(s.withEmail, 1);
  assert.equal(s.byPlatform.google_maps, 1);
  assert.equal(s.byPlatform.neshan, 1);
  assert.equal(s.ratingBuckets['4.5+'], 1);
  assert.equal(s.ratingBuckets['4.0-4.4'], 1);
});

test('toCsv supports FA/EN headers, UTF-8 BOM, and prevents formula injection', () => {
  const place = norm.finalizePlace({
    name: 'کافه "آبی"',
    address: '=SUM(A1:A2)',
    phone: '02188776655',
    platform: 'balad'
  });
  const csvFa = norm.toCsv([place], ['name', 'address', 'phone'], undefined, 'fa');
  assert.ok(csvFa.startsWith('\uFEFF'));
  assert.ok(csvFa.includes('نام,شماره تماس,آدرس'));
  assert.ok(csvFa.includes('"کافه ""آبی"""'));
  assert.ok(csvFa.includes("'=SUM(A1:A2)"));

  const csvEn = norm.toCsv([place], ['name', 'address', 'phone'], undefined, 'en');
  assert.ok(csvEn.includes('Name,Phone,Address'));
});

test('toXlsxBytes produces valid ZIP-based Excel workbook and toVcard exports contacts', () => {
  const place = norm.finalizePlace({
    name: 'کافه تست',
    phone: '09123456789',
    email: 'test@cafe.ir',
    rating: 4.8,
    platform: 'google_maps'
  });

  const bytes = exporters.toXlsxBytes([place], ['name', 'phone', 'rating'], undefined, 'fa');
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.length > 500);
  // ZIP local file header signature: PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const vcf = exporters.toVcard([place]);
  assert.ok(vcf.includes('BEGIN:VCARD'));
  assert.ok(vcf.includes('FN:کافه تست'));
  assert.ok(vcf.includes('TEL;TYPE=WORK,VOICE:09123456789'));
  assert.ok(vcf.includes('EMAIL;TYPE=WORK:test@cafe.ir'));
  assert.ok(vcf.includes('END:VCARD'));
});

test('i18n exposes matching keys for FA and EN', () => {
  const faKeys = Object.keys(i18n.DICT.fa).sort();
  const enKeys = Object.keys(i18n.DICT.en).sort();
  assert.deepEqual(faKeys, enKeys);
});

test('detectChains identifies duplicate branches by name or website domain', () => {
  const a = norm.finalizePlace({ name: 'کافه لمیز', website: 'https://lamiz.ir/branch1', phone: '02111111111', platform: 'google_maps' });
  const b = norm.finalizePlace({ name: 'کافه لمیز ونک', website: 'https://www.lamiz.ir/branch2', phone: '02122222222', platform: 'neshan' });
  const c = norm.finalizePlace({ name: 'رستوران تک', phone: '02133333333', platform: 'balad' });
  const chains = norm.detectChains([a, b, c]);
  assert.equal(chains.get(a.id), 2);
  assert.equal(chains.get(b.id), 2);
  assert.equal(chains.has(c.id), false);
});

test('computePlatformComparison aggregates count, mobile%, avgRating, avgScore', () => {
  const p1 = norm.finalizePlace({ name: 'A', phone: '09123456789', rating: 4.8, platform: 'google_maps' });
  const p2 = norm.finalizePlace({ name: 'B', phone: '02188776655', rating: 4.0, platform: 'google_maps' });
  const comp = norm.computePlatformComparison([p1, p2]);
  const gm = comp.find((x) => x.id === 'google_maps');
  assert.equal(gm.total, 2);
  assert.equal(gm.mobilePct, 50);
  assert.equal(gm.avgRating, 4.4);
});

test('renderSmsTemplate substitutes placeholders cleanly', () => {
  const msg = norm.renderSmsTemplate('سلام {name} ({category}) در {city}', { name: 'کافه آبی', category: 'کافه' }, 'تهران');
  assert.equal(msg, 'سلام کافه آبی (کافه) در تهران');
});

test('generateGridPoints supports circle, rectangle, and polygon shapes', () => {
  const rect = norm.generateGridPoints(35.6892, 51.389, 4, 3, 'rectangle');
  const circ = norm.generateGridPoints(35.6892, 51.389, 4, 3, 'circle');
  const poly = norm.generateGridPoints(35.6892, 51.389, 4, 3, 'polygon');
  assert.equal(rect.length, 9);
  assert.ok(circ.length <= rect.length && circ.length > 0);
  assert.ok(poly.length <= rect.length && poly.length > 0);
});

test('custom score weights recalculate leadScore accurately', () => {
  const p = norm.finalizePlace({ name: 'Test', phone: '09123456789', platform: 'google_maps' }, {}, { name: 10, mobile: 50 });
  assert.equal(p.leadScore, 60);
});

test('toGeoJson and toKml export valid geospatial formats', () => {
  const p = norm.finalizePlace({ name: 'کافه تست', latitude: 35.7219, longitude: 51.3347, phone: '09123456789', platform: 'google_maps' });
  const gj = JSON.parse(exporters.toGeoJson([p]));
  assert.equal(gj.type, 'FeatureCollection');
  assert.equal(gj.features.length, 1);
  assert.deepEqual(gj.features[0].geometry.coordinates, [51.3347, 35.7219]);

  const kml = exporters.toKml([p]);
  assert.ok(kml.includes('<kml'));
  assert.ok(kml.includes('<coordinates>51.3347,35.7219,0</coordinates>'));
});
