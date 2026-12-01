/* Автоматически заменяет логотип на 3D-версию: <div data-logo3d data-particles="0" data-rings="0" data-z="6" data-scale="1.1"> */
(function () {
  'use strict';
  function go() {
    if (!window.Elyon3D) return;
    document.querySelectorAll('[data-logo3d]').forEach(function (el) {
      if (el.__e3d || !el.offsetWidth) return;
      var h = Elyon3D.mount(el, {
        particles: el.getAttribute('data-particles') !== '0', rings: el.getAttribute('data-rings') !== '0',
        cameraZ: parseFloat(el.getAttribute('data-z')) || undefined, logoScale: parseFloat(el.getAttribute('data-scale')) || undefined,
        interactive: el.getAttribute('data-interactive') !== '0', dark: document.documentElement.getAttribute('data-theme') === 'light'
      });
      if (h) { el.__e3d = h; el.classList.add('has-3d'); } else el.classList.add('no-webgl');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  window.Elyon3DRefresh = function () { document.querySelectorAll('[data-logo3d]').forEach(function (el) { if (el.__e3d) { el.__e3d.destroy(); el.__e3d = null; el.classList.remove('has-3d'); } }); go(); };
})();
