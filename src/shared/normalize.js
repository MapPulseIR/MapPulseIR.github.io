(function (root) {
  'use strict';

  const MP = (root.MapPulse = root.MapPulse || {});
  const constants =
    MP.constants ||
    (typeof require !== 'undefined' ? require('./constants.js') : { PROVIDERS: {}, EXPORT_COLUMNS: [] });

  const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  function toLatinDigits(input) {
    if (input == null) return '';
    return String(input)
      .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
  }

  function cleanText(input) {
    if (input == null) return '';
    return String(input)
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizePhone(raw) {
    const cleaned = toLatinDigits(cleanText(raw));
    if (!cleaned) return '';

    let digits = cleaned.replace(/[^\d+]/g, '');
    if (!digits) return '';

    if (digits.startsWith('0098')) {
      digits = '0' + digits.slice(4);
    } else if (digits.startsWith('+98')) {
      digits = '0' + digits.slice(3);
    } else if (digits.startsWith('98') && digits.length >= 11 && digits.length <= 12) {
      digits = '0' + digits.slice(2);
    }

    if (digits.startsWith('+')) {
      digits = '+' + digits.slice(1).replace(/\+/g, '');
    } else {
      digits = digits.replace(/\+/g, '');
    }

    const numericLen = digits.replace(/\D/g, '').length;
    if (numericLen < 7 || numericLen > 15) return '';

    if (/^9\d{9}$/.test(digits)) {
      digits = '0' + digits;
    }

    return digits;
  }

  function isMobilePhone(phone) {
    const p = normalizePhone(phone);
    return /^09\d{9}$/.test(p);
  }

  function classifyPhone(phone) {
    const p = normalizePhone(phone);
    if (!p) return 'none';
    if (/^09\d{9}$/.test(p)) return 'mobile';
    return 'landline';
  }

  function extractPhones(text) {
    const src = toLatinDigits(cleanText(text));
    if (!src) return [];

    const candidates = src.match(/(?:\+|00)?\d[\d\s\-().]{6,18}\d/g) || [];
    const seen = new Set();
    const out = [];

    for (const c of candidates) {
      const normalized = normalizePhone(c);
      if (normalized && !seen.has(normalized)) {
        seen.add(normalized);
        out.push(normalized);
      }
    }
    return out;
  }

  function parseRating(input) {
    const s = toLatinDigits(cleanText(input));
    if (!s) return null;
    const normalized = s.replace(/٫/g, '.').replace(/(\d),(\d)/g, '$1.$2');
    const match = normalized.match(/\b([0-5](?:\.\d{1,2})?)\b/);
    if (!match) return null;
    const val = parseFloat(match[1]);
    if (!Number.isFinite(val) || val < 0 || val > 5) return null;
    return Math.round(val * 10) / 10;
  }

  function parseReviewsCount(input) {
    const s = toLatinDigits(cleanText(input));
    if (!s) return null;

    const kMatch = s.match(/(\d+(?:[.,]\d+)?)\s*([kKmM])\b/);
    if (kMatch) {
      const num = parseFloat(kMatch[1].replace(',', '.'));
      const mult = kMatch[2].toLowerCase() === 'm' ? 1_000_000 : 1_000;
      return Math.round(num * mult);
    }

    const stripped = s.replace(/[,٬\s]/g, '');
    const parenMatch = stripped.match(/\((\d+)\)/);
    if (parenMatch) return parseInt(parenMatch[1], 10);

    const intMatch = stripped.match(/(\d+)/);
    if (!intMatch) return null;
    const val = parseInt(intMatch[1], 10);
    return Number.isFinite(val) ? val : null;
  }

  function isValidCoord(lat, lng) {
    return (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180 &&
      !(lat === 0 && lng === 0)
    );
  }

  function parseCoordinatesFromUrl(url) {
    if (!url) return { latitude: null, longitude: null };
    const s = String(url);

    const pinMatch = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    if (pinMatch) {
      const lat = parseFloat(pinMatch[1]);
      const lng = parseFloat(pinMatch[2]);
      if (isValidCoord(lat, lng)) return { latitude: lat, longitude: lng };
    }

    const atMatch = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (atMatch) {
      const lat = parseFloat(atMatch[1]);
      const lng = parseFloat(atMatch[2]);
      if (isValidCoord(lat, lng)) return { latitude: lat, longitude: lng };
    }

    const neshanMatch = s.match(/#c(-?\d+\.\d+)-(-?\d+\.\d+)/i);
    if (neshanMatch) {
      const lat = parseFloat(neshanMatch[1]);
      const lng = parseFloat(neshanMatch[2]);
      if (isValidCoord(lat, lng)) return { latitude: lat, longitude: lng };
    }

    const osmMatch = s.match(/#map=\d+\/(-?\d+\.\d+)\/(-?\d+\.\d+)/i);
    if (osmMatch) {
      const lat = parseFloat(osmMatch[1]);
      const lng = parseFloat(osmMatch[2]);
      if (isValidCoord(lat, lng)) return { latitude: lat, longitude: lng };
    }

    const baladMatch = s.match(/#(?:\d+(?:\.\d+)?)\/(-?\d+\.\d+)\/(-?\d+\.\d+)/);
    if (baladMatch) {
      const lat = parseFloat(baladMatch[1]);
      const lng = parseFloat(baladMatch[2]);
      if (isValidCoord(lat, lng)) return { latitude: lat, longitude: lng };
    }

    try {
      const parsed = new URL(s);
      const latParam = parsed.searchParams.get('lat') || parsed.searchParams.get('latitude');
      const lngParam =
        parsed.searchParams.get('lng') ||
        parsed.searchParams.get('lon') ||
        parsed.searchParams.get('longitude');
      if (latParam && lngParam) {
        const lat = parseFloat(latParam);
        const lng = parseFloat(lngParam);
        if (isValidCoord(lat, lng)) return { latitude: lat, longitude: lng };
      }
      const ll = parsed.searchParams.get('ll') || parsed.searchParams.get('center');
      if (ll) {
        const parts = ll.split(',').map((p) => parseFloat(p.trim()));
        if (parts.length >= 2 && isValidCoord(parts[0], parts[1])) {
          return { latitude: parts[0], longitude: parts[1] };
        }
      }
    } catch {
      // Ignore malformed URLs
    }

    return { latitude: null, longitude: null };
  }

  function extractInstagram(input) {
    if (!input) return '';
    const s = cleanText(input);
    const urlMatch = s.match(/https?:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9_.]+)/i);
    if (urlMatch) {
      const handle = urlMatch[1];
      if (!['p', 'reel', 'explore', 'stories', 'tv', 'accounts'].includes(handle.toLowerCase())) {
        return `https://instagram.com/${handle}`;
      }
    }
    const bareMatch = s.match(/(?:^|\s)instagram\.com\/([A-Za-z0-9_.]+)/i);
    if (bareMatch) {
      const handle = bareMatch[1];
      if (!['p', 'reel', 'explore', 'stories', 'tv', 'accounts'].includes(handle.toLowerCase())) {
        return `https://instagram.com/${handle}`;
      }
    }
    return '';
  }

  function extractTelegram(input) {
    if (!input) return '';
    const s = cleanText(input);
    const match = s.match(/https?:\/\/(?:www\.)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{4,})/i);
    if (match && !['share', 's', 'joinchat', 'addstickers'].includes(match[1].toLowerCase())) {
      return `https://t.me/${match[1]}`;
    }
    return '';
  }

  function extractWhatsapp(input) {
    if (!input) return '';
    const s = cleanText(input);
    const waMatch = s.match(/https?:\/\/(?:api\.whatsapp\.com\/send\?phone=|wa\.me\/)(\+?\d{7,15})/i);
    if (waMatch) return `https://wa.me/${waMatch[1].replace(/^\+/, '')}`;
    return '';
  }

  function extractEmail(input) {
    if (!input) return '';
    const s = String(input);
    const match = s.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (!match) return '';
    const email = match[0].toLowerCase();
    if (/\.(png|jpg|jpeg|gif|svg|webp|css|js)$/i.test(email)) return '';
    if (/example\.com|sentry\.io|wixpress\.com/i.test(email)) return '';
    return email;
  }

  function extractContactInfoFromHtml(html) {
    if (!html) return {};
    const src = String(html);
    const mailtoMatch = src.match(/mailto:([^"'>?\s]+)/i);
    const email = (mailtoMatch && extractEmail(mailtoMatch[1])) || extractEmail(src);
    const instagram = extractInstagram(src);
    const telegram = extractTelegram(src);
    const whatsapp = extractWhatsapp(src);
    return { email, instagram, telegram, whatsapp };
  }

  function normalizeUrl(input) {
    const s = cleanText(input);
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(s)) return `https://${s}`;
    return '';
  }

  function normalizeNameForKey(name) {
    return toLatinDigits(cleanText(name))
      .toLowerCase()
      .replace(/[يى]/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/[\u064B-\u0652]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, '');
  }

  function calculateLeadScore(place, customWeights) {
    if (!place || typeof place !== 'object') return 0;
    const w = { ...(constants.DEFAULT_SCORE_WEIGHTS || {}), ...(customWeights || {}) };
    let score = 0;
    if (cleanText(place.name)) score += Number(w.name) || 0;
    const phoneKind = classifyPhone(place.phone);
    if (phoneKind === 'mobile') score += Number(w.mobile) || 0;
    else if (phoneKind === 'landline') score += Number(w.landline) || 0;
    if (cleanText(place.address)) score += Number(w.address) || 0;
    if (cleanText(place.website)) score += Number(w.website) || 0;
    if (cleanText(place.email)) score += Number(w.email) || 0;
    if (cleanText(place.instagram) || cleanText(place.telegram) || cleanText(place.whatsapp)) {
      score += Number(w.social) || 0;
    }
    if (place.rating != null && Number.isFinite(Number(place.rating))) score += Number(w.rating) || 0;
    if (place.reviewsCount != null && Number(place.reviewsCount) > 0) score += Number(w.reviews) || 0;
    if (cleanText(place.workingHours)) score += Number(w.hours) || 0;
    if (place.latitude != null && place.longitude != null) score += Number(w.coords) || 0;
    return Math.min(100, Math.round(score));
  }

  function finalizePlace(raw, fallbackMeta = {}, customWeights) {
    const platform = raw.platform || fallbackMeta.platform || 'unknown';
    const provider = constants.PROVIDERS[platform];
    const phone = normalizePhone(raw.phone) || extractPhones(raw.phone || '').join(' / ');
    const website = normalizeUrl(raw.website);
    const instagram = extractInstagram(raw.instagram || '') || extractInstagram(website);
    const telegram = extractTelegram(raw.telegram || '') || extractTelegram(website);
    const whatsapp = extractWhatsapp(raw.whatsapp || '') || extractWhatsapp(website);
    const email = extractEmail(raw.email || '');

    let latitude = raw.latitude != null && Number.isFinite(Number(raw.latitude)) ? Number(raw.latitude) : null;
    let longitude =
      raw.longitude != null && Number.isFinite(Number(raw.longitude)) ? Number(raw.longitude) : null;
    if (!isValidCoord(latitude, longitude)) {
      const fromUrl = parseCoordinatesFromUrl(raw.placeUrl);
      latitude = fromUrl.latitude;
      longitude = fromUrl.longitude;
    }

    const isSocialOnly =
      website && /instagram\.com|t\.me|telegram\.me|wa\.me|whatsapp\.com/i.test(website);

    const place = {
      id: raw.id || '',
      name: cleanText(raw.name),
      category: cleanText(raw.category),
      phone,
      email,
      rating: raw.rating != null && Number.isFinite(Number(raw.rating)) ? Number(raw.rating) : null,
      reviewsCount:
        raw.reviewsCount != null && Number.isFinite(Number(raw.reviewsCount))
          ? Math.round(Number(raw.reviewsCount))
          : null,
      openStatus: cleanText(raw.openStatus),
      crmStatus: cleanText(raw.crmStatus) || 'new',
      note: cleanText(raw.note),
      address: cleanText(raw.address),
      website: isSocialOnly ? '' : website,
      instagram,
      telegram,
      whatsapp,
      workingHours: cleanText(raw.workingHours),
      priceLevel: cleanText(raw.priceLevel),
      imageUrl: normalizeUrl(raw.imageUrl),
      latitude: latitude != null ? Number(latitude.toFixed(6)) : null,
      longitude: longitude != null ? Number(longitude.toFixed(6)) : null,
      platform,
      platformLabel: provider ? provider.label : raw.platformLabel || platform,
      keyword: cleanText(raw.keyword || fallbackMeta.keyword || ''),
      placeUrl: cleanText(raw.placeUrl),
      extractedAt: raw.extractedAt || new Date().toISOString()
    };

    place.leadScore = calculateLeadScore(place, customWeights);
    place.id = buildDedupeKey(place);
    return place;
  }

  function buildDedupeKey(place) {
    const normName = normalizeNameForKey(place.name);
    const normPhone = normalizePhone(place.phone);
    if (normName && normPhone) {
      return `np:${normName}|${normPhone}`;
    }
    if (place.placeUrl) {
      const cleanedUrl = String(place.placeUrl)
        .split('#')[0]
        .replace(/\?.*$/, '')
        .replace(/@-?\d+\.\d+,-?\d+\.\d+[^/]*/g, '')
        .toLowerCase();
      if (cleanedUrl.length > 18) {
        return `url:${cleanedUrl}`;
      }
    }
    if (normName && place.latitude != null && place.longitude != null) {
      return `nc:${normName}|${Number(place.latitude).toFixed(4)},${Number(place.longitude).toFixed(4)}`;
    }
    return `nm:${place.platform || 'x'}|${normName || 'unknown'}`;
  }

  function mergeTwoPlaces(existing, incoming) {
    const merged = { ...existing };
    const fillKeys = [
      'name',
      'category',
      'phone',
      'email',
      'openStatus',
      'note',
      'address',
      'website',
      'instagram',
      'telegram',
      'whatsapp',
      'workingHours',
      'priceLevel',
      'imageUrl',
      'placeUrl',
      'keyword'
    ];
    for (const key of fillKeys) {
      const cur = cleanText(merged[key]);
      const nxt = cleanText(incoming[key]);
      if (!cur && nxt) {
        merged[key] = incoming[key];
      } else if (key === 'address' && nxt.length > cur.length + 6) {
        merged[key] = incoming[key];
      }
    }
    if (merged.rating == null && incoming.rating != null) merged.rating = incoming.rating;
    if (merged.reviewsCount == null && incoming.reviewsCount != null) {
      merged.reviewsCount = incoming.reviewsCount;
    } else if (
      incoming.reviewsCount != null &&
      merged.reviewsCount != null &&
      incoming.reviewsCount > merged.reviewsCount
    ) {
      merged.reviewsCount = incoming.reviewsCount;
    }
    if (merged.latitude == null && incoming.latitude != null) merged.latitude = incoming.latitude;
    if (merged.longitude == null && incoming.longitude != null) merged.longitude = incoming.longitude;
    merged.leadScore = calculateLeadScore(merged);
    return merged;
  }

  function dedupePlaces(existingList, incomingList) {
    const map = new Map();
    const order = [];
    let added = 0;
    let updated = 0;

    for (const item of existingList || []) {
      const finalized = finalizePlace(item);
      if (!finalized.name) continue;
      if (!map.has(finalized.id)) {
        map.set(finalized.id, finalized);
        order.push(finalized.id);
      } else {
        map.set(finalized.id, mergeTwoPlaces(map.get(finalized.id), finalized));
      }
    }

    for (const item of incomingList || []) {
      const finalized = finalizePlace(item);
      if (!finalized.name) continue;
      if (!map.has(finalized.id)) {
        map.set(finalized.id, finalized);
        order.push(finalized.id);
        added += 1;
      } else {
        const before = map.get(finalized.id);
        const after = mergeTwoPlaces(before, finalized);
        if (JSON.stringify(before) !== JSON.stringify(after)) {
          map.set(finalized.id, after);
          updated += 1;
        }
      }
    }

    return {
      places: order.map((k) => map.get(k)),
      added,
      updated
    };
  }

  function detectProviderFromUrl(url) {
    if (!url) return null;
    for (const provider of Object.values(constants.PROVIDERS)) {
      if (provider.hostPatterns.some((re) => re.test(url))) {
        return provider;
      }
    }
    return null;
  }

  function detectChains(places) {
    const counts = new Map();
    const keyOf = (p) => {
      if (p.website) {
        try {
          const host = new URL(p.website).hostname.replace(/^www\./, '').toLowerCase();
          if (host && !/instagram|telegram|whatsapp|google|neshan|balad/.test(host)) return `dom:${host}`;
        } catch {
          // ignore
        }
      }
      const n = normalizeNameForKey(p.name);
      return n.length >= 4 ? `nm:${n}` : '';
    };
    for (const p of places || []) {
      const k = keyOf(p);
      if (k) counts.set(k, (counts.get(k) || 0) + 1);
    }
    const result = new Map();
    for (const p of places || []) {
      const k = keyOf(p);
      const cnt = k ? counts.get(k) || 1 : 1;
      if (cnt > 1) result.set(p.id, cnt);
    }
    return result;
  }

  function computePlatformComparison(places) {
    const map = {};
    for (const prov of Object.values(constants.PROVIDERS || {})) {
      map[prov.id] = { id: prov.id, total: 0, mobile: 0, ratingSum: 0, ratingCount: 0, scoreSum: 0 };
    }
    for (const p of places || []) {
      const slot = map[p.platform] || (map[p.platform] = { id: p.platform, total: 0, mobile: 0, ratingSum: 0, ratingCount: 0, scoreSum: 0 });
      slot.total += 1;
      if (classifyPhone(p.phone) === 'mobile') slot.mobile += 1;
      if (p.rating != null && Number.isFinite(Number(p.rating))) {
        slot.ratingSum += Number(p.rating);
        slot.ratingCount += 1;
      }
      slot.scoreSum += Number(p.leadScore) || 0;
    }
    return Object.values(map).map((s) => ({
      id: s.id,
      total: s.total,
      mobilePct: s.total ? Math.round((s.mobile / s.total) * 100) : 0,
      avgRating: s.ratingCount ? Number((s.ratingSum / s.ratingCount).toFixed(1)) : null,
      avgScore: s.total ? Math.round(s.scoreSum / s.total) : 0
    }));
  }

  function renderSmsTemplate(template, place, cityFallback = '') {
    return String(template || '')
      .replace(/\{name\}/g, cleanText(place && place.name) || 'دوست گرامی')
      .replace(/\{category\}/g, cleanText(place && place.category) || 'کسب‌وکار شما')
      .replace(/\{city\}/g, cleanText(cityFallback) || cleanText(place && place.keyword) || '');
  }

  function generateGridPoints(centerLat, centerLng, radiusKm = 4, gridSize = 2, shape = 'circle') {
    const lat = Number(centerLat);
    const lng = Number(centerLng);
    const r = Math.max(0.5, Number(radiusKm) || 4);
    const n = Math.max(1, Math.min(5, Math.round(Number(gridSize) || 2)));
    if (!isValidCoord(lat, lng) || n <= 1) {
      return isValidCoord(lat, lng) ? [{ lat, lng }] : [];
    }

    const latStepKm = (2 * r) / (n - 1);
    const lngKmPerDeg = 111.32 * Math.cos((lat * Math.PI) / 180);
    const points = [];

    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const dyKm = -r + row * latStepKm;
        const dxKm = -r + col * latStepKm;
        if (shape === 'circle' && n >= 3 && Math.hypot(dxKm, dyKm) > r * 1.15) continue;
        if (shape === 'polygon' && n >= 3 && Math.abs(dxKm) + Math.abs(dyKm) > r * 1.45) continue;
        points.push({
          lat: Number((lat + dyKm / 110.574).toFixed(5)),
          lng: Number((lng + dxKm / (lngKmPerDeg || 111.32)).toFixed(5))
        });
      }
    }
    return points.length ? points : [{ lat, lng }];
  }

  function buildQueueTasks({ keywords, providerIds, gridEnabled, gridShape, centerLat, centerLng, radiusKm, gridSize }) {
    const providers = (providerIds || []).filter((id) => constants.PROVIDERS[id]);
    const points = gridEnabled
      ? generateGridPoints(centerLat, centerLng, radiusKm, gridSize, gridShape || 'circle')
      : [null];
    const tasks = [];

    for (const keyword of keywords || []) {
      for (const providerId of providers) {
        const prov = constants.PROVIDERS[providerId];
        for (const pt of points) {
          tasks.push({
            keyword,
            providerId,
            coords: pt,
            url: prov.buildSearchUrl(keyword, pt)
          });
        }
      }
    }
    return tasks;
  }

  function computeStats(places) {
    const list = Array.isArray(places) ? places : [];
    const total = list.length;
    const byPlatform = {};
    const ratingBuckets = { '4.5+': 0, '4.0-4.4': 0, '3.0-3.9': 0, '<3.0': 0, none: 0 };
    let mobile = 0;
    let landline = 0;
    let withEmail = 0;
    let withSocial = 0;
    let withWebsite = 0;
    let withAddress = 0;
    let withCoords = 0;
    let scoreSum = 0;

    for (const p of list) {
      byPlatform[p.platform] = (byPlatform[p.platform] || 0) + 1;
      const phoneKind = classifyPhone(p.phone);
      if (phoneKind === 'mobile') mobile += 1;
      else if (phoneKind === 'landline') landline += 1;
      if (p.email) withEmail += 1;
      if (p.instagram || p.telegram || p.whatsapp) withSocial += 1;
      if (p.website) withWebsite += 1;
      if (p.address) withAddress += 1;
      if (p.latitude != null && p.longitude != null) withCoords += 1;
      scoreSum += Number(p.leadScore) || 0;

      if (p.rating == null) ratingBuckets.none += 1;
      else if (p.rating >= 4.5) ratingBuckets['4.5+'] += 1;
      else if (p.rating >= 4.0) ratingBuckets['4.0-4.4'] += 1;
      else if (p.rating >= 3.0) ratingBuckets['3.0-3.9'] += 1;
      else ratingBuckets['<3.0'] += 1;
    }

    return {
      total,
      byPlatform,
      ratingBuckets,
      mobile,
      landline,
      withPhone: mobile + landline,
      withEmail,
      withSocial,
      withWebsite,
      withAddress,
      withCoords,
      avgScore: total > 0 ? Math.round(scoreSum / total) : 0
    };
  }

  function escapeCsvCell(value) {
    if (value == null) return '';
    let s = String(value);
    if (/^[=+\-@\t\r]/.test(s) && !/^\+\d/.test(s)) {
      s = "'" + s;
    }
    if (/[",\r\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function getActiveColumns(selectedColumnKeys, columnsMeta) {
    const meta = columnsMeta || constants.EXPORT_COLUMNS;
    if (!Array.isArray(selectedColumnKeys) || selectedColumnKeys.length === 0) {
      return meta;
    }
    const set = new Set(selectedColumnKeys);
    const filtered = meta.filter((c) => set.has(c.key));
    return filtered.length ? filtered : meta;
  }

  function colLabel(col, lang) {
    if (lang === 'en') return col.labelEn || col.label || col.key;
    return col.labelFa || col.label || col.key;
  }

  function toCsv(places, selectedColumnKeys, columnsMeta, lang = 'fa') {
    const cols = getActiveColumns(selectedColumnKeys, columnsMeta);
    const header = cols.map((c) => escapeCsvCell(colLabel(c, lang))).join(',');
    const rows = (places || []).map((place) =>
      cols.map((c) => escapeCsvCell(place[c.key] ?? '')).join(',')
    );
    return '\uFEFF' + [header, ...rows].join('\r\n');
  }

  function toTsv(places, selectedColumnKeys, columnsMeta, lang = 'fa') {
    const cols = getActiveColumns(selectedColumnKeys, columnsMeta);
    const sanitize = (v) =>
      v == null ? '' : String(v).replace(/[\t\r\n]+/g, ' ').trim();
    const header = cols.map((c) => sanitize(colLabel(c, lang))).join('\t');
    const rows = (places || []).map((place) =>
      cols.map((c) => sanitize(place[c.key] ?? '')).join('\t')
    );
    return [header, ...rows].join('\n');
  }

  function toJson(places, selectedColumnKeys, columnsMeta) {
    const cols = getActiveColumns(selectedColumnKeys, columnsMeta);
    const data = (places || []).map((place) => {
      const obj = {};
      for (const c of cols) {
        obj[c.key] = place[c.key] ?? null;
      }
      return obj;
    });
    return JSON.stringify(data, null, 2);
  }

  function parseKeywordQueue(rawKeywords, areaSuffix) {
    const suffix = cleanText(areaSuffix);
    const lines = String(rawKeywords || '')
      .split(/[\n,;،]+/)
      .map((l) => cleanText(l))
      .filter(Boolean);
    const seen = new Set();
    const result = [];
    for (const line of lines) {
      const full = suffix && !line.includes(suffix) ? `${line} ${suffix}` : line;
      const key = full.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(full);
      }
    }
    return result;
  }

  MP.normalize = {
    toLatinDigits,
    cleanText,
    normalizePhone,
    isMobilePhone,
    classifyPhone,
    extractPhones,
    parseRating,
    parseReviewsCount,
    parseCoordinatesFromUrl,
    extractInstagram,
    extractTelegram,
    extractWhatsapp,
    extractEmail,
    extractContactInfoFromHtml,
    normalizeUrl,
    normalizeNameForKey,
    calculateLeadScore,
    finalizePlace,
    buildDedupeKey,
    mergeTwoPlaces,
    dedupePlaces,
    detectProviderFromUrl,
    detectChains,
    computePlatformComparison,
    renderSmsTemplate,
    generateGridPoints,
    buildQueueTasks,
    computeStats,
    escapeCsvCell,
    getActiveColumns,
    toCsv,
    toTsv,
    toJson,
    parseKeywordQueue
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MP.normalize;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
