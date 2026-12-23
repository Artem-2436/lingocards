// Экран «Аккаунт»: регистрация, вход, выход, статус синхронизации, серия дней, цель и достижения.
const screenProfile = {
  render(root) {
    let formMode = 'login';
    let busy = false;
    let lastToken = cloud.getState().token;

    const ERR = {
      bad_login: 'Логин: от 3 до 40 символов. Можно a-z, 0-9, _ . @ -',
      bad_password: 'Пароль должен быть не короче 4 символов.',
      login_taken: 'Этот логин уже занят. Придумайте другой или войдите.',
      bad_credentials: 'Неверный логин или пароль.',
      unauthorized: 'Сессия истекла. Войдите снова.',
      network: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
      http: 'Сервер временно недоступен. Попробуйте позже.'
    };
    function errText(s) {
      if (!s.error) return '';
      const code = String(s.error).split(':')[0].trim();
      return ERR[code] || s.error;
    }
    function statusHtml(s) {
      if (!s.token) {
        return '<span class="chip">👤 Гость</span>' + (s.error ? ' <span class="small" style="color:var(--danger)">' + app.esc(errText(s)) + '</span>' : '');
      }
      if (s.status === 'synced') return '<span class="chip chip-learned">✓ Синхронизировано</span>' + (s.lastSyncAt ? ' <span class="muted small">' + app.fmtDateTime(s.lastSyncAt) + '</span>' : '');
      if (s.status === 'error') return '<span class="chip chip-danger">⚠ Ошибка синхронизации</span> <span class="small" style="color:var(--danger)">' + app.esc(errText(s)) + '</span>';
      return '<span class="chip chip-progress">⏳ Синхронизация…</span>';
    }

    function accountHtml() {
      const s = cloud.getState();
      if (s.token) {
        const p = s.profile || {};
        return '<section class="card stack">' +
          '<div class="row-between" style="align-items:flex-start">' +
            '<div class="grow">' +
              '<div class="row" style="gap:10px"><span class="avatar" aria-hidden="true">' + app.esc((p.display_name || p.login || '?').slice(0, 1).toUpperCase()) + '</span>' +
              '<div><h2 class="wrap-anywhere" style="margin:0">' + app.esc(p.display_name || p.login || 'Аккаунт') + '</h2>' +
              '<div class="muted small wrap-anywhere">@' + app.esc(p.login || '') + '</div></div></div>' +
            '</div>' +
          '</div>' +
          '<div id="acc-status" class="small">' + statusHtml(s) + '</div>' +
          '<p class="hint">Наборы, прогресс, карточки (избранное и сложные), тесты, обучение и достижения хранятся в аккаунте. На другом устройстве войдите тем же логином.</p>' +
          '<div class="row">' +
            '<button type="button" class="btn btn-primary" id="acc-sync"' + (s.status === 'syncing' ? ' disabled' : '') + '>🔄 Синхронизировать</button>' +
            '<button type="button" class="btn btn-secondary" id="acc-logout">Выйти</button>' +
          '</div>' +
        '</section>';
      }
      const isReg = formMode === 'register';
      return '<section class="card stack">' +
        '<div class="segmented" role="group" aria-label="Вход или регистрация" style="width:100%">' +
          '<button type="button" data-form="login" class="' + (!isReg ? 'is-active' : '') + '">Войти</button>' +
          '<button type="button" data-form="register" class="' + (isReg ? 'is-active' : '') + '">Регистрация</button>' +
        '</div>' +
        '<p class="hint">' + (isReg
          ? 'Придумайте логин (3–40 символов: a-z, 0-9, _ . @ -) и пароль от 4 символов. Почта не нужна.'
          : 'Войдите по логину и паролю. После входа локальные наборы, прогресс и карточки сохранятся в аккаунт.') + '</p>' +
        '<form class="stack" id="acc-form" autocomplete="on" novalidate>' +
          (isReg ? '<div class="field"><label for="acc-name">Имя (необязательно)</label><input class="input" id="acc-name" maxlength="40" autocomplete="nickname" placeholder="Как вас называть"></div>' : '') +
          '<div class="field"><label for="acc-login">Логин</label><input class="input" id="acc-login" maxlength="40" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Например, artem_2026" required></div>' +
          '<div class="field"><label for="acc-password">Пароль</label><input class="input" id="acc-password" type="password" maxlength="100" autocomplete="' + (isReg ? 'new-password' : 'current-password') + '" placeholder="От 4 символов" required></div>' +
          '<label class="consent-row"><input type="checkbox" id="acc-consent"><span>Я принимаю <a href="#/privacy" target="_blank" rel="noopener">политику конфиденциальности</a> и согласен(на) на хранение логина, пароля в виде хэша и моих результатов.</span></label>' +
          '<p class="error-text" id="acc-error" hidden></p>' +
          '<button type="submit" class="btn btn-primary btn-big btn-block" id="acc-submit">' + (isReg ? 'Создать аккаунт' : 'Войти') + '</button>' +
        '</form>' +
        '<p class="muted small">Без входа всё работает как раньше: данные хранятся только в этом браузере.</p>' +
      '</section>';
    }

    function dailyHtml() {
      const today = extras.today();
      const goal = extras.goal();
      const pct = Math.min(100, Math.round((today.answers || 0) / goal * 100));
      const done = (today.answers || 0) >= goal;
      return '<section class="card stack">' +
        '<div class="row-between"><h2>Серия и цель на день</h2>' + (done ? '<span class="chip chip-learned">✓ Цель выполнена</span>' : '') + '</div>' +
        '<div class="stat-grid">' +
          '<div class="stat-card"><div class="stat-value accent">' + extras.streak() + '</div><div class="stat-label">🔥 Дней подряд</div></div>' +
          '<div class="stat-card"><div class="stat-value">' + extras.bestStreak() + '</div><div class="stat-label">Лучшая серия</div></div>' +
          '<div class="stat-card"><div class="stat-value">' + (today.answers || 0) + ' / ' + goal + '</div><div class="stat-label">Ответов сегодня</div></div>' +
          '<div class="stat-card"><div class="stat-value success">' + (today.correct || 0) + '</div><div class="stat-label">Верных сегодня</div></div>' +
        '</div>' +
        '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><div class="progress-bar success" style="width:' + pct + '%"></div></div>' +
        '<div class="row-between"><span class="small muted">Ежедневная цель</span>' +
          '<div class="segmented" role="group" aria-label="Ежедневная цель">' +
            [10, 20, 30, 50].map(n => '<button type="button" data-goal="' + n + '" class="' + (goal === n ? 'is-active' : '') + '">' + n + '</button>').join('') +
          '</div>' +
        '</div>' +
        '<p class="hint">Цель — ответов за день (в тренировках, уроках, тестах и играх). Серия считает дни, когда вы сделали хотя бы один ответ.</p>' +
      '</section>';
    }

    function achievementsHtml() {
      const list = extras.allAchievements();
      const unlocked = list.filter(a => a.unlockedAt).length;
      return '<section class="card stack">' +
        '<div class="row-between"><h2>Достижения</h2><span class="muted small">' + unlocked + ' из ' + list.length + '</span></div>' +
        '<div class="ach-grid">' +
          list.map(a =>
            '<div class="ach-card' + (a.unlockedAt ? ' is-unlocked' : ' is-locked') + '">' +
              '<span class="ach-ico" aria-hidden="true">' + a.icon + '</span>' +
              '<span class="grow"><span class="bold small wrap-anywhere">' + app.esc(a.title) + '</span>' +
              '<span class="muted small wrap-anywhere" style="display:block">' + app.esc(a.desc) + '</span></span>' +
              (a.unlockedAt ? '<span aria-label="Получено">✓</span>' : '<span class="muted small" aria-label="Закрыто">🔒</span>') +
            '</div>'
          ).join('') +
        '</div>' +
      '</section>';
    }

    function linksHtml() {
      const games = extras.data.games || {};
      return '<section class="card stack">' +
        '<h2>Ещё разделы</h2>' +
        '<div class="profile-links">' +
          '<a class="link-tile" href="#/games"><span class="test-ico" aria-hidden="true">🎮</span><span><span class="bold">Мини-игры</span><span class="muted small" style="display:block">⚡ Молния: ' + (games.lightning || 0) + ' очков · 🎯 Виселица: ' + (games.hangman || 0) + '</span></span></a>' +
          '<a class="link-tile" href="#/stats"><span class="test-ico" aria-hidden="true">📊</span><span><span class="bold">Статистика</span><span class="muted small" style="display:block">Сессии, слова, дни</span></span></a>' +
          '<a class="link-tile" href="#/tests"><span class="test-ico" aria-hidden="true">🧩</span><span><span class="bold">Тесты</span><span class="muted small" style="display:block">Конструктор и шаблоны</span></span></a>' +
          '<a class="link-tile" href="#/settings"><span class="test-ico" aria-hidden="true">⚙️</span><span><span class="bold">Настройки</span><span class="muted small" style="display:block">Озвучка, тема, экспорт</span></span></a>' +
        '</div>' +
      '</section>';
    }

    function renderAll() {
      root.innerHTML =
        '<div class="page-head">' +
          '<h1>Аккаунт</h1>' +
          '<p class="page-sub">Вход, синхронизация между устройствами, ежедневная цель, серия дней и достижения.</p>' +
        '</div>' +
        '<div class="stack" style="max-width:760px">' +
          accountHtml() +
          dailyHtml() +
          achievementsHtml() +
          linksHtml() +
        '</div>';
      bind();
    }

    function bind() {
      const form = root.querySelector('#acc-form');
      if (form) {
        form.addEventListener('submit', onSubmit);
      }
      const inp = root.querySelector('#acc-login');
      if (inp && !cloud.getState().token) { try { inp.focus({ preventScroll: true }); } catch (e) { /* ok */ } }
      const sync = root.querySelector('#acc-sync');
      if (sync) sync.addEventListener('click', onSync);
      const out = root.querySelector('#acc-logout');
      if (out) out.addEventListener('click', onLogout);
    }

    function onSubmit(e) {
      e.preventDefault();
      if (busy) return;
      const login = (root.querySelector('#acc-login') || {}).value || '';
      const password = (root.querySelector('#acc-password') || {}).value || '';
      const name = (root.querySelector('#acc-name') || {}).value || '';
      const errEl = root.querySelector('#acc-error');
      const btn = root.querySelector('#acc-submit');
      const showErr = msg => { if (errEl) { errEl.textContent = msg; errEl.hidden = false; } };
      if (errEl) errEl.hidden = true;
      const l = login.trim().toLowerCase();
      if (l.length < 3 || l.length > 40 || !/^[a-z0-9_.@-]+$/.test(l)) { showErr(ERR.bad_login); return; }
      if (password.length < 4) { showErr(ERR.bad_password); return; }
      const consentEl = root.querySelector('#acc-consent');
      if (!consentEl || !consentEl.checked) { showErr('Нужно согласие с политикой конфиденциальности.'); return; }
      if (typeof onboarding !== 'undefined' && onboarding.saveConsent) onboarding.saveConsent(l);
      busy = true;
      if (btn) { btn.disabled = true; btn.textContent = formMode === 'register' ? 'Создаём аккаунт…' : 'Входим…'; }
      const call = formMode === 'register' ? cloud.register(login, password, name) : cloud.login(login, password);
      call.then(profile => {
        busy = false;
        lastToken = cloud.getState().token;
        app.toast('Вы вошли как ' + ((profile && (profile.display_name || profile.login)) || l) + '. Данные синхронизированы.');
        renderAll();
      }).catch(err => {
        busy = false;
        const code = (err && err.code) || 'http';
        showErr(ERR[code] || ('Не удалось: ' + ((err && err.message) || 'ошибка')));
        if (btn) { btn.disabled = false; btn.textContent = formMode === 'register' ? 'Создать аккаунт' : 'Войти'; }
      });
    }

    function onSync() {
      if (busy) return;
      busy = true;
      const el = root.querySelector('#acc-status');
      cloud.syncNow().then(() => {
        busy = false;
        app.toast('Синхронизация завершена');
        renderAll();
      }).catch(err => {
        busy = false;
        const code = (err && err.code) || 'http';
        if (el) el.innerHTML = statusHtml({ token: cloud.getState().token, status: 'error', error: code, lastSyncAt: 0 });
        if (code === 'unauthorized') { lastToken = ''; app.toast(ERR.unauthorized); renderAll(); }
      });
    }

    function onLogout() {
      app.confirm({ title: 'Выйти из аккаунта?', text: 'Данные останутся в этом браузере. При следующем входе они снова синхронизируются.', okText: 'Выйти', cancelText: 'Остаться' }).then(ok => {
        if (!ok) return;
        cloud.logout().then(() => {
          lastToken = '';
          app.toast('Вы вышли из аккаунта');
          renderAll();
        });
      });
    }

    function onClick(e) {
      const t = e.target.closest('button');
      if (!t) return;
      const fm = t.getAttribute('data-form');
      if (fm) { formMode = fm; renderAll(); return; }
      const g = t.getAttribute('data-goal');
      if (g && !cloud.getState().error) {
        app.setSetting('dailyGoal', Number(g));
        renderAll();
      }
    }

    const unsub = cloud.onChange(s => {
      const el = root.querySelector('#acc-status');
      if (el) el.innerHTML = statusHtml(s);
      const sync = root.querySelector('#acc-sync');
      if (sync) sync.disabled = s.status === 'syncing';
      if (s.token !== lastToken) {
        lastToken = s.token;
        if (!busy) renderAll();
      }
    });

    root.addEventListener('click', onClick);
    renderAll();
    return () => {
      root.removeEventListener('click', onClick);
      if (unsub) unsub();
    };
  }
};
