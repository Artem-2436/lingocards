// Выезжающее боковое меню (гамбургер), счётчики непрочитанных, блок аккаунта в меню.
const appMenu = (() => {
  let drawer = null;
  let backdrop = null;
  let toggleBtn = null;
  let opened = false;
  let touchX = 0;
  let touchY = 0;

  function isOpen() { return opened; }

  function setUnread(n) {
    const v = Math.max(0, Number(n) || 0);
    document.querySelectorAll('[data-unread]').forEach(el => {
      el.textContent = v > 99 ? '99+' : String(v);
      el.hidden = !v;
      el.classList.remove('is-bump');
      if (v) {
        // перезапуск анимации счётчика
        void el.offsetWidth;
        el.classList.add('is-bump');
      }
    });
  }

  function updateAccount() {
    const el = document.getElementById('drawer-account');
    if (!el) return;
    const s = (typeof cloud !== 'undefined') ? cloud.getState() : { token: '' };
    if (s.token) {
      const p = s.profile || {};
      const name = p.display_name || p.login || 'Аккаунт';
      el.innerHTML = '<a class="drawer-account-link" href="#/profile">' +
        '<span class="avatar" aria-hidden="true">' + app.esc(String(name).slice(0, 1).toUpperCase()) + '</span>' +
        '<span class="grow"><span class="bold wrap-anywhere">' + app.esc(name) + '</span>' +
        '<span class="muted small wrap-anywhere" style="display:block">@' + app.esc(p.login || '') + '</span></span></a>';
    } else {
      el.innerHTML = '<a class="drawer-account-link" href="#/profile">' +
        '<span class="avatar" aria-hidden="true">👤</span>' +
        '<span class="grow"><span class="bold">Гость</span>' +
        '<span class="muted small" style="display:block">Войдите, чтобы открыть ленту, группы и чаты</span></span></a>';
    }
  }

  function open() {
    if (opened || !drawer) return;
    opened = true;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    if (backdrop) backdrop.hidden = false;
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('drawer-open');
  }
  function close() {
    if (!opened || !drawer) return;
    opened = false;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    if (backdrop) backdrop.hidden = true;
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('drawer-open');
  }

  function init() {
    drawer = document.getElementById('side-drawer');
    backdrop = document.getElementById('drawer-backdrop');
    toggleBtn = document.getElementById('menu-toggle');
    if (!drawer) return;
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => { if (opened) close(); else open(); });
    }
    const closeBtn = document.getElementById('drawer-close');
    if (closeBtn) closeBtn.addEventListener('click', close);
    if (backdrop) backdrop.addEventListener('click', close);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && opened) close(); });
    // Закрытие по свайпу влево
    drawer.addEventListener('touchstart', e => {
      const t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      touchX = t.clientX; touchY = t.clientY;
    }, { passive: true });
    drawer.addEventListener('touchend', e => {
      const t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - touchX, dy = t.clientY - touchY;
      if (dx < -50 && Math.abs(dx) > Math.abs(dy)) close();
    }, { passive: true });
    // Клик по пункту меню закрывает его (переход по хешу обработает роутер)
    drawer.addEventListener('click', e => {
      if (e.target.closest && e.target.closest('a[href]')) close();
    });
    window.addEventListener('hashchange', close);
    updateAccount();
    if (typeof cloud !== 'undefined' && cloud.onChange) cloud.onChange(() => updateAccount());
    // Счётчик непрочитанных сообщений из социального модуля
    if (typeof social !== 'undefined' && social.onUnread) {
      social.onUnread(n => setUnread(n));
      setUnread(social.getUnread ? social.getUnread() : 0);
    }
  }

  return { init, open, close, isOpen, setUnread, updateAccount };
})();
