(function (root) {
  'use strict';

  const MP = (root.MapPulse = root.MapPulse || {});

  const PROVIDERS = {
    google_maps: {
      id: 'google_maps',
      label: 'گوگل مپ',
      labelEn: 'Google Maps',
      shortLabel: 'Google',
      color: '#2563eb',
      hostPatterns: [
        /(?:^|\/\/|\.)google\.[a-z.]+\/maps/i,
        /(?:^|\/\/|\.)maps\.google\.[a-z.]+/i
      ],
      buildSearchUrl: (query, coords) => {
        if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
          return `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${coords.lat.toFixed(5)},${coords.lng.toFixed(5)},14z`;
        }
        return `https://www.google.com/maps/search/${encodeURIComponent(query)}`;
      }
    },
    neshan: {
      id: 'neshan',
      label: 'نشان',
      labelEn: 'Neshan',
      shortLabel: 'Neshan',
      color: '#0d9488',
      hostPatterns: [/(?:^|\/\/|\.)neshan\.org/i],
      buildSearchUrl: (query, coords) => {
        if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
          return `https://neshan.org/maps/search/${encodeURIComponent(query)}#c${coords.lat.toFixed(5)}-${coords.lng.toFixed(5)}-14z-0p`;
        }
        return `https://neshan.org/maps/search/${encodeURIComponent(query)}`;
      }
    },
    balad: {
      id: 'balad',
      label: 'بلد',
      labelEn: 'Balad',
      shortLabel: 'Balad',
      color: '#4f46e5',
      hostPatterns: [/(?:^|\/\/|\.)balad\.ir/i],
      buildSearchUrl: (query, coords) => {
        if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
          return `https://balad.ir/search?query=${encodeURIComponent(query)}#14/${coords.lat.toFixed(5)}/${coords.lng.toFixed(5)}`;
        }
        return `https://balad.ir/search?query=${encodeURIComponent(query)}`;
      }
    },
    osm: {
      id: 'osm',
      label: 'اوپن‌استریت‌مپ',
      labelEn: 'OpenStreetMap',
      shortLabel: 'OSM',
      color: '#16a34a',
      hostPatterns: [/(?:^|\/\/|\.)openstreetmap\.org/i],
      buildSearchUrl: (query, coords) => {
        if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
          return `https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}#map=14/${coords.lat.toFixed(5)}/${coords.lng.toFixed(5)}`;
        }
        return `https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}`;
      }
    }
  };

  const IRAN_CITY_PRESETS = [
    { id: 'tehran', labelFa: 'تهران (مرکز)', labelEn: 'Tehran (Center)', lat: 35.6892, lng: 51.389, radiusKm: 8 },
    { id: 'tehran_vanak', labelFa: 'تهران — ونک و ولیعصر', labelEn: 'Tehran — Vanak', lat: 35.7575, lng: 51.410, radiusKm: 3 },
    { id: 'tehran_saadatabad', labelFa: 'تهران — سعادت‌آباد', labelEn: 'Tehran — Saadat Abad', lat: 35.7834, lng: 51.3748, radiusKm: 3 },
    { id: 'tehran_tajrish', labelFa: 'تهران — تجریش', labelEn: 'Tehran — Tajrish', lat: 35.8065, lng: 51.4293, radiusKm: 3 },
    { id: 'tehran_pars', labelFa: 'تهران — تهرانپارس', labelEn: 'Tehran — Tehranpars', lat: 35.7295, lng: 51.5245, radiusKm: 3.5 },
    { id: 'karaj', labelFa: 'کرج', labelEn: 'Karaj', lat: 35.8327, lng: 50.9915, radiusKm: 6 },
    { id: 'mashhad', labelFa: 'مشهد', labelEn: 'Mashhad', lat: 36.2605, lng: 59.6168, radiusKm: 8 },
    { id: 'isfahan', labelFa: 'اصفهان', labelEn: 'Isfahan', lat: 32.6546, lng: 51.668, radiusKm: 7 },
    { id: 'shiraz', labelFa: 'شیراز', labelEn: 'Shiraz', lat: 29.5918, lng: 52.5837, radiusKm: 7 },
    { id: 'tabriz', labelFa: 'تبریز', labelEn: 'Tabriz', lat: 38.0962, lng: 46.2738, radiusKm: 6 },
    { id: 'ahvaz', labelFa: 'اهواز', labelEn: 'Ahvaz', lat: 31.3183, lng: 48.6706, radiusKm: 6 },
    { id: 'qom', labelFa: 'قم', labelEn: 'Qom', lat: 34.6416, lng: 50.8746, radiusKm: 5 },
    { id: 'rasht', labelFa: 'رشت', labelEn: 'Rasht', lat: 37.2808, lng: 49.5832, radiusKm: 5 }
  ];

  const CRM_STATUSES = [
    { id: 'new', labelFa: 'جدید', labelEn: 'New', color: '#2563eb' },
    { id: 'contacted', labelFa: 'تماس گرفته شد', labelEn: 'Contacted', color: '#0d9488' },
    { id: 'followup', labelFa: 'پیگیری', labelEn: 'Follow-up', color: '#d97706' },
    { id: 'interested', labelFa: 'علاقه‌مند', labelEn: 'Interested', color: '#16a34a' },
    { id: 'rejected', labelFa: 'رد شده', labelEn: 'Rejected', color: '#dc2626' }
  ];

  const DEFAULT_SCORE_WEIGHTS = {
    name: 10,
    mobile: 25,
    landline: 15,
    address: 12,
    website: 12,
    email: 10,
    social: 10,
    rating: 10,
    reviews: 6,
    hours: 3,
    coords: 2
  };

  const SPEED_PRESETS = {
    fast: {
      id: 'fast',
      label: 'سریع',
      scrollDelayMs: 900,
      itemDelayMinMs: 700,
      itemDelayMaxMs: 1200,
      detailWaitMs: 2500
    },
    balanced: {
      id: 'balanced',
      label: 'متعادل',
      scrollDelayMs: 1400,
      itemDelayMinMs: 1300,
      itemDelayMaxMs: 2200,
      detailWaitMs: 4000
    },
    safe: {
      id: 'safe',
      label: 'ایمن',
      scrollDelayMs: 2200,
      itemDelayMinMs: 2400,
      itemDelayMaxMs: 3800,
      detailWaitMs: 5500
    }
  };

  const DEFAULT_SETTINGS = {
    lang: 'fa',
    theme: 'system',
    viewMode: 'cards',
    mode: 'deep',
    speed: 'balanced',
    maxItems: 60,
    maxIdleScrolls: 5,
    dedupeEnabled: true,
    enrichWebsites: false,
    notifyOnComplete: true,
    skipNoPhone: false,
    skipMinRating: 0,
    selectedProviders: ['google_maps'],
    preferredProvider: 'google_maps',
    activeProjectId: 'default',
    gridEnabled: false,
    gridShape: 'circle', // 'circle' | 'rectangle' | 'polygon'
    gridCenterLat: 35.6892,
    gridCenterLng: 51.389,
    gridRadiusKm: 4,
    gridSize: 2,
    scoreWeights: { ...DEFAULT_SCORE_WEIGHTS },
    selectedColumns: [
      'name',
      'category',
      'phone',
      'email',
      'rating',
      'reviewsCount',
      'openStatus',
      'crmStatus',
      'note',
      'address',
      'website',
      'instagram',
      'telegram',
      'whatsapp',
      'workingHours',
      'latitude',
      'longitude',
      'leadScore',
      'platformLabel',
      'keyword',
      'imageUrl',
      'placeUrl'
    ]
  };

  const EXPORT_COLUMNS = [
    { key: 'name', labelFa: 'نام', labelEn: 'Name', defaultOn: true },
    { key: 'category', labelFa: 'دسته‌بندی', labelEn: 'Category', defaultOn: true },
    { key: 'phone', labelFa: 'شماره تماس', labelEn: 'Phone', defaultOn: true },
    { key: 'email', labelFa: 'ایمیل', labelEn: 'Email', defaultOn: true },
    { key: 'rating', labelFa: 'امتیاز', labelEn: 'Rating', defaultOn: true },
    { key: 'reviewsCount', labelFa: 'تعداد نظر', labelEn: 'Reviews', defaultOn: true },
    { key: 'openStatus', labelFa: 'وضعیت فعلی', labelEn: 'Status', defaultOn: true },
    { key: 'crmStatus', labelFa: 'وضعیت لید (CRM)', labelEn: 'CRM Status', defaultOn: true },
    { key: 'note', labelFa: 'یادداشت', labelEn: 'Note', defaultOn: true },
    { key: 'address', labelFa: 'آدرس', labelEn: 'Address', defaultOn: true },
    { key: 'website', labelFa: 'وب‌سایت', labelEn: 'Website', defaultOn: true },
    { key: 'instagram', labelFa: 'اینستاگرام', labelEn: 'Instagram', defaultOn: true },
    { key: 'telegram', labelFa: 'تلگرام', labelEn: 'Telegram', defaultOn: true },
    { key: 'whatsapp', labelFa: 'واتساپ', labelEn: 'WhatsApp', defaultOn: true },
    { key: 'workingHours', labelFa: 'ساعات کاری', labelEn: 'Working Hours', defaultOn: true },
    { key: 'priceLevel', labelFa: 'سطح قیمت', labelEn: 'Price Level', defaultOn: false },
    { key: 'latitude', labelFa: 'عرض جغرافیایی', labelEn: 'Latitude', defaultOn: true },
    { key: 'longitude', labelFa: 'طول جغرافیایی', labelEn: 'Longitude', defaultOn: true },
    { key: 'leadScore', labelFa: 'امتیاز لید', labelEn: 'Lead Score', defaultOn: true },
    { key: 'platformLabel', labelFa: 'پلتفرم', labelEn: 'Platform', defaultOn: true },
    { key: 'keyword', labelFa: 'کلیدواژه', labelEn: 'Keyword', defaultOn: true },
    { key: 'imageUrl', labelFa: 'تصویر اصلی', labelEn: 'Cover Image', defaultOn: true },
    { key: 'placeUrl', labelFa: 'لینک صفحه', labelEn: 'Place URL', defaultOn: true },
    { key: 'extractedAt', labelFa: 'زمان استخراج', labelEn: 'Extracted At', defaultOn: false }
  ];

  const STORAGE_KEYS = {
    PLACES: 'mp_places_v1',
    PROJECTS: 'mp_projects_v2',
    PRESETS: 'mp_presets_v2',
    SETTINGS: 'mp_settings_v1',
    JOB: 'mp_job_v2',
    SMS_CONFIG: 'mp_sms_ir_config_v1',
    SMS_LOGS: 'mp_sms_ir_logs_v1'
  };

  MP.constants = {
    PROVIDERS,
    IRAN_CITY_PRESETS,
    CRM_STATUSES,
    DEFAULT_SCORE_WEIGHTS,
    SPEED_PRESETS,
    DEFAULT_SETTINGS,
    EXPORT_COLUMNS,
    STORAGE_KEYS
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MP.constants;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
