<div align="center">
  <img src="icons/icon128.png" width="88" height="88" alt="MapPulse Logo" />
  <h1>MapPulse</h1>
  <p><strong>Multi-Map Lead Extractor, Mini-CRM &amp; SMS.ir Chrome Extension (Manifest V3)</strong></p>
  <p>
    <a href="https://MapPulseIR.github.io">Website</a> •
    <a href="https://MapPulseIR.github.io/privacy.html">Privacy Policy</a> •
    <a href="https://MapPulseIR.github.io/terms.html">Terms of Service</a> •
    <a href="store/CHROME_WEB_STORE_LISTING.md">Store Listing Kit</a>
  </p>
</div>

---

MapPulse is a zero-build, local-first **Google Chrome extension** that runs inside the **Side Panel** and turns searches on **Google Maps**, **Neshan**, **Balad**, and **OpenStreetMap** into clean, deduplicated, enriched business leads.

## Key Features

- **Multi-Map Support**: Extract POIs from Google Maps, Neshan (نشان), Balad (بلد), and OpenStreetMap.
- **Quick Scan & Deep Enrich Modes**: Grab list previews fast, or visit each place with human-like jittered delays to extract phone numbers, addresses, websites, emails, Instagram/Telegram/WhatsApp links, working hours, open status, cover image URL, ratings, reviews, and coordinates.
- **Interactive Area Selection & Grid Search**: Choose circle, rectangle, or polygon search areas, pick from 13 city/district presets, or capture the current map view in one click to bypass Google Maps' ~120-result cap.
- **Built-in Mini-CRM & Custom Lead Scoring**: Track statuses (`New`, `Contacted`, `Follow-up`, `Interested`, `Rejected`), attach notes, detect chain branches automatically, and customize lead score weights.
- **Optional Website Enrichment**: Scan business websites for missing emails and social links (requests optional host permission only when enabled).
- **Direct SMS.ir Integration**: Store your SMS.ir API key locally, check account credit, and send bulk or personalized campaigns (`{name}`, `{category}`, `{city}`) to mobile (`09xx`) leads.
- **Rich Exports & Full Backups**: Export styled **Excel (`.xlsx`)**, Excel-safe **CSV (UTF-8 BOM)**, **vCard (`.vcf`)**, **GeoJSON**, **KML**, **JSON**, **TSV**, or full project backup JSON.
- **Bilingual UI (EN / FA)**: Bundled local **Vazirmatn** font, full RTL/LTR switching, and Light / Dark / System themes.
- **Privacy First**: Zero tracking servers, zero analytics. Everything stays in `chrome.storage.local`.

## Keyboard Shortcut

- **`Alt+M`**: Open the MapPulse Side Panel.

## Install Locally (Developer Mode)

1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this repository folder.
4. Click the **MapPulse** icon (or press `Alt+M`) to open the Side Panel.

## Run Automated Tests

```bash
node --test tests/normalize.test.js
```

## Project Structure

```text
├── manifest.json            # Manifest V3 configuration
├── icons/                   # Transparent PNG extension icons (16/32/48/128)
├── src/
│   ├── shared/              # Constants, i18n (FA/EN), normalizer, exporters, storage
│   ├── content/             # DOM helpers and map provider adapters
│   ├── background/          # Service worker, enrichment, SMS.ir client, notifications
│   └── sidepanel/           # RTL/LTR Side Panel UI + bundled Vazirmatn fonts
├── docs/                    # Bilingual GitHub Pages site + Privacy Policy + Terms
├── store/                   # Chrome Web Store listing copy & promotional assets
├── tests/                   # Node.js unit test suite
└── dist/                    # Packaged Chrome Web Store upload ZIP
```

## Creator

Built by **[Rick Sanchez](https://github.com/m4tinbeigi-official)** • If you find MapPulse useful, please give the repository a **★ Star**!

## License & Legal

Use responsibly and in compliance with the terms of service of target map platforms and SMS messaging regulations. See [Privacy Policy](docs/privacy.html) and [Terms of Service](docs/terms.html).
