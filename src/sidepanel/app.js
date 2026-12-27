(function () {
  'use strict';

  const MP = globalThis.MapPulse;
  const { PROVIDERS, IRAN_CITY_PRESETS, CRM_STATUSES, DEFAULT_SCORE_WEIGHTS, EXPORT_COLUMNS } = MP.constants;
  const { t, getColumnLabel, getProviderLabel, getCrmStatusLabel } = MP.i18n;
  const {
    detectProviderFromUrl,
    detectChains,
    computePlatformComparison,
    renderSmsTemplate,
    parseCoordinatesFromUrl,
    parseKeywordQueue,
    generateGridPoints,
    buildQueueTasks,
    classifyPhone,
    computeStats,
    calculateLeadScore,
    toCsv,
    toTsv,
    toJson
  } = MP.normalize;
  const { toXlsxBytes, toVcard, toGeoJson, toKml } = MP.exporters;

  const state = {
    settings: null,
    projects: [],
    presets: [],
    places: [],
    smsConfig: { apiKey: '', lineNumber: '' },
    smsLogs: [],
    filterChip: 'all',
    searchText: '',
    minRating: 0,
    activeTabId: null,
    activeProvider: null,
    isRunning: false,
    isPaused: false,
    queue: [],
    queueIndex: 0
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    providerBadge: $('providerBadge'),
    langToggleBtn: $('langToggleBtn'),
    themeToggleBtn: $('themeToggleBtn'),
    refreshTabBtn: $('refreshTabBtn'),
    kpiTotal: $('kpiTotal'),
    kpiPhone: $('kpiPhone'),
    kpiWeb: $('kpiWeb'),
    kpiAvgScore: $('kpiAvgScore'),
    resultsTabCount: $('resultsTabCount'),
    resumeBanner: $('resumeBanner'),
    resumeBannerMeta: $('resumeBannerMeta'),
    resumeJobBtn: $('resumeJobBtn'),
    discardJobBtn: $('discardJobBtn'),
    projectSelect: $('projectSelect'),
    newProjectBtn: $('newProjectBtn'),
    renameProjectBtn: $('renameProjectBtn'),
    deleteProjectBtn: $('deleteProjectBtn'),
    presetSelect: $('presetSelect'),
    savePresetBtn: $('savePresetBtn'),
    keywordsInput: $('keywordsInput'),
    areaInput: $('areaInput'),
    providerChecks: $('providerChecks'),
    maxItemsInput: $('maxItemsInput'),
    modeSegment: $('modeSegment'),
    speedSegment: $('speedSegment'),
    dedupeToggle: $('dedupeToggle'),
    enrichToggle: $('enrichToggle'),
    notifyToggle: $('notifyToggle'),
    skipNoPhoneToggle: $('skipNoPhoneToggle'),
    skipMinRatingSelect: $('skipMinRatingSelect'),
    gridToggle: $('gridToggle'),
    gridOptions: $('gridOptions'),
    useCurrentMapBtn: $('useCurrentMapBtn'),
    gridEstimateBadge: $('gridEstimateBadge'),
    cityPresetSelect: $('cityPresetSelect'),
    gridShapeSegment: $('gridShapeSegment'),
    areaMapCanvas: $('areaMapCanvas'),
    gridLatInput: $('gridLatInput'),
    gridLngInput: $('gridLngInput'),
    gridRadiusInput: $('gridRadiusInput'),
    gridSizeSelect: $('gridSizeSelect'),
    extractCurrentBtn: $('extractCurrentBtn'),
    startQueueBtn: $('startQueueBtn'),
    reEnrichBtn: $('reEnrichBtn'),
    jobControls: $('jobControls'),
    pauseBtn: $('pauseBtn'),
    stopBtn: $('stopBtn'),
    statusDot: $('statusDot'),
    statusText: $('statusText'),
    progressBar: $('progressBar'),
    searchFilterInput: $('searchFilterInput'),
    filterChips: $('filterChips'),
    minRatingFilter: $('minRatingFilter'),
    viewSegment: $('viewSegment'),
    clearAllBtn: $('clearAllBtn'),
    resultsList: $('resultsList'),
    statsPlatformBars: $('statsPlatformBars'),
    platformComparisonWrap: $('platformComparisonWrap'),
    statsCompletenessBars: $('statsCompletenessBars'),
    statsRatingBars: $('statsRatingBars'),
    weightsGrid: $('weightsGrid'),
    saveWeightsBtn: $('saveWeightsBtn'),
    weightsFeedback: $('weightsFeedback'),
    smsApiKeyInput: $('smsApiKeyInput'),
    smsLineInput: $('smsLineInput'),
    smsSaveBtn: $('smsSaveBtn'),
    smsCheckCreditBtn: $('smsCheckCreditBtn'),
    smsCreditText: $('smsCreditText'),
    smsRecipientFilter: $('smsRecipientFilter'),
    smsMessageInput: $('smsMessageInput'),
    smsPreviewText: $('smsPreviewText'),
    smsSendBtn: $('smsSendBtn'),
    smsFeedback: $('smsFeedback'),
    smsHistoryList: $('smsHistoryList'),
    columnsGrid: $('columnsGrid'),
    selectAllColsBtn: $('selectAllColsBtn'),
    exportCount: $('exportCount'),
    exportTotalCount: $('exportTotalCount'),
    exportXlsxBtn: $('exportXlsxBtn'),
    exportCsvBtn: $('exportCsvBtn'),
    exportVcfBtn: $('exportVcfBtn'),
    exportGeoJsonBtn: $('exportGeoJsonBtn'),
    exportKmlBtn: $('exportKmlBtn'),
    exportJsonBtn: $('exportJsonBtn'),
    copyTsvBtn: $('copyTsvBtn'),
    backupExportBtn: $('backupExportBtn'),
    backupImportInput: $('backupImportInput'),
    exportFeedback: $('exportFeedback')
  };

  function tr(key, vars) {
    return t(state.settings ? state.settings.lang : 'fa', key, vars);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showInline(el, msg, isErr = false) {
    if (!el) return;
    el.textContent = msg;
    el.style.color = isErr ? 'var(--danger)' : 'var(--success)';
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 3600);
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.settings.theme || 'system');
    const icons = { system: '◐', light: '☀', dark: '☾' };
    els.themeToggleBtn.textContent = icons[state.settings.theme] || '◐';
  }

  function applyLanguage() {
    const lang = state.settings.lang === 'en' ? 'en' : 'fa';
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    els.langToggleBtn.textContent = tr('langBtn');
    els.refreshTabBtn.title = tr('refreshTabTitle');
    els.themeToggleBtn.title = tr('themeTitle');
    els.keywordsInput.placeholder = tr('keywordsPlaceholder');
    els.areaInput.placeholder = tr('areaPlaceholder');
    els.searchFilterInput.placeholder = tr('searchPlaceholder');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = tr(el.dataset.i18n);
    });

    els.pauseBtn.textContent = state.isPaused ? tr('continueBtn') : tr('pauseBtn');
    if (!state.isRunning) setStatus(tr('statusReady'), 'idle', 0);

    renderCityPresets();
    renderSmsRecipientOptions();
    renderColumnsPicker();
    renderProjects();
    renderPresets();
    renderWeightsEditor();
    renderResults();
    renderStats();
    updateSmsUi();
    updateAreaCanvas();
    updateProviderBadge();
  }

  function setStatus(text, kind = 'idle', pct = null) {
    els.statusText.textContent = text;
    els.statusDot.className = `dot dot-${kind}`;
    if (pct !== null && Number.isFinite(pct)) {
      els.progressBar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    }
  }

  async function saveSettings() {
    await MP.storage.setSettings(state.settings);
  }

  async function saveActiveJob() {
    if (state.queue.length > 0 && state.queueIndex < state.queue.length) {
      await MP.storage.setJob({
        queue: state.queue,
        queueIndex: state.queueIndex,
        projectId: state.settings.activeProjectId,
        updatedAt: new Date().toISOString()
      });
    } else {
      await MP.storage.setJob(null);
    }
  }

  async function checkSavedJob() {
    const job = await MP.storage.getJob();
    if (job && Array.isArray(job.queue) && job.queueIndex < job.queue.length && !state.isRunning) {
      els.resumeBanner.classList.remove('hidden');
      els.resumeBannerMeta.textContent = `${job.queueIndex + 1} / ${job.queue.length}`;
    } else {
      els.resumeBanner.classList.add('hidden');
    }
  }

  function renderCityPresets() {
    const lang = state.settings.lang;
    const opts = [`<option value="">${escapeHtml(tr('cityPresetPlaceholder'))}</option>`];
    IRAN_CITY_PRESETS.forEach((c) => {
      opts.push(`<option value="${c.id}">${escapeHtml(lang === 'en' ? c.labelEn : c.labelFa)}</option>`);
    });
    els.cityPresetSelect.innerHTML = opts.join('');
  }

  function renderSmsRecipientOptions() {
    const lang = state.settings.lang;
    const cur = els.smsRecipientFilter.value || 'all';
    const opts = [`<option value="all">${escapeHtml(tr('smsFilterAll'))}</option>`];
    CRM_STATUSES.forEach((s) => {
      opts.push(`<option value="${s.id}">${escapeHtml(tr('smsFilterStatus'))} ${escapeHtml(lang === 'en' ? s.labelEn : s.labelFa)}</option>`);
    });
    els.smsRecipientFilter.innerHTML = opts.join('');
    els.smsRecipientFilter.value = cur;
  }

  function renderProjects() {
    els.projectSelect.innerHTML = state.projects
      .map(
        (p) =>
          `<option value="${escapeHtml(p.id)}" ${p.id === state.settings.activeProjectId ? 'selected' : ''}>${escapeHtml(p.name)} (${(p.places || []).length})</option>`
      )
      .join('');
    els.deleteProjectBtn.disabled = state.projects.length <= 1;
  }

  function renderPresets() {
    const opts = [`<option value="">${escapeHtml(tr('presetPlaceholder'))}</option>`];
    state.presets.forEach((pr, i) => opts.push(`<option value="${i}">${escapeHtml(pr.name)}</option>`));
    els.presetSelect.innerHTML = opts.join('');
  }

  function updateAreaCanvas() {
    const canvas = els.areaMapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const isDark =
      document.documentElement.getAttribute('data-theme') === 'dark' ||
      (document.documentElement.getAttribute('data-theme') === 'system' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#162033' : '#edf2fa';
    ctx.fillRect(0, 0, w, h);

    // Subtle map grid lines
    ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.18)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += 28) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const lat = Number(state.settings.gridCenterLat) || 35.6892;
    const lng = Number(state.settings.gridCenterLng) || 51.389;
    const radiusKm = Number(state.settings.gridRadiusKm) || 4;
    const gridSize = Number(state.settings.gridSize) || 2;
    const shape = state.settings.gridShape || 'circle';

    const cx = w / 2;
    const cy = h / 2;
    const drawR = Math.min(w, h) * 0.36;

    // Shape outline
    ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (shape === 'circle') {
      ctx.arc(cx, cy, drawR, 0, Math.PI * 2);
    } else if (shape === 'rectangle') {
      ctx.rect(cx - drawR, cy - drawR, drawR * 2, drawR * 2);
    } else {
      ctx.moveTo(cx, cy - drawR);
      ctx.lineTo(cx + drawR, cy);
      ctx.lineTo(cx, cy + drawR);
      ctx.lineTo(cx - drawR, cy);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    // Grid points
    const pts = generateGridPoints(lat, lng, radiusKm, gridSize, shape);
    const lngKmPerDeg = 111.32 * Math.cos((lat * Math.PI) / 180);
    pts.forEach((pt) => {
      const dyKm = (pt.lat - lat) * 110.574;
      const dxKm = (pt.lng - lng) * (lngKmPerDeg || 111.32);
      const px = cx + (dxKm / radiusKm) * drawR;
      const py = cy - (dyKm / radiusKm) * drawR;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#0d9488';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Center label
    ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
    ctx.font = '10px Vazirmatn, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${lat.toFixed(4)}, ${lng.toFixed(4)} • R=${radiusKm}km`, cx, h - 7);

    // Estimate badge
    const kwCount = Math.max(1, parseKeywordQueue(els.keywordsInput.value, els.areaInput.value).length);
    const provCount = Math.max(1, (state.settings.selectedProviders || ['google_maps']).length);
    const totalTasks = kwCount * provCount * pts.length;
    const estMin = Math.max(1, Math.round(totalTasks * (state.settings.mode === 'quick' ? 0.4 : 1.5)));
    els.gridEstimateBadge.textContent = tr('gridEstimate', { tasks: totalTasks, min: estMin });
  }

  function applySettingsToUi() {
    const s = state.settings;
    els.maxItemsInput.value = s.maxItems || 60;
    els.dedupeToggle.checked = s.dedupeEnabled !== false;
    els.enrichToggle.checked = Boolean(s.enrichWebsites);
    els.notifyToggle.checked = s.notifyOnComplete !== false;
    els.skipNoPhoneToggle.checked = Boolean(s.skipNoPhone);
    els.skipMinRatingSelect.value = String(s.skipMinRating || 0);
    els.gridToggle.checked = Boolean(s.gridEnabled);
    els.gridOptions.classList.toggle('hidden', !s.gridEnabled);
    els.gridLatInput.value = s.gridCenterLat ?? 35.6892;
    els.gridLngInput.value = s.gridCenterLng ?? 51.389;
    els.gridRadiusInput.value = s.gridRadiusKm ?? 4;
    els.gridSizeSelect.value = String(s.gridSize ?? 2);

    const selectedProvs = new Set(s.selectedProviders || ['google_maps']);
    els.providerChecks.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.checked = selectedProvs.has(cb.value);
    });
    els.modeSegment.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.mode === s.mode));
    els.speedSegment.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.speed === s.speed));
    els.viewSegment.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.view === (s.viewMode || 'cards')));
    els.gridShapeSegment.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.shape === (s.gridShape || 'circle')));

    applyTheme();
    applyLanguage();
  }

  function renderWeightsEditor() {
    const w = { ...DEFAULT_SCORE_WEIGHTS, ...(state.settings.scoreWeights || {}) };
    const labels = {
      name: 'Name', mobile: '09xx', landline: 'Phone', address: 'Address',
      website: 'Web', email: 'Email', social: 'Social', rating: 'Rating',
      reviews: 'Reviews', hours: 'Hours', coords: 'GPS'
    };
    els.weightsGrid.innerHTML = Object.keys(DEFAULT_SCORE_WEIGHTS)
      .map(
        (k) => `<label class="weight-item"><span>${escapeHtml(labels[k] || k)}</span><input type="number" min="0" max="50" data-weight="${k}" value="${w[k]}" /></label>`
      )
      .join('');
  }

  function renderColumnsPicker() {
    const lang = state.settings.lang;
    const selected = new Set(state.settings.selectedColumns || []);
    els.columnsGrid.innerHTML = EXPORT_COLUMNS.map(
      (col) => `
      <label class="col-item">
        <input type="checkbox" data-col="${escapeHtml(col.key)}" ${selected.has(col.key) ? 'checked' : ''} />
        <span>${escapeHtml(getColumnLabel(col, lang))}</span>
      </label>`
    ).join('');

    els.columnsGrid.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', async () => {
        const next = [];
        els.columnsGrid.querySelectorAll('input[type="checkbox"]:checked').forEach((c) => next.push(c.dataset.col));
        state.settings.selectedColumns = next;
        await saveSettings();
      });
    });
  }

  function getFilteredPlaces() {
    const q = state.searchText.trim().toLowerCase();
    const chains = detectChains(state.places);
    return state.places.filter((p) => {
      const phoneKind = classifyPhone(p.phone);
      if (state.filterChip === 'phone' && phoneKind === 'none') return false;
      if (state.filterChip === 'mobile' && phoneKind !== 'mobile') return false;
      if (state.filterChip === 'landline' && phoneKind !== 'landline') return false;
      if (state.filterChip === 'no_phone' && phoneKind !== 'none') return false;
      if (state.filterChip === 'chains' && !chains.has(p.id)) return false;
      if (state.filterChip === 'web' && !p.website && !p.email && !p.instagram && !p.telegram && !p.whatsapp) return false;
      if (['google_maps', 'neshan', 'balad', 'osm'].includes(state.filterChip) && p.platform !== state.filterChip) return false;
      if (state.minRating > 0 && (p.rating == null || p.rating < state.minRating)) return false;
      if (q) {
        const hay = `${p.name} ${p.category} ${p.phone} ${p.email} ${p.note || ''} ${p.address} ${p.keyword}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function providerBadgeClass(platform) {
    if (platform === 'google_maps') return 'badge-google';
    if (platform === 'neshan') return 'badge-neshan';
    if (platform === 'balad') return 'badge-balad';
    if (platform === 'osm') return 'badge-osm';
    return 'badge-muted';
  }

  function updateProviderBadge() {
    if (state.activeProvider) {
      els.providerBadge.textContent = getProviderLabel(state.activeProvider, state.settings.lang);
      els.providerBadge.className = `badge ${providerBadgeClass(state.activeProvider.id)}`;
      els.extractCurrentBtn.disabled = state.isRunning;
    } else {
      els.providerBadge.textContent = tr('notMapTab');
      els.providerBadge.className = 'badge badge-muted';
      els.extractCurrentBtn.disabled = true;
    }
  }

  function updateKpis() {
    const stats = computeStats(state.places);
    els.kpiTotal.textContent = stats.total.toLocaleString('en-US');
    els.kpiPhone.textContent = stats.withPhone.toLocaleString('en-US');
    els.kpiWeb.textContent = (stats.withWebsite + stats.withSocial).toLocaleString('en-US');
    els.kpiAvgScore.textContent = String(stats.avgScore);
    els.resultsTabCount.textContent = String(stats.total);
    els.exportTotalCount.textContent = String(stats.total);
    els.exportCount.textContent = String(getFilteredPlaces().length);
  }

  async function updatePlaceField(placeId, patch) {
    state.places = state.places.map((p) => (p.id === placeId ? { ...p, ...patch } : p));
    await MP.storage.setPlaces(state.places, state.settings.activeProjectId);
    updateSmsUi();
  }

  function renderResults() {
    const filtered = getFilteredPlaces();
    const chains = detectChains(state.places);
    els.exportCount.textContent = String(filtered.length);

    if (filtered.length === 0) {
      els.resultsList.innerHTML = `<div class="empty-state">${escapeHtml(
        state.places.length === 0 ? tr('emptyNoData') : tr('emptyNoMatch')
      )}</div>`;
      return;
    }

    const slice = filtered.slice(-200).reverse();
    if (state.settings.viewMode === 'table') {
      const rows = slice
        .map(
          (p) => `
        <tr>
          <td><strong>${escapeHtml(p.name)}</strong></td>
          <td class="ltr">${escapeHtml(p.phone || '-')}</td>
          <td>${p.rating != null ? escapeHtml(p.rating) : '-'}</td>
          <td><span class="badge ${providerBadgeClass(p.platform)}">${escapeHtml(p.platformLabel || p.platform)}</span></td>
          <td>${escapeHtml(getCrmStatusLabel(p.crmStatus || 'new', state.settings.lang))}</td>
          <td>${escapeHtml(p.leadScore)}</td>
        </tr>`
        )
        .join('');
      els.resultsList.innerHTML = `
        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>${escapeHtml(tr('colName'))}</th>
                <th>${escapeHtml(tr('colPhone'))}</th>
                <th>${escapeHtml(tr('colRating'))}</th>
                <th>${escapeHtml(tr('colPlatform'))}</th>
                <th>CRM</th>
                <th>${escapeHtml(tr('colScore'))}</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
      return;
    }

    els.resultsList.innerHTML = slice
      .map((p) => {
        const scoreCls = p.leadScore >= 70 ? 'score-pill score-high' : 'score-pill';
        const branchCount = chains.get(p.id);
        const links = [];
        if (p.placeUrl) links.push(`<a href="${escapeHtml(p.placeUrl)}" target="_blank">${escapeHtml(tr('linkMap'))}</a>`);
        if (p.website) links.push(`<a href="${escapeHtml(p.website)}" target="_blank">${escapeHtml(tr('linkWeb'))}</a>`);
        if (p.instagram) links.push(`<a href="${escapeHtml(p.instagram)}" target="_blank">${escapeHtml(tr('linkInsta'))}</a>`);
        if (p.telegram) links.push(`<a href="${escapeHtml(p.telegram)}" target="_blank">${escapeHtml(tr('linkTg'))}</a>`);
        if (p.whatsapp) links.push(`<a href="${escapeHtml(p.whatsapp)}" target="_blank">${escapeHtml(tr('linkWa'))}</a>`);

        const statusOptions = CRM_STATUSES.map(
          (s) =>
            `<option value="${s.id}" ${(p.crmStatus || 'new') === s.id ? 'selected' : ''}>${escapeHtml(state.settings.lang === 'en' ? s.labelEn : s.labelFa)}</option>`
        ).join('');

        return `
        <article class="place-card" data-id="${escapeHtml(p.id)}">
          <div class="place-card-top">
            ${p.imageUrl ? `<img class="place-thumb" src="${escapeHtml(p.imageUrl)}" alt="" loading="lazy" />` : ''}
            <div class="place-body">
              <div class="place-head">
                <h3 class="place-title">${escapeHtml(p.name)}</h3>
                <span class="${scoreCls}">${escapeHtml(tr('leadLabel'))} ${escapeHtml(p.leadScore)}</span>
              </div>
              <div class="place-meta">
                <span class="badge ${providerBadgeClass(p.platform)}">${escapeHtml(p.platformLabel || p.platform)}</span>
                ${branchCount ? `<span class="branch-pill">${escapeHtml(tr('branchBadge', { n: branchCount }))}</span>` : ''}
                ${p.category ? `<span>${escapeHtml(p.category)}</span>` : ''}
                ${p.rating != null ? `<span>★ ${escapeHtml(p.rating)}${p.reviewsCount ? ` (${escapeHtml(p.reviewsCount)})` : ''}</span>` : ''}
                ${p.openStatus ? `<span>• ${escapeHtml(p.openStatus)}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="place-info">
            ${p.phone ? `<span class="phone">${escapeHtml(p.phone)}</span>` : ''}
            ${p.email ? `<span class="phone">${escapeHtml(p.email)}</span>` : ''}
            ${p.address ? `<span>${escapeHtml(p.address)}</span>` : ''}
          </div>
          <div class="crm-row">
            <select class="crm-status-select" data-id="${escapeHtml(p.id)}">${statusOptions}</select>
            <input class="crm-note-input" type="text" data-id="${escapeHtml(p.id)}" value="${escapeHtml(p.note || '')}" placeholder="${escapeHtml(tr('notePlaceholder'))}" />
          </div>
          <div class="place-links">
            <div>${links.join('')}</div>
            <button type="button" class="text-danger-btn delete-one-btn" data-id="${escapeHtml(p.id)}">${escapeHtml(tr('deleteBtn'))}</button>
          </div>
        </article>`;
      })
      .join('');

    els.resultsList.querySelectorAll('.crm-status-select').forEach((sel) => {
      sel.addEventListener('change', () => updatePlaceField(sel.dataset.id, { crmStatus: sel.value }));
    });
    els.resultsList.querySelectorAll('.crm-note-input').forEach((inp) => {
      inp.addEventListener('change', () => updatePlaceField(inp.dataset.id, { note: inp.value }));
    });
    els.resultsList.querySelectorAll('.delete-one-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.places = state.places.filter((p) => p.id !== btn.dataset.id);
        await MP.storage.setPlaces(state.places, state.settings.activeProjectId);
        await reloadActiveProjectData();
      });
    });
  }

  function renderBars(container, items, total) {
    if (!container) return;
    if (total === 0) {
      container.innerHTML = `<div class="hint">—</div>`;
      return;
    }
    container.innerHTML = items
      .map((item) => {
        const pct = Math.round((item.value / total) * 100);
        return `
        <div class="bar-row">
          <div class="bar-head"><span>${escapeHtml(item.label)}</span><strong>${item.value} (${pct}%)</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${item.color || 'var(--primary)'}"></div></div>
        </div>`;
      })
      .join('');
  }

  function renderStats() {
    const s = computeStats(state.places);
    const platItems = Object.values(PROVIDERS).map((p) => ({
      label: getProviderLabel(p, state.settings.lang),
      value: s.byPlatform[p.id] || 0,
      color: p.color
    }));
    renderBars(els.statsPlatformBars, platItems, s.total);

    const comp = computePlatformComparison(state.places);
    els.platformComparisonWrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>${escapeHtml(tr('colPlatform'))}</th>
            <th>${escapeHtml(tr('colCount'))}</th>
            <th>${escapeHtml(tr('colMobilePct'))}</th>
            <th>${escapeHtml(tr('colRating'))}</th>
            <th>${escapeHtml(tr('colScore'))}</th>
          </tr>
        </thead>
        <tbody>
          ${comp
            .map(
              (c) => `<tr>
              <td><span class="badge ${providerBadgeClass(c.id)}">${escapeHtml(getProviderLabel(PROVIDERS[c.id], state.settings.lang))}</span></td>
              <td>${c.total}</td>
              <td>${c.mobilePct}%</td>
              <td>${c.avgRating ?? '-'}</td>
              <td>${c.avgScore}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`;

    renderBars(
      els.statsCompletenessBars,
      [
        { label: tr('statsPhoneMobile'), value: s.mobile, color: '#0d9488' },
        { label: tr('statsPhoneLandline'), value: s.landline, color: '#2563eb' },
        { label: tr('statsEmail'), value: s.withEmail, color: '#7c3aed' },
        { label: tr('statsSocial'), value: s.withSocial, color: '#db2777' },
        { label: tr('statsWebsite'), value: s.withWebsite, color: '#0891b2' },
        { label: tr('statsAddress'), value: s.withAddress, color: '#4f46e5' },
        { label: tr('statsCoords'), value: s.withCoords, color: '#16a34a' }
      ],
      s.total
    );

    renderBars(
      els.statsRatingBars,
      [
        { label: '4.5+', value: s.ratingBuckets['4.5+'], color: '#16a34a' },
        { label: '4.0 – 4.4', value: s.ratingBuckets['4.0-4.4'], color: '#0d9488' },
        { label: '3.0 – 3.9', value: s.ratingBuckets['3.0-3.9'], color: '#d97706' },
        { label: '< 3.0', value: s.ratingBuckets['<3.0'], color: '#dc2626' }
      ],
      s.total
    );
  }

  function getSmsRecipients() {
    const filter = els.smsRecipientFilter.value || 'all';
    const base = filter === 'all' ? getFilteredPlaces() : state.places.filter((p) => (p.crmStatus || 'new') === filter);
    const seen = new Set();
    const out = [];
    for (const p of base) {
      if (classifyPhone(p.phone) === 'mobile' && !seen.has(p.phone)) {
        seen.add(p.phone);
        out.push(p);
      }
    }
    return out;
  }

  function updateSmsUi() {
    const recipients = getSmsRecipients();
    els.smsSendBtn.textContent = tr('smsSendBtn', { n: recipients.length });
    const sample = recipients[0] || { name: 'کافه نمونه', category: 'کافه', keyword: 'تهران' };
    els.smsPreviewText.textContent = renderSmsTemplate(els.smsMessageInput.value || '—', sample, els.areaInput.value);

    if (!state.smsLogs || state.smsLogs.length === 0) {
      els.smsHistoryList.innerHTML = `<div class="hint">${escapeHtml(tr('smsHistoryEmpty'))}</div>`;
    } else {
      els.smsHistoryList.innerHTML = state.smsLogs
        .slice(0, 10)
        .map(
          (l) => `<div class="sms-log-item"><span>${escapeHtml(l.preview || '')}</span><strong>${l.count} SMS</strong></div>`
        )
        .join('');
    }
  }

  async function refreshActiveTab() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) return;
      state.activeTabId = tab.id;
      state.activeProvider = detectProviderFromUrl(tab.url || '');
      updateProviderBadge();
    } catch {
      els.providerBadge.textContent = tr('unknown');
    }
  }

  function setRunningUi(running, paused = false) {
    state.isRunning = running;
    state.isPaused = paused;
    els.jobControls.classList.toggle('hidden', !running);
    els.extractCurrentBtn.disabled = running || !state.activeProvider;
    els.startQueueBtn.disabled = running;
    els.pauseBtn.textContent = paused ? tr('continueBtn') : tr('pauseBtn');
    if (running) els.resumeBanner.classList.add('hidden');
  }

  async function sendStartToTab(tabId, keyword) {
    const options = {
      mode: state.settings.mode,
      speed: state.settings.speed,
      maxItems: Number(state.settings.maxItems) || 60,
      maxIdleScrolls: state.settings.maxIdleScrolls || 5,
      keyword: keyword || ''
    };
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, { type: 'MP_START_EXTRACTION', options }, (res) => {
        if (chrome.runtime.lastError || !res || !res.ok) resolve({ ok: false, error: tr('errConn') });
        else resolve({ ok: true });
      });
    });
  }

  async function runNextQueueTask() {
    if (state.queueIndex >= state.queue.length) {
      const totalTasks = state.queue.length;
      state.queue = [];
      state.queueIndex = 0;
      await saveActiveJob();
      setRunningUi(false, false);
      const doneMsg = tr('notifDoneBody', { n: totalTasks });
      setStatus(doneMsg, 'done', 100);
      if (state.settings.notifyOnComplete) {
        chrome.runtime.sendMessage({ type: 'MP_NOTIFY', title: tr('notifDoneTitle'), message: doneMsg });
      }
      return;
    }

    await saveActiveJob();
    const task = state.queue[state.queueIndex];
    const provider = PROVIDERS[task.providerId] || PROVIDERS.google_maps;

    setStatus(
      `(${state.queueIndex + 1}/${state.queue.length}) ${getProviderLabel(provider, state.settings.lang)} — ${task.keyword}`,
      'active',
      Math.round((state.queueIndex / state.queue.length) * 100)
    );

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) {
      setRunningUi(false, false);
      return setStatus(tr('errNoTab'), 'error', 0);
    }
    state.activeTabId = tab.id;

    chrome.runtime.sendMessage({ type: 'MP_NAVIGATE_AND_WAIT', tabId: tab.id, url: task.url }, async (navRes) => {
      if (!navRes || !navRes.ok) {
        setRunningUi(false, false);
        return setStatus('Timeout', 'error', 0);
      }
      await refreshActiveTab();
      setTimeout(async () => {
        const res = await sendStartToTab(state.activeTabId, task.keyword);
        if (!res.ok) {
          setRunningUi(false, false);
          setStatus(res.error, 'error', 0);
        }
      }, 2400);
    });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function timestampTag() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
  }

  async function reloadActiveProjectData() {
    state.projects = await MP.storage.getProjects();
    state.settings.activeProjectId = await MP.storage.getActiveProjectId();
    state.places = await MP.storage.getPlaces(state.settings.activeProjectId);
    chrome.runtime.sendMessage({ type: 'MP_UPDATE_BADGE', count: state.places.length });
    renderProjects();
    updateKpis();
    renderResults();
    renderStats();
    updateSmsUi();
  }

  function bindEvents() {
    document.querySelectorAll('.tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const target = tabBtn.dataset.tab;
        document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === tabBtn));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
        if (target === 'stats') renderStats();
        if (target === 'sms') updateSmsUi();
        if (target === 'extract') updateAreaCanvas();
      });
    });

    els.langToggleBtn.addEventListener('click', async () => {
      state.settings.lang = state.settings.lang === 'en' ? 'fa' : 'en';
      await saveSettings();
      applyLanguage();
    });

    els.themeToggleBtn.addEventListener('click', async () => {
      const order = ['system', 'light', 'dark'];
      state.settings.theme = order[(order.indexOf(state.settings.theme) + 1) % order.length];
      await saveSettings();
      applyTheme();
      updateAreaCanvas();
    });

    els.refreshTabBtn.addEventListener('click', refreshActiveTab);

    els.projectSelect.addEventListener('change', async () => {
      state.settings.activeProjectId = els.projectSelect.value;
      await saveSettings();
      await reloadActiveProjectData();
    });

    els.newProjectBtn.addEventListener('click', async () => {
      const name = prompt(tr('newProjectPrompt'));
      if (!name || !name.trim()) return;
      const id = `proj_${Date.now()}`;
      state.projects.push({ id, name: name.trim(), createdAt: new Date().toISOString(), places: [] });
      await MP.storage.setProjects(state.projects);
      state.settings.activeProjectId = id;
      await saveSettings();
      await reloadActiveProjectData();
    });

    els.renameProjectBtn.addEventListener('click', async () => {
      const proj = state.projects.find((p) => p.id === state.settings.activeProjectId);
      if (!proj) return;
      const name = prompt(tr('renameProjectPrompt'), proj.name);
      if (!name || !name.trim()) return;
      proj.name = name.trim();
      await MP.storage.setProjects(state.projects);
      renderProjects();
    });

    els.deleteProjectBtn.addEventListener('click', async () => {
      if (state.projects.length <= 1 || !confirm(tr('deleteProjectConfirm'))) return;
      state.projects = state.projects.filter((p) => p.id !== state.settings.activeProjectId);
      await MP.storage.setProjects(state.projects);
      state.settings.activeProjectId = state.projects[0].id;
      await saveSettings();
      await reloadActiveProjectData();
    });

    els.savePresetBtn.addEventListener('click', async () => {
      const name = prompt(tr('savePresetPrompt'));
      if (!name || !name.trim()) return;
      state.presets.push({
        name: name.trim(),
        keywords: els.keywordsInput.value,
        area: els.areaInput.value,
        mode: state.settings.mode,
        speed: state.settings.speed,
        maxItems: state.settings.maxItems,
        selectedProviders: [...(state.settings.selectedProviders || ['google_maps'])],
        gridEnabled: state.settings.gridEnabled
      });
      await MP.storage.setPresets(state.presets);
      renderPresets();
    });

    els.presetSelect.addEventListener('change', async () => {
      const pr = state.presets[Number(els.presetSelect.value)];
      if (!pr) return;
      els.keywordsInput.value = pr.keywords || '';
      els.areaInput.value = pr.area || '';
      state.settings.mode = pr.mode || 'deep';
      state.settings.speed = pr.speed || 'balanced';
      state.settings.maxItems = pr.maxItems || 60;
      state.settings.selectedProviders = pr.selectedProviders || ['google_maps'];
      state.settings.gridEnabled = Boolean(pr.gridEnabled);
      await saveSettings();
      applySettingsToUi();
    });

    els.keywordsInput.addEventListener('input', updateAreaCanvas);
    els.areaInput.addEventListener('input', () => { updateAreaCanvas(); updateSmsUi(); });

    els.providerChecks.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', async () => {
        const list = [];
        els.providerChecks.querySelectorAll('input[type="checkbox"]:checked').forEach((c) => list.push(c.value));
        state.settings.selectedProviders = list;
        await saveSettings();
        updateAreaCanvas();
      });
    });

    els.modeSegment.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.settings.mode = btn.dataset.mode;
        await saveSettings();
        applySettingsToUi();
      });
    });

    els.speedSegment.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.settings.speed = btn.dataset.speed;
        await saveSettings();
        applySettingsToUi();
      });
    });

    els.gridShapeSegment.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.settings.gridShape = btn.dataset.shape;
        await saveSettings();
        els.gridShapeSegment.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
        updateAreaCanvas();
      });
    });

    els.viewSegment.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.settings.viewMode = btn.dataset.view;
        await saveSettings();
        els.viewSegment.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
        renderResults();
      });
    });

    els.maxItemsInput.addEventListener('change', async () => {
      state.settings.maxItems = Math.max(1, Math.min(500, Number(els.maxItemsInput.value) || 60));
      els.maxItemsInput.value = state.settings.maxItems;
      await saveSettings();
    });

    els.dedupeToggle.addEventListener('change', async () => {
      state.settings.dedupeEnabled = els.dedupeToggle.checked;
      await saveSettings();
    });

    els.enrichToggle.addEventListener('change', async () => {
      if (els.enrichToggle.checked && chrome.permissions && chrome.permissions.request) {
        const granted = await new Promise((resolve) =>
          chrome.permissions.request({ origins: ['https://*/*', 'http://*/*'] }, (ok) => resolve(Boolean(ok)))
        );
        if (!granted) {
          els.enrichToggle.checked = false;
          state.settings.enrichWebsites = false;
          return saveSettings();
        }
      }
      state.settings.enrichWebsites = els.enrichToggle.checked;
      await saveSettings();
    });

    els.notifyToggle.addEventListener('change', async () => {
      state.settings.notifyOnComplete = els.notifyToggle.checked;
      await saveSettings();
    });

    els.skipNoPhoneToggle.addEventListener('change', async () => {
      state.settings.skipNoPhone = els.skipNoPhoneToggle.checked;
      await saveSettings();
    });

    els.skipMinRatingSelect.addEventListener('change', async () => {
      state.settings.skipMinRating = Number(els.skipMinRatingSelect.value) || 0;
      await saveSettings();
    });

    els.gridToggle.addEventListener('change', async () => {
      state.settings.gridEnabled = els.gridToggle.checked;
      els.gridOptions.classList.toggle('hidden', !state.settings.gridEnabled);
      await saveSettings();
      updateAreaCanvas();
    });

    els.cityPresetSelect.addEventListener('change', async () => {
      const hit = IRAN_CITY_PRESETS.find((c) => c.id === els.cityPresetSelect.value);
      if (!hit) return;
      state.settings.gridCenterLat = hit.lat;
      state.settings.gridCenterLng = hit.lng;
      state.settings.gridRadiusKm = hit.radiusKm;
      els.gridLatInput.value = hit.lat;
      els.gridLngInput.value = hit.lng;
      els.gridRadiusInput.value = hit.radiusKm;
      await saveSettings();
      updateAreaCanvas();
    });

    els.useCurrentMapBtn.addEventListener('click', async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.url) return;
      const coords = parseCoordinatesFromUrl(tab.url);
      if (coords.latitude != null && coords.longitude != null) {
        state.settings.gridCenterLat = coords.latitude;
        state.settings.gridCenterLng = coords.longitude;
        els.gridLatInput.value = coords.latitude;
        els.gridLngInput.value = coords.longitude;
        await saveSettings();
        updateAreaCanvas();
      }
    });

    els.areaMapCanvas.addEventListener('click', async (e) => {
      const rect = els.areaMapCanvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      const rKm = Number(state.settings.gridRadiusKm) || 4;
      const curLat = Number(state.settings.gridCenterLat) || 35.6892;
      const curLng = Number(state.settings.gridCenterLng) || 51.389;
      const nextLat = Number((curLat - (ny * rKm * 2) / 110.574).toFixed(5));
      const nextLng = Number((curLng + (nx * rKm * 2) / (111.32 * Math.cos((curLat * Math.PI) / 180))).toFixed(5));
      state.settings.gridCenterLat = nextLat;
      state.settings.gridCenterLng = nextLng;
      els.gridLatInput.value = nextLat;
      els.gridLngInput.value = nextLng;
      await saveSettings();
      updateAreaCanvas();
    });

    [els.gridLatInput, els.gridLngInput, els.gridRadiusInput, els.gridSizeSelect].forEach((el) => {
      el.addEventListener('change', async () => {
        state.settings.gridCenterLat = Number(els.gridLatInput.value) || 35.6892;
        state.settings.gridCenterLng = Number(els.gridLngInput.value) || 51.389;
        state.settings.gridRadiusKm = Number(els.gridRadiusInput.value) || 4;
        state.settings.gridSize = Number(els.gridSizeSelect.value) || 2;
        await saveSettings();
        updateAreaCanvas();
      });
    });

    els.extractCurrentBtn.addEventListener('click', async () => {
      await refreshActiveTab();
      if (!state.activeProvider || !state.activeTabId) return setStatus(tr('errNotMap'), 'error', 0);
      state.queue = [];
      state.queueIndex = 0;
      setRunningUi(true, false);
      setStatus(`${getProviderLabel(state.activeProvider, state.settings.lang)}...`, 'active', 5);
      const res = await sendStartToTab(state.activeTabId, '');
      if (!res.ok) {
        setRunningUi(false, false);
        setStatus(res.error, 'error', 0);
      }
    });

    els.startQueueBtn.addEventListener('click', async () => {
      const keywords = parseKeywordQueue(els.keywordsInput.value, els.areaInput.value);
      if (keywords.length === 0) {
        setStatus(tr('errNoKeyword'), 'error', 0);
        return els.keywordsInput.focus();
      }
      const providerIds = state.settings.selectedProviders || [];
      if (providerIds.length === 0) return setStatus(tr('errNoProvider'), 'error', 0);

      state.queue = buildQueueTasks({
        keywords,
        providerIds,
        gridEnabled: state.settings.gridEnabled,
        gridShape: state.settings.gridShape,
        centerLat: state.settings.gridCenterLat,
        centerLng: state.settings.gridCenterLng,
        radiusKm: state.settings.gridRadiusKm,
        gridSize: state.settings.gridSize
      });
      state.queueIndex = 0;
      setRunningUi(true, false);
      await runNextQueueTask();
    });

    els.reEnrichBtn.addEventListener('click', async () => {
      if (chrome.permissions && chrome.permissions.request) {
        const granted = await new Promise((resolve) =>
          chrome.permissions.request({ origins: ['https://*/*', 'http://*/*'] }, (ok) => resolve(Boolean(ok)))
        );
        if (!granted) return;
      }
      setStatus('Re-enrich...', 'active', 40);
      chrome.runtime.sendMessage({ type: 'MP_RE_ENRICH_PROJECT' }, async (res) => {
        await reloadActiveProjectData();
        setStatus(tr('reEnrichDone', { n: (res && res.updatedCount) || 0 }), 'done', 100);
      });
    });

    els.resumeJobBtn.addEventListener('click', async () => {
      const job = await MP.storage.getJob();
      if (!job || !Array.isArray(job.queue)) return;
      state.queue = job.queue;
      state.queueIndex = job.queueIndex || 0;
      if (job.projectId) {
        state.settings.activeProjectId = job.projectId;
        await saveSettings();
        await reloadActiveProjectData();
      }
      setRunningUi(true, false);
      await runNextQueueTask();
    });

    els.discardJobBtn.addEventListener('click', async () => {
      await MP.storage.setJob(null);
      els.resumeBanner.classList.add('hidden');
    });

    els.pauseBtn.addEventListener('click', () => {
      if (!state.activeTabId) return;
      chrome.tabs.sendMessage(state.activeTabId, { type: 'MP_PAUSE_TOGGLE' }, (res) => {
        if (res && res.ok) setRunningUi(true, res.isPaused);
      });
    });

    els.stopBtn.addEventListener('click', async () => {
      if (state.activeTabId) chrome.tabs.sendMessage(state.activeTabId, { type: 'MP_STOP_EXTRACTION' });
      state.queue = [];
      state.queueIndex = 0;
      await saveActiveJob();
      setRunningUi(false, false);
      setStatus(tr('statusStopped'), 'idle', 0);
    });

    els.searchFilterInput.addEventListener('input', () => {
      state.searchText = els.searchFilterInput.value;
      renderResults();
      updateSmsUi();
    });

    els.filterChips.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.filterChip = chip.dataset.filter;
        els.filterChips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
        renderResults();
        updateSmsUi();
      });
    });

    els.minRatingFilter.addEventListener('change', () => {
      state.minRating = Number(els.minRatingFilter.value) || 0;
      renderResults();
    });

    els.clearAllBtn.addEventListener('click', async () => {
      if (state.places.length === 0 || !confirm(tr('clearAllConfirm'))) return;
      state.places = [];
      await MP.storage.setPlaces([], state.settings.activeProjectId);
      await reloadActiveProjectData();
    });

    els.saveWeightsBtn.addEventListener('click', async () => {
      const weights = {};
      els.weightsGrid.querySelectorAll('input[data-weight]').forEach((inp) => {
        weights[inp.dataset.weight] = Math.max(0, Number(inp.value) || 0);
      });
      state.settings.scoreWeights = weights;
      await saveSettings();
      state.places = state.places.map((p) => ({ ...p, leadScore: calculateLeadScore(p, weights) }));
      await MP.storage.setPlaces(state.places, state.settings.activeProjectId);
      updateKpis();
      renderResults();
      renderStats();
      showInline(els.weightsFeedback, tr('weightsSavedMsg'));
    });

    // SMS.ir handlers
    els.smsSaveBtn.addEventListener('click', async () => {
      state.smsConfig = { apiKey: els.smsApiKeyInput.value.trim(), lineNumber: els.smsLineInput.value.trim() };
      await MP.storage.setSmsConfig(state.smsConfig);
      showInline(els.smsFeedback, tr('smsSaveBtn') + ' ✓');
    });

    els.smsCheckCreditBtn.addEventListener('click', async () => {
      await MP.storage.setSmsConfig({ apiKey: els.smsApiKeyInput.value.trim(), lineNumber: els.smsLineInput.value.trim() });
      chrome.runtime.sendMessage({ type: 'MP_SMS_CREDIT' }, (res) => {
        if (res && res.ok) {
          els.smsCreditText.textContent = tr('smsCreditResult', { c: res.credit });
          els.smsCreditText.style.color = 'var(--success)';
        } else {
          els.smsCreditText.textContent = tr('smsSentErr', { e: (res && res.error) || 'Error' });
          els.smsCreditText.style.color = 'var(--danger)';
        }
      });
    });

    els.smsRecipientFilter.addEventListener('change', updateSmsUi);
    els.smsMessageInput.addEventListener('input', updateSmsUi);

    els.smsSendBtn.addEventListener('click', async () => {
      const apiKey = els.smsApiKeyInput.value.trim();
      const lineNumber = els.smsLineInput.value.trim();
      if (!apiKey || !lineNumber) return showInline(els.smsFeedback, tr('smsNoConfig'), true);
      await MP.storage.setSmsConfig({ apiKey, lineNumber });

      const recipients = getSmsRecipients();
      if (recipients.length === 0) return showInline(els.smsFeedback, tr('smsNoRecipients'), true);
      const template = els.smsMessageInput.value.trim();
      if (!template) return;
      if (!confirm(tr('smsConfirmSend', { n: recipients.length }))) return;

      const personalized = /\{name\}|\{category\}|\{city\}/.test(template);
      const mobiles = recipients.map((p) => p.phone);
      const messages = personalized
        ? recipients.map((p) => renderSmsTemplate(template, p, els.areaInput.value))
        : [template];

      chrome.runtime.sendMessage({ type: 'MP_SMS_SEND', mobiles, messages, personalized }, async (res) => {
        if (res && res.ok) {
          state.smsLogs = await MP.storage.getSmsLogs();
          updateSmsUi();
          showInline(els.smsFeedback, tr('smsSentOk', { n: res.count }));
        } else {
          showInline(els.smsFeedback, tr('smsSentErr', { e: (res && res.error) || 'Error' }), true);
        }
      });
    });

    // Export handlers
    els.selectAllColsBtn.addEventListener('click', async () => {
      state.settings.selectedColumns = EXPORT_COLUMNS.map((c) => c.key);
      await saveSettings();
      renderColumnsPicker();
    });

    els.exportXlsxBtn.addEventListener('click', () => {
      const list = getFilteredPlaces();
      if (!list.length) return showInline(els.exportFeedback, tr('exportEmptyMsg'), true);
      const bytes = toXlsxBytes(list, state.settings.selectedColumns, EXPORT_COLUMNS, state.settings.lang);
      downloadBlob(
        new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        `mappulse_${timestampTag()}.xlsx`
      );
      showInline(els.exportFeedback, tr('exportSavedXlsx', { n: list.length }));
    });

    els.exportCsvBtn.addEventListener('click', () => {
      const list = getFilteredPlaces();
      if (!list.length) return showInline(els.exportFeedback, tr('exportEmptyMsg'), true);
      const csv = toCsv(list, state.settings.selectedColumns, EXPORT_COLUMNS, state.settings.lang);
      downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `mappulse_${timestampTag()}.csv`);
      showInline(els.exportFeedback, tr('exportSavedCsv', { n: list.length }));
    });

    els.exportVcfBtn.addEventListener('click', () => {
      const vcf = toVcard(getFilteredPlaces());
      if (!vcf) return showInline(els.exportFeedback, tr('exportEmptyMsg'), true);
      const count = (vcf.match(/BEGIN:VCARD/g) || []).length;
      downloadBlob(new Blob([vcf], { type: 'text/vcard;charset=utf-8;' }), `mappulse_contacts_${timestampTag()}.vcf`);
      showInline(els.exportFeedback, tr('exportSavedVcf', { n: count }));
    });

    els.exportGeoJsonBtn.addEventListener('click', () => {
      const list = getFilteredPlaces().filter((p) => p.latitude != null && p.longitude != null);
      if (!list.length) return showInline(els.exportFeedback, tr('exportEmptyMsg'), true);
      downloadBlob(new Blob([toGeoJson(list)], { type: 'application/geo+json;charset=utf-8;' }), `mappulse_${timestampTag()}.geojson`);
      showInline(els.exportFeedback, tr('exportSavedGeo', { n: list.length, ext: 'GeoJSON' }));
    });

    els.exportKmlBtn.addEventListener('click', () => {
      const list = getFilteredPlaces().filter((p) => p.latitude != null && p.longitude != null);
      if (!list.length) return showInline(els.exportFeedback, tr('exportEmptyMsg'), true);
      downloadBlob(new Blob([toKml(list)], { type: 'application/vnd.google-earth.kml+xml;charset=utf-8;' }), `mappulse_${timestampTag()}.kml`);
      showInline(els.exportFeedback, tr('exportSavedGeo', { n: list.length, ext: 'KML' }));
    });

    els.exportJsonBtn.addEventListener('click', () => {
      const list = getFilteredPlaces();
      if (!list.length) return showInline(els.exportFeedback, tr('exportEmptyMsg'), true);
      downloadBlob(
        new Blob([toJson(list, state.settings.selectedColumns, EXPORT_COLUMNS)], { type: 'application/json;charset=utf-8;' }),
        `mappulse_${timestampTag()}.json`
      );
      showInline(els.exportFeedback, tr('exportSavedJson', { n: list.length }));
    });

    els.copyTsvBtn.addEventListener('click', async () => {
      const list = getFilteredPlaces();
      if (!list.length) return showInline(els.exportFeedback, tr('exportEmptyMsg'), true);
      try {
        await navigator.clipboard.writeText(toTsv(list, state.settings.selectedColumns, EXPORT_COLUMNS, state.settings.lang));
        showInline(els.exportFeedback, tr('exportCopiedTsv', { n: list.length }));
      } catch {
        showInline(els.exportFeedback, tr('exportCopyFailed'), true);
      }
    });

    els.backupExportBtn.addEventListener('click', async () => {
      const backup = await MP.storage.exportBackup();
      downloadBlob(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }), `mappulse_backup_${timestampTag()}.json`);
    });

    els.backupImportInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const count = await MP.storage.importBackup(data);
        state.settings = await MP.storage.getSettings();
        state.presets = await MP.storage.getPresets();
        applySettingsToUi();
        await reloadActiveProjectData();
        showInline(els.exportFeedback, tr('backupRestored', { n: count }));
      } catch {
        showInline(els.exportFeedback, tr('backupFailed'), true);
      }
      e.target.value = '';
    });

    chrome.runtime.onMessage.addListener(async (msg) => {
      if (!msg || !msg.type) return;
      if (msg.type === 'MP_PLACES_UPDATED') await reloadActiveProjectData();
      if (msg.type === 'MP_STATUS_UPDATE') {
        const pct = msg.total && msg.total > 0 ? Math.round((msg.current / msg.total) * 100) : null;
        setStatus(msg.message || '...', msg.phase === 'paused' ? 'idle' : 'active', pct);
      }
      if (msg.type === 'MP_EXTRACTION_DONE') {
        if (state.queue.length > 0 && msg.status !== 'stopped') {
          state.queueIndex += 1;
          setTimeout(runNextQueueTask, 1200);
          return;
        }
        setRunningUi(false, false);
        if (msg.status === 'error') setStatus(msg.error || 'Error', 'error', 0);
        else if (msg.status === 'stopped') setStatus(tr('statusStopped'), 'idle', 0);
        else setStatus(msg.message || `Done (${msg.extracted || 0})`, 'done', 100);
      }
    });
  }

  async function init() {
    state.settings = await MP.storage.getSettings();
    state.projects = await MP.storage.getProjects();
    state.presets = await MP.storage.getPresets();
    state.smsConfig = await MP.storage.getSmsConfig();
    state.smsLogs = await MP.storage.getSmsLogs();
    state.settings.activeProjectId = await MP.storage.getActiveProjectId();
    state.places = await MP.storage.getPlaces(state.settings.activeProjectId);

    els.smsApiKeyInput.value = state.smsConfig.apiKey || '';
    els.smsLineInput.value = state.smsConfig.lineNumber || '';

    applySettingsToUi();
    updateKpis();
    renderResults();
    renderStats();
    updateSmsUi();
    bindEvents();
    await refreshActiveTab();
    await checkSavedJob();
  }

  init();
})();
