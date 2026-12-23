// Сообщения: список бесед, поиск пользователей, личный и групповой чат, вложения «Сохранить себе».

// Общее представление переписки (используется в личном чате и в чате группы).
const chatView = (() => {
  function esc(v) { return app.esc(v); }

  function attachModal(cb) {
    const kinds = [
      { id: 'test', label: '🧩 Тест целиком' },
      { id: 'block', label: '🧱 Один блок теста' },
      { id: 'set', label: '🗂️ Набор слов' },
      { id: 'dictation', label: '🎧 Диктант' },
      { id: 'result', label: '📊 Результат' }
    ];
    let kind = 'test';
    let list = social.materialOptions(kind);
    const m = app.openModal(
      '<div class="modal-head"><h2 id="modal-title">Приложить материал</h2><button type="button" class="icon-btn" data-close aria-label="Закрыть">✕</button></div>' +
      '<div class="modal-body">' +
        '<div class="field"><label for="at-kind">Что приложить</label><select class="select" id="at-kind">' +
          kinds.map(k => '<option value="' + k.id + '">' + k.label + '</option>').join('') + '</select></div>' +
        '<div class="field"><label for="at-item">Материал</label><select class="select" id="at-item"></select></div>' +
        '<p class="hint">Получатель увидит карточку с кнопкой «Сохранить себе»: материал попадёт в его библиотеку.</p>' +
      '</div>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-secondary" data-close>Отмена</button>' +
        '<button type="button" class="btn btn-primary" id="at-ok">Приложить</button>' +
      '</div>', { wide: true }
    );
    const kindSel = m.modal.querySelector('#at-kind');
    const itemSel = m.modal.querySelector('#at-item');
    const okBtn = m.modal.querySelector('#at-ok');
    function fill() {
      list = social.materialOptions(kind);
      itemSel.innerHTML = list.length
        ? list.map((x, i) => '<option value="' + i + '">' + esc(x.label) + '</option>').join('')
        : '<option value="">— пока ничего нет —</option>';
      okBtn.disabled = !list.length;
    }
    kindSel.addEventListener('change', () => { kind = kindSel.value; fill(); });
    m.modal.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => m.close()));
    okBtn.addEventListener('click', () => {
      const it = list[Number(itemSel.value)];
      if (!it) return;
      m.close();
      cb({ kind: it.kind, title: it.title, data: it.data });
    });
    fill();
  }

  function mount(host, opts) {
    const o = opts || {};
    const cid = o.conversationId;
    const meta = o.chat || {};
    let messages = [];
    let loaded = false;
    let loadError = '';
    let attachment = null;
    let sending = false;
    let draft = '';
    let destroyed = false;
    let lastKey = '';
    let pollTimer = null;

    function msgsHtml() {
      if (!loaded && !loadError) return '<p class="muted small">Загружаем сообщения…</p>';
      if (loadError) return '<div class="empty"><div class="empty-emoji">🔒</div><div class="empty-title">Чат недоступен</div><p class="small">' + esc(loadError) + '</p></div>';
      if (!messages.length) {
        return '<div class="empty"><div class="empty-emoji">💬</div><div class="empty-title">Сообщений пока нет</div><p class="small">Напишите первое сообщение или пришлите материал.</p></div>';
      }
      return messages.map(m => {
        const a = m.author || {};
        const att = m.attachment;
        return '<div class="bubble-row ' + (m.mine ? 'is-mine' : 'is-theirs') + '" data-msg="' + esc(m.id) + '">' +
          '<div class="bubble">' +
            (!m.mine && meta.kind === 'group' ? '<div class="bubble-author">' + esc(a.display_name || a.login || 'Ученик') + '</div>' : '') +
            (m.body ? '<div class="bubble-text wrap-anywhere">' + esc(m.body).replace(/\n/g, '<br>') + '</div>' : '') +
            (att ? social.attachHtml(att.kind, att.title, att.data) : '') +
            '<div class="bubble-time">' + esc(social.when(m.created_at)) + '</div>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    function attachChipHtml() {
      if (!attachment) return '';
      const km = social.kindMeta(attachment.kind);
      return '<div class="attach-chip">' +
        '<span class="grow wrap-anywhere">' + km.icon + ' ' + esc(km.label) + ': <b>' + esc(attachment.title) + '</b></span>' +
        '<button type="button" class="icon-btn icon-btn-sm" id="chat-attach-clear" aria-label="Убрать вложение" title="Убрать вложение">✕</button>' +
      '</div>';
    }

    function render() {
      if (destroyed) return;
      const box = host.querySelector('#chat-msgs');
      const keepScroll = box ? box.scrollTop : 0;
      const wasNearBottom = box ? (box.scrollHeight - box.scrollTop - box.clientHeight < 80) : true;
      host.innerHTML =
        '<section class="card chat-card">' +
          '<div class="chat-msgs" id="chat-msgs" aria-live="polite">' + msgsHtml() + '</div>' +
          attachChipHtml() +
          '<form class="chat-form" id="chat-form" autocomplete="off">' +
            '<label class="sr-only" for="chat-input">Сообщение</label>' +
            '<textarea class="textarea chat-input" id="chat-input" rows="1" maxlength="4000" placeholder="Написать сообщение…">' + esc(draft) + '</textarea>' +
            '<div class="row chat-btns">' +
              '<button type="button" class="btn btn-secondary btn-sm" id="chat-attach-btn">📎 Вложить</button>' +
              '<button type="submit" class="btn btn-primary btn-sm" id="chat-send"' + (sending ? ' disabled' : '') + '>' + (sending ? 'Отправляем…' : 'Отправить') + '</button>' +
            '</div>' +
          '</form>' +
        '</section>';
      const nb = host.querySelector('#chat-msgs');
      if (nb) {
        if (wasNearBottom) nb.scrollTop = nb.scrollHeight;
        else nb.scrollTop = keepScroll;
      }
    }

    function applyMessages(list) {
      const key = list.length + '|' + (list.length ? list[list.length - 1].id : '');
      const changed = key !== lastKey;
      lastKey = key;
      messages = list;
      loaded = true;
      loadError = '';
      if (changed) render();
    }

    function refresh() {
      if (destroyed || social.isGuest()) return Promise.resolve();
      return social.call('ling_chat_messages', { p_conversation_id: cid, p_limit: 50 }).then(res => {
        if (destroyed) return;
        applyMessages(Array.isArray(res.messages) ? res.messages : []);
        social.refreshUnread();
      }).catch(err => {
        if (destroyed) return;
        if (!loaded) {
          loaded = true;
          loadError = social.errText(err.code || 'http');
          render();
        }
      });
    }

    function send() {
      if (sending) return;
      const input = host.querySelector('#chat-input');
      const body = String(input ? input.value : draft).trim();
      if (!body && !attachment) { app.toast('Напишите сообщение или приложите материал'); return; }
      sending = true;
      draft = body;
      render();
      social.call('ling_chat_send', { p_conversation_id: cid, p_body: body, p_attachment: attachment || null }).then(res => {
        if (destroyed) return;
        sending = false;
        draft = '';
        attachment = null;
        if (res.message) {
          messages = messages.concat([res.message]);
          lastKey = messages.length + '|' + res.message.id;
        }
        loaded = true;
        render();
        const nb = host.querySelector('#chat-msgs');
        if (nb) nb.scrollTop = nb.scrollHeight;
        const inp = host.querySelector('#chat-input');
        if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) { /* ok */ } }
      }).catch(err => {
        if (destroyed) return;
        sending = false;
        render();
        app.toast(social.errText(err.code || 'http'));
      });
    }

    function onClick(e) {
      if (e.target.closest('#chat-attach-btn')) {
        attachModal(att => { attachment = att; render(); });
        return;
      }
      if (e.target.closest('#chat-attach-clear')) {
        attachment = null;
        render();
        return;
      }
    }
    function onInput(e) {
      if (e.target && e.target.id === 'chat-input') draft = e.target.value;
    }
    function onSubmit(e) {
      if (e.target && e.target.id === 'chat-form') {
        e.preventDefault();
        send();
      }
    }
    function onKey(e) {
      if (e.target && e.target.id === 'chat-input' && e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        // На телефоне Enter переносит строку, на клавиатуре с Ctrl/Cmd — отправляет
        if (window.matchMedia && window.matchMedia('(min-width: 768px)').matches) {
          e.preventDefault();
          send();
        }
      }
    }

    host.addEventListener('click', onClick);
    host.addEventListener('input', onInput);
    host.addEventListener('submit', onSubmit);
    host.addEventListener('keydown', onKey);
    render();
    refresh();
    pollTimer = setInterval(() => {
      if (destroyed || document.visibilityState === 'hidden') return;
      refresh();
    }, 12000);

    return () => {
      destroyed = true;
      if (pollTimer) clearInterval(pollTimer);
      host.removeEventListener('click', onClick);
      host.removeEventListener('input', onInput);
      host.removeEventListener('submit', onSubmit);
      host.removeEventListener('keydown', onKey);
    };
  }

  return { mount, attachModal };
})();

function chatDisplayTitle(c) {
  if (c.kind === 'group' && c.group) return '👥 ' + c.group.name;
  const p = c.peer || {};
  return p.display_name || p.login || 'Чат';
}
function chatDisplaySub(c) {
  if (c.kind === 'group' && c.group) return 'Групповой чат';
  const p = c.peer || {};
  return p.login ? '@' + p.login : '';
}
function chatPreview(c) {
  const l = c.last;
  if (!l) return 'Нет сообщений';
  const who = l.mine ? 'Вы: ' : (c.kind === 'group' && l.author ? (l.author.display_name || l.author.login) + ': ' : '');
  let text = l.body || '';
  if (!text && l.attachment_kind) text = '[' + social.kindMeta(l.attachment_kind).label + ']';
  return who + (text || 'Сообщение');
}

const screenMessages = {
  render(root) {
    root.innerHTML =
      '<div class="page-head"><h1>Сообщения</h1><p class="page-sub">Личные и групповые чаты. Делитесь тестами, наборами и диктантами — получатель сохранит их себе одним нажатием.</p></div>' +
      (social.isGuest()
        ? social.gateHtml('Сообщения доступны после входа в аккаунт.')
        : '<div class="stack msg-wrap">' +
            '<section class="card stack">' +
              '<h2>Найти пользователя</h2>' +
              '<div class="field"><label for="msg-search">Логин или имя</label>' +
              '<input class="input" id="msg-search" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Начните вводить имя или логин (от 2 символов)"></div>' +
              '<div id="msg-users" class="user-list"></div>' +
            '</section>' +
            '<div class="section-head" style="margin:4px 0 0"><h2>Беседы</h2><span class="muted small" id="msg-count"></span></div>' +
            '<div id="msg-chats" class="chat-list stack"></div>' +
          '</div>');
    const chatsEl = root.querySelector('#msg-chats');
    const usersEl = root.querySelector('#msg-users');
    const countEl = root.querySelector('#msg-count');
    const searchEl = root.querySelector('#msg-search');
    if (!chatsEl) return;

    let chats = [];
    let loaded = false;
    let destroyed = false;
    let searchTimer = null;
    let searchSeq = 0;
    let searchResults = null;
    let searchErr = '';
    let searching = false;

    function renderChats() {
      if (destroyed) return;
      if (countEl) countEl.textContent = loaded ? (chats.length + ' ' + app.plural(chats.length, 'беседа', 'беседы', 'бесед')) : '';
      if (!loaded) { chatsEl.innerHTML = '<div class="card"><p class="muted small">Загружаем беседы…</p></div>'; return; }
      if (!chats.length) {
        chatsEl.innerHTML = '<div class="empty"><div class="empty-emoji">💬</div><div class="empty-title">Бесед пока нет</div><p class="small">Найдите пользователя по логину выше и начните личный чат. Или вступите в группу — её чат появится здесь.</p></div>';
        return;
      }
      chatsEl.innerHTML = chats.map(c => {
        const av = c.kind === 'group' ? '👥' : app.esc(String(chatDisplayTitle(c)).slice(0, 1).toUpperCase());
        return '<a class="card chat-row" href="#/chat/' + encodeURIComponent(c.id) + '">' +
          '<span class="avatar" aria-hidden="true">' + av + '</span>' +
          '<span class="grow chat-row-main">' +
            '<span class="bold wrap-anywhere">' + app.esc(chatDisplayTitle(c)) + '</span>' +
            '<span class="muted small wrap-anywhere" style="display:block">' + app.esc(chatPreview(c)) + '</span>' +
          '</span>' +
          '<span class="chat-row-side">' +
            '<span class="muted small">' + app.esc(social.when(c.last_at)) + '</span>' +
            (c.unread ? '<span class="nav-badge is-static">' + (c.unread > 99 ? '99+' : c.unread) + '</span>' : '') +
          '</span>' +
        '</a>';
      }).join('');
    }

    function loadChats() {
      if (social.isGuest()) return Promise.resolve();
      return social.call('ling_chats', {}).then(res => {
        if (destroyed) return;
        chats = Array.isArray(res.chats) ? res.chats : [];
        loaded = true;
        social.setUnread(chats.reduce((n, c) => n + (Number(c.unread) || 0), 0));
        renderChats();
      }).catch(err => {
        if (destroyed) return;
        loaded = true;
        renderChats();
        app.toast(social.errText(err.code || 'http'));
      });
    }

    function renderUsers() {
      if (destroyed || !usersEl) return;
      if (searching) { usersEl.innerHTML = '<p class="muted small">Ищем…</p>'; return; }
      if (searchErr) { usersEl.innerHTML = '<p class="error-text">' + app.esc(searchErr) + '</p>'; return; }
      if (!searchResults) { usersEl.innerHTML = ''; return; }
      if (!searchResults.length) { usersEl.innerHTML = '<p class="muted small">Никого не нашли. Проверьте логин или имя.</p>'; return; }
      usersEl.innerHTML = searchResults.map(u => {
        const name = u.display_name || u.login;
        return '<div class="user-row">' +
          '<span class="avatar" aria-hidden="true">' + app.esc(String(name).slice(0, 1).toUpperCase()) + '</span>' +
          '<span class="grow"><span class="bold wrap-anywhere">' + app.esc(name) + '</span>' +
            '<span class="muted small" style="display:block">@' + app.esc(u.login) + '</span></span>' +
          '<button type="button" class="btn btn-primary btn-sm" data-chat-user="' + app.esc(u.login) + '">Написать</button>' +
        '</div>';
      }).join('');
    }

    function onSearch() {
      const q = String(searchEl.value || '').trim();
      if (searchTimer) clearTimeout(searchTimer);
      searchErr = '';
      if (q.length < 2) { searching = false; searchResults = null; renderUsers(); return; }
      searching = true;
      renderUsers();
      searchTimer = setTimeout(() => {
        const seq = ++searchSeq;
        social.call('ling_user_search', { p_query: q }).then(res => {
          if (destroyed || seq !== searchSeq) return;
          searching = false;
          searchResults = Array.isArray(res.users) ? res.users : [];
          renderUsers();
        }).catch(err => {
          if (destroyed || seq !== searchSeq) return;
          searching = false;
          searchErr = social.errText(err.code || 'http');
          renderUsers();
        });
      }, 350);
    }

    function onClick(e) {
      const btn = e.target.closest('[data-chat-user]');
      if (!btn) return;
      const login = btn.getAttribute('data-chat-user');
      btn.disabled = true;
      social.call('ling_chat_start', { p_login: login }).then(res => {
        router.navigate('/chat/' + encodeURIComponent(res.conversation_id));
      }).catch(err => {
        btn.disabled = false;
        app.toast(err.code === 'self' ? 'Это ваш собственный логин' : (err.code === 'not_found' ? 'Пользователь не найден' : social.errText(err.code || 'http')));
      });
    }

    searchEl.addEventListener('input', onSearch);
    usersEl.addEventListener('click', onClick);
    renderChats();
    loadChats();
    const pollTimer = setInterval(() => {
      if (destroyed || document.visibilityState === 'hidden') return;
      loadChats();
    }, 12000);
    return () => {
      destroyed = true;
      if (searchTimer) clearTimeout(searchTimer);
      clearInterval(pollTimer);
      searchEl.removeEventListener('input', onSearch);
      usersEl.removeEventListener('click', onClick);
    };
  }
};

const screenChat = {
  render(root, route) {
    const cid = route.params.id;
    root.innerHTML =
      '<div class="page-head"><a class="btn btn-ghost btn-sm" href="#/messages" style="align-self:flex-start">← Все чаты</a>' +
      '<h1 id="chat-title" class="wrap-anywhere">Чат</h1><p class="page-sub" id="chat-sub"></p></div>' +
      (social.isGuest() ? social.gateHtml('Сообщения доступны после входа в аккаунт.') : '<div class="chat-wrap" id="chat-host"></div>');
    const host = root.querySelector('#chat-host');
    if (!host) return;
    let destroyed = false;
    let chat = {};
    let destroyView = null;

    function start() {
      if (destroyed) return;
      const titleEl = root.querySelector('#chat-title');
      const subEl = root.querySelector('#chat-sub');
      if (chat.kind === 'group' && chat.group) {
        titleEl.innerHTML = '<a href="#/group/' + encodeURIComponent(chat.group.id) + '" style="color:inherit;text-decoration:none">👥 ' + app.esc(chat.group.name) + '</a>';
      } else {
        titleEl.textContent = chatDisplayTitle(chat);
      }
      if (subEl) subEl.textContent = chatDisplaySub(chat);
      if (destroyView) { destroyView(); destroyView = null; }
      destroyView = chatView.mount(host, { conversationId: cid, chat });
    }

    social.call('ling_chats', {}).then(res => {
      if (destroyed) return;
      const chats = Array.isArray(res.chats) ? res.chats : [];
      social.setUnread(chats.reduce((n, c) => n + (Number(c.unread) || 0), 0));
      chat = chats.find(c => c.id === cid) || {};
      start();
    }).catch(err => {
      if (destroyed) return;
      host.innerHTML = '<div class="empty"><div class="empty-emoji">🔒</div><div class="empty-title">Чат недоступен</div><p class="small">' + app.esc(social.errText(err.code || 'http')) + '</p><a class="btn btn-primary" href="#/messages">К сообщениям</a></div>';
    });

    return () => {
      destroyed = true;
      if (destroyView) destroyView();
    };
  }
};
