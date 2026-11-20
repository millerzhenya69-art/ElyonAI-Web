/* Elyon AI — переключатель языка RU/EN для страниц сайта (кроме app.html).
 *
 * Как устроено (по аналогии с сайтом Elyrion):
 *  - текст страницы лежит в HTML на «базовом» языке (атрибут lang у <html>);
 *  - у переводимых элементов есть data-i18n="ключ", а перевод на второй язык лежит в словаре i18n/<страница>.js
 *    (window.ELYON_I18N = { ru: {ключ: текст}, en: {...} });
 *  - атрибуты (placeholder, title, aria-label): data-i18n-attr="placeholder:ключ;title:ключ";
 *  - <meta content>: data-i18n-content="ключ";
 *  - язык хранится в localStorage под ключом elyon_lang — тем же, что использует app.html, так что выбор сквозной;
 *  - из JS-кода страницы строки берутся через ElyonI18n.t('ключ', 'текст на базовом языке').
 * Кнопка RU | EN добавляется в шапку (nav) автоматически; если шапки нет — плавает в правом верхнем углу.
 */
(function () {
  'use strict';

  var STORE = 'elyon_lang';
  var root = document.documentElement;
  var BASE = (root.getAttribute('lang') || 'en').slice(0, 2).toLowerCase() === 'ru' ? 'ru' : 'en';
  var originals = new WeakMap();
  var listeners = [];

  function read() { try { return localStorage.getItem(STORE); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(STORE, v); } catch (e) { /* хранилище недоступно */ } }

  function initialLang() {
    var saved = read();
    if (saved === 'ru' || saved === 'en') return saved;
    // Страницы с data-i18n-auto="off" (оферта) без явного выбора пользователя остаются на базовом языке
    if (root.getAttribute('data-i18n-auto') === 'off') return BASE;
    var nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return nav === 'ru' ? 'ru' : 'en';
  }

  var current = initialLang();

  function dict(lang) { var all = window.ELYON_I18N || {}; return all[lang] || {}; }

  /* Для JS-кода страниц: на базовом языке вернёт fallback, на втором — перевод из словаря. */
  function t(key, fallback) {
    if (current === BASE) return fallback;
    var v = dict(current)[key];
    return v === undefined ? fallback : v;
  }

  function memo(el) {
    var o = originals.get(el);
    if (!o) { o = { attrs: {} }; originals.set(el, o); }
    return o;
  }

  function setText(el, value) {
    if (el.tagName === 'TITLE') el.textContent = value; else el.innerHTML = value;
  }

  function apply(lang) {
    current = lang;
    root.lang = lang;
    var d = dict(lang), i, el, o, key, v;

    var nodes = document.querySelectorAll('[data-i18n]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i]; o = memo(el); key = el.getAttribute('data-i18n');
      if (o.html === undefined) o.html = el.tagName === 'TITLE' ? el.textContent : el.innerHTML;
      v = lang === BASE ? o.html : d[key];
      if (v === undefined) { console.warn('[i18n] нет перевода для ключа:', key); v = o.html; }
      setText(el, v);
    }

    nodes = document.querySelectorAll('[data-i18n-attr]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i]; o = memo(el);
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var p = pair.split(':'); if (p.length < 2) return;
        var attr = p[0].trim(), k = p.slice(1).join(':').trim();
        if (o.attrs[attr] === undefined) o.attrs[attr] = el.getAttribute(attr) || '';
        var val = lang === BASE ? o.attrs[attr] : d[k];
        if (val === undefined) { console.warn('[i18n] нет перевода для ключа:', k); val = o.attrs[attr]; }
        el.setAttribute(attr, val);
      });
    }

    nodes = document.querySelectorAll('[data-i18n-content]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i]; o = memo(el); key = el.getAttribute('data-i18n-content');
      if (o.content === undefined) o.content = el.getAttribute('content') || '';
      v = lang === BASE ? o.content : d[key];
      el.setAttribute('content', v === undefined ? o.content : v);
    }

    var btns = document.querySelectorAll('.elyon-lang button');
    for (i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-lang') === lang ? 'true' : 'false');

    listeners.forEach(function (fn) { try { fn(lang); } catch (e) { console.error(e); } });
  }

  function set(lang) {
    if (lang !== 'ru' && lang !== 'en') return;
    write(lang);
    apply(lang);
  }

  /* ---------- Кнопка RU | EN ---------- */
  var CSS =
    '.elyon-lang{display:inline-flex;gap:2px;padding:3px;border:1px solid rgba(255,255,255,.12);border-radius:100px;background:rgba(255,255,255,.04);font-family:var(--sans,"DM Sans",sans-serif);flex-shrink:0}' +
    '.elyon-lang button{all:unset;box-sizing:border-box;cursor:pointer;padding:4px 10px;border-radius:100px;font-size:12px;font-weight:500;letter-spacing:.04em;line-height:1.2;color:rgba(248,245,240,.55);-webkit-tap-highlight-color:transparent}' +
    '.elyon-lang button:hover{color:#f8f5f0}' +
    '.elyon-lang button[aria-pressed="true"]{background:#e8ddd0;color:#0e0e0e}' +
    '.elyon-lang button:focus-visible{outline:2px solid #e8ddd0;outline-offset:2px}' +
    '.elyon-lang--fixed{position:fixed;top:14px;right:16px;z-index:60}' +
    'nav .elyon-lang{margin-left:auto;margin-right:14px}';

  function buildSwitch() {
    if (document.querySelector('.elyon-lang')) return;
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    var box = document.createElement('div');
    box.className = 'elyon-lang';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Language / Язык');
    box.innerHTML = '<button type="button" data-lang="ru" aria-pressed="false">RU</button><button type="button" data-lang="en" aria-pressed="false">EN</button>';
    box.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-lang]') : null;
      if (b) set(b.getAttribute('data-lang'));
    });

    var nav = document.querySelector('nav');
    if (nav) {
      var last = nav.lastElementChild;
      if (last && nav.children.length > 1) nav.insertBefore(box, last); else nav.appendChild(box);
    } else {
      box.className += ' elyon-lang--fixed';
      document.body.appendChild(box);
    }
  }

  function init() {
    buildSwitch();
    apply(current);
  }

  window.ElyonI18n = {
    lang: function () { return current; },
    base: BASE,
    set: set,
    t: t,
    onChange: function (fn) { listeners.push(fn); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();