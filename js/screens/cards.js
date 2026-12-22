// Раздел «Карточки»: колоды, повторение по коробкам, избранное и сложные слова.
const screenCards = {
  render(root) {
    function groupCards(kind) {
      const list = extras.cardWords(kind);
      const bySet = new Map();
      list.forEach(item => {
        if (!bySet.has(item.setId)) bySet.set(item.setId, { setTitle: item.setTitle, words: [] });
        bySet.get(item.setId).words.push(item.word);
      });
      return Array.from(bySet.entries()).map(([setId, g]) => ({ setId, setTitle: g.setTitle, words: g.words }));
    }

    function listHtml(kind, emptyText) {
      const groups = groupCards(kind);
      if (!groups.length) return '<p class="muted small">' + app.esc(emptyText) + '</p>';
      return groups.map(g =>
        '<div class="stack" style="gap:6px">' +
          '<div class="row-between">' +
            '<span class="bold wrap-anywhere">' + app.esc(g.setTitle) + ' <span class="muted small">· ' + app.wordsLabel(g.words.length) + '</span></span>' +
            '<button type="button" class="btn btn-primary btn-sm" data-train-cards="' + app.esc(kind) + '" data-set="' + app.esc(g.setId) + '">Тренировать</button>' +
          '</div>' +
          g.words.map(w =>
            '<div class="weak-row">' +
              '<div class="grow"><div class="bold wrap-anywhere">' + app.esc(w.term) + '</div>' +
              '<div class="muted small wrap-anywhere">' + app.esc(w.translation) + '</div></div>' +
              '<button type="button" class="speak-btn speak-btn-sm" data-speak="' + app.esc(w.term) + '" aria-label="Произнести ' + app.esc(w.term) + '">🔊</button>' +
              '<button type="button" class="icon-btn" data-unmark="' + app.esc(kind) + '" data-set="' + app.esc(g.setId) + '" data-term="' + app.esc(w.term) + '" aria-label="Убрать из списка" title="Убрать">✕</button>' +
            '</div>'
          ).join('') +
        '</div>'
      ).join('');
    }

    function render() {
      const sets = app.allSets().filter(s => s.words.length);
      const decksHtml = sets.map(s => {
        const info = app.setInfo(s.id);
        let due = 0;
        const now = Date.now();
        s.words.forEach(w => {
          const r = app.getProgress(s.id, w.term);
          if (r.lastSeenAt && !r.learned && (r.dueAt || 0) <= now) due++;
        });
        const pct = info.total ? Math.round(info.learned / info.total * 100) : 0;
        return '<article class="set-card' + (s.isBuiltin ? ' is-builtin' : '') + '">' +
          '<div class="set-card-head">' +
            '<a class="set-card-link" href="#/set/' + encodeURIComponent(s.id) + '">' +
              '<span class="set-card-title wrap-anywhere">' + app.esc(s.title) + '</span>' +
              '<span class="set-card-desc">' + info.learned + ' из ' + info.total + ' выучено' + (due ? ' · пора повторить: ' + due : '') + '</span>' +
            '</a>' +
          '</div>' +
          '<div class="progress" aria-hidden="true"><div class="progress-bar success" style="width:' + pct + '%"></div></div>' +
          '<div class="row">' +
            '<button type="button" class="btn btn-primary btn-sm grow" data-learn="' + app.esc(s.id) + '">🃏 Учить</button>' +
            '<button type="button" class="btn btn-secondary btn-sm grow" data-review="' + app.esc(s.id) + '">🔁 По коробкам</button>' +
          '</div>' +
        '</article>';
      }).join('');

      root.innerHTML =
        '<div class="page-head">' +
          '<h1>Карточки</h1>' +
          '<p class="page-sub">Колоды по наборам: переворот, «Знаю / Не знаю», повторение по коробкам Лейтнера, избранное и сложные слова.</p>' +
        '</div>' +
        '<div class="stack" style="max-width:760px">' +
          '<section class="card stack">' +
            '<div class="row-between"><h2>Колоды</h2><span class="muted small">Коробки: новые → выученные</span></div>' +
            '<div class="grid-sets">' + (decksHtml || '<p class="muted small">Нет наборов со словами.</p>') + '</div>' +
          '</section>' +
          '<section class="card stack">' +
            '<h2>⭐ Избранное</h2>' +
            '<p class="muted small">Нажмите ☆ на карточке, чтобы добавить слово сюда.</p>' +
            listHtml('favorite', 'В избранном пока пусто.') +
          '</section>' +
          '<section class="card stack">' +
            '<h2>🔥 Сложные слова</h2>' +
            '<p class="muted small">Слова, где вы нажимали «Не знаю» или ошибались в тренировках.</p>' +
            listHtml('difficult', 'Сложных слов пока нет.') +
          '</section>' +
        '</div>';
    }

    function onClick(e) {
      const sp = e.target.closest('[data-speak]');
      if (sp) { app.speak(sp.getAttribute('data-speak')); return; }
      const learn = e.target.closest('[data-learn]');
      if (learn) { app.startSession(learn.getAttribute('data-learn'), 'flashcards'); return; }
      const rev = e.target.closest('[data-review]');
      if (rev) { app.startSession(rev.getAttribute('data-review'), 'review'); return; }
      const tr = e.target.closest('[data-train-cards]');
      if (tr) {
        const kind = tr.getAttribute('data-train-cards');
        const setId = tr.getAttribute('data-set');
        const set = app.getSet(setId);
        if (!set) return;
        const list = extras.cardWords(kind).filter(x => x.setId === setId).map(x => x.word.term);
        if (!list.length) { app.toast('Список пуст'); return; }
        app.startSession(setId, 'flashcards', { terms: list, scope: 'custom' });
        return;
      }
      const un = e.target.closest('[data-unmark]');
      if (un) {
        extras.setCard(un.getAttribute('data-set'), un.getAttribute('data-term'), un.getAttribute('data-unmark'), false);
        render();
      }
    }

    root.addEventListener('click', onClick);
    render();
    return () => root.removeEventListener('click', onClick);
  }
};
