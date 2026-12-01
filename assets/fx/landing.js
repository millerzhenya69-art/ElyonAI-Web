/* Elyon AI — главная: 3D-сцены, демо-чат, палитра команд и мелкие детали. */
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var I = window.ElyonI18n;
  function T(k, d) { return I ? I.t(k, d) : d; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* 1. 3D-сцены. Если WebGL недоступен, остаётся статичный логотип */
  var stage = $('#stage');
  if (stage) { var h = window.Elyon3D && Elyon3D.mount(stage, { scrollLink: true, logoScale: 1.3 }); if (!h) stage.classList.add('no-webgl'); }
  var cta = $('#cta-logo');
  if (cta) { var c = window.Elyon3D && Elyon3D.mount(cta, { particles: false, rings: false, interactive: false, cameraZ: 5.6, logoScale: 1.0 }); if (!c) cta.classList.add('no-webgl'); }

  /* 2. Демо-чат: выбор модели, печать ответа */
  var cards = $$('.model'), textEl = $('#cw-text'), thinkEl = $('#cw-think'), modelEl = $('#cw-model'), timers = [], current = 'nova';
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function run(key) {
    clearTimers(); current = key;
    var src = $('#ans-' + key); if (!src || !textEl) return;
    var full = src.textContent.trim(), reasoning = key === 'sol' || key === 'rune', steps = $$('div', thinkEl);
    textEl.textContent = ''; textEl.classList.remove('typing');
    thinkEl.hidden = !reasoning; steps.forEach(function (s) { s.className = ''; });
    function type() {
      if (reduce) { textEl.textContent = full; return; }
      textEl.classList.add('typing'); var i = 0, per = key === 'rune' ? 9 : key === 'nova' ? 12 : 16;
      (function tick() { i += 2; textEl.textContent = full.slice(0, i); if (i < full.length) later(tick, per); else textEl.classList.remove('typing'); })();
    }
    if (reasoning) {
      if (reduce) { steps.forEach(function (s) { s.className = 'on done'; }); type(); return; }
      var gap = key === 'rune' ? 380 : 700;
      steps.forEach(function (s, n) { later(function () { s.className = 'on'; }, 200 + n * gap); later(function () { s.className = 'on done'; }, 200 + n * gap + gap - 80); });
      later(type, 200 + steps.length * gap);
    } else later(type, 250);
  }
  function select(key, focus) {
    cards.forEach(function (c) { var on = c.getAttribute('data-model') === key; c.setAttribute('aria-selected', on); c.tabIndex = on ? 0 : -1; if (on) { modelEl.textContent = $('.model-name', c).textContent; if (focus) c.focus(); } });
    run(key);
  }
  cards.forEach(function (c, n) {
    c.tabIndex = n === 0 ? 0 : -1;
    c.addEventListener('click', function () { select(c.getAttribute('data-model')); });
    c.addEventListener('keydown', function (e) {
      var k = e.key, d = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 0; if (!d) return;
      e.preventDefault(); select(cards[(n + d + cards.length) % cards.length].getAttribute('data-model'), true);
    });
  });
  var rp = $('#cw-replay'); if (rp) rp.addEventListener('click', function () { run(current); });
  var demo = $('#demo');
  if (demo && 'IntersectionObserver' in window) {
    var once = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { once.disconnect(); select('nova'); } }, { threshold: 0.35 }); once.observe(demo);
  } else select('nova');
  if (I) I.onChange(function () { if (modelEl) { var s = $('.model[aria-selected="true"] .model-name'); if (s) modelEl.textContent = s.textContent; } run(current); });

  /* 3. Кнопка «наверх» */
  var up = $('#to-top');
  if (up) {
    up.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); });
    window.addEventListener('scroll', function () { up.classList.toggle('show', window.scrollY > 900); }, { passive: true });
  }

  /* 4. Загрузки: подсветка «вашего» устройства, копирование SHA, инструкция для iPhone */
  var ua = navigator.userAgent || '', os = /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : /Mac/i.test(ua) ? (navigator.maxTouchPoints > 1 ? 'ios' : 'macos') : /Windows/i.test(ua) ? 'windows' : /Linux|X11/i.test(ua) ? 'linux' : '';
  var badge = null;
  if (os) $$('.download-card').forEach(function (card) {
    var name = ($('.download-platform', card) || {}).textContent || '';
    if (name.trim().toLowerCase() === os) { card.classList.add('is-yours'); badge = document.createElement('span'); badge.className = 'yours-badge'; badge.textContent = T('idx.174', 'Your device'); card.appendChild(badge); }
  });
  if (I) I.onChange(function () { if (badge) badge.textContent = T('idx.174', 'Your device'); labels(); });
  document.addEventListener('click', function (e) {
    var td = e.target.closest && e.target.closest('td.sha'); if (!td) return;
    var txt = td.textContent.trim();
    function done() { window.Elyon && Elyon.toast(T('idx.175', 'Copied')); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () {}); else { var r = document.createRange(); r.selectNodeContents(td); var s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); done(); } catch (x) {} }
  });
  window.showIosInstructions = function () {
    var box = $('#ios-instructions'), btn = $('#ios-pwa-btn'), open = box.style.display === 'block';
    box.style.display = open ? 'none' : 'block'; btn.setAttribute('aria-expanded', open ? 'false' : 'true');
    btn.textContent = open ? T('idx.js.addIphone', 'Add to iPhone') : T('idx.js.hideInstr', 'Hide instructions');
    if (!open) box.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  };
  if (I) I.onChange(function () { var box = $('#ios-instructions'), btn = $('#ios-pwa-btn'); if (box && btn) btn.textContent = box.style.display === 'block' ? T('idx.js.hideInstr', 'Hide instructions') : T('idx.js.addIphone', 'Add to iPhone'); });

  /* 5. Подписи для доступности */
  function labels() { var s = $('#open-palette'); if (s) s.setAttribute('aria-label', T('idx.172a', 'Search')); if (up) up.setAttribute('aria-label', T('idx.176', 'Back to top')); }
  labels();
  var mac = /Mac|iPhone|iPad/i.test(ua), kb = $('.nav-search kbd'); if (kb) kb.textContent = mac ? '⌘ K' : 'Ctrl K';

  /* 6. Палитра команд (Ctrl/⌘ + K) */
  if (window.Elyon && Elyon.palette) {
    function go(sel) { return function () { var el = $(sel); if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }; }
    var ic = { open: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>', cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4"/>', tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>', dl: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>', q: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>', send: '<path d="M22 2 11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>', lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', lang: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>', up: '<path d="m18 15-6-6-6 6"/>' };
    var pal = Elyon.palette(function () {
      return [
        { label: T('idx.104', 'Open Elyon'), icon: ic.open, hint: 'auth', run: function () { location.href = 'auth.html'; } },
        { label: T('idx.101', 'Models'), icon: ic.cpu, run: go('#models') },
        { label: T('idx.102', 'Pricing'), icon: ic.tag, run: go('#plans') },
        { label: T('idx.002', 'Download'), icon: ic.dl, run: go('#download') },
        { label: T('idx.130', 'FAQ'), icon: ic.q, run: go('#faq') },
        { label: T('idx.047', 'Elyon AI Channel'), icon: ic.send, hint: 'Telegram', keywords: 'telegram news', run: function () { window.open('https://t.me/ai_elyon', '_blank', 'noopener'); } },
        { label: T('idx.067', 'Privacy Policy'), icon: ic.lock, run: function () { location.href = 'privacy.html'; } },
        { label: T('idx.172', 'Switch language'), icon: ic.lang, hint: 'RU / EN', keywords: 'language язык russian english', run: function () { if (I) I.set(I.lang() === 'ru' ? 'en' : 'ru'); } },
        { label: T('idx.173', 'Back to top'), icon: ic.up, run: function () { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); } }
      ];
    }, { placeholder: T('idx.171a', 'Type a command…'), empty: T('idx.171', 'Nothing found'), title: 'Elyon' });
    var btn = $('#open-palette'); if (btn) btn.addEventListener('click', function () { pal.open(); });
  }

  /* 7. Service Worker только по http(s) */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function (e) { console.warn('SW registration failed:', e); }); });
  }
})();
