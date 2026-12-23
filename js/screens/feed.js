// Лента: записи учеников (диктант, набор, тест, идея, результат), лайки, комментарии, «Сохранить себе».
const feedBoard = (() => {
  const KINDS = [
    { id: 'idea', icon: '💡', label: 'Идея' },
    { id: 'dictation', icon: '🎧', label: 'Диктант' },
    { id: 'set', icon: '🗂️', label: 'Набор' },
    { id: 'test', icon: '🧩', label: 'Тест' },
    { id: 'result', icon: '📊', label: 'Результат' }
  ];
  function kindMeta(k) { return KINDS.find(x => x.id === k) || { id: k, icon: '📝', label: 'Запись' }; }
  function esc(v) { return app.esc(v); }

  function mount(host, opts) {
    const o = opts || {};
    const groupId = o.groupId || '';
    const PAGE = 30;
    let posts = [];
    let before = null;
    let hasMore = false;
    let loading = false;
    let loaded = false;
    let publishing = false;
    let groups = [];
    let composer = { kind: 'idea', matKey: '', title: '', body: '', groupId: '', autoTitle: true };
    const openComments = new Set();
    const comments = {};
    const drafts = {};
    const adding = new Set();
    let destroyed = false;

    function matOptions() { return composer.kind === 'idea' ? [] : social.materialOptions(composer.kind); }
    function pickedMat() {
      const list = matOptions();
      if (!list.length) { composer.matKey = ''; return null; }
      let m = list.find(x => x.value === composer.matKey);
      if (!m) { m = list[0]; composer.matKey = m.value; }
      return m;
    }

    function postHtml(p) {
      const km = kindMeta(p.kind);
      const a = p.author || {};
      const name = a.display_name || a.login || 'Ученик';
      const showTitle = p.title && (p.kind === 'idea' || p.kind === 'result');
      const material = (p.kind === 'idea') ? '' : social.attachHtml(p.kind, p.title || km.label, p.data || {});
      return '<article class="card stack feed-post" data-post="' + esc(p.id) + '">' +
        '<div class="row-between" style="align-items:flex-start">' +
          '<div class="row" style="gap:10px;flex-wrap:nowrap;min-width:0;flex:1 1 auto">' +
            '<span class="avatar" aria-hidden="true">' + esc(String(name).slice(0, 1).toUpperCase()) + '</span>' +
            '<div class="grow">' +
              '<div class="bold wrap-anywhere">' + esc(name) + '</div>' +
              '<div class="muted small wrap-anywhere">@' + esc(a.login || '') + ' · ' + esc(social.when(p.created_at)) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="row" style="gap:6px;flex-wrap:nowrap">' +
            '<span class="chip chip-accent">' + km.icon + ' ' + esc(km.label) + '</span>' +
            (p.mine ? '<button type="button" class="icon-btn" data-post-del="' + esc(p.id) + '" aria-label="Удалить запись" title="Удалить запись">🗑</button>' : '') +
          '</div>' +
        '</div>' +
        (p.group ? '<div class="small muted wrap-anywhere">👥 Группа: ' + esc(p.group.name) + '</div>' : '') +
        (showTitle ? '<h3 class="wrap-anywhere feed-title">' + esc(p.title) + '</h3>' : '') +
        (p.body ? '<p class="wrap-anywhere feed-text">' + esc(p.body).replace(/\n/g, '<br>') + '</p>' : '') +
        material +
        '<div class="row feed-actions">' +
          '<button type="button" class="btn btn-sm ' + (p.liked ? 'btn-primary' : 'btn-secondary') + '" data-post-like="' + esc(p.id) + '" aria-pressed="' + (p.liked ? 'true' : 'false') + '">' + (p.liked ? '❤️' : '🤍') + ' ' + (p.likes || 0) + '</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-post-comments="' + esc(p.id) + '" aria-expanded="' + (openComments.has(p.id) ? 'true' : 'false') + '">💬 ' + (p.comments || 0) + '</button>' +
        '</div>' +
        commentsHtml(p) +
      '</article>';
    }

    function commentsHtml(p) {
      if (!openComments.has(p.id)) return '';
      const list = comments[p.id];
      const rows = !list
        ? '<p class="muted small">Загружаем комментарии…</p>'
        : (list.length
          ? list.map(c => {
              const ca = c.author || {};
              return '<div class="comment-row">' +
                '<div class="small"><span class="bold wrap-anywhere">' + esc(ca.display_name || ca.login || 'Ученик') + '</span> <span class="muted">· ' + esc(social.when(c.created_at)) + '</span></div>' +
                '<div class="small wrap-anywhere">' + esc(c.body).replace(/\n/g, '<br>') + '</div>' +
              '</div>';
            }).join('')
          : '<p class="muted small">Комментариев пока нет. Будьте первым.</p>');
      return '<div class="post-comments">' + rows +
        '<form class="comment-form" data-comment-form="' + esc(p.id) + '" autocomplete="off">' +
          '<label class="sr-only" for="cm-' + esc(p.id) + '">Комментарий</label>' +
          '<input class="input" id="cm-' + esc(p.id) + '" data-comment-input="' + esc(p.id) + '" maxlength="1000" placeholder="Написать комментарий…" value="' + esc(drafts[p.id] || '') + '">' +
          '<button type="submit" class="btn btn-primary btn-sm"' + (adding.has(p.id) ? ' disabled' : '') + '>Отправить</button>' +
        '</form>' +
      '</div>';
    }

    function composerHtml() {
      const mo = matOptions();
      const m = pickedMat();
      const gSel = groupId ? '' :
        '<div class="field"><label for="fp-group">Куда публиковать</label>' +
        '<select class="select" id="fp-group"><option value="">🌍 Общая лента</option>' +
        groups.map(g => '<option value="' + esc(g.id) + '"' + (composer.groupId === g.id ? ' selected' : '') + '>👥 ' + esc(g.name) + '</option>').join('') +
        '</select></div>';
      return '<section class="card stack feed-composer">' +
        '<h2>Новая запись</h2>' +
        '<div class="field"><label for="fp-kind">Тип записи</label>' +
          '<select class="select" id="fp-kind">' + KINDS.map(k => '<option value="' + k.id + '"' + (composer.kind === k.id ? ' selected' : '') + '>' + k.icon + ' ' + k.label + '</option>').join('') + '</select></div>' +
        (composer.kind === 'idea' ? '' :
          '<div class="field"><label for="fp-mat">Материал</label>' +
          '<select class="select" id="fp-mat">' + (mo.length
            ? mo.map(x => '<option value="' + esc(x.value) + '"' + (m && m.value === x.value ? ' selected' : '') + '>' + esc(x.label) + '</option>').join('')
            : '<option value="">— пока нет подходящих материалов —</option>') + '</select>' +
          (mo.length ? '' : '<span class="hint">Создайте тест, набор или пройдите тренировку, чтобы поделиться ими.</span>') +
          '</div>') +
        gSel +
        '<div class="field"><label for="fp-title">Заголовок</label>' +
          '<input class="input" id="fp-title" maxlength="120" autocomplete="off" placeholder="Коротко о записи" value="' + esc(composer.title) + '"></div>' +
        '<div class="field"><label for="fp-body">Текст</label>' +
          '<textarea class="textarea feed-textarea" id="fp-body" maxlength="3000" placeholder="Пара слов для друзей">' + esc(composer.body) + '</textarea></div>' +
        '<p class="error-text" id="fp-err" hidden></p>' +
        '<div class="row"><button type="button" class="btn btn-primary" id="fp-pub"' + (publishing ? ' disabled' : '') + '>' + (publishing ? 'Публикуем…' : 'Опубликовать') + '</button>' +
          '<span class="hint">' + (groupId ? 'Запись увидят только участники группы.' : 'Запись увидят все вошедшие, запись группы — только её участники.') + '</span></div>' +
      '</section>';
    }

    function render() {
      if (destroyed) return;
      const listHtml = posts.length
        ? posts.map(postHtml).join('')
        : (loaded
          ? '<div class="empty"><div class="empty-emoji">📰</div><div class="empty-title">Записей пока нет</div><p class="small">Будьте первым: поделитесь набором, тестом или идеей.</p></div>'
          : '<div class="card"><p class="muted small">Загружаем ленту…</p></div>');
      host.innerHTML = composerHtml() +
        '<div class="stack feed-list" aria-label="Записи">' +
          listHtml +
          (hasMore ? '<button type="button" class="btn btn-secondary" id="feed-more"' + (loading ? ' disabled' : '') + '>' + (loading ? 'Загружаем…' : 'Показать ещё') + '</button>' : '') +
        '</div>';
    }

    function load(reset) {
      if (loading) return Promise.resolve();
      loading = true;
      if (reset) { posts = []; before = null; hasMore = false; openComments.clear(); }
      render();
      return social.call('ling_feed', { p_limit: PAGE, p_before: before }).then(res => {
        if (destroyed) return;
        const list = Array.isArray(res.posts) ? res.posts : [];
        const filtered = groupId ? list.filter(p => p.group && p.group.id === groupId) : list;
        const ids = new Set(posts.map(p => p.id));
        filtered.forEach(p => { if (!ids.has(p.id)) posts.push(p); });
        if (list.length) before = list[list.length - 1].created_at;
        hasMore = list.length >= PAGE;
        loaded = true; loading = false;
        render();
      }).catch(err => {
        if (destroyed) return;
        loading = false; loaded = true;
        render();
        app.toast(social.errText(err.code || 'http'));
      });
    }

    function publish() {
      if (publishing) return;
      const errEl = host.querySelector('#fp-err');
      const showErr = msg => { if (errEl) { errEl.textContent = msg; errEl.hidden = false; } };
      if (errEl) errEl.hidden = true;
      const kind = composer.kind;
      const body = String(composer.body || '').trim();
      let title = String(composer.title || '').trim();
      let data = {};
      if (kind !== 'idea') {
        const m = pickedMat();
        if (!m) { showErr(kind === 'result' ? 'Нет результата для публикации: сначала пройдите тренировку или тест.' : 'Выберите материал для записи.'); return; }
        data = m.data;
        if (!title) title = m.title;
      }
      if (!title && kind !== 'result') { showErr('Укажите заголовок.'); return; }
      if (!title && !body) { showErr('Добавьте заголовок или текст.'); return; }
      publishing = true;
      render();
      social.call('ling_post_create', { p_kind: kind, p_title: title, p_body: body, p_data: data, p_group_id: groupId || composer.groupId || null }).then(() => {
        if (destroyed) return;
        publishing = false;
        composer.title = ''; composer.body = ''; composer.autoTitle = true;
        app.toast('Запись опубликована');
        load(true);
      }).catch(err => {
        if (destroyed) return;
        publishing = false;
        render();
        app.toast(social.errText(err.code || 'http'));
      });
    }

    function toggleLike(id) {
      const p = posts.find(x => x.id === id);
      if (!p) return;
      social.call('ling_post_like', { p_post_id: id, p_like: !p.liked }).then(res => {
        if (destroyed) return;
        p.liked = !!res.liked;
        p.likes = Number(res.likes) || 0;
        render();
      }).catch(err => app.toast(social.errText(err.code || 'http')));
    }

    function toggleComments(id) {
      if (openComments.has(id)) { openComments.delete(id); render(); return; }
      openComments.add(id);
      render();
      social.call('ling_post_comments', { p_post_id: id }).then(res => {
        if (destroyed) return;
        comments[id] = Array.isArray(res.comments) ? res.comments : [];
        render();
      }).catch(err => {
        if (destroyed) return;
        comments[id] = [];
        render();
        app.toast(social.errText(err.code || 'http'));
      });
    }

    function addComment(id) {
      if (adding.has(id)) return;
      const text = String(drafts[id] || '').trim();
      if (!text) { app.toast('Напишите комментарий'); return; }
      adding.add(id);
      render();
      social.call('ling_comment_add', { p_post_id: id, p_body: text }).then(() => {
        delete drafts[id];
        return social.call('ling_post_comments', { p_post_id: id });
      }).then(res => {
        if (destroyed) return;
        adding.delete(id);
        comments[id] = Array.isArray(res.comments) ? res.comments : [];
        const p = posts.find(x => x.id === id);
        if (p) p.comments = comments[id].length;
        render();
      }).catch(err => {
        if (destroyed) return;
        adding.delete(id);
        render();
        app.toast(social.errText(err.code || 'http'));
      });
    }

    function delPost(id) {
      app.confirm({ title: 'Удалить запись?', text: 'Запись, её лайки и комментарии будут удалены.', okText: 'Удалить', danger: true }).then(ok => {
        if (!ok) return;
        social.call('ling_post_delete', { p_post_id: id }).then(() => {
          if (destroyed) return;
          posts = posts.filter(x => x.id !== id);
          delete comments[id]; delete drafts[id]; openComments.delete(id);
          app.toast('Запись удалена');
          render();
        }).catch(err => app.toast(social.errText(err.code || 'http')));
      });
    }

    function onClick(e) {
      const likeBtn = e.target.closest('[data-post-like]');
      if (likeBtn) { toggleLike(likeBtn.getAttribute('data-post-like')); return; }
      const cmBtn = e.target.closest('[data-post-comments]');
      if (cmBtn) { toggleComments(cmBtn.getAttribute('data-post-comments')); return; }
      const delBtn = e.target.closest('[data-post-del]');
      if (delBtn) { delPost(delBtn.getAttribute('data-post-del')); return; }
      if (e.target.closest('#fp-pub')) { publish(); return; }
      if (e.target.closest('#feed-more')) { load(false); return; }
    }
    function onChange(e) {
      const id = e.target && e.target.id;
      if (id === 'fp-kind') {
        composer.kind = e.target.value;
        composer.matKey = '';
        const m = pickedMat();
        if (composer.autoTitle) composer.title = m ? m.title : '';
        render();
        return;
      }
      if (id === 'fp-mat') {
        composer.matKey = e.target.value;
        const m = pickedMat();
        if (composer.autoTitle && m) composer.title = m.title;
        render();
        return;
      }
      if (id === 'fp-group') { composer.groupId = e.target.value; }
    }
    function onInput(e) {
      const t = e.target;
      if (!t) return;
      if (t.id === 'fp-title') { composer.title = t.value; composer.autoTitle = t.value.trim() === ''; return; }
      if (t.id === 'fp-body') { composer.body = t.value; return; }
      const ci = t.getAttribute && t.getAttribute('data-comment-input');
      if (ci) drafts[ci] = t.value;
    }
    function onSubmit(e) {
      const f = e.target.closest && e.target.closest('form[data-comment-form]');
      if (!f) return;
      e.preventDefault();
      addComment(f.getAttribute('data-comment-form'));
    }

    host.addEventListener('click', onClick);
    host.addEventListener('change', onChange);
    host.addEventListener('input', onInput);
    host.addEventListener('submit', onSubmit);

    // Список групп для выбора при публикации в общую ленту
    if (!groupId) {
      social.call('ling_groups', {}).then(res => {
        if (destroyed) return;
        groups = Array.isArray(res.groups) ? res.groups : [];
        social.cacheGroups(groups);
        if (loaded) render();
      }).catch(() => { /* без групп */ });
    }
    load(true);

    return () => {
      destroyed = true;
      host.removeEventListener('click', onClick);
      host.removeEventListener('change', onChange);
      host.removeEventListener('input', onInput);
      host.removeEventListener('submit', onSubmit);
    };
  }

  return { mount, kindMeta };
})();

const screenFeed = {
  render(root) {
    root.innerHTML =
      '<div class="page-head"><h1>Лента</h1><p class="page-sub">Записи учеников: диктанты, наборы, тесты, идеи и результаты. Ставьте лайки, комментируйте и сохраняйте материалы себе.</p></div>' +
      (social.isGuest()
        ? social.gateHtml('Лента доступна после входа в аккаунт. Войдите, чтобы читать записи и публиковать свои.')
        : '<div class="feed-wrap" id="feed-host"></div>');
    const host = root.querySelector('#feed-host');
    if (!host) return;
    const destroy = feedBoard.mount(host, {});
    return () => { if (destroy) destroy(); };
  }
};
