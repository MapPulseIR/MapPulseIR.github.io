# Chrome Web Store Submission Kit — MapPulse v3.0.1

Everything below is formatted to copy-paste directly into the **Chrome Web Store Developer Dashboard**.

---

## 1. Store Listing Details

- **Extension Name**: `MapPulse — Multi-Map Lead Extractor`
- **Short Description** *(126 / 132 characters)*:
  `Extract, enrich, score & export leads from Google Maps, Neshan, Balad & OSM with CRM, Grid Search, Excel/CSV & SMS.ir support.`
- **Category**: `Productivity` (or `Workflow & Planning`)
- **Primary Language**: `English` (UI supports English & Persian)
- **Website / Homepage**: `https://MapPulseIR.github.io`
- **Support / GitHub URL**: `https://github.com/MapPulseIR/MapPulseIR.github.io`
- **Privacy Policy URL** *(Required)*: `https://MapPulseIR.github.io/privacy.html`

### Detailed Description (English)

```text
MapPulse helps you turn map searches into organized, ready-to-use business leads directly inside the Chrome Side Panel.

Supported Maps:
Google Maps, Neshan, Balad, and OpenStreetMap.

What You Can Do:
• Extract public business details: Quickly scan search result lists or open each listing with adjustable delays to collect names, categories, phone numbers, addresses, ratings, reviews, opening hours, websites, emails, social links, and coordinates.
• Select your search area: Draw a circle, rectangle, or polygon area on the built-in grid planner, pick a city preset, or grab the current map view with one click.
• Organize and score leads: Track follow-up status and short notes for each business, spot duplicate branches automatically, and customize how lead scores are weighted.
• Enrich contact info (optional): Scan a business's own website for publicly listed emails or social profiles when you choose to enable this option.
• Send SMS via SMS.ir (optional): Connect your own SMS.ir API key to check account credit and send messages to collected mobile numbers directly from the panel.
• Export your way: Download your filtered list as spreadsheets, mapping files, or contact cards, and back up your projects at any time.
• English and Persian interface: Switch between English (LTR) and Persian (RTL) with Light, Dark, and System themes.

Privacy:
MapPulse works locally in your browser with no tracking servers or analytics. Your saved leads, notes, and optional SMS.ir API key stay on your device.

Press Alt+M to open the Side Panel.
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
| `tabs` | Detects the currently open supported map tab, reads its visible URL coordinates when requested, and navigates the active tab through user-queued search URLs. |
| `sidePanel` | Renders the MapPulse workspace alongside the map inside Chrome's native Side Panel. |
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

- `dist/mappulse-v3.0.1-chrome-web-store.zip`
