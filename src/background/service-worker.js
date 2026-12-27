'use strict';

importScripts('../shared/constants.js', '../shared/i18n.js', '../shared/normalize.js', '../shared/storage.js');

const MP = globalThis.MapPulse;

function setupSidePanel() {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch(() => {});
  }
}

async function updateBadge(count) {
  try {
    const text = count > 0 ? (count > 999 ? '999+' : String(count)) : '';
    await chrome.action.setBadgeText({ text });
    await chrome.action.setBadgeBackgroundColor({ color: '#2563eb' });
  } catch {
    // ignore
  }
}

async function fetchWebsiteContacts(place, weights) {
  if (!place || !place.website) return { place, changed: false };
  if (place.email && place.instagram && place.telegram && place.whatsapp) {
    return { place, changed: false };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(place.website, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { place, changed: false };
    const html = (await res.text()).slice(0, 120000);
    const found = MP.normalize.extractContactInfoFromHtml(html);
    const updated = MP.normalize.finalizePlace(
      {
        ...place,
        email: place.email || found.email,
        instagram: place.instagram || found.instagram,
        telegram: place.telegram || found.telegram,
        whatsapp: place.whatsapp || found.whatsapp
      },
      {},
      weights
    );
    const changed =
      updated.email !== place.email ||
      updated.instagram !== place.instagram ||
      updated.telegram !== place.telegram ||
      updated.whatsapp !== place.whatsapp;
    return { place: updated, changed };
  } catch {
    return { place, changed: false };
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  setupSidePanel();
  const places = await MP.storage.getPlaces();
  await updateBadge(places.length);
});

chrome.runtime.onStartup.addListener(async () => {
  setupSidePanel();
  const places = await MP.storage.getPlaces();
  await updateBadge(places.length);
});

let writeChain = Promise.resolve();

function enqueuePlaceSave(rawPlace) {
  writeChain = writeChain.then(async () => {
    const settings = await MP.storage.getSettings();
    const weights = settings.scoreWeights || MP.constants.DEFAULT_SCORE_WEIGHTS;
    let candidate = MP.normalize.finalizePlace(rawPlace, {}, weights);

    // Skip rules
    if (settings.skipNoPhone && !candidate.phone) return;
    if (Number(settings.skipMinRating) > 0 && (candidate.rating == null || candidate.rating < Number(settings.skipMinRating))) {
      return;
    }

    if (settings.enrichWebsites && candidate.website) {
      const res = await fetchWebsiteContacts(candidate, weights);
      candidate = res.place;
    }

    const projectId = await MP.storage.getActiveProjectId();
    const existing = await MP.storage.getPlaces(projectId);

    let nextPlaces;
    if (settings.dedupeEnabled) {
      nextPlaces = MP.normalize.dedupePlaces(existing, [candidate]).places;
    } else {
      nextPlaces = [...existing, candidate];
    }

    await MP.storage.setPlaces(nextPlaces, projectId);
    await updateBadge(nextPlaces.length);

    chrome.runtime.sendMessage(
      {
        type: 'MP_PLACES_UPDATED',
        projectId,
        totalCount: nextPlaces.length,
        latestPlace: candidate
      },
      () => void chrome.runtime.lastError
    );
  });
  return writeChain;
}

async function reEnrichActiveProject() {
  const settings = await MP.storage.getSettings();
  const weights = settings.scoreWeights || MP.constants.DEFAULT_SCORE_WEIGHTS;
  const projectId = await MP.storage.getActiveProjectId();
  const places = await MP.storage.getPlaces(projectId);
  let updatedCount = 0;
  const next = [];

  for (const p of places) {
    if (p.website && (!p.email || !p.instagram || !p.telegram || !p.whatsapp)) {
      const res = await fetchWebsiteContacts(p, weights);
      if (res.changed) updatedCount += 1;
      next.push(res.place);
    } else {
      next.push(p);
    }
  }

  await MP.storage.setPlaces(next, projectId);
  chrome.runtime.sendMessage(
    { type: 'MP_PLACES_UPDATED', projectId, totalCount: next.length },
    () => void chrome.runtime.lastError
  );
  return { ok: true, updatedCount };
}

async function smsIrCredit() {
  const cfg = await MP.storage.getSmsConfig();
  if (!cfg.apiKey) return { ok: false, error: 'Missing API Key' };
  try {
    const res = await fetch('https://api.sms.ir/v1/credit', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-api-key': cfg.apiKey
      }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.status !== 1) {
      return { ok: false, error: data.message || `HTTP ${res.status}` };
    }
    return { ok: true, credit: data.data };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

async function smsIrSend({ mobiles, messages, personalized }) {
  const cfg = await MP.storage.getSmsConfig();
  if (!cfg.apiKey || !cfg.lineNumber) return { ok: false, error: 'Missing API Key or Line Number' };

  const lineNum = Number(String(cfg.lineNumber).replace(/[^\d]/g, ''));
  if (!lineNum) return { ok: false, error: 'Invalid Line Number' };

  try {
    const endpoint = personalized
      ? 'https://api.sms.ir/v1/send/likeToLike'
      : 'https://api.sms.ir/v1/send/bulk';
    const body = personalized
      ? { lineNumber: lineNum, messageTexts: messages, mobiles }
      : { lineNumber: lineNum, messageText: messages[0] || '', mobiles };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-api-key': cfg.apiKey
      },
      body: JSON.stringify(body)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.status !== 1) {
      return { ok: false, error: data.message || `HTTP ${res.status}` };
    }

    await MP.storage.addSmsLog({
      count: mobiles.length,
      preview: (messages[0] || '').slice(0, 60),
      packId: data.data && data.data.packId ? data.data.packId : null,
      status: 'sent'
    });

    return { ok: true, count: mobiles.length, data: data.data };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return false;

  if (msg.type === 'MP_PLACE_FOUND' && msg.place) {
    enqueuePlaceSave(msg.place).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === 'MP_RE_ENRICH_PROJECT') {
    reEnrichActiveProject().then(sendResponse);
    return true;
  }

  if (msg.type === 'MP_SMS_CREDIT') {
    smsIrCredit().then(sendResponse);
    return true;
  }

  if (msg.type === 'MP_SMS_SEND') {
    smsIrSend(msg).then(sendResponse);
    return true;
  }

  if (msg.type === 'MP_UPDATE_BADGE') {
    updateBadge(Number(msg.count) || 0).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === 'MP_NOTIFY' && chrome.notifications) {
    try {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: '../../icons/icon128.png',
        title: msg.title || 'MapPulse',
        message: msg.message || ''
      });
    } catch {
      // ignore
    }
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === 'MP_NAVIGATE_AND_WAIT' && msg.tabId && msg.url) {
    const tabId = msg.tabId;
    const onUpdated = (updatedId, changeInfo) => {
      if (updatedId === tabId && changeInfo.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(onUpdated);
        clearTimeout(timeout);
        sendResponse({ ok: true });
      }
    };
    const timeout = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      sendResponse({ ok: false, error: 'timeout' });
    }, 25000);

    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.update(tabId, { url: msg.url });
    return true;
  }

  if (sender && sender.tab && (msg.type === 'MP_STATUS_UPDATE' || msg.type === 'MP_EXTRACTION_DONE')) {
    return false;
  }

  return false;
});
