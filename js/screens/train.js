// Экран тренировки: верхняя панель и запуск выбранного режима.
const screenTrain = {
  render(root, route) {
    const setId = route.params.setId;
    const mode = route.params.mode;
    const groupId = route.query.group || '';
    const assignmentId = route.query.a || '';
    const set = app.getSet(setId);

    if (!set) {
      root.innerHTML = '<div class="empty"><div class="empty-emoji">🔍</div><div class="empty-title">Набор не найден</div>' +
        '<a class="btn btn-primary" href="#/">На главную</a></div>';
      return;
    }
    const modeApi = {
      flashcards: modeFlashcards,
      choice: modeChoice,
      dictation: modeDictation,
      listen: modeListen,
      mistakes: modeDictation,
      pairs: modePairs,
      timed: modeTimed,
      review: modeFlashcards
    }[mode];
    if (!modeApi) {
      root.innerHTML = '<div class="empty"><div class="empty-emoji">🧭</div><div class="empty-title">Неизвестный режим</div>' +
        '<a class="btn btn-primary" href="#/set/' + encodeURIComponent(setId) + '">К набору</a></div>';
      return;
    }
    if (!set.words.length) {
      root.innerHTML = '<div class="empty"><div class="empty-emoji">📭</div><div class="empty-title">' + app.esc(i18n.t('msg.emptySet')) + '</div>' +
        '<a class="btn btn-primary" href="#/set/' + encodeURIComponent(setId) + '">К набору</a></div>';
      return;
    }

    const session = app.ensureSession(setId, mode, { groupId, assignmentId });
    if (!session || !session.terms.length) {
      if (mode === 'mistakes') {
        // Ошибок нет — показываем сообщение и предлагаем тренировать весь набор
        root.innerHTML = '<div class="empty"><div class="empty-emoji" aria-hidden="true">🎉</div>' +
          '<div class="empty-title">' + app.esc(i18n.t('msg.noMistakes')) + '</div>' +
          '<p class="small">Слова с ошибками появятся здесь после неверных ответов.</p>' +
          '<button type="button" class="btn btn-primary" id="train-all">Тренировать весь набор</button></div>';
        const allBtn = root.querySelector('#train-all');
        allBtn.addEventListener('click', () => app.startSession(setId, 'flashcards', { groupId, assignmentId }));
        return () => { state.session = null; };
      }
      root.innerHTML = '<div class="empty"><div class="empty-emoji">📭</div><div class="empty-title">' + app.esc(i18n.t('msg.emptySet')) + '</div></div>';
      return () => { state.session = null; };
    }

    // Сопоставляем термины сессии со словами набора (на случай, если слово удалили)
    const map = new Map(set.words.map(w => [w.term, w]));
    const words = session.terms.map(t => map.get(t)).filter(Boolean);
    if (words.length !== session.terms.length) {
      session.terms = words.map(w => w.term);
      session.total = session.terms.length;
      if (session.index >= words.length) session.index = Math.max(0, words.length - 1);
    }
    if (!words.length) {
      root.innerHTML = '<div class="empty"><div class="empty-emoji">📭</div><div class="empty-title">' + app.esc(i18n.t('msg.emptySet')) + '</div></div>';
      return () => { state.session = null; };
    }

    const group = (groupId && set.groups) ? set.groups.find(g => g.id === groupId) : null;
    const title = app.modeName(mode) + (group ? ' · ' + group.title : '') + (assignmentId ? ' · задание класса' : '');

    root.innerHTML =
      '<section class="train" aria-label="Тренировка">' +
        '<div class="train-top">' +
          '<button type="button" class="btn btn-ghost btn-sm train-exit" id="train-exit">← Выйти</button>' +
          '<div class="train-mode wrap-anywhere">' + app.esc(title) + '</div>' +
          '<div class="train-count" id="train-count" aria-label="Номер слова">1 / ' + words.length + '</div>' +
          '<div class="train-bar progress" aria-hidden="true"><div class="progress-bar" id="train-progress" style="width:0%"></div></div>' +
        '</div>' +
        '<div id="mode-root"></div>' +
      '</section>';

    const exitBtn = root.querySelector('#train-exit');
    exitBtn.addEventListener('click', () => app.exitSession());

    const modeRoot = root.querySelector('#mode-root');
    const ctx = {
      root: modeRoot,
      session,
      set,
      setId: set.id,
      words,
      counter(cur, total) {
        const el = root.querySelector('#train-count');
        if (el) el.textContent = cur + ' / ' + total;
      },
      progress(frac) {
        const el = root.querySelector('#train-progress');
        if (el) el.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%';
      },
      record(term, given, correct, opts) {
        app.recordAnswer(setId, term, given, correct, opts);
      },
      speak(text) { return app.speak(text); },
      save() { storage.saveCurrent(session); state.current = session; },
      finish(opts) { app.finishSession(opts); },
      exit() { app.exitSession(); }
    };

    const api = modeApi.mount(ctx);

    return () => {
      speech.cancel();
      if (api && typeof api.destroy === 'function') api.destroy();
    };
  }
};
