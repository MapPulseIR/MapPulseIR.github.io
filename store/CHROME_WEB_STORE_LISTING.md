# Chrome Web Store Submission Kit — MapPulse v3.0.0

Everything below is formatted to copy-paste directly into the **Chrome Web Store Developer Dashboard**.

---

## 1. Store Listing Details

- **Extension Name**: `MapPulse — Multi-Map Lead Extractor`
- **Short Description** *(126 / 132 characters)*:
  `Extract, enrich, score & export leads from Google Maps, Neshan, Balad & OSM with CRM, Grid Search, Excel/CSV & SMS.ir support.`
- **Category**: `Productivity` (or `Workflow & Planning`)
- **Primary Language**: `English` (UI supports English & Persian)
- **Website / Homepage**: `https://MapPulseIR.github.io`
- **Support / GitHub URL**: `https://github.com/MapPulseIR/MapPluseIR.github.io`
- **Privacy Policy URL** *(Required)*: `https://MapPulseIR.github.io/privacy.html`

### Detailed Description (English)

```text
MapPulse turns map searches into clean, deduplicated, ready-to-use business leads directly inside your Chrome Side Panel.

Supported Map Platforms:
• Google Maps
• Neshan (نشان)
• Balad (بلد)
• OpenStreetMap (OSM)

Key Capabilities:
• Quick Scan & Deep Enrich: Extract names, categories, phone numbers (auto-normalized), addresses, ratings, review counts, working hours, open/closed status, cover images, websites, emails, Instagram/Telegram/WhatsApp links, and exact GPS coordinates.
• Interactive Area Selection & Grid Search: Pick circle, rectangle, or polygon areas, choose quick city/district presets, or capture your current map view in one click to go beyond Google Maps' ~120-result cap.
• Built-in Mini-CRM & Smart Scoring: Track lead statuses (New, Contacted, Follow-up, Interested, Rejected), add notes, automatically detect chain branches, and customize lead score weights.
• Optional Website Enrichment: Scan business websites for missing emails and social links (permission requested only when enabled).
• Direct SMS.ir Integration: Connect your own SMS.ir API key locally to check credit and send bulk or personalized campaigns to 09xx mobile leads.
• Pro Exports: Download styled Excel (.xlsx), Excel-ready UTF-8 BOM CSV, GeoJSON, KML (Google My Maps / Google Earth), vCard (.vcf) for phone contacts, JSON, TSV clipboard copy, and full project backups.
• Bilingual & Theme-Aware: English (LTR) & Persian (RTL) with bundled Vazirmatn font plus System / Light / Dark themes.
• Privacy-First & Local-Only: Zero tracking servers, zero analytics. All extracted data and optional API keys remain strictly inside your browser storage.

Shortcut: Press Alt+M to open the MapPulse Side Panel.
```

---

## 2. Single Purpose Description *(Required by CWS Review)*

```text
MapPulse helps users extract, organize, score, and export publicly displayed business/location data from supported map websites (Google Maps, Neshan, Balad, and OpenStreetMap) locally inside the Chrome Side Panel, with optional direct SMS.ir messaging to collected mobile leads.
```

---

## 3. Permission Justifications *(Copy-Paste into Privacy Tab)*

| Permission | Justification |
|---|---|
| `storage` | Persists extracted places, projects, presets, CRM notes/statuses, settings, and optional SMS.ir config locally inside the user's browser (`chrome.storage.local`). |
| `activeTab` | Detects the currently open supported map tab and reads its visible URL coordinates when the user clicks "Extract Current Tab" or "Use Current Map View". |
| `tabs` | Navigates the active tab through user-queued search URLs when running a multi-map or grid search queue. |
| `sidePanel` | Renders the MapPulse workspace alongside the map inside Chrome's native Side Panel. |
| `downloads` | Saves exported CSV, XLSX, JSON, GeoJSON, KML, vCard, and backup files to the user's local device. |
| `notifications` | Optionally displays a desktop notification when a queued extraction completes. |
| `host_permissions` (`google.com/maps`, `neshan.org`, `balad.ir`, `openstreetmap.org`, `api.sms.ir`) | Runs content extraction scripts on user-opened supported map sites, and calls the official SMS.ir API directly from the user's browser only when the user clicks Check Credit or Send SMS. |
| `optional_host_permissions` (`http://*/*`, `https://*/*`) | Requested strictly on user opt-in when enabling Website Enrichment or clicking "Re-enrich Incomplete Leads" to fetch publicly accessible business websites for missing email/social links. |

---

## 4. Data Usage Disclosure (Chrome Web Store Privacy Practices)

- **Are you collecting or transmitting user data to remote servers?** → **No** (all extracted data stays in `chrome.storage.local`).
- **Do you use remote code?** → **No** (all JS, CSS, and Vazirmatn fonts are locally bundled).
- **Do you sell or transfer user data to third parties?** → **No**.
- **Checkboxes**: Leave all data-collection boxes unchecked, except note in description that SMS.ir API calls go directly to `api.sms.ir` using the user's own API key when initiated.

---

## 5. Ready-to-Upload Graphic Assets (`store/assets/`)

- `icon-128.png` — Store icon (`128×128` PNG)
- `promo-small-440x280.png` — Small promo tile (`440×280` PNG)
- `promo-marquee-1400x560.png` — Marquee promo tile (`1400×560` PNG)
- `screenshot-1-area-map-1280x800.png` — Screenshot 1 (`1280×800` PNG)
- `screenshot-2-results-crm-1280x800.png` — Screenshot 2 (`1280×800` PNG)
- `screenshot-3-sms-1280x800.png` — Screenshot 3 (`1280×800` PNG)
- `screenshot-4-en-dark-1280x800.png` — Screenshot 4 (`1280×800` PNG)

## 6. Upload Package

- `dist/mappulse-v3.0.0-chrome-web-store.zip`
