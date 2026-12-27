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
  const { textOf, queryText, queryAttr, findScrollableParent, extractCoverImage, extractOpenStatus, extractExternalLinks } = MP.dom;

  class GoogleMapsProvider extends MP.BaseMapProvider {
    constructor() {
      super({
        id: 'google_maps',
        label: 'گوگل مپ',
        ignoredDomains: ['google.com', 'google.ir', 'goo.gl', 'gstatic.com', 'googleapis.com']
      });
    }

    getScrollContainer() {
      const feed = document.querySelector('div[role="feed"]');
      if (feed) return feed;
      const firstLink = document.querySelector('a.hfpxzc, a[href*="/maps/place/"]');
      return firstLink ? findScrollableParent(firstLink) : null;
    }

    getListItems() {
      const seen = new Set();
      const anchors = Array.from(
        document.querySelectorAll('div[role="feed"] a.hfpxzc, div[role="feed"] a[href*="/maps/place/"], a.hfpxzc')
      );
      const out = [];
      for (const a of anchors) {
        const href = a.href || a.getAttribute('href') || '';
        const key = href.split('?')[0] || a.getAttribute('aria-label') || '';
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(a);
      }
      return out;
    }

    isSinglePlacePage() {
      return /\/maps\/place\//.test(location.pathname) && this.getListItems().length === 0;
    }

    extractListItem(anchor) {
      if (!anchor) return null;
      const card =
        anchor.closest('div[jsaction*="mouseover"], div.Nv2PK, div[role="article"]') ||
        anchor.parentElement;
      const name = cleanText(
        anchor.getAttribute('aria-label') ||
          queryText(card, ['.qBF1Pd', '.fontHeadlineSmall', '[role="heading"]']) ||
          textOf(anchor)
      );
      if (!name) return null;

      const cardText = textOf(card);
      const href = anchor.href || anchor.getAttribute('href') || '';
      const coords = parseCoordinatesFromUrl(href);

      const ratingEl = card && card.querySelector('span.MW4etd, span[aria-hidden="true"]');
      const reviewsEl = card && card.querySelector('span.UY7F9');
      const ratingAria = card ? queryAttr(card, ['span[role="img"][aria-label]'], 'aria-label') : '';

      let rating = ratingEl ? parseRating(textOf(ratingEl)) : null;
      if (rating == null && ratingAria) rating = parseRating(ratingAria);

      let reviewsCount = reviewsEl ? parseReviewsCount(textOf(reviewsEl)) : null;
      if (reviewsCount == null && ratingAria) {
        const m = ratingAria.match(/(\d[\d,٬]*)\s*(?:reviews?|نظر|دیدگاه)/i);
        if (m) reviewsCount = parseReviewsCount(m[1]);
      }

      const categoryLine = card ? queryText(card, ['.W4Efsd:nth-of-type(1) span:first-child']) : '';
      const phone = extractPhones(cardText)[0] || '';

      return {
        name,
        category: categoryLine && categoryLine.length < 40 && !/^\d/.test(categoryLine) ? categoryLine : '',
        rating,
        reviewsCount,
        phone,
        latitude: coords.latitude,
        longitude: coords.longitude,
        placeUrl: href,
        platform: this.id
      };
    }

    getActiveDetailTitle() {
      return queryText(document, ['h1.DUwDvf', 'div[role="main"] h1', 'h1']);
    }

    extractActiveDetail() {
      const panel = document.querySelector('div[role="main"]') || document.body;
      const name = queryText(panel, ['h1.DUwDvf', 'h1']);
      if (!name) return null;

      const category = queryText(panel, ['button.DkEaL', 'button[jsaction*="category"]']);

      // Rating & reviews
      const ratingText =
        queryText(panel, ['div.F7nice span[aria-hidden="true"]', 'span.ceNzKf']) ||
        queryAttr(panel, ['span[role="img"][aria-label*="star"]', 'span[role="img"][aria-label*="ستاره"]'], 'aria-label');
      const rating = parseRating(ratingText);

      const reviewsRaw =
        queryAttr(panel, ['div.F7nice span[aria-label*="review"]', 'div.F7nice span[aria-label*="نظر"]'], 'aria-label') ||
        queryText(panel, ['div.F7nice span:nth-of-type(2) span', 'div.F7nice']);
      let reviewsCount = null;
      const paren = reviewsRaw.match(/\(([\d,٬۰-۹٠-٩]+)\)/);
      if (paren) {
        reviewsCount = parseReviewsCount(paren[1]);
      } else {
        const revMatch = reviewsRaw.match(/([\d,٬۰-۹٠-٩]+)\s*(?:reviews?|نظر|دیدگاه)/i);
        if (revMatch) reviewsCount = parseReviewsCount(revMatch[1]);
      }

      // Address
      let address = queryText(panel, [
        'button[data-item-id="address"] .Io6YTe',
        'button[data-item-id="address"]'
      ]);
      if (!address) {
        address = queryAttr(
          panel,
          ['button[data-item-id="address"]', 'button[aria-label^="Address:"]', 'button[aria-label^="آدرس:"]'],
          'aria-label'
        ).replace(/^(?:Address|آدرس)\s*:\s*/i, '');
      }

      // Phone
      let phone = '';
      const phoneBtn = panel.querySelector('button[data-item-id^="phone:tel:"]');
      if (phoneBtn) {
        const dataId = phoneBtn.getAttribute('data-item-id') || '';
        phone = cleanText(dataId.replace(/^phone:tel:/i, '')) || queryText(phoneBtn, ['.Io6YTe']);
      }
      if (!phone) {
        const phoneAria = queryAttr(
          panel,
          ['button[aria-label^="Phone:"]', 'button[aria-label^="تلفن:"]', 'button[aria-label^="شماره"]'],
          'aria-label'
        );
        phone = extractPhones(phoneAria)[0] || '';
      }

      // Website & Socials
      let website = queryAttr(panel, ['a[data-item-id="authority"]', 'a[aria-label^="Website:"]', 'a[aria-label^="وب‌سایت:"]'], 'href');
      const socials = extractExternalLinks(panel, this.ignoredDomains);
      const instagram = extractInstagram(website) || socials.instagram;
      const telegram = socials.telegram;
      const whatsapp = socials.whatsapp;
      const email = socials.email;
      const imageUrl = extractCoverImage(panel);
      const openStatus = extractOpenStatus(workingHours || textOf(panel));

      // Working hours
      const workingHours = queryAttr(
        panel,
        [
          'div[aria-label*="Monday"]',
          'div[aria-label*="دوشنبه"]',
          'div[aria-label*="شنبه"]',
          'button[data-item-id="oh"]'
        ],
        'aria-label'
      ) || queryText(panel, ['button[data-item-id="oh"] .Io6YTe', 'span.ZDu9vd']);

      // Price level
      const priceLevel = queryAttr(
        panel,
        ['span[aria-label^="Price:"]', 'span[aria-label^="قیمت:"]'],
        'aria-label'
      ).replace(/^(?:Price|قیمت)\s*:\s*/i, '');

      const coords = parseCoordinatesFromUrl(location.href);

      return {
        name,
        category,
        phone,
        rating,
        reviewsCount,
        address,
        website,
        instagram,
        telegram,
        whatsapp,
        email,
        openStatus,
        imageUrl,
        workingHours,
        priceLevel,
        latitude: coords.latitude,
        longitude: coords.longitude,
        placeUrl: location.href,
        platform: this.id
      };
    }

    hasEndOfList() {
      const text = textOf(this.getScrollContainer());
      return /You've reached the end of the list|به پایان فهرست رسیدید|انتهای فهرست/i.test(text);
    }
  }

  MP.GoogleMapsProvider = GoogleMapsProvider;
})(typeof globalThis !== 'undefined' ? globalThis : window);
