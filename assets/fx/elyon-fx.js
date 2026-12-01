/* Elyon AI — общие эффекты: фон, прогресс прокрутки, появление блоков, наклон карточек, свет за курсором,
   уведомления (Elyon.toast) и командная палитра (Elyon.palette). Без зависимостей. */
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var E = window.Elyon = window.Elyon || {};
  document.documentElement.classList.add('fx-js');
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }

  /* Уведомления */
  E.toast = function (text, ms) {
    var box = document.querySelector('.fx-toasts');
    if (!box) { box = document.createElement('div'); box.className = 'fx-toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var t = document.createElement('div'); t.className = 'fx-toast'; t.textContent = text; box.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 260); }, ms || 2200);
  };

  /* Командная палитра: Elyon.palette(function () { return [{label, hint, icon, run}] }) */
  E.palette = function (getItems, opts) {
    opts = opts || {};
    var back = document.createElement('div'); back.className = 'pal-back'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', opts.title || 'Command palette');
    back.innerHTML = '<div class="pal"><input class="pal-input" type="text" autocomplete="off" spellcheck="false" aria-label="Search"><div class="pal-list" role="listbox"></div><div class="pal-foot"><span><kbd>↑</kbd> <kbd>↓</kbd></span><span><kbd>Enter</kbd></span><span><kbd>Esc</kbd></span></div></div>';
    document.body.appendChild(back);
    var input = back.querySelector('.pal-input'), list = back.querySelector('.pal-list'), items = [], shown = [], sel = 0, lastFocus = null;
    input.placeholder = opts.placeholder || 'Search…';
    function icon(p) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (p || '<circle cx="12" cy="12" r="9"/><path d="m10 8 4 4-4 4"/>') + '</svg>'; }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function render() {
      var q = input.value.trim().toLowerCase();
      shown = items.filter(function (i) { return !q || i.label.toLowerCase().indexOf(q) > -1 || (i.keywords || '').toLowerCase().indexOf(q) > -1; });
      if (sel >= shown.length) sel = Math.max(0, shown.length - 1);
      list.innerHTML = shown.length ? shown.map(function (i, n) {
        return '<button type="button" class="pal-item" role="option" data-n="' + n + '" aria-selected="' + (n === sel) + '">' + icon(i.icon) + '<span>' + esc(i.label) + '</span>' + (i.hint ? '<small>' + esc(i.hint) + '</small>' : '') + '</button>';
      }).join('') : '<div class="pal-empty">' + esc(opts.empty || 'Nothing found') + '</div>';
      var s = list.querySelector('[aria-selected="true"]'); if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' });
    }
    function open() { items = getItems(); lastFocus = document.activeElement; input.value = ''; sel = 0; back.classList.add('open'); render(); input.focus(); }
    function close() { back.classList.remove('open'); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
    function run(n) { var it = shown[n]; if (!it) return; close(); setTimeout(function () { it.run && it.run(); }, 0); }
    input.addEventListener('input', function () { sel = 0; render(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, shown.length - 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); render(); }
      else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
    });
    list.addEventListener('click', function (e) { var b = e.target.closest('.pal-item'); if (b) run(+b.getAttribute('data-n')); });
    list.addEventListener('pointermove', function (e) { var b = e.target.closest('.pal-item'); if (b && +b.getAttribute('data-n') !== sel) { sel = +b.getAttribute('data-n'); list.querySelectorAll('.pal-item').forEach(function (x, i) { x.setAttribute('aria-selected', i === sel); }); } });
    back.addEventListener('mousedown', function (e) { if (e.target === back) close(); });
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); back.classList.contains('open') ? close() : open(); }
      else if (e.key === 'Escape' && back.classList.contains('open')) { e.preventDefault(); close(); }
    });
    return { open: open, close: close };
  };

  ready(function () {
    if (!document.querySelector('.fx-aurora') && !document.documentElement.hasAttribute('data-fx-no-aurora')) {
      var a = document.createElement('div'); a.className = 'fx-aurora'; a.setAttribute('aria-hidden', 'true'); a.innerHTML = '<i></i><i></i><i></i>';
      document.body.insertBefore(a, document.body.firstChild);
    }
    var nav = document.querySelector('nav'), bar = null;
    if (document.documentElement.hasAttribute('data-fx-progress')) { bar = document.createElement('div'); bar.className = 'fx-progress'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar); }
    var ticking = false;
    function onScroll() {
      if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 8);
      if (bar) { var h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0).toFixed(4) + ')'; }
      ticking = false;
    }
    onScroll(); window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

    /* Появление при прокрутке */
    var rv = document.querySelectorAll('.reveal');
    if (rv.length) {
      if (reduce || !('IntersectionObserver' in window)) rv.forEach(function (el) { el.classList.add('in'); });
      else {
        var io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
        rv.forEach(function (el) { io.observe(el); });
      }
    }

    if (!reduce && fine) {
      /* Наклон карточек за курсором */
      document.querySelectorAll('[data-tilt]').forEach(function (el) {
        var max = parseFloat(el.getAttribute('data-tilt')) || 7, raf = 0, rect = null;
        el.addEventListener('pointerenter', function () { rect = el.getBoundingClientRect(); });
        el.addEventListener('pointermove', function (e) {
          if (!rect) rect = el.getBoundingClientRect();
          var x = (e.clientX - rect.left) / rect.width, y = (e.clientY - rect.top) / rect.height;
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(function () {
            el.style.setProperty('--ry', ((x - 0.5) * 2 * max).toFixed(2) + 'deg'); el.style.setProperty('--rx', ((0.5 - y) * 2 * max).toFixed(2) + 'deg');
            el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
          });
        });
        el.addEventListener('pointerleave', function () { cancelAnimationFrame(raf); rect = null; el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
      });
      /* Свет за курсором на карточках */
      document.querySelectorAll('[data-glow]').forEach(function (el) {
        el.addEventListener('pointermove', function (e) { var r = el.getBoundingClientRect(); el.style.setProperty('--gx', (e.clientX - r.left) + 'px'); el.style.setProperty('--gy', (e.clientY - r.top) + 'px'); });
      });
      /* Магнитные кнопки */
      document.querySelectorAll('[data-magnet]').forEach(function (el) {
        el.addEventListener('pointermove', function (e) { var r = el.getBoundingClientRect(); el.style.translate = ((e.clientX - r.left - r.width / 2) * 0.12).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * 0.2).toFixed(1) + 'px'; });
        el.addEventListener('pointerleave', function () { el.style.translate = ''; });
      });
    }
  });
})();
