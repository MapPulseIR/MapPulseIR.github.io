(function () {
  'use strict';

  const STORAGE_KEY = 'mappulse_site_lang';

  function applyLang(lang) {
    const next = lang === 'fa' ? 'fa' : 'en';
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'fa' ? 'rtl' : 'ltr';
    localStorage.setItem(STORAGE_KEY, next);

    document.querySelectorAll('[data-lang]').forEach((el) => {
      el.classList.toggle('hidden', el.dataset.lang !== next);
    });

    const btn = document.getElementById('langToggle');
    if (btn) btn.textContent = next === 'en' ? 'فارسی' : 'English';
  }

  document.addEventListener('DOMContentLoaded', () => {
    const saved = localStorage.getItem(STORAGE_KEY) || 'en';
    applyLang(saved);

    const btn = document.getElementById('langToggle');
    if (btn) {
      btn.addEventListener('click', () => {
        const cur = document.documentElement.lang === 'fa' ? 'fa' : 'en';
        applyLang(cur === 'en' ? 'fa' : 'en');
      });
    }

    const starEls = document.querySelectorAll('[data-star-count]');
    if (starEls.length) {
      fetch('https://api.github.com/repos/MapPulseIR/MapPulseIR.github.io')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && typeof data.stargazers_count === 'number') {
            starEls.forEach((el) => {
              el.textContent = data.stargazers_count.toLocaleString('en-US');
              el.classList.add('has-count');
            });
          }
        })
        .catch(() => {});
    }
  });
})();
