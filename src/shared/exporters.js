(function (root) {
  'use strict';

  const MP = (root.MapPulse = root.MapPulse || {});
  const normalize =
    MP.normalize || (typeof require !== 'undefined' ? require('./normalize.js') : null);
  const constants =
    MP.constants || (typeof require !== 'undefined' ? require('./constants.js') : null);

  function xmlEscape(value) {
    return String(value ?? '')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function colIndexToLetter(idx) {
    let n = idx + 1;
    let out = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      out = String.fromCharCode(65 + rem) + out;
      n = Math.floor((n - 1) / 26);
    }
    return out;
  }

  // Minimal CRC32 table for ZIP archive entries
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function utf8Bytes(str) {
    return new TextEncoder().encode(str);
  }

  function writeU16(arr, offset, val) {
    arr[offset] = val & 0xff;
    arr[offset + 1] = (val >>> 8) & 0xff;
  }

  function writeU32(arr, offset, val) {
    arr[offset] = val & 0xff;
    arr[offset + 1] = (val >>> 8) & 0xff;
    arr[offset + 2] = (val >>> 16) & 0xff;
    arr[offset + 3] = (val >>> 24) & 0xff;
  }

  // Build valid uncompressed (method 0) ZIP archive as Uint8Array
  function createZip(files) {
    const locals = [];
    const centrals = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = utf8Bytes(file.name);
      const dataBytes = typeof file.content === 'string' ? utf8Bytes(file.content) : file.content;
      const crc = crc32(dataBytes);

      const localHeader = new Uint8Array(30 + nameBytes.length);
      writeU32(localHeader, 0, 0x04034b50);
      writeU16(localHeader, 4, 20);
      writeU16(localHeader, 6, 0x0800); // UTF-8 filename flag
      writeU16(localHeader, 8, 0); // store
      writeU32(localHeader, 14, crc);
      writeU32(localHeader, 18, dataBytes.length);
      writeU32(localHeader, 22, dataBytes.length);
      writeU16(localHeader, 26, nameBytes.length);
      localHeader.set(nameBytes, 30);

      locals.push(localHeader, dataBytes);

      const central = new Uint8Array(46 + nameBytes.length);
      writeU32(central, 0, 0x02014b50);
      writeU16(central, 4, 20);
      writeU16(central, 6, 20);
      writeU16(central, 8, 0x0800);
      writeU16(central, 10, 0);
      writeU32(central, 16, crc);
      writeU32(central, 20, dataBytes.length);
      writeU32(central, 24, dataBytes.length);
      writeU16(central, 28, nameBytes.length);
      writeU32(central, 42, offset);
      central.set(nameBytes, 46);

      centrals.push(central);
      offset += localHeader.length + dataBytes.length;
    }

    const centralSize = centrals.reduce((s, b) => s + b.length, 0);
    const eocd = new Uint8Array(22);
    writeU32(eocd, 0, 0x06054b50);
    writeU16(eocd, 8, files.length);
    writeU16(eocd, 10, files.length);
    writeU32(eocd, 12, centralSize);
    writeU32(eocd, 16, offset);

    const totalSize = offset + centralSize + eocd.length;
    const out = new Uint8Array(totalSize);
    let pos = 0;
    for (const part of locals) {
      out.set(part, pos);
      pos += part.length;
    }
    for (const part of centrals) {
      out.set(part, pos);
      pos += part.length;
    }
    out.set(eocd, pos);
    return out;
  }

  function toXlsxBytes(places, selectedColumnKeys, columnsMeta, lang = 'fa') {
    const cols = normalize.getActiveColumns(selectedColumnKeys, columnsMeta || constants.EXPORT_COLUMNS);
    const list = Array.isArray(places) ? places : [];
    const lastColLetter = colIndexToLetter(Math.max(0, cols.length - 1));
    const lastRowNum = list.length + 1;
    const isRtl = lang === 'fa' ? '1' : '0';

    const colWidthsXml = cols
      .map((c, idx) => {
        const label = lang === 'en' ? c.labelEn || c.key : c.labelFa || c.label || c.key;
        let maxLen = Math.max(label.length + 4, 12);
        for (const p of list.slice(0, 100)) {
          const v = String(p[c.key] ?? '');
          if (v.length > maxLen) maxLen = Math.min(48, v.length + 2);
        }
        return `<col min="${idx + 1}" max="${idx + 1}" width="${maxLen}" customWidth="1"/>`;
      })
      .join('');

    const headerCells = cols
      .map((c, idx) => {
        const label = lang === 'en' ? c.labelEn || c.key : c.labelFa || c.label || c.key;
        return `<c r="${colIndexToLetter(idx)}1" s="1" t="inlineStr"><is><t>${xmlEscape(label)}</t></is></c>`;
      })
      .join('');

    const dataRows = list
      .map((place, rIdx) => {
        const rowNum = rIdx + 2;
        const cells = cols
          .map((c, cIdx) => {
            const ref = `${colIndexToLetter(cIdx)}${rowNum}`;
            const raw = place[c.key];
            if (raw === null || raw === undefined || raw === '') {
              return `<c r="${ref}" t="inlineStr"><is><t></t></is></c>`;
            }
            if (
              ['rating', 'reviewsCount', 'latitude', 'longitude', 'leadScore'].includes(c.key) &&
              typeof raw === 'number' &&
              Number.isFinite(raw)
            ) {
              return `<c r="${ref}"><v>${raw}</v></c>`;
            }
            return `<c r="${ref}" t="inlineStr"><is><t>${xmlEscape(raw)}</t></is></c>`;
          })
          .join('');
        return `<row r="${rowNum}">${cells}</row>`;
      })
      .join('');

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView rightToLeft="${isRtl}" workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <cols>${colWidthsXml}</cols>
  <sheetData>
    <row r="1" ht="24" customHeight="1">${headerCells}</row>
    ${dataRows}
  </sheetData>
  <autoFilter ref="A1:${lastColLetter}${lastRowNum}"/>
</worksheet>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Vazirmatn"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Vazirmatn"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF2563EB"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="MapPulse" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

    const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

    return createZip([
      { name: '[Content_Types].xml', content: contentTypes },
      { name: '_rels/.rels', content: rootRels },
      { name: 'xl/workbook.xml', content: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', content: workbookRels },
      { name: 'xl/styles.xml', content: stylesXml },
      { name: 'xl/worksheets/sheet1.xml', content: sheetXml }
    ]);
  }

  function escapeVcard(value) {
    return String(value ?? '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function toVcard(places) {
    const list = (places || []).filter((p) => p && p.name && (p.phone || p.email));
    return list
      .map((p) => {
        const lines = [
          'BEGIN:VCARD',
          'VERSION:3.0',
          `FN:${escapeVcard(p.name)}`,
          `N:${escapeVcard(p.name)};;;;`
        ];
        if (p.category) lines.push(`ORG:${escapeVcard(p.category)}`);
        if (p.phone) lines.push(`TEL;TYPE=WORK,VOICE:${escapeVcard(p.phone)}`);
        if (p.email) lines.push(`EMAIL;TYPE=WORK:${escapeVcard(p.email)}`);
        if (p.website) lines.push(`URL:${escapeVcard(p.website)}`);
        if (p.address) lines.push(`ADR;TYPE=WORK:;;${escapeVcard(p.address)};;;;`);
        const notes = [];
        if (p.platformLabel) notes.push(`Source: ${p.platformLabel}`);
        if (p.instagram) notes.push(`Instagram: ${p.instagram}`);
        if (p.telegram) notes.push(`Telegram: ${p.telegram}`);
        if (p.whatsapp) notes.push(`WhatsApp: ${p.whatsapp}`);
        if (p.placeUrl) notes.push(`Map: ${p.placeUrl}`);
        if (notes.length) lines.push(`NOTE:${escapeVcard(notes.join(' | '))}`);
        lines.push('END:VCARD');
        return lines.join('\r\n');
      })
      .join('\r\n');
  }

  function toGeoJson(places) {
    const features = (places || [])
      .filter((p) => p && Number.isFinite(Number(p.latitude)) && Number.isFinite(Number(p.longitude)))
      .map((p) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [Number(p.longitude), Number(p.latitude)]
        },
        properties: {
          name: p.name || '',
          category: p.category || '',
          phone: p.phone || '',
          email: p.email || '',
          rating: p.rating ?? null,
          address: p.address || '',
          website: p.website || '',
          instagram: p.instagram || '',
          crmStatus: p.crmStatus || 'new',
          leadScore: p.leadScore ?? 0,
          platform: p.platform || '',
          placeUrl: p.placeUrl || ''
        }
      }));
    return JSON.stringify({ type: 'FeatureCollection', features }, null, 2);
  }

  function toKml(places) {
    const valid = (places || []).filter(
      (p) => p && Number.isFinite(Number(p.latitude)) && Number.isFinite(Number(p.longitude))
    );
    const placemarks = valid
      .map((p) => {
        const desc = [
          p.category ? `Category: ${p.category}` : '',
          p.phone ? `Phone: ${p.phone}` : '',
          p.email ? `Email: ${p.email}` : '',
          p.rating != null ? `Rating: ${p.rating}` : '',
          p.address ? `Address: ${p.address}` : '',
          p.website ? `Website: ${p.website}` : '',
          p.note ? `Note: ${p.note}` : ''
        ]
          .filter(Boolean)
          .join('\n');
        return `    <Placemark>
      <name>${xmlEscape(p.name || 'POI')}</name>
      <description>${xmlEscape(desc)}</description>
      <Point><coordinates>${Number(p.longitude)},${Number(p.latitude)},0</coordinates></Point>
    </Placemark>`;
      })
      .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>MapPulse Export</name>
${placemarks}
  </Document>
</kml>`;
  }

  MP.exporters = {
    toXlsxBytes,
    toVcard,
    toGeoJson,
    toKml,
    crc32
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MP.exporters;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
