(function (root) {
  'use strict';

  const MP = (root.MapPulse = root.MapPulse || {});
  const { cleanText, extractPhones, parseRating, parseReviewsCount, parseCoordinatesFromUrl } =
    MP.normalize;
  const { textOf, extractExternalLinks, extractPersianAddressHeuristic, readJsonLdPlaces, extractFromJsonLdObject } =
    MP.dom;

  class BaseMapProvider {
    constructor(config) {
      this.id = config.id;
      this.label = config.label;
      this.ignoredDomains = config.ignoredDomains || [];
    }

    matches(url) {
      const provider = MP.constants.PROVIDERS[this.id];
      if (!provider) return false;
      return provider.hostPatterns.some((re) => re.test(url));
    }

    getScrollContainer() {
      return null;
    }

    getListItems() {
      return [];
    }

    extractListItem(el) {
      if (!el) return null;
      const text = textOf(el);
      const link = el.tagName === 'A' ? el : el.querySelector('a[href]');
      const href = link ? link.href || link.getAttribute('href') || '' : '';
      const heading = el.querySelector('h1, h2, h3, [role="heading"]');
      const name = cleanText(
        (heading && textOf(heading)) ||
          (link && link.getAttribute('aria-label')) ||
          text.split('\n')[0] ||
          ''
      );
      if (!name) return null;

      const coords = parseCoordinatesFromUrl(href);
      return {
        name,
        placeUrl: href,
        phone: extractPhones(text)[0] || '',
        rating: parseRating(text),
        reviewsCount: parseReviewsCount(text),
        address: extractPersianAddressHeuristic(text),
        latitude: coords.latitude,
        longitude: coords.longitude,
        platform: this.id
      };
    }

    getActiveDetailTitle() {
      const h1 = document.querySelector('h1');
      return h1 ? textOf(h1) : '';
    }

    isSinglePlacePage() {
      return false;
    }

    extractActiveDetail() {
      const ldList = readJsonLdPlaces(document);
      const fromLd = ldList.length ? extractFromJsonLdObject(ldList[0]) : {};
      const bodyEl = document.querySelector('main, [role="main"], article') || document.body;
      const telLink = bodyEl.querySelector('a[href^="tel:"]');
      const phone =
        (telLink && cleanText((telLink.getAttribute('href') || '').replace(/^tel:/i, ''))) ||
        fromLd.phone ||
        extractPhones(textOf(bodyEl))[0] ||
        '';
      const { website, instagram } = extractExternalLinks(bodyEl, this.ignoredDomains);
      const coords = parseCoordinatesFromUrl(location.href);
      const name = fromLd.name || this.getActiveDetailTitle();
      if (!name) return null;

      return {
        ...fromLd,
        name,
        phone,
        website: fromLd.website || website,
        instagram: fromLd.instagram || instagram,
        address: fromLd.address || extractPersianAddressHeuristic(textOf(bodyEl)),
        latitude: fromLd.latitude ?? coords.latitude,
        longitude: fromLd.longitude ?? coords.longitude,
        placeUrl: location.href,
        platform: this.id
      };
    }
  }

  MP.BaseMapProvider = BaseMapProvider;
})(typeof globalThis !== 'undefined' ? globalThis : window);
