/* Elyon AI — приложение: командная палитра, быстрые клавиши, поиск по чатам, копирование ответов,
   перетаскивание файлов, приветствие по имени, 3D-логотип. Работает поверх существующего кода app.html. */
(function () {
  'use strict';
  var E = window.Elyon || (window.Elyon = {});
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var L = {
    en: { newchat: 'New chat', sidebar: 'Toggle chat list', focus: 'Focus message box', settings: 'Settings', profile: 'Profile and usage', pricing: 'Pricing', theme_dark: 'Theme: Dark', theme_amoled: 'Theme: AMOLED', theme_light: 'Theme: Light', lang: 'Switch language (RU / EN)', exp: 'Export this chat as Markdown', home: 'Open the Elyon site', chat: 'Chat', model: 'Model', ph: 'Type a command…', none: 'Nothing found', copy: 'Copy', copied: 'Copied', nothing: 'Nothing to copy', search: 'Search chats', nochats: 'No chats found', drop: 'Drop files to attach', exported: 'Chat exported', emptyChat: 'This chat is empty', morning: 'Good morning', day: 'Good afternoon', evening: 'Good evening', night: 'Good night' },
    ru: { newchat: 'Новый чат', sidebar: 'Список чатов', focus: 'Перейти к полю ввода', settings: 'Настройки', profile: 'Профиль и использование', pricing: 'Тарифы', theme_dark: 'Тема: тёмная', theme_amoled: 'Тема: AMOLED', theme_light: 'Тема: светлая', lang: 'Сменить язык (RU / EN)', exp: 'Экспортировать чат в Markdown', home: 'Открыть сайт Elyon', chat: 'Чат', model: 'Модель', ph: 'Введите команду…', none: 'Ничего не найдено', copy: 'Копировать', copied: 'Скопировано', nothing: 'Нечего копировать', search: 'Поиск по чатам', nochats: 'Чаты не найдены', drop: 'Отпустите файлы, чтобы прикрепить', exported: 'Чат экспортирован', emptyChat: 'Этот чат пуст', morning: 'Доброе утро', day: 'Добрый день', evening: 'Добрый вечер', night: 'Доброй ночи' }
  };
  function lang() { return localStorage.getItem('elyon_lang') === 'ru' ? 'ru' : 'en'; }
  function tr(k) { return L[lang()][k] || L.en[k] || k; }
  function toast(t) { E.toast ? E.toast(t) : null; }
  var ic = {
    copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    plus: '<path d="M12 5v14M5 12h14"/>', menu: '<path d="M3 6h18M3 12h18M3 18h18"/>', cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    lang: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>', dl: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>', home: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>', input: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 12h6"/>'
  };

  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  ready(function () {
    /* 1. Чипы-подсказки с клавиатуры */
    function chips() { $$('.chip:not([data-kb])').forEach(function (el) { el.setAttribute('data-kb', '1'); el.setAttribute('role', 'button'); el.tabIndex = 0; el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } }); }); }
    chips();

    /* 2. 3D-логотип на экране приветствия */
    var wl = $('.welcome-logo');
    if (wl && !wl.parentNode.hasAttribute('data-logo3d') && window.Elyon3D) {
      var box = document.createElement('div'); box.className = 'welcome-logo3d'; box.setAttribute('data-logo3d', ''); box.setAttribute('data-particles', '0'); box.setAttribute('data-rings', '0'); box.setAttribute('data-z', '5.6');
      wl.parentNode.insertBefore(box, wl); box.appendChild(wl); wl.style.animation = 'none';
      if (window.Elyon3DRefresh) Elyon3DRefresh();
      var ws = $('#welcome-screen');
      if (ws) new MutationObserver(function () { if (!ws.classList.contains('hidden') && !box.__e3d && window.Elyon3DRefresh) Elyon3DRefresh(); }).observe(ws, { attributes: true, attributeFilter: ['class'] });
      new MutationObserver(function () { if (window.Elyon3DRefresh) Elyon3DRefresh(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    /* 3. Приветствие по имени и времени суток */
    var h1 = $('#welcome-screen h1');
    if (h1) {
      var hi = document.createElement('p'); hi.className = 'welcome-hi'; h1.parentNode.insertBefore(hi, h1);
      var upd = function () {
        var name = ''; try { name = (JSON.parse(localStorage.getItem('elyon_user') || '{}').name || '').trim().split(/\s+/)[0]; } catch (e) {}
        var h = new Date().getHours(), k = h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'day' : 'evening';
        hi.textContent = tr(k) + (name ? ', ' + name : '');
      };
      upd(); new MutationObserver(function () { upd(); chips(); }).observe(h1, { childList: true });
    }

    /* 4. Поиск по чатам */
    var list = $('#chat-list');
    if (list) {
      var wrap = document.createElement('div'); wrap.className = 'chat-search';
      wrap.innerHTML = ic.search + '<input type="search" autocomplete="off" spellcheck="false">';
      list.parentNode.insertBefore(wrap, list);
      var inp = $('input', wrap), empty = document.createElement('div'); empty.className = 'chat-empty'; empty.style.display = 'none';
      list.parentNode.insertBefore(empty, list.nextSibling);
      var apply = function () {
        var q = inp.value.trim().toLowerCase(), shown = 0;
        $$('.chat-item', list).forEach(function (it) { var m = !q || it.textContent.toLowerCase().indexOf(q) > -1; it.style.display = m ? '' : 'none'; if (m) shown++; });
        empty.style.display = q && !shown ? '' : 'none';
      };
      var label = function () { inp.placeholder = tr('search'); inp.setAttribute('aria-label', tr('search')); empty.textContent = tr('nochats'); };
      label(); inp.addEventListener('input', apply);
      new MutationObserver(apply).observe(list, { childList: true });
      window.addEventListener('storage', label); setInterval(label, 3000);
    }

    /* 5. Копирование ответа */
    var msgs = $('#messages');
    function addTools(g) {
      if (g.querySelector('.msg-tools') || !g.querySelector('.msg-ai-content')) return;
      var t = document.createElement('div'); t.className = 'msg-tools';
      t.innerHTML = '<button type="button" class="msg-tool">' + ic.copy + '<span></span></button>';
      var b = $('button', t), sp = $('span', b); sp.textContent = tr('copy');
      b.addEventListener('click', function () {
        var c = $('.msg-ai-content', g).cloneNode(true); $$('button, .cb-head, .cb-copy', c).forEach(function (x) { x.remove(); });
        var txt = (c.innerText || c.textContent || '').trim(); if (!txt) { toast(tr('nothing')); return; }
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast(tr('copied')); sp.textContent = tr('copied'); setTimeout(function () { sp.textContent = tr('copy'); }, 1400); }, function () { toast(tr('nothing')); });
      });
      g.appendChild(t);
    }
    if (msgs) { var scan = function () { $$('.msg-group', msgs).forEach(addTools); }; scan(); new MutationObserver(scan).observe(msgs, { childList: true }); }

    /* 6. Перетаскивание файлов в окно */
    var veil = document.createElement('div'); veil.className = 'drop-veil'; veil.innerHTML = '<div></div>'; document.body.appendChild(veil);
    var depth = 0, hasFiles = function (e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') > -1; };
    window.addEventListener('dragenter', function (e) { if (!hasFiles(e)) return; depth++; $('div', veil).textContent = tr('drop'); veil.classList.add('on'); });
    window.addEventListener('dragleave', function (e) { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) veil.classList.remove('on'); });
    window.addEventListener('dragover', function (e) { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener('drop', function (e) {
      if (!hasFiles(e)) return; e.preventDefault(); depth = 0; veil.classList.remove('on');
      var fi = $('#file-input'); if (!fi || !e.dataTransfer.files.length) return;
      try { fi.files = e.dataTransfer.files; fi.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {}
    });

    /* 7. Экспорт чата в Markdown */
    function exportChat() {
      var c = null; try { c = (window.chats || chats).find(function (x) { return x.id === (window.activeChatId || activeChatId); }); } catch (e) {}
      if (!c || !c.messages || !c.messages.length) { toast(tr('emptyChat')); return; }
      var md = '# ' + (c.title || 'Elyon chat') + '\n\n' + c.messages.map(function (m) { return '**' + (m.role === 'user' ? 'You' : 'Elyon') + '**\n\n' + (m.content === '[image]' ? '_(image)_' : m.content) + '\n'; }).join('\n---\n\n');
      var a = document.createElement('a'), name = (c.title || 'chat').replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 40) || 'chat';
      a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' })); a.download = 'elyon-' + name + '.md'; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast(tr('exported'));
    }

    /* 8. Командная палитра */
    if (E.palette) {
      var click = function (sel) { return function () { var el = $(sel); if (el) el.click(); }; };
      var pal = E.palette(function () {
        var items = [
          { label: tr('newchat'), icon: ic.plus, hint: 'Ctrl+Shift+O', run: function () { newChat(); var i = $('#input'); if (i) i.focus(); } },
          { label: tr('focus'), icon: ic.input, hint: '/', run: function () { var i = $('#input'); if (i) i.focus(); } },
          { label: tr('sidebar'), icon: ic.menu, hint: 'Ctrl+B', run: function () { toggleSidebar(); } }
        ];
        $$('.model-opt').forEach(function (o) { var n = ($('.model-opt-name', o) || {}).textContent || ''; items.push({ label: tr('model') + ': ' + n.replace(/^[^\p{L}\p{N}]+/u, '').trim(), icon: ic.cpu, keywords: 'model модель', run: function () { o.click(); } }); });
        items.push({ label: tr('settings'), icon: ic.gear, run: function () { openPanel('panel-settings'); } }, { label: tr('profile'), icon: ic.user, run: function () { openPanel('panel-profile'); } }, { label: tr('pricing'), icon: ic.tag, keywords: 'pro price тариф', run: function () { openPanel('panel-pricing'); } },
          { label: tr('theme_dark'), icon: ic.moon, keywords: 'theme тема dark', run: click('#sw-dark') }, { label: tr('theme_amoled'), icon: ic.moon, keywords: 'theme тема black', run: click('#sw-amoled') }, { label: tr('theme_light'), icon: ic.sun, keywords: 'theme тема white', run: click('#sw-light') },
          { label: tr('lang'), icon: ic.lang, keywords: 'language язык', run: function () { var b = $('#seg-lang .seg-btn' + (lang() === 'ru' ? ':first-child' : ':last-child')); if (b) b.click(); } },
          { label: tr('exp'), icon: ic.dl, keywords: 'export download markdown', run: exportChat }, { label: tr('home'), icon: ic.home, run: function () { location.href = 'index.html'; } });
        try { (window.chats || chats).slice(0, 40).forEach(function (c) { items.push({ label: c.title || 'Chat', icon: ic.chat, hint: tr('chat'), keywords: 'chat чат', run: function () { switchChat(c.id); } }); }); } catch (e) {}
        return items;
      }, { placeholder: tr('ph'), empty: tr('none'), title: 'Elyon' });
      var pi = $('#palette-btn') || (function () {
        var r = $('.topnav-right'); if (!r) return null; var b = document.createElement('button'); b.type = 'button'; b.id = 'palette-btn'; b.className = 'nav-btn'; b.title = 'Ctrl K';
        b.innerHTML = ic.search; b.style.cssText = 'border:0;background:transparent;color:inherit;display:grid;place-items:center;width:34px;height:34px;border-radius:10px;cursor:pointer;margin-right:2px'; $('svg', b).style.cssText = 'width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round'; r.insertBefore(b, r.firstChild); return b;
      })();
      if (pi) pi.addEventListener('click', function () { pal.open(); });
    }

    /* 9. Быстрые клавиши */
    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '', typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);
      if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { var i = $('#input'); if (i) { e.preventDefault(); i.focus(); } }
      else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'KeyO') { e.preventDefault(); try { newChat(); var j = $('#input'); if (j) j.focus(); } catch (x) {} }
      else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.code === 'KeyB') { e.preventDefault(); try { toggleSidebar(); } catch (x) {} }
    });
  });
})();
