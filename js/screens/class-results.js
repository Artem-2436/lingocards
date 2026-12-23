// Результаты заданий класса (XCO-17): сводка для учителя, ошибки ученика, свой результат.
function classAnswersOf(details) {
  return (details && Array.isArray(details.answers)) ? details.answers : [];
}
function classStatBox(label, value) {
  return '<div class="card" style="box-shadow:none;text-align:center;padding:10px 8px">' +
    '<div class="bold" style="font-size:var(--fs-lg)">' + app.esc(value) + '</div>' +
    '<div class="muted small">' + app.esc(label) + '</div></div>';
}
function classWrongList(details) {
  const answers = classAnswersOf(details);
  const wrong = answers.filter(a => !a.correct);
  if (!answers.length) return '<p class="muted small">Подробностей ответов нет: результат сохранён без разбора.</p>';
  if (!wrong.length) return '<p class="bold" style="color:var(--success);margin:0">✓ Ошибок нет — отличный результат!</p>';
  return '<div class="result-list">' + wrong.map(er =>
    '<div class="result-row is-wrong">' +
      '<span class="result-mark" aria-hidden="true">✗</span>' +
      '<div class="grow">' +
        '<div class="result-word wrap-anywhere">' + app.esc(er.q || er.term || '—') + '</div>' +
        '<div class="result-detail wrap-anywhere">ответ ученика: <span class="bad-text">' + app.esc(er.given || '—') + '</span> · верно: <span class="good-text">' + app.esc(er.expected || '—') + '</span></div>' +
      '</div>' +
    '</div>').join('') + '</div>';
}

const screenClassResult = {
  render(root, route) {
    const cid = route.params.id, aid = route.params.aid;
    if (social.isGuest()) {
      root.innerHTML = '<div class="page-head"><h1>Класс</h1></div>' + social.gateHtml('Раздел «Класс» доступен после входа в аккаунт.');
      return;
    }
    root.innerHTML = '<div id="cres-root" class="stack" style="max-width:820px"><div class="card"><p class="muted small">Загружаем результаты…</p></div></div>';
    const host = root.querySelector('#cres-root');
    let destroyed = false;
    function backLink() { return '<a class="btn btn-ghost btn-sm" href="#/class/' + encodeURIComponent(cid) + '" style="align-self:flex-start">← К классу</a>'; }
    function fail(err) {
      host.innerHTML = '<div class="page-head">' + backLink() + '</div><div class="empty"><div class="empty-emoji">🔍</div><div class="empty-title">' + app.esc(classApi.errText(err.code || 'http')) + '</div><a class="btn btn-primary" href="#/class">К разделу «Класс»</a></div>';
    }

    function renderTeacher(res) {
      const a = res.assignment || {}; const meta = classApi.kindMeta(a.kind);
      const s = res.summary || {}; const rows = Array.isArray(res.rows) ? res.rows : [];
      const notPassed = Array.isArray(s.not_passed) ? s.not_passed : [];
      host.innerHTML = '<div class="page-head">' + backLink() +
          '<h1 class="wrap-anywhere">' + meta.icon + ' ' + app.esc(a.title) + '</h1>' +
          '<p class="page-sub">' + app.esc(meta.label) + ' · ' + app.esc(a.classroom_name || '') + ' · ' + app.fmtDateTime(Date.parse(a.created_at)) + '</p>' +
        '</div>' +
        (a.description ? '<section class="card"><p class="small wrap-anywhere" style="margin:0">' + app.esc(a.description) + '</p></section>' : '') +
        '<section class="card stack"><h2>Сводка по классу</h2>' +
          '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">' +
            classStatBox('Прошли', (s.passed || 0) + ' из ' + (s.members || 0)) +
            classStatBox('Средний балл', s.avg_pct != null ? s.avg_pct + '%' : '—') +
            classStatBox('Не проходили', String(notPassed.length)) +
          '</div>' +
          (notPassed.length
            ? '<div><div class="muted small" style="margin-bottom:4px">Ещё не проходили задание:</div><div class="row" style="gap:6px">' + notPassed.map(u => '<span class="chip">' + app.esc(u.display_name || u.login) + '</span>').join('') + '</div></div>'
            : '<p class="muted small" style="margin:0">Все ученики прошли задание. 🎉</p>') +
        '</section>' +
        '<section class="card stack"><h2>Результаты учеников</h2>' +
          (rows.length
            ? '<div class="member-list">' + rows.map(r => {
                const u = r.user || {}; const name = u.display_name || u.login || 'Ученик';
                return '<div class="user-row" style="align-items:flex-start">' +
                  '<span class="avatar" aria-hidden="true">' + app.esc(String(name).slice(0, 1).toUpperCase()) + '</span>' +
                  '<span class="grow"><span class="bold wrap-anywhere">' + app.esc(name) + '</span><span class="muted small" style="display:block">@' + app.esc(u.login || '') + '</span>' +
                    (r.passed
                      ? '<span class="small" style="display:block;margin-top:2px">' + r.score + ' из ' + r.total + ' · <b>' + r.best_pct + '%</b> · ' + app.fmtDateTime(Date.parse(r.last_at)) + (r.attempts > 1 ? ' · попыток: ' + r.attempts : '') + '</span>'
                      : '<span class="muted small" style="display:block;margin-top:2px">не проходил(а) · заходил(а): ' + (r.last_seen_at ? app.fmtDateTime(Date.parse(r.last_seen_at)) : '—') + '</span>') +
                  '</span>' +
                  (r.passed ? '<a class="btn btn-secondary btn-sm" href="#/class/' + encodeURIComponent(cid) + '/a/' + encodeURIComponent(aid) + '/u/' + encodeURIComponent(u.id) + '">Ошибки</a>' : '') +
                '</div>';
              }).join('') + '</div>'
            : '<p class="muted small">В классе пока нет учеников. Отправьте им код приглашения и ссылку.</p>') +
        '</section>';
    }

    function renderStudent(res) {
      const a = res.assignment || {}; const meta = classApi.kindMeta(a.kind); const r = res.result;
      const head = '<div class="page-head">' + backLink() +
        '<h1 class="wrap-anywhere">' + meta.icon + ' ' + app.esc(a.title) + '</h1>' +
        '<p class="page-sub">' + app.esc(meta.label) + ' · ' + app.esc(a.classroom_name || '') + '</p></div>';
      if (!r) {
        host.innerHTML = head + '<div class="empty"><div class="empty-emoji">📝</div><div class="empty-title">Вы ещё не выполняли это задание</div>' +
          '<p class="small">Откройте класс и нажмите «Выполнить».</p><a class="btn btn-primary" href="#/class/' + encodeURIComponent(cid) + '">К классу</a></div>';
        return;
      }
      const answers = classAnswersOf(r.details); const wrong = answers.filter(x => !x.correct);
      host.innerHTML = head +
        '<section class="card stack"><h2>Мой результат</h2>' +
          '<div class="result-score" style="margin:0">' + r.score + ' из ' + r.total + '</div>' +
          '<div class="muted small">Лучший результат: <b>' + r.best_pct + '%</b> · последняя попытка: ' + app.fmtDateTime(Date.parse(r.last_at)) + (r.attempts > 1 ? ' · попыток: ' + r.attempts : '') + '</div>' +
        '</section>' +
        '<section class="card stack"><h2>Мои ошибки <span class="muted small">' + wrong.length + '</span></h2>' + classWrongList(r.details) + '</section>' +
        '<p class="muted small">Результаты других учеников видит только учитель.</p>';
    }

    function load() {
      classApi.get(cid).then(room => {
        if (destroyed) return;
        const isOwner = room.classroom && room.classroom.role === 'owner';
        if (isOwner) {
          return classApi.results(aid).then(res => { if (!destroyed) renderTeacher(res); });
        }
        return classApi.detail(aid, classApi.myId()).then(res => { if (!destroyed) renderStudent(res); });
      }).catch(err => { if (!destroyed) fail(err); });
    }
    load();
    return () => { destroyed = true; };
  }
};

const screenClassStudent = {
  render(root, route) {
    const cid = route.params.id, aid = route.params.aid, uid = route.params.uid;
    if (social.isGuest()) {
      root.innerHTML = '<div class="page-head"><h1>Класс</h1></div>' + social.gateHtml('Раздел «Класс» доступен после входа в аккаунт.');
      return;
    }
    root.innerHTML = '<div id="cst-root" class="stack" style="max-width:820px"><div class="card"><p class="muted small">Загружаем результат…</p></div></div>';
    const host = root.querySelector('#cst-root');
    let destroyed = false;
    classApi.detail(aid, uid).then(res => {
      if (destroyed) return;
      const a = res.assignment || {}; const meta = classApi.kindMeta(a.kind); const r = res.result;
      const back = '<a class="btn btn-ghost btn-sm" href="#/class/' + encodeURIComponent(cid) + '/a/' + encodeURIComponent(aid) + '" style="align-self:flex-start">← К результатам</a>';
      const head = '<div class="page-head">' + back +
        '<h1 class="wrap-anywhere">' + meta.icon + ' ' + app.esc(a.title) + '</h1>' +
        '<p class="page-sub">' + app.esc(meta.label) + ' · ' + app.esc(a.classroom_name || '') + '</p></div>';
      if (!r) {
        host.innerHTML = head + '<div class="empty"><div class="empty-emoji">📭</div><div class="empty-title">Ученик ещё не проходил это задание</div></div>';
        return;
      }
      const u = r.user || {}; const name = u.display_name || u.login || 'Ученик';
      const answers = classAnswersOf(r.details); const wrong = answers.filter(x => !x.correct);
      host.innerHTML = head +
        '<section class="card stack"><h2>' + app.esc(name) + ' <span class="muted small">@' + app.esc(u.login || '') + '</span></h2>' +
          '<div class="result-score" style="margin:0">' + r.score + ' из ' + r.total + '</div>' +
          '<div class="muted small">Результат: <b>' + r.pct + '%</b> · лучший: <b>' + r.best_pct + '%</b> · последняя попытка: ' + app.fmtDateTime(Date.parse(r.last_at)) + (r.attempts > 1 ? ' · попыток: ' + r.attempts : '') + '</div>' +
        '</section>' +
        '<section class="card stack"><h2>Ошибки <span class="muted small">' + wrong.length + ' из ' + answers.length + '</span></h2>' + classWrongList(r.details) + '</section>';
    }).catch(err => {
      if (destroyed) return;
      host.innerHTML = '<div class="empty"><div class="empty-emoji">🔍</div><div class="empty-title">' + app.esc(classApi.errText(err.code || 'http')) + '</div><a class="btn btn-primary" href="#/class">К разделу «Класс»</a></div>';
    });
    return () => { destroyed = true; };
  }
};
