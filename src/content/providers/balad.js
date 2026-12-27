(function (root) {
  'use strict';

  const MP = (root.MapPulse = root.MapPulse || {});
  const {
    cleanText,
    extractPhones,
    parseRating,
    parseReviewsCount,
    parseCoordinatesFromUrl,
    extractInstagram
  } = MP.normalize;
  const {
    textOf,
    findScrollableParent,
    readJsonLdPlaces,
    extractFromJsonLdObject,
    extractExternalLinks,
    extractCoverImage,
    extractOpenStatus,
    extractPersianAddressHeuristic
  } = MP.dom;

  class BaladProvider extends MP.BaseMapProvider {
    constructor() {
      super({
        id: 'balad',
        label: 'بلد',
        ignoredDomains: ['balad.ir', 'bale.ai', 'divar.ir']
      });
    }

    getListItems() {
      const seen = new Set();
      const anchors = Array.from(
        document.querySelectorAll('a[href^="/p/"], a[href*="balad.ir/p/"]')
      );
      const out = [];
      for (const a of anchors) {
        const href = a.href || a.getAttribute('href') || '';
        const key = href.split('#')[0].split('?')[0];
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(a);
      }
      return out;
    }

    getScrollContainer() {
      const items = this.getListItems();
      if (items.length > 0) {
        return findScrollableParent(items[0]);
      }
      return document.querySelector('[class*="search"], [class*="results"], aside, main');
    }

    isSinglePlacePage() {
      return /^\/p\//.test(location.pathname) && this.getListItems().length === 0;
    }

    extractListItem(anchor) {
      if (!anchor) return null;
      const card = anchor.closest('li, article, [class*="card"], [class*="item"]') || anchor;
      const rawText = textOf(card);
      const lines = rawText
        .split('\n')
        .map((l) => cleanText(l))
        .filter(Boolean);

      const heading = card.querySelector('h1, h2, h3, h4, [class*="title"], [class*="name"]');
      const name = cleanText((heading && textOf(heading)) || lines[0] || '');
      if (!name || name.length > 100) return null;

      const href = anchor.href || anchor.getAttribute('href') || location.href;
      const coords = parseCoordinatesFromUrl(href);

      return {
        name,
        category: lines[1] && lines[1].length < 40 && !/\d{3,}/.test(lines[1]) ? lines[1] : '',
        phone: extractPhones(rawText)[0] || '',
        rating: parseRating(rawText),
        reviewsCount: parseReviewsCount(rawText),
        address: extractPersianAddressHeuristic(rawText),
        latitude: coords.latitude,
        longitude: coords.longitude,
        placeUrl: href,
        platform: this.id
      };
    }

    getActiveDetailTitle() {
      const el = document.querySelector('h1, [class*="PoiHeader"] h1, [class*="poi-title"]');
      return el ? textOf(el) : '';
    }

    extractActiveDetail() {
      const ldList = readJsonLdPlaces(document);
      const fromLd = ldList.length ? extractFromJsonLdObject(ldList[0]) : {};

      const panel =
        document.querySelector('[class*="PoiDetail"], [class*="poi-detail"], article, main') ||
        document.body;
      const panelText = textOf(panel);

      const name = fromLd.name || this.getActiveDetailTitle();
      if (!name) return null;

      const telLink = panel.querySelector('a[href^="tel:"]');
      const phone =
        (telLink && cleanText((telLink.getAttribute('href') || '').replace(/^tel:/i, ''))) ||
        fromLd.phone ||
        extractPhones(panelText)[0] ||
        '';

      const { website, instagram, telegram, whatsapp, email } = extractExternalLinks(panel, this.ignoredDomains);
      const imageUrl = extractCoverImage(panel);
      const openStatus = extractOpenStatus(panelText);

      // Coordinates from URL, JSON-LD, or meta geo.position
      let latitude = fromLd.latitude;
      let longitude = fromLd.longitude;
      if (latitude == null || longitude == null) {
        const metaGeo = document.querySelector('meta[name="geo.position"], meta[name="ICBM"]');
        if (metaGeo) {
          const parts = (metaGeo.getAttribute('content') || '')
            .split(/[;,]/)
            .map((p) => parseFloat(p.trim()));
          if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
            latitude = parts[0];
            longitude = parts[1];
          }
        }
      }
      if (latitude == null || longitude == null) {
        const fromUrl = parseCoordinatesFromUrl(location.href);
        latitude = fromUrl.latitude;
        longitude = fromUrl.longitude;
      }

      const categoryEl = panel.querySelector('[class*="category"], [class*="badge"], [class*="subtitle"]');
      const category = fromLd.category || (categoryEl ? textOf(categoryEl) : '');

      const ratingMatch = panelText.match(/([۰-۹٠-٩\d][.,٫][۰-۹٠-٩\d])/);
      const reviewsMatch = panelText.match(/([\d,٬۰-۹٠-٩]+)\s*(?:نظر|دیدگاه|رای)/);
      const hoursEl = panel.querySelector('[class*="hour"], [class*="working"]');

      return {
        name,
        category,
        phone,
        rating: fromLd.rating ?? (ratingMatch ? parseRating(ratingMatch[1]) : null),
        reviewsCount: fromLd.reviewsCount ?? (reviewsMatch ? parseReviewsCount(reviewsMatch[1]) : null),
        address: fromLd.address || extractPersianAddressHeuristic(panelText),
        website: fromLd.website || website,
        instagram: fromLd.instagram || instagram || extractInstagram(panelText),
        telegram,
        whatsapp,
        email,
        openStatus,
        imageUrl,
        workingHours: fromLd.workingHours || (hoursEl ? textOf(hoursEl) : ''),
        latitude,
        longitude,
        placeUrl: location.href,
        platform: this.id
      };
    }
  }

  MP.BaladProvider = BaladProvider;
})(typeof globalThis !== 'undefined' ? globalThis : window);
