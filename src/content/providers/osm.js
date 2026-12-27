(function (root) {
  'use strict';

  const MP = (root.MapPulse = root.MapPulse || {});
  const { cleanText, extractPhones, parseCoordinatesFromUrl } = MP.normalize;
  const { textOf, findScrollableParent, extractExternalLinks } = MP.dom;

  class OsmProvider extends MP.BaseMapProvider {
    constructor() {
      super({
        id: 'osm',
        label: 'اوپن‌استریت‌مپ',
        ignoredDomains: ['openstreetmap.org', 'osm.org', 'wiki.openstreetmap.org']
      });
    }

    getListItems() {
      const seen = new Set();
      const anchors = Array.from(
        document.querySelectorAll('.search_results_entry a.set_position, .results-list a[href*="/node/"], .results-list a[href*="/way/"], .results-list a[href*="/relation/"]')
      );
      const out = [];
      for (const a of anchors) {
        const href = a.href || a.getAttribute('href') || '';
        if (!href || seen.has(href)) continue;
        seen.add(href);
        out.push(a);
      }
      return out;
    }

    getScrollContainer() {
      const items = this.getListItems();
      if (items.length > 0) return findScrollableParent(items[0]);
      return document.querySelector('#sidebar_content, .search_results_entry');
    }

    isSinglePlacePage() {
      return /\/(node|way|relation)\/\d+/.test(location.pathname) && this.getListItems().length === 0;
    }

    extractListItem(anchor) {
      if (!anchor) return null;
      const li = anchor.closest('li, .search_results_entry') || anchor;
      const rawText = textOf(li);
      const name = cleanText(textOf(anchor) || rawText.split('\n')[0] || '');
      if (!name) return null;

      const lat = parseFloat(anchor.getAttribute('data-lat') || '');
      const lon = parseFloat(anchor.getAttribute('data-lon') || '');
      const urlCoords = parseCoordinatesFromUrl(anchor.href || '');
      const prefixEl = li.querySelector('.text-muted, .prefix');

      return {
        name,
        category: prefixEl ? textOf(prefixEl) : '',
        address: rawText.replace(name, '').trim(),
        latitude: Number.isFinite(lat) ? lat : urlCoords.latitude,
        longitude: Number.isFinite(lon) ? lon : urlCoords.longitude,
        placeUrl: anchor.href || location.href,
        platform: this.id
      };
    }

    getActiveDetailTitle() {
      const el = document.querySelector('#sidebar_content h2, #sidebar_content h1, h2');
      return el ? textOf(el) : '';
    }

    extractActiveDetail() {
      const panel = document.querySelector('#sidebar_content') || document.body;
      const name = this.getActiveDetailTitle();
      if (!name) return null;

      const rows = Array.from(panel.querySelectorAll('table.browse_tag_list tr, tr'));
      const tags = {};
      for (const tr of rows) {
        const th = tr.querySelector('th, td:first-child');
        const td = tr.querySelector('td:last-child');
        if (th && td && th !== td) {
          tags[cleanText(textOf(th)).toLowerCase()] = cleanText(textOf(td));
        }
      }

      const socials = extractExternalLinks(panel, this.ignoredDomains);
      const addressParts = [
        tags['addr:city'],
        tags['addr:street'],
        tags['addr:housenumber']
      ].filter(Boolean);
      const coords = parseCoordinatesFromUrl(location.href);

      return {
        name: tags.name || tags['name:fa'] || name,
        category: tags.amenity || tags.shop || tags.tourism || tags.cuisine || '',
        phone: tags.phone || tags['contact:phone'] || extractPhones(textOf(panel))[0] || '',
        email: tags.email || tags['contact:email'] || socials.email || '',
        website: tags.website || tags['contact:website'] || socials.website || '',
        instagram: tags['contact:instagram'] || socials.instagram || '',
        telegram: tags['contact:telegram'] || socials.telegram || '',
        whatsapp: tags['contact:whatsapp'] || socials.whatsapp || '',
        workingHours: tags.opening_hours || '',
        address: addressParts.join('، ') || tags['addr:full'] || '',
        latitude: coords.latitude,
        longitude: coords.longitude,
        placeUrl: location.href,
        platform: this.id
      };
    }
  }

  MP.OsmProvider = OsmProvider;
})(typeof globalThis !== 'undefined' ? globalThis : window);
