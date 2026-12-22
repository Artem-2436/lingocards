// Экран статистики: сводка, точность, коробки, слабые слова, сброс прогресса набора.
const screenStats = {
  render(root) {
    const sets = app.allSets();
    const sessions = state.stats.sessions || [];

    let total = 0, learned = 0, inProgress = 0, fresh = 0;
    const boxCounts = [0, 0, 0, 0, 0, 0];
    sets.forEach(s => {
      const info = app.setInfo(s.id);
      total += info.total; learned += info.learned; inProgress += info.inProgress; fresh += info.fresh;
      s.words.forEach(w => {
        const r = app.getProgress(s.id, w.term);
        const b = Math.min(5, Math.max(0, r.box || 0));
        boxCounts[b] += 1;
      });
    });
    const learnedPct = total ? Math.round(learned / total * 100) : 0;

    // Точность: диктант (диктант, повторение ошибок, диктант на время) и общая
    let dictCorrect = 0, dictTotal = 0, allCorrect = 0, allTotal = 0;
    const DICT_MODES = { dictation: 1, mistakes: 1, timed: 1 };
    sessions.forEach(s => {
      const answers = Array.isArray(s.answers) ? s.answers : [];
      const c = answers.filter(a => a.correct).length;
      allTotal += answers.length;
      allCorrect += c;
      if (DICT_MODES[s.mode]) { dictTotal += answers.length; dictCorrect += c; }
    });
    const pctStr = (c, t) => t ? Math.round(c / t * 100) + '%' : '—';

    // Слабые слова по наборам
    const weakBySet = [];
    sets.forEach(s => {
      const weak = s.words
        .map(w => ({ w, r: app.getProgress(s.id, w.term) }))
        .filter(x => x.r.wrongTotal > 0 && !x.r.learned)
        .sort((a, b) => b.r.wrongTotal - a.r.wrongTotal);
      if (weak.length) weakBySet.push({ set: s, weak });
    });

    const maxBox = Math.max(1, ...boxCounts);
    const barsHtml = boxCounts.map((n, i) =>
      '<div class="bar-col">' +
        '<span class="bar-count">' + n + '</span>' +
        '<div class="bar" style="height:' + Math.max(4, Math.round(n / maxBox * 120)) + 'px" role="img" aria-label="Коробка ' + (i + 1) + ': ' + n + ' слов"></div>' +
        '<span class="bar-label">' + (i + 1) + '</span>' +
      '</div>'
    ).join('');

    let weakHtml = '';
    if (!weakBySet.length) {
      weakHtml = '<div class="empty"><div class="empty-emoji" aria-hidden="true">🎉</div><div class="empty-title">' + app.esc(i18n.t('msg.noMistakes')) + '</div></div>';
    } else {
      weakHtml = weakBySet.map(group =>
        '<div class="card stack" style="margin-bottom:10px">' +
          '<div class="row-between">' +
            '<div class="bold wrap-anywhere">' + app.esc(group.set.title) + ' <span class="muted small">· ' + app.wordsLabel(group.weak.length) + '</span></div>' +
            '<button type="button" class="btn btn-primary btn-sm" data-train-weak="' + app.esc(group.set.id) + '">Тренировать эти слова</button>' +
          '</div>' +
          '<div class="stack" style="gap:6px">' +
            group.weak.map(x =>
              '<div class="weak-row">' +
                '<div class="grow"><div class="bold wrap-anywhere">' + app.esc(x.w.term) + '</div>' +
                '<div class="muted small wrap-anywhere">' + app.esc(x.w.translation) + '</div></div>' +
                '<span class="chip chip-danger" title="Число ошибок">' + x.r.wrongTotal + ' ' + app.plural(x.r.wrongTotal, 'ошибка', 'ошибки', 'ошибок') + '</span>' +
                '<button type="button" class="speak-btn speak-btn-sm" data-speak-term="' + app.esc(x.w.term) + '" aria-label="Произнести слово ' + app.esc(x.w.term) + '">🔊</button>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</div>'
      ).join('');
    }

    const recent = sessions.slice(0, 5);
    const recentHtml = recent.length
      ? '<div class="stack" style="gap:6px">' + recent.map(s =>
          '<a class="weak-row" href="#/result/' + encodeURIComponent(s.id) + '" style="color:inherit;text-decoration:none">' +
            '<span class="wrap-anywhere"><b>' + app.esc(app.modeName(s.mode)) + '</b> <span class="muted small">· ' + app.fmtDateTime(s.finishedAt || s.startedAt) + '</span></span>' +
            '<span></span>' +
            '<span class="chip ' + ((s.accuracy || 0) >= 0.75 ? 'chip-learned' : 'chip-progress') + '">' + (s.correct || 0) + ' / ' + (s.total || 0) + '</span>' +
          '</a>'
        ).join('') + '</div>'
      : '<p class="muted small">Сессий пока нет. Пройдите тренировку, и она появится здесь.</p>';

    root.innerHTML =
      '<div class="page-head">' +
        '<h1>Статистика</h1>' +
        '<p class="page-sub">Прогресс по всем наборам хранится в этом браузере.</p>' +
      '</div>' +
      '<div class="stat-grid">' +
        '<div class="stat-card"><div class="stat-value">' + total + '</div><div class="stat-label">Всего слов</div></div>' +
        '<div class="stat-card"><div class="stat-value success">' + learned + '</div><div class="stat-label">Выучено</div></div>' +
        '<div class="stat-card"><div class="stat-value accent">' + inProgress + '</div><div class="stat-label">В процессе</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + fresh + '</div><div class="stat-label">Новых</div></div>' +
      '</div>' +
      '<div class="progress" style="margin-top:12px" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + learnedPct + '" aria-label="Выучено слов"><div class="progress-bar success" style="width:' + learnedPct + '%"></div></div>' +
      '<p class="small muted" style="margin-top:6px">' + learnedPct + '% слов выучено' + (learned === 0 ? ' · ' + app.esc(i18n.t('msg.noLearned')) : '') + '</p>' +

      '<div class="two-col" style="margin-top:18px">' +
        '<section class="card stack">' +
          '<h2>Точность</h2>' +
          '<div class="row-between"><span>Точность диктанта</span><span class="bold">' + pctStr(dictCorrect, dictTotal) + '</span></div>' +
          '<div class="row-between"><span>Общая точность</span><span class="bold">' + pctStr(allCorrect, allTotal) + '</span></div>' +
          '<div class="row-between"><span>Сессий пройдено</span><span class="bold">' + (state.stats.totalSessions || 0) + '</span></div>' +
          '<div class="row-between"><span>Последняя тренировка</span><span class="bold">' + (state.stats.lastTrainingAt ? app.fmtDateTime(state.stats.lastTrainingAt) : '—') + '</span></div>' +
        '</section>' +
        '<section class="card stack">' +
          '<h2>Слова по коробкам</h2>' +
          '<p class="muted small">Коробка 1 — новые слова, коробка 6 — выученные надёжнее всего.</p>' +
          '<div class="bars">' + barsHtml + '</div>' +
        '</section>' +
      '</div>' +

      '<div class="section-head"><h2>Слова с ошибками</h2></div>' +
      weakHtml +

      '<section class="card stack" style="margin-top:16px">' +
        '<h2>Последние сессии</h2>' +
        recentHtml +
      '</section>' +

      '<section class="card stack" style="margin-top:16px">' +
        '<h2>Сбросить прогресс набора</h2>' +
        '<p class="muted small">Прогресс слов и ошибки выбранного набора будут удалены. Набор и его слова останутся.</p>' +
        '<div class="row">' +
          '<label class="sr-only" for="reset-set">Набор</label>' +
          '<select class="select grow" id="reset-set" style="max-width:340px">' +
            sets.map(s => '<option value="' + app.esc(s.id) + '">' + app.esc(s.title) + '</option>').join('') +
          '</select>' +
          '<button type="button" class="btn btn-danger" id="reset-progress">Сбросить прогресс набора</button>' +
        '</div>' +
      '</section>';

    function onClick(e) {
      const sp = e.target.closest('[data-speak-term]');
      if (sp) { app.speak(sp.getAttribute('data-speak-term')); return; }
      const tw = e.target.closest('[data-train-weak]');
      if (tw) {
        app.startSession(tw.getAttribute('data-train-weak'), 'mistakes');
        return;
      }
      if (e.target.closest('#reset-progress')) {
        const sel = root.querySelector('#reset-set');
        const setId = sel ? sel.value : '';
        const set = app.getSet(setId);
        if (!set) return;
        app.confirm({
          title: 'Сбросить прогресс набора?',
          text: 'Набор «' + set.title + '»: весь прогресс по словам и ошибки будут удалены.',
          okText: 'Сбросить',
          danger: true
        }).then(ok => {
          if (!ok) return;
          return app.confirm({
            title: 'Точно сбросить?',
            text: 'Это действие нельзя отменить. Выученные слова снова станут новыми.',
            okText: 'Да, сбросить',
            danger: true
          });
        }).then(ok2 => {
          if (!ok2) return;
          const prefix = setId + '::';
          Object.keys(state.progress).forEach(k => { if (k.indexOf(prefix) === 0) delete state.progress[k]; });
          storage.saveProgress(state.progress);
          storage.flushProgress();
          if (state.current && state.current.setId === setId) { state.current = null; storage.saveCurrent(null); }
          app.toast('Прогресс набора сброшен');
          app.refresh();
        });
      }
    }

    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }
};
