(function (root) {
  'use strict';

  const MP = (root.MapPulse = root.MapPulse || {});
  const { cleanText, extractPhones, parseRating, parseReviewsCount, extractInstagram, extractTelegram, extractWhatsapp, extractEmail, normalizeUrl } =
    MP.normalize;

  function sleep(ms, signal) {
    return new Promise((resolve) => {
      if (signal && signal.aborted) return resolve();
      const timer = setTimeout(resolve, Math.max(0, ms));
      if (signal) {
        signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
      }
    });
  }

  function randomBetween(min, max) {
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    return Math.floor(lo + Math.random() * (hi - lo + 1));
  }

  function isVisible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
    const style = window.getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none';
  }

  function textOf(el) {
    if (!el) return '';
    return cleanText(el.innerText || el.textContent || '');
  }

  function queryText(rootEl, selectors) {
    const scope = rootEl || document;
    for (const sel of selectors) {
      const el = scope.querySelector(sel);
      if (el) {
        const t = textOf(el);
        if (t) return t;
      }
    }
    return '';
  }

  function queryAttr(rootEl, selectors, attr) {
    const scope = rootEl || document;
    for (const sel of selectors) {
      const el = scope.querySelector(sel);
      if (el) {
        const v = el.getAttribute(attr);
        if (v) return cleanText(v);
      }
    }
    return '';
  }

  async function waitFor(predicate, timeoutMs = 4000, intervalMs = 150, signal) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (signal && signal.aborted) return null;
      const result = predicate();
      if (result) return result;
      await sleep(intervalMs, signal);
    }
    return null;
  }

  function findScrollableParent(el) {
    let node = el;
    while (node && node !== document.body && node !== document.documentElement) {
      const style = window.getComputedStyle(node);
      const overflowY = style.overflowY;
      if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 40) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  function readJsonLdPlaces(doc = document) {
    const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
    const found = [];

    function visit(node) {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(visit);
        return;
      }
      const type = String(node['@type'] || '');
      const isPlace =
        /Place|LocalBusiness|Restaurant|Store|Cafe|Hotel|Medical|Hospital|Organization|Auto|Bank/i.test(
          type
        );
      if (isPlace && node.name) {
        found.push(node);
      }
      if (node['@graph']) visit(node['@graph']);
    }

    scripts.forEach((s) => {
      try {
        const parsed = JSON.parse(s.textContent || '');
        visit(parsed);
      } catch {
        // Ignore invalid JSON-LD
      }
    });
    return found;
  }

  function extractFromJsonLdObject(ld) {
    if (!ld) return {};
    const address =
      typeof ld.address === 'string'
        ? ld.address
        : ld.address && typeof ld.address === 'object'
          ? [ld.address.streetAddress, ld.address.addressLocality, ld.address.addressRegion]
              .filter(Boolean)
              .join('، ')
          : '';
    const geo = ld.geo && typeof ld.geo === 'object' ? ld.geo : {};
    const agg = ld.aggregateRating && typeof ld.aggregateRating === 'object' ? ld.aggregateRating : {};
    const phone = ld.telephone ? extractPhones(ld.telephone)[0] || cleanText(ld.telephone) : '';
    const website = ld.sameAs
      ? Array.isArray(ld.sameAs)
        ? ld.sameAs.find((u) => !/instagram\.com/i.test(u)) || ''
        : ld.sameAs
      : ld.url || '';
    const instaSource = Array.isArray(ld.sameAs)
      ? ld.sameAs.join(' ')
      : String(ld.sameAs || '');

    return {
      name: cleanText(ld.name),
      category: Array.isArray(ld['@type']) ? cleanText(ld['@type'][0]) : cleanText(ld['@type']),
      phone,
      address: cleanText(address),
      rating: agg.ratingValue != null ? parseRating(String(agg.ratingValue)) : null,
      reviewsCount:
        agg.reviewCount != null
          ? parseReviewsCount(String(agg.reviewCount))
          : agg.ratingCount != null
            ? parseReviewsCount(String(agg.ratingCount))
            : null,
      website: normalizeUrl(website),
      instagram: extractInstagram(instaSource),
      latitude: geo.latitude != null ? Number(geo.latitude) : null,
      longitude: geo.longitude != null ? Number(geo.longitude) : null,
      workingHours: Array.isArray(ld.openingHours)
        ? cleanText(ld.openingHours.join(' | '))
        : cleanText(ld.openingHours || '')
    };
  }

  function extractExternalLinks(container, ignoredDomains = []) {
    const scope = container || document;
    const links = Array.from(scope.querySelectorAll('a[href]'));
    let website = '';
    let instagram = '';
    let telegram = '';
    let whatsapp = '';
    let email = '';

    for (const a of links) {
      const href = a.getAttribute('href') || '';
      if (!href) continue;
      if (/^mailto:/i.test(href)) {
        const em = extractEmail(href.replace(/^mailto:/i, ''));
        if (em && !email) email = em;
        continue;
      }
      if (!/^https?:\/\//i.test(href)) continue;
      if (/instagram\.com/i.test(href)) {
        const ig = extractInstagram(href);
        if (ig && !instagram) instagram = ig;
        continue;
      }
      if (/t\.me|telegram\.me/i.test(href)) {
        const tg = extractTelegram(href);
        if (tg && !telegram) telegram = tg;
        continue;
      }
      if (/wa\.me|whatsapp\.com/i.test(href)) {
        const wa = extractWhatsapp(href);
        if (wa && !whatsapp) whatsapp = wa;
        continue;
      }
      const lower = href.toLowerCase();
      if (ignoredDomains.some((d) => lower.includes(d))) continue;
      if (/facebook\.com|twitter\.com|x\.com/i.test(lower)) continue;
      if (!website) website = href;
    }

    return { website, instagram, telegram, whatsapp, email };
  }

  function extractCoverImage(container) {
    const scope = container || document;
    const imgs = Array.from(scope.querySelectorAll('img[src^="http"]'));
    for (const img of imgs) {
      const src = img.getAttribute('src') || '';
      if (!src || /avatar|icon|logo|sprite|marker|pin|\.svg/i.test(src)) continue;
      const rect = img.getBoundingClientRect ? img.getBoundingClientRect() : { width: 0, height: 0 };
      if (rect.width >= 120 || rect.height >= 90 || /googleusercontent|lh\d|neshan|balad/i.test(src)) {
        return src;
      }
    }
    const og = document.querySelector('meta[property="og:image"]');
    return og ? cleanText(og.getAttribute('content') || '') : '';
  }

  function extractOpenStatus(text) {
    const s = cleanText(text);
    const match = s.match(
      /(باز است|در حال فعالیت|بسته است|به‌زودی بسته می‌شود|به‌زودی باز می‌شود|24 ساعته|شبانه‌روزی|Open now|Open 24 hours|Closed now|Closes soon|Opens soon|Temporarily closed|Permanently closed|Closed)/i
    );
    return match ? match[1] : '';
  }

  function extractPersianAddressHeuristic(text) {
    if (!text) return '';
    const lines = String(text)
      .split(/\n+/)
      .map((l) => cleanText(l))
      .filter((l) => l.length >= 10 && l.length <= 220);

    const addressRe =
      /(خیابان|بلوار|میدان|کوچه|بزرگراه|پلاک|طبقه|واحد|چهارراه|فلکه|تقاطع|نبش|محله|پاساژ|مجتمع|جاده|شهرک|استان)/;
    const hit = lines.find((l) => addressRe.test(l));
    return hit || '';
  }

  function safeClick(el) {
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: 'auto', block: 'center' });
    } catch {
      // ignore
    }
    el.click();
  }

  MP.dom = {
    sleep,
    randomBetween,
    isVisible,
    textOf,
    queryText,
    queryAttr,
    waitFor,
    findScrollableParent,
    readJsonLdPlaces,
    extractFromJsonLdObject,
    extractExternalLinks,
    extractCoverImage,
    extractOpenStatus,
    extractPersianAddressHeuristic,
    safeClick
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
