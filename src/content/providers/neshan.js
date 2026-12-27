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

  class NeshanProvider extends MP.BaseMapProvider {
    constructor() {
      super({
        id: 'neshan',
        label: 'نشان',
        ignoredDomains: ['neshan.org', 'neshan.ir', 'neshanmap.com', 'rahesh.ir']
      });
    }

    getListItems() {
      const seen = new Set();
      const selectors = [
        'a[href*="/maps/places/"]',
        'a[href*="/maps/poi/"]',
        'a[href*="/maps/b/"]',
        'a[href*="/place/"]'
      ];
      const candidates = [];
      for (const sel of selectors) {
        candidates.push(...Array.from(document.querySelectorAll(sel)));
      }
      const out = [];
      for (const a of candidates) {
        const href = a.href || a.getAttribute('href') || '';
        const key = href.split('#')[0].split('?')[0];
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(a);
      }

      if (out.length > 0) return out;

      // Fallback: clickable cards in the sidebar containing Persian/Arabic text
      const cards = Array.from(document.querySelectorAll('[role="listitem"], [class*="search-item"], [class*="SearchItem"], [class*="place-card"]'));
      return cards.filter((c) => textOf(c).length >= 3);
    }

    getScrollContainer() {
      const items = this.getListItems();
      if (items.length > 0) {
        return findScrollableParent(items[0]);
      }
      return document.querySelector('[class*="search-list"], [class*="results"], aside, nav');
    }

    isSinglePlacePage() {
      return /\/maps\/(places|poi|b)\//.test(location.pathname) && this.getListItems().length === 0;
    }

    extractListItem(el) {
      if (!el) return null;
      const card = el.tagName === 'A' ? el.closest('li, article, [role="listitem"]') || el : el;
      const rawText = textOf(card);
      const lines = rawText
        .split('\n')
        .map((l) => cleanText(l))
        .filter(Boolean);

      const heading = card.querySelector('h1, h2, h3, h4, [class*="title"], [class*="name"]');
      const name = cleanText((heading && textOf(heading)) || lines[0] || el.getAttribute('aria-label') || '');
      if (!name || name.length > 100) return null;

      const link = el.tagName === 'A' ? el : card.querySelector('a[href]');
      const href = link ? link.href || link.getAttribute('href') || '' : location.href;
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
      const el = document.querySelector('h1, [class*="place-title"], [class*="PlaceTitle"], [class*="poi-title"]');
      return el ? textOf(el) : '';
    }

    extractActiveDetail() {
      const ldList = readJsonLdPlaces(document);
      const fromLd = ldList.length ? extractFromJsonLdObject(ldList[0]) : {};

      const panel =
        document.querySelector('[class*="place-detail"], [class*="PlaceDetail"], [class*="poi-detail"], main, aside') ||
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
      const coords = parseCoordinatesFromUrl(location.href);

      const ratingMatch = panelText.match(/([۰-۹٠-٩\d][.,٫][۰-۹٠-٩\d])\s*(?:از\s*[۵5])?/);
      const reviewsMatch = panelText.match(/([\d,٬۰-۹٠-٩]+)\s*(?:نظر|دیدگاه|رای|امتیاز)/);

      const categoryEl = panel.querySelector('[class*="category"], [class*="subtitle"], [class*="type"]');
      const category = fromLd.category || (categoryEl ? textOf(categoryEl) : '');

      const hoursEl = panel.querySelector('[class*="hour"], [class*="time"], [class*="open"]');
      const workingHours = fromLd.workingHours || (hoursEl ? textOf(hoursEl) : '');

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
        workingHours,
        latitude: fromLd.latitude ?? coords.latitude,
        longitude: fromLd.longitude ?? coords.longitude,
        placeUrl: location.href,
        platform: this.id
      };
    }
  }

  MP.NeshanProvider = NeshanProvider;
})(typeof globalThis !== 'undefined' ? globalThis : window);
