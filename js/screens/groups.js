// Группы: список моих групп, создание, вступление по коду, экран группы (лента, чат, участники).
const screenGroups = {
  render(root) {
    root.innerHTML =
      '<div class="page-head"><h1>Группы</h1><p class="page-sub">Общие ленты и чаты для класса или друзей. Создайте группу и пригласите всех по коду из 8 символов.</p></div>' +
      (social.isGuest()
        ? social.gateHtml('Группы доступны после входа в аккаунт.')
        : '<div class="stack groups-wrap">' +
            '<section class="card stack">' +
              '<h2>Создать группу</h2>' +
              '<div class="field"><label for="grp-name">Название</label><input class="input" id="grp-name" maxlength="60" autocomplete="off" placeholder="Например, Английский 7Б"></div>' +
              '<div class="field"><label for="grp-desc">Описание (необязательно)</label><input class="input" id="grp-desc" maxlength="300" autocomplete="off" placeholder="Для кого группа"></div>' +
              '<p class="error-text" id="grp-err" hidden></p>' +
              '<div class="row"><button type="button" class="btn btn-primary" id="grp-create">Создать группу</button></div>' +
            '</section>' +
            '<section class="card stack">' +
              '<h2>Вступить по коду</h2>' +
              '<div class="row" style="align-items:flex-end">' +
                '<div class="field grow"><label for="grp-code">Код-приглашение (8 символов)</label>' +
                '<input class="input code-input" id="grp-code" maxlength="8" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="Например, A1B2C3D4"></div>' +
                '<button type="button" class="btn btn-secondary" id="grp-join">Вступить</button>' +
              '</div>' +
              '<p class="hint">Регистр не важен. Код показан внутри группы — его можно скопировать и отправить друзьям.</p>' +
            '</section>' +
            '<div class="section-head" style="margin:4px 0 0"><h2>Мои группы</h2><span class="muted small" id="grp-count"></span></div>' +
            '<div id="grp-list" class="group-list stack"></div>' +
          '</div>');
    const listEl = root.querySelector('#grp-list');
    const countEl = root.querySelector('#grp-count');
    const nameEl = root.querySelector('#grp-name');
    const descEl = root.querySelector('#grp-desc');
    const codeEl = root.querySelector('#grp-code');
    const errEl = root.querySelector('#grp-err');
    if (!listEl) return;

    let groups = [];
    let loaded = false;
    let busy = false;
    let destroyed = false;

    function showErr(msg) {
      if (!errEl) return;
      errEl.textContent = msg || '';
      errEl.hidden = !msg;
    }

    function renderList() {
      if (destroyed) return;
      if (countEl) countEl.textContent = loaded ? (groups.length + ' ' + app.plural(groups.length, 'группа', 'группы', 'групп')) : '';
      if (!loaded) { listEl.innerHTML = '<div class="card"><p class="muted small">Загружаем группы…</p></div>'; return; }
      if (!groups.length) {
        listEl.innerHTML = '<div class="empty"><div class="empty-emoji">👥</div><div class="empty-title">Групп пока нет</div><p class="small">Создайте группу и отправьте друзьям код-приглашение. Или вступите в чужую группу по коду.</p></div>';
        return;
      }
      listEl.innerHTML = groups.map(g => {
        const href = '#/group/' + encodeURIComponent(g.id);
        return '<article class="card stack group-card">' +
          '<div class="row-between" style="align-items:flex-start">' +
            '<div class="grow">' +
              '<a class="group-name wrap-anywhere" href="' + href + '">👥 ' + app.esc(g.name) + '</a>' +
              (g.description ? '<div class="muted small wrap-anywhere">' + app.esc(g.description) + '</div>' : '') +
              '<div class="muted small wrap-anywhere">Участников: ' + (g.members || 0) + ' · Код: <b class="invite-code-inline">' + app.esc(g.invite_code || '') + '</b>' + (g.role === 'owner' ? ' · вы владелец' : '') + '</div>' +
            '</div>' +
            (g.unread ? '<span class="nav-badge is-static" title="Непрочитанные сообщения">' + (g.unread > 99 ? '99+' : g.unread) + '</span>' : '') +
          '</div>' +
          '<div class="row"><a class="btn btn-primary btn-sm" href="' + href + '">Открыть группу</a></div>' +
        '</article>';
      }).join('');
    }

    function load() {
      if (social.isGuest()) return Promise.resolve();
      return social.call('ling_groups', {}).then(res => {
        if (destroyed) return;
        groups = Array.isArray(res.groups) ? res.groups : [];
        social.cacheGroups(groups);
        loaded = true;
        renderList();
      }).catch(err => {
        if (destroyed) return;
        loaded = true;
        renderList();
        showErr(social.errText(err.code || 'http'));
      });
    }

    function create() {
      if (busy) return;
      showErr('');
      const name = String(nameEl.value || '').trim();
      const description = String(descEl.value || '').trim();
      if (name.length < 2) { showErr('Название группы — от 2 символов.'); nameEl.focus(); return; }
      busy = true;
      const btn = root.querySelector('#grp-create');
      if (btn) { btn.disabled = true; btn.textContent = 'Создаём…'; }
      social.call('ling_group_create', { p_name: name, p_description: description }).then(res => {
        busy = false;
        if (destroyed) return;
        if (btn) { btn.disabled = false; btn.textContent = 'Создать группу'; }
        nameEl.value = ''; descEl.value = '';
        const g = res.group || {};
        app.toast('Группа создана. Код-приглашение: ' + (g.invite_code || ''));
        router.navigate('/group/' + encodeURIComponent(g.id));
      }).catch(err => {
        busy = false;
        if (destroyed) return;
        if (btn) { btn.disabled = false; btn.textContent = 'Создать группу'; }
        showErr(social.errText(err.code || 'http'));
      });
    }

    function join() {
      if (busy) return;
      showErr('');
      const code = String(codeEl.value || '').trim().toUpperCase();
      if (!code) { showErr('Введите код-приглашение.'); codeEl.focus(); return; }
      busy = true;
      const btn = root.querySelector('#grp-join');
      if (btn) { btn.disabled = true; btn.textContent = 'Вступаем…'; }
      social.call('ling_group_join', { p_code: code }).then(res => {
        busy = false;
        if (destroyed) return;
        if (btn) { btn.disabled = false; btn.textContent = 'Вступить'; }
        codeEl.value = '';
        const g = res.group || {};
        app.toast('Вы вступили в группу «' + (g.name || '') + '»');
        router.navigate('/group/' + encodeURIComponent(g.id));
      }).catch(err => {
        busy = false;
        if (destroyed) return;
        if (btn) { btn.disabled = false; btn.textContent = 'Вступить'; }
        showErr(err.code === 'not_found' ? 'Группа с таким кодом не найдена. Проверьте код.' : social.errText(err.code || 'http'));
      });
    }

    function onClick(e) {
      if (e.target.closest('#grp-create')) { create(); return; }
      if (e.target.closest('#grp-join')) { join(); return; }
    }
    function onKey(e) {
      if (e.key !== 'Enter') return;
      if (e.target === nameEl || e.target === descEl) { e.preventDefault(); create(); }
      else if (e.target === codeEl) { e.preventDefault(); join(); }
    }

    root.addEventListener('click', onClick);
    root.addEventListener('keydown', onKey);
    renderList();
    load();
    return () => {
      destroyed = true;
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKey);
    };
  }
};

const screenGroup = {
  render(root, route) {
    const id = route.params.id;
    if (social.isGuest()) {
      root.innerHTML = '<div class="page-head"><a class="btn btn-ghost btn-sm" href="#/groups" style="align-self:flex-start">← Все группы</a><h1>Группа</h1></div>' +
        social.gateHtml('Группы доступны после входа в аккаунт.');
      return;
    }
    let group = null;
    let tab = 'feed';
    let destroyed = false;
    let destroyChild = null;
    let members = null;
    let membersLoading = false;

    function destroyChildView() {
      if (destroyChild) { try { destroyChild(); } catch (e) { /* ok */ } destroyChild = null; }
    }

    function leave() {
      app.confirm({ title: 'Выйти из группы?', text: 'Вы перестанете видеть ленту и чат группы. Вступить снова можно по коду.', okText: 'Выйти', danger: true }).then(ok => {
        if (!ok) return;
        social.call('ling_group_leave', { p_group_id: id }).then(() => {
          app.toast('Вы вышли из группы');
          router.navigate('/groups');
        }).catch(err => app.toast(social.errText(err.code || 'http')));
      });
    }

    function copyCode() {
      const code = group ? group.invite_code : '';
      const done = () => app.toast('Код скопирован: ' + code);
      const fail = () => app.toast('Код-приглашение: ' + code);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done).catch(fail);
      else fail();
    }

    function renderMembers(host) {
      if (members && members.length) {
        host.innerHTML = '<div class="card stack"><h2>Участники</h2><div class="member-list">' +
          members.map(m => {
            const name = m.display_name || m.login;
            return '<div class="user-row">' +
              '<span class="avatar" aria-hidden="true">' + app.esc(String(name).slice(0, 1).toUpperCase()) + '</span>' +
              '<span class="grow"><span class="bold wrap-anywhere">' + app.esc(name) + '</span>' +
                '<span class="muted small" style="display:block">@' + app.esc(m.login) + '</span></span>' +
              '<span class="chip ' + (m.role === 'owner' ? 'chip-accent' : '') + '">' + (m.role === 'owner' ? 'Владелец' : 'Участник') + '</span>' +
            '</div>';
          }).join('') + '</div></div>';
      } else if (!membersLoading) {
        host.innerHTML = '<div class="card"><p class="muted small">Не удалось загрузить участников.</p></div>';
      }
    }

    function loadMembers(host) {
      if (members || membersLoading) { renderMembers(host); return; }
      membersLoading = true;
      host.innerHTML = '<div class="card"><p class="muted small">Загружаем участников…</p></div>';
      social.call('ling_group_members', { p_group_id: id }).then(res => {
        membersLoading = false;
        if (destroyed) return;
        members = Array.isArray(res.members) ? res.members : [];
        renderMembers(host);
      }).catch(err => {
        membersLoading = false;
        if (destroyed) return;
        host.innerHTML = '<div class="card"><p class="error-text">' + app.esc(social.errText(err.code || 'http')) + '</p></div>';
      });
    }

    function renderBody() {
      const body = root.querySelector('#grp-body');
      if (!body || !group) return;
      destroyChildView();
      if (tab === 'feed') {
        body.className = '';
        const host = document.createElement('div');
        host.id = 'grp-feed';
        body.innerHTML = '';
        body.appendChild(host);
        destroyChild = feedBoard.mount(host, { groupId: id });
      } else if (tab === 'chat') {
        body.className = '';
        const host = document.createElement('div');
        host.id = 'grp-chat';
        body.innerHTML = '';
        body.appendChild(host);
        const chat = { id: group.conversation_id, kind: 'group', group: { id: group.id, name: group.name } };
        destroyChild = chatView.mount(host, { conversationId: group.conversation_id, chat });
      } else {
        body.className = '';
        loadMembers(body);
      }
      root.querySelectorAll('[data-gtab]').forEach(b => {
        if (b.getAttribute('data-gtab') === tab) b.classList.add('is-active');
        else b.classList.remove('is-active');
      });
    }

    function renderAll() {
      if (destroyed) return;
      destroyChildView();
      if (!group) {
        root.innerHTML = '<div class="page-head"><a class="btn btn-ghost btn-sm" href="#/groups" style="align-self:flex-start">← Все группы</a></div>' +
          '<div class="empty"><div class="empty-emoji">🔍</div><div class="empty-title">Группа не найдена</div><p class="small">Возможно, вы вышли из группы или ссылка устарела.</p><a class="btn btn-primary" href="#/groups">К группам</a></div>';
        return;
      }
      root.innerHTML =
        '<div class="page-head">' +
          '<a class="btn btn-ghost btn-sm" href="#/groups" style="align-self:flex-start">← Все группы</a>' +
          '<div class="row" style="gap:8px"><h1 class="wrap-anywhere">👥 ' + app.esc(group.name) + '</h1>' +
            '<span class="chip chip-accent">' + (group.role === 'owner' ? 'Владелец' : 'Участник') + '</span></div>' +
          (group.description ? '<p class="page-sub wrap-anywhere">' + app.esc(group.description) + '</p>' : '') +
        '</div>' +
        '<section class="card stack group-info">' +
          '<div class="row-between" style="align-items:flex-start">' +
            '<div><div class="small muted">Код-приглашение</div><div class="invite-code" id="grp-code-view">' + app.esc(group.invite_code || '') + '</div></div>' +
            '<div class="row">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="grp-copy">📋 Скопировать код</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="grp-leave" style="color:var(--danger)">Выйти из группы</button>' +
            '</div>' +
          '</div>' +
          '<div class="small muted">Участников: ' + (group.members || 0) + '. Друзья вступают по этому коду в разделе «Группы».</div>' +
        '</section>' +
        '<div class="segmented group-tabs" role="group" aria-label="Разделы группы">' +
          '<button type="button" data-gtab="feed">📰 Лента</button>' +
          '<button type="button" data-gtab="chat">💬 Чат</button>' +
          '<button type="button" data-gtab="members">👥 Участники</button>' +
        '</div>' +
        '<div id="grp-body"></div>';
      renderBody();
    }

    function useGroup(g) {
      group = g || null;
      renderAll();
    }

    function onClick(e) {
      const t = e.target.closest('[data-gtab]');
      if (t) { tab = t.getAttribute('data-gtab'); renderBody(); return; }
      if (e.target.closest('#grp-copy')) { copyCode(); return; }
      if (e.target.closest('#grp-leave')) { leave(); return; }
    }

    root.addEventListener('click', onClick);
    root.innerHTML = '<div class="page-head"><a class="btn btn-ghost btn-sm" href="#/groups" style="align-self:flex-start">← Все группы</a></div><div class="card"><p class="muted small">Загружаем группу…</p></div>';

    const cached = (social.getGroups() || []).find(g => g.id === id);
    if (cached) useGroup(cached);
    else {
      social.call('ling_groups', {}).then(res => {
        if (destroyed) return;
        const list = Array.isArray(res.groups) ? res.groups : [];
        social.cacheGroups(list);
        useGroup(list.find(g => g.id === id));
      }).catch(err => {
        if (destroyed) return;
        app.toast(social.errText(err.code || 'http'));
        useGroup(null);
      });
    }

    return () => {
      destroyed = true;
      destroyChildView();
      root.removeEventListener('click', onClick);
    };
  }
};
