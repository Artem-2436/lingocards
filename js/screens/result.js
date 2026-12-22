// Экран результатов сессии: счёт, точность, оценка, разбор слов, конфетти при ≥ 90%.
const screenResult = {
  render(root, route) {
    const id = route.params.sessionId;
    const session = (state.stats.sessions || []).find(s => s.id === id) || null;
    if (!session) {
      root.innerHTML = '<div class="empty"><div class="empty-emoji">🔍</div><div class="empty-title">Результат не найден</div>' +
        '<p class="small">Возможно, история сессий была сброшена или заменена импортом.</p>' +
        '<a class="btn btn-primary" href="#/">На главную</a></div>';
      return;
    }
    const set = app.getSet(session.setId);
    const byTerm = new Map();
    (session.answers || []).forEach(a => { if (!byTerm.has(a.term)) byTerm.set(a.term, a); });
    const terms = Array.isArray(session.terms) && session.terms.length ? session.terms : (session.answers || []).map(a => a.term);
    const total = session.total || terms.length;
    const correct = (typeof session.correct === 'number') ? session.correct : (session.answers || []).filter(a => a.correct).length;
    const accuracy = total ? correct / total : 0;
    const pct = Math.round(accuracy * 100);
    const wrongTerms = terms.filter(t => { const a = byTerm.get(t); return !a || !a.correct; });
    const wordMap = new Map((set ? set.words : []).map(w => [w.term, w]));
    const groupId = (session.scope || '').indexOf('group:') === 0 ? session.scope.slice(6) : '';

    const emoji = accuracy >= 0.9 ? '🎉' : accuracy >= 0.75 ? '👍' : accuracy >= 0.6 ? '💪' : '📚';
    let title = i18n.t('grade.5');
    if (accuracy < 0.6) title = i18n.t('grade.2');
    else if (accuracy < 0.75) title = i18n.t('grade.3');
    else if (accuracy < 0.9) title = i18n.t('grade.4');

    let confetti = '';
    if (accuracy >= 0.9) {
      const colors = ['#5B5BF5', '#FF7A59', '#1FBF75', '#F5A524', '#F2545B', '#8B8BFF'];
      let spans = '';
      for (let i = 0; i < 24; i++) {
        const left = (i * 37 + 5) % 100;
        const delay = ((i * 13) % 20) / 10;
        const dur = 2.2 + ((i * 7) % 10) / 10;
        spans += '<span style="left:' + left + '%;background:' + colors[i % colors.length] + ';animation-delay:' + delay + 's;animation-duration:' + dur + 's"></span>';
      }
      confetti = '<div class="confetti" aria-hidden="true">' + spans + '</div>';
    }

    const elapsed = (session.finishedAt && session.startedAt) ? app.fmtElapsed(session.finishedAt - session.startedAt) : '';
    const timeLimit = session.mode === 'timed' ? app.fmtClock(session.timeLimit || 300000) : '';

    const rows = terms.map(term => {
      const ans = byTerm.get(term);
      const w = wordMap.get(term);
      const ok = !!(ans && ans.correct);
      const translation = w ? w.translation : '';
      const given = ans ? ans.given : '';
      return '<div class="result-row' + (ok ? '' : ' is-wrong') + '">' +
        '<div class="result-mark" aria-hidden="true">' + (ok ? '✅' : '❌') + '</div>' +
        '<div>' +
          '<div class="result-word">' + app.esc(term) + (translation ? ' <span class="muted small">— ' + app.esc(translation) + '</span>' : '') + '</div>' +
          (ok
            ? (given && given !== term ? '<div class="result-detail">Ваш ответ: ' + app.esc(given) + '</div>' : '')
            : '<div class="result-detail">Ваш ответ: <span class="bad-text">' + (given ? app.esc(given) : 'нет ответа') + '</span>' +
              ' · Правильно: <span class="good-text">' + app.esc(term) + '</span></div>') +
        '</div>' +
      '</div>';
    }).join('');

    root.innerHTML =
      '<div class="stack" style="max-width:640px;margin:0 auto">' +
        '<div class="result-hero">' +
          confetti +
          '<div class="result-emoji" aria-hidden="true">' + emoji + '</div>' +
          '<h1>' + app.esc(title) + '</h1>' +
          '<div class="result-score">' + correct + ' из ' + total + '</div>' +
          '<div class="result-meta">Точность: ' + pct + '%</div>' +
          '<div class="result-meta small wrap-anywhere">' + app.esc(app.modeName(session.mode)) +
            (set ? ' · ' + app.esc(set.title) : '') + '</div>' +
          '<div class="result-meta small">' + app.fmtDateTime(session.finishedAt || session.startedAt) +
            (elapsed ? ' · Время: ' + elapsed + (timeLimit ? ' из ' + timeLimit : '') : '') + '</div>' +
          (session.mode === 'timed'
            ? '<div class="result-grade" aria-label="Оценка ' + (session.grade || srs.grade(accuracy)) + '">' + (session.grade || srs.grade(accuracy)) + '</div>' +
              '<div class="muted small">Оценка за диктант на время</div>'
            : '') +
        '</div>' +
        '<div class="row result-actions">' +
          '<button type="button" class="btn btn-primary btn-big grow" id="res-mistakes">🔁 Повторить ошибки' + (wrongTerms.length ? ' (' + wrongTerms.length + ')' : '') + '</button>' +
          '<button type="button" class="btn btn-secondary btn-big grow" id="res-again">↻ Ещё раз</button>' +
          '<a class="btn btn-secondary btn-big grow" href="#/set/' + encodeURIComponent(session.setId) + '">К набору</a>' +
        '</div>' +
        '<h2 style="margin-top:8px">Слова</h2>' +
        '<div class="result-list">' + rows + '</div>' +
      '</div>';

    function repeatErrors() {
      if (!set) { app.toast('Набор не найден'); return; }
      if (!wrongTerms.length) { app.toast(i18n.t('msg.noMistakes')); return; }
      app.startSession(session.setId, 'mistakes', groupId ? { groupId } : {});
    }

    root.querySelector('#res-mistakes').addEventListener('click', repeatErrors);
    root.querySelector('#res-again').addEventListener('click', () => {
      if (!set) { app.toast('Набор не найден'); return; }
      app.startSession(session.setId, session.mode, groupId ? { groupId } : {});
    });
  }
};
