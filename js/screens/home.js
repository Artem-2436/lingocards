// Главная: «Продолжить», мои наборы, встроенный набор, быстрые действия.
const screenHome = {
  render(root) {
    function userCard(s) {
      const info = app.setInfo(s.id);
      const pct = info.total ? Math.round(info.learned / info.total * 100) : 0;
      return '<article class="set-card">' +
        '<div class="set-card-head">' +
          '<a class="set-card-link" href="#/set/' + encodeURIComponent(s.id) + '">' +
            '<span class="set-card-title">' + app.esc(s.title) + '</span>' +
            (s.description ? '<span class="set-card-desc">' + app.esc(s.description) + '</span>' : '') +
          '</a>' +
          '<details class="menu">' +
            '<summary aria-label="Меню набора ' + app.esc(s.title) + '">⋯</summary>' +
            '<div class="menu-list">' +
              '<a class="menu-item" href="#/set/' + encodeURIComponent(s.id) + '">📂 Открыть</a>' +
              '<button type="button" class="menu-item" data-menu="edit" data-id="' + app.esc(s.id) + '">✏️ Редактировать</button>' +
              '<button type="button" class="menu-item" data-menu="duplicate" data-id="' + app.esc(s.id) + '">📋 Дублировать</button>' +
              '<button type="button" class="menu-item" data-menu="export" data-id="' + app.esc(s.id) + '">⬇️ Экспорт</button>' +
              '<button type="button" class="menu-item danger" data-menu="delete" data-id="' + app.esc(s.id) + '">🗑️ Удалить</button>' +
            '</div>' +
          '</details>' +
        '</div>' +
        '<div class="set-card-meta"><span>' + app.wordsLabel(info.total) + '</span><span>' + info.learned + ' из ' + info.total + ' выучено</span></div>' +
        '<div class="set-card-foot">' +
          '<div class="progress" aria-hidden="true"><div class="progress-bar success" style="width:' + pct + '%"></div></div>' +
          '<span class="btn btn-primary btn-sm" aria-hidden="true">Учить</span>' +
        '</div>' +
      '</article>';
    }

    function builtinCard(s) {
      const info = app.setInfo(s.id);
      const pct = info.total ? Math.round(info.learned / info.total * 100) : 0;
      return '<article class="set-card is-builtin">' +
        '<div class="set-card-head">' +
          '<a class="set-card-link" href="#/set/' + encodeURIComponent(s.id) + '">' +
            '<span class="set-card-title">' + app.esc(s.title) + '</span>' +
            '<span class="set-card-desc">' + app.esc(s.description) + '</span>' +
          '</a>' +
          '<span class="chip chip-accent">Встроенный</span>' +
        '</div>' +
        '<div class="set-card-meta"><span>' + app.wordsLabel(info.total) + '</span><span>' + (s.groups ? s.groups.length + ' групп' : '') + '</span><span>' + info.learned + ' из ' + info.total + ' выучено</span></div>' +
        '<div class="set-card-foot">' +
          '<div class="progress" aria-hidden="true"><div class="progress-bar success" style="width:' + pct + '%"></div></div>' +
          '<span class="btn btn-primary btn-sm" aria-hidden="true">Открыть</span>' +
        '</div>' +
      '</article>';
    }

    let continueHtml = '';
    const cur = state.current;
    if (cur && app.getSet(cur.setId) && Array.isArray(cur.terms) && cur.terms.length) {
      const curSet = app.getSet(cur.setId);
      const pos = Math.min(cur.terms.length, (cur.index || 0) + 1);
      const pct = Math.round((cur.answers ? cur.answers.length : 0) / cur.terms.length * 100);
      continueHtml =
        '<section class="card stack" aria-label="Продолжить тренировку" style="margin-bottom:18px">' +
          '<div class="row-between">' +
            '<div class="grow">' +
              '<div class="bold">Продолжить: ' + app.esc(app.modeName(cur.mode)) + '</div>' +
              '<div class="muted small wrap-anywhere">' + app.esc(curSet.title) + ' · ' + pos + ' / ' + cur.terms.length + '</div>' +
            '</div>' +
            '<div class="row">' +
              '<button type="button" class="btn btn-primary" id="btn-continue">Продолжить</button>' +
              '<button type="button" class="icon-btn" id="btn-discard" aria-label="Убрать незавершённую сессию" title="Убрать">✕</button>' +
            '</div>' +
          '</div>' +
          '<div class="progress" aria-hidden="true"><div class="progress-bar" style="width:' + pct + '%"></div></div>' +
        '</section>';
    }

    // «Пора повторить»: слова, у которых подошёл срок по интервалам SRS
    const nowTs = Date.now();
    const dueBySet = new Map();
    Object.keys(state.progress || {}).forEach(k => {
      const i = k.indexOf('::');
      if (i < 1) return;
      const r = state.progress[k];
      if (!r || !r.lastSeenAt || r.learned) return;
      if ((r.dueAt || 0) > nowTs) return;
      const setId = k.slice(0, i), term = k.slice(i + 2);
      const set = app.getSet(setId);
      if (!set || !(set.words || []).some(w => w.term === term)) return;
      if (!dueBySet.has(setId)) dueBySet.set(setId, { setId, title: set.title, terms: [] });
      dueBySet.get(setId).terms.push(term);
    });
    const dueSets = Array.from(dueBySet.values()).sort((a, b) => b.terms.length - a.terms.length);
    const dueTotal = dueSets.reduce((n, s) => n + s.terms.length, 0);
    let dueHtml = '';
    if (dueTotal) {
      const top = dueSets[0];
      const preview = top.terms.slice(0, 6).map(t => '<span class="chip">' + app.esc(t) + '</span>').join('');
      dueHtml = '<section class="card stack due-card" aria-label="Пора повторить" style="margin-bottom:18px">' +
        '<div class="row-between" style="align-items:flex-start">' +
          '<div class="grow">' +
            '<div class="row" style="gap:8px"><span class="due-emoji" aria-hidden="true">⏰</span><h2 style="margin:0">Пора повторить</h2><span class="chip chip-progress">' + app.wordsLabel(dueTotal) + '</span></div>' +
            '<div class="muted small wrap-anywhere" style="margin-top:4px">Подошёл срок повторения по интервалам SRS: «' + app.esc(top.title) + '»' +
              (dueSets.length > 1 ? ' и ещё наборов: ' + (dueSets.length - 1) : '') + '.</div>' +
          '</div>' +
          '<button type="button" class="btn btn-primary" id="btn-due">🔁 Повторить</button>' +
        '</div>' +
        '<div class="row due-chips">' + preview + (top.terms.length > 6 ? '<span class="chip">+' + (top.terms.length - 6) + '</span>' : '') + '</div>' +
      '</section>';
    }

    const userHtml = state.sets.length
      ? '<div class="grid-sets">' + state.sets.map(userCard).join('') + '</div>'
      : '<div class="empty">' +
          '<div class="empty-emoji" aria-hidden="true">📚</div>' +
          '<div class="empty-title">' + app.esc(i18n.t('msg.emptyHome')) + '</div>' +
          '<p class="small">Встроенный набор уже готов к тренировке. Свои слова можно вставить списком.</p>' +
        '</div>';

    const lang = app.langInfo();
    root.innerHTML =
      '<div class="page-head">' +
        '<h1>Учите ' + app.esc(lang.adj) + ' слова</h1>' +
        '<p class="page-sub">' + app.esc(lang.flag + ' ' + lang.name) + ' · карточки, выбор перевода, диктант, пары и повторение ошибок. Прогресс хранится в браузере.</p>' +
      '</div>' +
      continueHtml +
      dueHtml +
      '<div class="home-actions" style="margin-bottom:6px">' +
        '<button type="button" class="btn btn-primary" id="btn-create">+ Создать набор</button>' +
        '<button type="button" class="btn btn-secondary" id="btn-import">📋 Импортировать список</button>' +
        '<button type="button" class="btn btn-secondary" id="btn-timed">⏱️ Диктант на время</button>' +
      '</div>' +
      '<div class="section-head"><h2>Мои наборы</h2>' + (state.sets.length ? '<span class="muted small">' + app.wordsLabel(state.sets.reduce((n, s) => n + s.words.length, 0)) + '</span>' : '') + '</div>' +
      userHtml +
      '<div class="section-head"><h2>Набор языка: ' + app.esc(lang.name) + '</h2><a class="muted small" href="#/settings">Сменить язык</a></div>' +
      '<div class="grid-sets">' + app.langSets().map(builtinCard).join('') + '</div>';

    function closeMenus(except) {
      root.querySelectorAll('details.menu[open]').forEach(d => { if (d !== except) d.removeAttribute('open'); });
    }

    function onClick(e) {
      const menu = e.target.closest('details.menu');
      closeMenus(menu);
      if (e.target.closest('#btn-continue')) {
        const c = state.current;
        if (c) {
          const groupId = (c.scope || '').indexOf('group:') === 0 ? c.scope.slice(6) : '';
          router.navigate('/train/' + encodeURIComponent(c.setId) + '/' + encodeURIComponent(c.mode) + (groupId ? '?group=' + encodeURIComponent(groupId) : ''));
        }
        return;
      }
      if (e.target.closest('#btn-discard')) { app.discardCurrent(); return; }
      if (e.target.closest('#btn-due')) {
        const top = dueSets[0];
        if (top && top.terms.length) app.startSession(top.setId, 'review', { terms: top.terms.slice() });
        return;
      }
      if (e.target.closest('#btn-create')) {
        app.promptSet({ title: 'Новый набор', okText: 'Создать' }).then(res => {
          if (!res) return;
          const set = model.createSet(res);
          state.sets.push(set);
          storage.saveSets(state.sets);
          app.toast('Набор создан');
          router.navigate('/set/' + encodeURIComponent(set.id));
        });
        return;
      }
      if (e.target.closest('#btn-import')) { app.openImportModal({}); return; }
      if (e.target.closest('#btn-timed')) {
        const builtin = app.langSet();
        if (builtin) app.startSession(builtin.id, 'timed');
        return;
      }
      const mi = e.target.closest('[data-menu]');
      if (mi) {
        const action = mi.getAttribute('data-menu');
        const id = mi.getAttribute('data-id');
        const set = app.getSet(id);
        const det = mi.closest('details');
        if (det) det.removeAttribute('open');
        if (!set) return;
        if (action === 'edit') {
          router.navigate('/set/' + encodeURIComponent(id) + '?edit=1');
        } else if (action === 'duplicate') {
          const copy = model.cloneSet(set);
          state.sets.push(copy);
          storage.saveSets(state.sets);
          app.toast('Набор скопирован');
          app.refresh();
        } else if (action === 'export') {
          storage.exportJson({ schemaVersion: 1, exportedAt: new Date().toISOString(), kind: 'sets', sets: [set] }, 'lexi-sets-' + storage.todayStr() + '.json');
          app.toast('Файл сохранён');
        } else if (action === 'delete') {
          app.confirm({ title: 'Удалить набор?', text: i18n.t('msg.deleteSet'), okText: 'Удалить', danger: true }).then(ok => {
            if (!ok) return;
            app.deleteSet(id);
            app.toast('Набор удалён');
            app.refresh();
          });
        }
      }
    }

    root.addEventListener('click', onClick);

    return () => { root.removeEventListener('click', onClick); };
  }
};
