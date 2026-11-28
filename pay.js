/* Elyon AI — оплата подписки Pro: ЮKassa (виджет) и CryptoBot (динамический счёт в рублях).
 *
 * Подключается в app.html после основного скрипта и использует его глобальные BACKEND, authFetch, log, syncSubFromServer.
 * Цену и срок определяет сервер (GET /api/pay/config); сумма с клиента не отправляется.
 * Поток: openPayModal → выбор способа → POST /api/pay/create → виджет ЮKassa / счёт CryptoBot →
 *        опрос GET /api/pay/status/<order_id> (сервер сам сверяется с провайдером) → «Оплата прошла».
 * Если пользователя вернули с оплаты (redirect-методы, 3-D Secure) — адрес содержит ?pay=<order_id>, статус проверяется при загрузке.
 */
(function () {
  'use strict';

  var PENDING_KEY = 'elyon_pending_pay';
  var YK_SRC = 'https://yookassa.ru/checkout-widget/v1/checkout-widget.js';
  var FINAL = { paid: 1, canceled: 1, expired: 1, failed: 1 };
  var state = { cfg: null, orderId: null, provider: null, timer: null, since: 0, widget: null, busy: false, step: '', done: {} };

  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function dbg() { try { log.apply(null, arguments); } catch (e) { /* log есть не везде */ } }
  function el(id) { return document.getElementById(id); }

  // ── Стили (используют переменные темы приложения) ────────────────────────
  var css = '' +
    '.pay-box{background:var(--off);border:1px solid var(--border2);border-radius:18px;padding:22px 20px 18px;max-width:440px;width:100%;max-height:92vh;overflow-y:auto;position:relative;box-shadow:0 20px 60px rgba(0,0,0,.45);animation:payIn .22s ease;text-align:left}' +
    '@keyframes payIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}' +
    '.pay-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}' +
    '.pay-title{font-family:var(--serif);font-size:21px;color:var(--text-primary)}' +
    '.pay-x{background:none;border:none;color:var(--text-muted);font-size:18px;cursor:pointer;padding:4px 6px;-webkit-tap-highlight-color:transparent}' +
    '.pay-plan{display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--card);border:1px solid var(--border);border-radius:13px;padding:13px 15px;margin-bottom:14px}' +
    '.pay-plan-name{font-family:var(--serif);font-size:18px;color:var(--text-primary)}' +
    '.pay-plan-sub{font-size:11.5px;color:var(--text-muted);margin-top:2px}' +
    '.pay-plan-price{font-size:24px;font-weight:300;color:var(--text-primary);white-space:nowrap}' +
    '.pay-methods{display:flex;flex-direction:column;gap:9px;margin-bottom:14px}' +
    '.pay-method{display:flex;align-items:center;gap:13px;width:100%;padding:13px 14px;background:var(--card);border:1px solid var(--border2);border-radius:13px;color:var(--text-primary);font-family:var(--sans);text-align:left;cursor:pointer;transition:border-color .15s,transform .1s,background .15s;-webkit-tap-highlight-color:transparent}' +
    '.pay-method:hover:not(:disabled){border-color:var(--beige);background:rgba(128,128,128,.06)}' +
    '.pay-method:active:not(:disabled){transform:scale(.985)}' +
    '.pay-method:disabled{opacity:.45;cursor:not-allowed}' +
    '.pay-m-ico{font-size:22px;width:30px;text-align:center;flex-shrink:0}' +
    '.pay-m-txt{flex:1;min-width:0}' +
    '.pay-m-txt b{display:block;font-size:14px;font-weight:500}' +
    '.pay-m-txt small{display:block;font-size:11.5px;color:var(--text-muted);line-height:1.45;margin-top:2px}' +
    '.pay-m-arrow{font-size:12px;color:var(--text-muted);flex-shrink:0}' +
    '.pay-note{font-size:11.5px;color:var(--text-muted);line-height:1.6}' +
    '.pay-note a{color:var(--beige2)}' +
    '.pay-secure{font-size:11px;color:var(--text-muted);margin-top:10px;display:flex;gap:6px;align-items:center}' +
    '.pay-center{text-align:center;padding:14px 4px 4px}' +
    '.pay-spin{width:34px;height:34px;border-radius:50%;border:3px solid var(--border2);border-top-color:var(--beige);margin:6px auto 14px;animation:paySpin .8s linear infinite}' +
    '@keyframes paySpin{to{transform:rotate(360deg)}}' +
    '.pay-msg{font-size:14px;color:var(--text-primary);margin-bottom:6px}' +
    '.pay-sub{font-size:12px;color:var(--text-muted);line-height:1.6;margin-bottom:16px}' +
    '.pay-ok{width:54px;height:54px;border-radius:50%;background:rgba(76,175,125,.14);border:1px solid rgba(76,175,125,.4);color:#4caf7d;font-size:26px;display:flex;align-items:center;justify-content:center;margin:4px auto 14px}' +
    '.pay-bad{width:54px;height:54px;border-radius:50%;background:rgba(220,90,80,.12);border:1px solid rgba(220,90,80,.35);color:#dc5a50;font-size:24px;display:flex;align-items:center;justify-content:center;margin:4px auto 14px}' +
    '.pay-btn{display:block;width:100%;padding:11px;border-radius:10px;border:1px solid var(--border2);background:none;color:var(--text-primary);font-family:var(--sans);font-size:13px;font-weight:500;text-align:center;text-decoration:none;cursor:pointer;margin-top:8px;-webkit-tap-highlight-color:transparent}' +
    '.pay-btn:hover{background:rgba(128,128,128,.08)}' +
    '.pay-btn.primary{background:var(--beige);color:var(--black);border-color:transparent}' +
    '.pay-btn.primary:hover{filter:brightness(1.07)}' +
    '[data-theme="light"] .pay-btn.primary{color:#f5f4f0}' +
    '#pay-yk-widget{min-height:320px}' +
    '@media(max-width:480px){.pay-box{padding:18px 14px 14px}.pay-plan-price{font-size:21px}}';
  (function injectCss() {
    if (el('pay-css')) return;
    var s = document.createElement('style');
    s.id = 'pay-css';
    s.textContent = css;
    document.head.appendChild(s);
  })();

  // ── Хранилище «ожидающего» заказа (чтобы вернуться после оплаты в другой вкладке/приложении) ──
  function savePending(id, provider) {
    try { localStorage.setItem(PENDING_KEY, JSON.stringify({ id: id, provider: provider, at: Date.now() })); } catch (e) { /* приватный режим */ }
  }
  function readPending() {
    try { return JSON.parse(localStorage.getItem(PENDING_KEY) || 'null'); } catch (e) { return null; }
  }
  function clearPending() { try { localStorage.removeItem(PENDING_KEY); } catch (e) { /* ignore */ } }

  // ── Конфиг способов оплаты ───────────────────────────────────────────────
  function loadConfig() {
    return fetch(BACKEND + '/api/pay/config').then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok) { state.cfg = j; return j; }
      return null;
    }).catch(function (e) { dbg('pay config error:', e && e.message); return null; });
  }

  // ── Окно оплаты ──────────────────────────────────────────────────────────
  function overlay() { return el('pay-overlay'); }
  function body() { return el('pay-body'); }

  function setBody(html, step) {
    state.step = step;
    if (body()) body().innerHTML = html;
  }

  function openPayModal(opts) {
    opts = opts || {};
    if (overlay()) {
      if (opts.resume) { state.orderId = opts.resume; showChecking(); startPolling(); }
      return;
    }
    var ov = document.createElement('div');
    ov.id = 'pay-overlay';
    ov.className = 'sub-overlay';
    ov.style.zIndex = '700';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="pay-box">' +
      '<div class="pay-head"><div class="pay-title">Оплата подписки</div>' +
      '<button class="pay-x" aria-label="Закрыть" onclick="closePayModal()">✕</button></div>' +
      '<div id="pay-body"></div></div>';
    ov.addEventListener('click', function (e) { if (e.target === ov && state.step === 'methods') closePayModal(); });
    document.body.appendChild(ov);
    if (opts.resume) {
      state.orderId = opts.resume;
      showChecking();
      startPolling();
      return;
    }
    state.orderId = null;
    setBody('<div class="pay-center"><div class="pay-spin"></div><div class="pay-sub">Загружаем способы оплаты…</div></div>', 'loading');
    loadConfig().then(function (cfg) {
      if (!overlay()) return;
      if (cfg) showMethods(); else showFail('Не удалось загрузить способы оплаты. Проверьте соединение и попробуйте ещё раз.', true);
    });
  }

  function closePayModal() {
    stopPolling();
    try { if (state.widget && state.widget.destroy) state.widget.destroy(); } catch (e) { /* виджет уже уничтожен */ }
    state.widget = null;
    state.step = '';
    var ov = overlay();
    if (ov) ov.remove();
  }

  function showMethods() {
    var cfg = state.cfg || {};
    var plan = (cfg.plans && cfg.plans[0]) || { title: 'Elyon Pro — 30 дней', price: '150.00' };
    var price = String(plan.price || '150.00').replace(/\.00$/, '');
    var prov = cfg.providers || {};
    var ykOn = !!(prov.yookassa && prov.yookassa.enabled);
    var crOn = !!(prov.cryptobot && prov.cryptobot.enabled);
    if (!ykOn && !crOn) {
      setBody('<div class="pay-center"><div class="pay-bad">!</div><div class="pay-msg">Оплата временно недоступна</div>' +
        '<div class="pay-sub">Попробуйте позже или напишите нам: elyrioncompany@gmail.com</div>' +
        '<button class="pay-btn" onclick="closePayModal()">Закрыть</button></div>', 'unavailable');
      return;
    }
    setBody(
      '<div class="pay-plan"><div><div class="pay-plan-name">Elyon Pro</div><div class="pay-plan-sub">' + esc(plan.title) + '</div></div>' +
      '<div class="pay-plan-price">' + esc(price) + ' ₽</div></div>' +
      '<div class="pay-methods">' +
      '<button class="pay-method" onclick="startPayment(\'yookassa\')"' + (ykOn ? '' : ' disabled') + '>' +
      '<span class="pay-m-ico">💳</span><span class="pay-m-txt"><b>Банковская карта и СБП</b>' +
      '<small>Оплата через ЮKassa: карты, СБП и другие способы, доступные в форме оплаты</small></span>' +
      '<span class="pay-m-arrow">' + (ykOn ? '→' : 'недоступно') + '</span></button>' +
      '<button class="pay-method" onclick="startPayment(\'cryptobot\')"' + (crOn ? '' : ' disabled') + '>' +
      '<span class="pay-m-ico">🪙</span><span class="pay-m-txt"><b>Криптовалюта</b>' +
      '<small>CryptoBot: USDT, TON, BTC и другие. Цена в рублях, сумма в крипте считается по курсу в момент оплаты</small></span>' +
      '<span class="pay-m-arrow">' + (crOn ? '→' : 'недоступно') + '</span></button>' +
      '</div>' +
      '<div class="pay-note">Подписка активируется автоматически сразу после оплаты. Продолжая, вы принимаете ' +
      '<a href="legal.html" target="_blank" rel="noopener">публичную оферту</a>. ' +
      'Возврат возможен в течение 3 дней, если сервисом не пользовались.</div>' +
      '<div class="pay-secure">🔒 Данные карты вводятся на стороне платёжного сервиса и не попадают на серверы Elyon AI</div>',
      'methods');
  }

  function showChecking() {
    setBody('<div class="pay-center"><div class="pay-spin"></div><div class="pay-msg">Проверяем оплату…</div>' +
      '<div class="pay-sub">Обычно это занимает несколько секунд.</div></div>', 'checking');
  }

  function showFail(text, canRetryConfig) {
    var again = canRetryConfig
      ? '<button class="pay-btn primary" onclick="closePayModal();openPayModal()">Повторить</button>'
      : '<button class="pay-btn primary" onclick="payBackToMethods()">Выбрать способ оплаты</button>';
    setBody('<div class="pay-center"><div class="pay-bad">!</div><div class="pay-msg">' + esc(text) + '</div><div class="pay-sub"></div>' +
      again + '<button class="pay-btn" onclick="closePayModal()">Закрыть</button></div>', 'fail');
  }

  function showSuccess(info) {
    var until = info && info.sub_until && info.sub_until !== 'none' && String(info.sub_until).indexOf('2100') === -1
      ? 'Elyon Pro активен до ' + esc(info.sub_until) + '.' : 'Elyon Pro активен.';
    setBody('<div class="pay-center"><div class="pay-ok">✓</div><div class="pay-msg">Оплата прошла</div>' +
      '<div class="pay-sub">' + until + '<br>Теперь вам доступны все Pro-модели.</div>' +
      '<button class="pay-btn primary" onclick="closePayModal()">Готово</button></div>', 'success');
  }

  function payBackToMethods() {
    stopPolling();
    try { if (state.widget && state.widget.destroy) state.widget.destroy(); } catch (e) { /* ignore */ }
    state.widget = null;
    state.orderId = null;
    showMethods();
  }

  // ── Создание платежа ─────────────────────────────────────────────────────
  function startPayment(provider, mode) {
    if (state.busy) return Promise.resolve();
    state.busy = true;
    setBody('<div class="pay-center"><div class="pay-spin"></div><div class="pay-sub">Создаём платёж…</div></div>', 'creating');
    return authFetch('/api/pay/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: provider, plan: 'pro', mode: mode || 'embedded' })
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (!res.ok || !j.ok) { showFail(j.error || 'Не удалось создать платёж. Попробуйте позже.'); return; }
        state.orderId = j.order_id;
        state.provider = provider;
        savePending(j.order_id, provider);
        if (provider === 'yookassa') {
          if (j.confirmation_url) { window.location.href = j.confirmation_url; return; }
          return mountYooKassa(j);
        }
        showCrypto(j);
        startPolling();
      });
    }).catch(function () {
      showFail('Нет соединения с сервером. Проверьте интернет и попробуйте ещё раз.');
    }).then(function () { state.busy = false; });
  }

  // ── ЮKassa: платёжный виджет ─────────────────────────────────────────────
  function loadYkScript() {
    if (window.YooMoneyCheckoutWidget) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      var t = setTimeout(function () { reject(new Error('widget timeout')); }, 15000);
      s.src = YK_SRC;
      s.async = true;
      s.onload = function () { clearTimeout(t); resolve(); };
      s.onerror = function () { clearTimeout(t); reject(new Error('widget script')); };
      document.head.appendChild(s);
    });
  }

  function themeColor(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return /^#[0-9a-f]{3,8}$/i.test(v) ? v : fallback;
  }

  function showYkFallback() {
    stopPolling();
    setBody('<div class="pay-center"><div class="pay-bad">!</div><div class="pay-msg">Не удалось загрузить форму оплаты</div>' +
      '<div class="pay-sub">Можно оплатить на странице ЮKassa — после оплаты вы вернётесь сюда.</div>' +
      '<button class="pay-btn primary" onclick="startPayment(\'yookassa\',\'redirect\')">Открыть страницу оплаты</button>' +
      '<button class="pay-btn" onclick="payBackToMethods()">Другой способ оплаты</button></div>', 'ykfallback');
  }

  function mountYooKassa(j) {
    setBody('<div class="pay-plan"><div><div class="pay-plan-name">Elyon Pro</div><div class="pay-plan-sub">Оплата через ЮKassa</div></div>' +
      '<div class="pay-plan-price">' + esc(String(j.amount || '150.00').replace(/\.00$/, '')) + ' ₽</div></div>' +
      '<div id="pay-yk-widget"></div>' +
      '<button class="pay-btn" onclick="payBackToMethods()">← Другой способ оплаты</button>', 'yk');
    return loadYkScript().then(function () {
      var light = document.documentElement.getAttribute('data-theme') === 'light';
      var widget = new window.YooMoneyCheckoutWidget({
        confirmation_token: j.confirmation_token,
        return_url: j.return_url,
        customization: {
          colors: {
            control_primary: themeColor('--beige', light ? '#7a6a5a' : '#e8ddd0'),
            control_primary_content: light ? '#ffffff' : '#1a1814',
            background: themeColor('--off', light ? '#ffffff' : '#181818')
          }
        },
        error_callback: function (err) { dbg('yk widget error', err); showYkFallback(); }
      });
      state.widget = widget;
      ['success', 'complete', 'fail'].forEach(function (ev) {
        try { widget.on(ev, function () { checkNow(); }); } catch (e) { /* событие недоступно в этой версии виджета */ }
      });
      var r = widget.render('pay-yk-widget');
      if (r && r.catch) r.catch(function (err) { dbg('yk render error', err); showYkFallback(); });
      startPolling();
    }).catch(function (e) {
      dbg('yk widget load failed', e && e.message);
      showYkFallback();
    });
  }

  // ── CryptoBot: динамический счёт ─────────────────────────────────────────
  function showCrypto(j) {
    var url = /^https:\/\//.test(j.pay_url || '') ? j.pay_url : '';
    var price = esc(String(j.amount || '150.00').replace(/\.00$/, ''));
    setBody('<div class="pay-center"><div class="pay-spin"></div><div class="pay-msg">Ожидаем оплату в CryptoBot</div>' +
      '<div class="pay-sub">Счёт на ' + price + ' ₽. Выберите валюту и оплатите — сумма в крипте посчитается по текущему курсу. ' +
      'Счёт действует 60 минут, подписка включится автоматически.</div>' +
      (url ? '<a class="pay-btn primary" href="' + esc(url) + '" target="_blank" rel="noopener">Открыть счёт в CryptoBot</a>' : '') +
      '<button class="pay-btn" onclick="payCheckNow(true)">Я оплатил(а) — проверить</button>' +
      '<button class="pay-btn" onclick="payBackToMethods()">← Другой способ оплаты</button></div>', 'crypto');
    if (url) { try { window.open(url, '_blank', 'noopener'); } catch (e) { /* всплывающее окно заблокировано — есть кнопка */ } }
  }

  // ── Опрос статуса ────────────────────────────────────────────────────────
  function stopPolling() { if (state.timer) { clearTimeout(state.timer); state.timer = null; } }

  function startPolling() {
    stopPolling();
    state.since = Date.now();
    var tick = function () {
      state.timer = null;
      if (!state.orderId || !overlay()) return;
      checkStatus(state.orderId).then(function (st) {
        if (st && FINAL[st]) return;
        var age = Date.now() - state.since;
        if (age > 60 * 60 * 1000) return;
        // первые 90 с — часто (пользователь ждёт ответа), потом реже: забытая вкладка не должна долбить сервер
        state.timer = setTimeout(tick, age < 90000 ? 3000 : age < 600000 ? 8000 : 20000);
      });
    };
    state.timer = setTimeout(tick, 2500);
  }

  function checkStatus(orderId) {
    return authFetch('/api/pay/status/' + encodeURIComponent(orderId)).then(function (res) {
      return res.json().then(function (j) {
        if (!j || !j.ok) return null;
        if (j.status === 'paid') onPaid(j);
        else if (j.status === 'canceled' || j.status === 'expired' || j.status === 'failed') onEnded(j.status);
        return j.status;
      });
    }).catch(function () { return null; });
  }

  function checkNow(manual) {
    if (!state.orderId) return;
    checkStatus(state.orderId).then(function (st) {
      if (manual && st === 'pending') {
        var sub = body() && body().querySelector('.pay-sub');
        if (sub) sub.textContent = 'Оплата пока не поступила. Если вы уже заплатили, подождите минуту: страница обновится сама.';
      }
    });
  }

  function onPaid(info) {
    if (state.done[info.order_id]) return;
    state.done[info.order_id] = true;
    stopPolling();
    clearPending();
    try { syncSubFromServer(); } catch (e) { /* обновится по таймеру */ }
    if (!overlay()) openPayModal({ resume: info.order_id });
    try { if (state.widget && state.widget.destroy) state.widget.destroy(); } catch (e) { /* ignore */ }
    state.widget = null;
    showSuccess(info);
  }

  function onEnded(status) {
    stopPolling();
    clearPending();
    if (!overlay()) return;   // тихая проверка при загрузке: показывать нечего
    var text = status === 'canceled' ? 'Платёж отменён. Деньги не списаны.'
      : status === 'expired' ? 'Время на оплату истекло. Создайте новый счёт.'
      : 'Не удалось завершить платёж. Попробуйте ещё раз.';
    showFail(text);
  }

  // ── Возврат с оплаты и «забытые» заказы ─────────────────────────────────
  function resumePendingPayment() {
    var pending = readPending();
    var qp = null;
    try { qp = new URLSearchParams(window.location.search).get('pay'); } catch (e) { /* старый браузер */ }
    if (qp && /^ord_[a-f0-9]{24}$/.test(qp)) {
      try {
        var u = new URL(window.location.href);
        u.searchParams.delete('pay');
        history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch (e) { /* ignore */ }
      openPayModal({ resume: qp });
      checkNow();
      return;
    }
    if (!pending || !pending.id) return;
    if (Date.now() - (pending.at || 0) > 3 * 3600 * 1000) { clearPending(); return; }
    if (overlay() && state.orderId === pending.id) return;
    checkStatus(pending.id);   // тихо: окно откроется само, только если оплата уже прошла
  }

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && readPending() && !(overlay() && state.step === 'creating')) resumePendingPayment();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && overlay() && state.step !== 'creating') closePayModal();
  });

  window.openPayModal = openPayModal;
  window.closePayModal = closePayModal;
  window.startPayment = startPayment;
  window.payBackToMethods = payBackToMethods;
  window.payCheckNow = checkNow;
  window.resumePendingPayment = resumePendingPayment;
})();
