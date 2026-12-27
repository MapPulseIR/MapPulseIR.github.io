(function () {
  'use strict';

  const MP = globalThis.MapPulse;
  if (!MP || MP.__contentInitialized) return;
  MP.__contentInitialized = true;

  const { SPEED_PRESETS } = MP.constants;
  const { finalizePlace, cleanText } = MP.normalize;
  const { sleep, randomBetween, waitFor, safeClick } = MP.dom;

  const providers = [
    new MP.GoogleMapsProvider(),
    new MP.NeshanProvider(),
    new MP.BaladProvider(),
    new MP.OsmProvider()
  ];

  function getActiveProvider() {
    return providers.find((p) => p.matches(location.href)) || null;
  }

  let runState = {
    isRunning: false,
    isPaused: false,
    abortController: null,
    keyword: ''
  };

  function sendEvent(type, payload = {}) {
    try {
      chrome.runtime.sendMessage({ type, ...payload }, () => {
        void chrome.runtime.lastError;
      });
    } catch {
      // Extension context may have reloaded
    }
  }

  async function waitWhilePaused(signal) {
    while (runState.isPaused && !(signal && signal.aborted)) {
      await sleep(250, signal);
    }
  }

  function guessKeywordFromUrl() {
    try {
      const u = new URL(location.href);
      const q = u.searchParams.get('query') || u.searchParams.get('q');
      if (q) return cleanText(decodeURIComponent(q));
      const gmMatch = u.pathname.match(/\/maps\/search\/([^/]+)/);
      if (gmMatch) return cleanText(decodeURIComponent(gmMatch[1]));
      const nsMatch = u.pathname.match(/\/maps\/search\/([^/]+)/);
      if (nsMatch) return cleanText(decodeURIComponent(nsMatch[1]));
    } catch {
      // ignore
    }
    return '';
  }

  async function collectListItems(provider, options, signal) {
    const preset = SPEED_PRESETS[options.speed] || SPEED_PRESETS.balanced;
    const maxItems = Math.max(1, Number(options.maxItems) || 60);
    const maxIdleScrolls = Math.max(2, Number(options.maxIdleScrolls) || 5);

    sendEvent('MP_STATUS_UPDATE', {
      phase: 'scanning',
      message: `در حال اسکن لیست نتایج در ${provider.label}...`,
      current: 0,
      total: 0
    });

    // Wait briefly for SPA results to render
    await waitFor(
      () => provider.getListItems().length > 0 || provider.isSinglePlacePage(),
      Math.max(4000, preset.detailWaitMs),
      250,
      signal
    );

    if (provider.isSinglePlacePage()) {
      const detail = provider.extractActiveDetail();
      if (detail && detail.name) {
        const finalized = finalizePlace(detail, {
          platform: provider.id,
          keyword: options.keyword || guessKeywordFromUrl()
        });
        sendEvent('MP_PLACE_FOUND', { place: finalized });
        return { extractedCount: 1, items: [] };
      }
      return { extractedCount: 0, items: [] };
    }

    let idleScrolls = 0;
    let lastCount = 0;
    let items = provider.getListItems();

    while (items.length < maxItems && idleScrolls < maxIdleScrolls && !signal.aborted) {
      await waitWhilePaused(signal);
      if (signal.aborted) break;

      const scroller = provider.getScrollContainer();
      if (!scroller) break;

      scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'auto' });
      await sleep(preset.scrollDelayMs + randomBetween(100, 450), signal);

      if (typeof provider.hasEndOfList === 'function' && provider.hasEndOfList()) {
        items = provider.getListItems();
        break;
      }

      items = provider.getListItems();
      if (items.length <= lastCount) {
        idleScrolls += 1;
      } else {
        idleScrolls = 0;
        lastCount = items.length;
        sendEvent('MP_STATUS_UPDATE', {
          phase: 'scanning',
          message: `یافت شد: ${Math.min(items.length, maxItems)} مورد — ادامه اسکرول...`,
          current: Math.min(items.length, maxItems),
          total: maxItems
        });
      }
    }

    return { extractedCount: 0, items: items.slice(0, maxItems) };
  }

  async function runExtraction(options) {
    const provider = getActiveProvider();
    if (!provider) {
      sendEvent('MP_EXTRACTION_DONE', {
        status: 'error',
        error: 'این صفحه جزو نقشه‌های پشتیبانی‌شده (گوگل مپ، نشان، بلد) نیست.',
        extracted: 0
      });
      return;
    }

    if (runState.isRunning && runState.abortController) {
      runState.abortController.abort();
      await sleep(200);
    }

    const abortController = new AbortController();
    const { signal } = abortController;
    const preset = SPEED_PRESETS[options.speed] || SPEED_PRESETS.balanced;
    const keyword = cleanText(options.keyword || guessKeywordFromUrl());

    runState = {
      isRunning: true,
      isPaused: false,
      abortController,
      keyword
    };

    let extracted = 0;

    try {
      const { extractedCount, items } = await collectListItems(provider, { ...options, keyword }, signal);
      extracted += extractedCount;

      if (signal.aborted) {
        sendEvent('MP_EXTRACTION_DONE', { status: 'stopped', extracted });
        return;
      }

      if (items.length === 0) {
        sendEvent('MP_EXTRACTION_DONE', {
          status: extracted > 0 ? 'completed' : 'empty',
          extracted,
          message:
            extracted > 0
              ? `استخراج تکمیل شد (${extracted} مورد)`
              : 'موردی برای استخراج پیدا نشد. مطمئن شوید صفحه نتایج جستجو باز است.'
        });
        return;
      }

      if (options.mode === 'quick') {
        for (let i = 0; i < items.length; i++) {
          if (signal.aborted) break;
          await waitWhilePaused(signal);
          const raw = provider.extractListItem(items[i]);
          if (raw && raw.name) {
            const finalized = finalizePlace(raw, { platform: provider.id, keyword });
            sendEvent('MP_PLACE_FOUND', { place: finalized });
            extracted += 1;
          }
          sendEvent('MP_STATUS_UPDATE', {
            phase: 'extracting',
            message: `اسکن سریع: ${i + 1} از ${items.length}`,
            current: i + 1,
            total: items.length
          });
        }
      } else {
        // Deep Enrich mode: extract list preview first, then click for full detail panel
        for (let i = 0; i < items.length; i++) {
          if (signal.aborted) break;
          await waitWhilePaused(signal);
          if (signal.aborted) break;

          const itemEl = items[i];
          const preview = provider.extractListItem(itemEl) || {};
          const prevTitle = provider.getActiveDetailTitle();

          sendEvent('MP_STATUS_UPDATE', {
            phase: 'enriching',
            message: `استخراج عمیق (${i + 1}/${items.length}): ${preview.name || '...'}`,
            current: i + 1,
            total: items.length
          });

          safeClick(itemEl);

          await waitFor(
            () => {
              const title = provider.getActiveDetailTitle();
              return title && (title !== prevTitle || (preview.name && title.includes(preview.name.slice(0, 8))));
            },
            preset.detailWaitMs,
            180,
            signal
          );

          await sleep(randomBetween(350, 700), signal);
          if (signal.aborted) break;

          const detail = provider.extractActiveDetail() || {};
          const combined = {
            ...preview,
            ...Object.fromEntries(
              Object.entries(detail).filter(([, v]) => v !== '' && v !== null && v !== undefined)
            )
          };

          if (combined.name) {
            const finalized = finalizePlace(combined, { platform: provider.id, keyword });
            sendEvent('MP_PLACE_FOUND', { place: finalized });
            extracted += 1;
          }

          if (i < items.length - 1) {
            await sleep(randomBetween(preset.itemDelayMinMs, preset.itemDelayMaxMs), signal);
          }
        }
      }

      sendEvent('MP_EXTRACTION_DONE', {
        status: signal.aborted ? 'stopped' : 'completed',
        extracted,
        keyword
      });
    } catch (err) {
      sendEvent('MP_EXTRACTION_DONE', {
        status: 'error',
        error: err && err.message ? err.message : String(err),
        extracted
      });
    } finally {
      runState.isRunning = false;
      runState.isPaused = false;
      runState.abortController = null;
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return false;

    if (msg.type === 'MP_PING') {
      const provider = getActiveProvider();
      sendResponse({
        ok: true,
        providerId: provider ? provider.id : null,
        providerLabel: provider ? provider.label : null,
        url: location.href,
        listCount: provider ? provider.getListItems().length : 0,
        isSinglePlace: provider ? provider.isSinglePlacePage() : false,
        isRunning: runState.isRunning,
        isPaused: runState.isPaused
      });
      return true;
    }

    if (msg.type === 'MP_START_EXTRACTION') {
      runExtraction(msg.options || {});
      sendResponse({ ok: true, started: true });
      return true;
    }

    if (msg.type === 'MP_PAUSE_TOGGLE') {
      if (runState.isRunning) {
        runState.isPaused = !runState.isPaused;
        sendEvent('MP_STATUS_UPDATE', {
          phase: runState.isPaused ? 'paused' : 'enriching',
          message: runState.isPaused ? 'استخراج متوقف موقت شد.' : 'ادامه استخراج...'
        });
      }
      sendResponse({ ok: true, isPaused: runState.isPaused });
      return true;
    }

    if (msg.type === 'MP_STOP_EXTRACTION') {
      if (runState.abortController) {
        runState.abortController.abort();
      }
      runState.isPaused = false;
      sendResponse({ ok: true, stopped: true });
      return true;
    }

    return false;
  });
})();
