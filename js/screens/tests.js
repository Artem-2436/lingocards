// Раздел «Тесты»: список тестов, шаблоны, импорт JSON, тест по ссылке и экран результата.
const screenTests = {
  render(root, route) {
    if (route.name === 'test-result') return renderTestResult(root, route);
    return renderTestsList(root);
  }
};

function testQuestionCount(test) {
  return (test.blocks || []).reduce((n, b) => n + testTypes.estimate(b), 0);
}
function testBlocksSummary(test) {
  return (test.blocks || []).map(b => testTypes.icon(b.type) + ' ' + testTypes.title(b.type)).join(' · ') || 'Блоков пока нет';
}

function renderTestsList(root) {
  let shared = null;
  let sharedBad = false;
  const sharedParam = (state.route.query && state.route.query.shared) || '';
  if (sharedParam) {
    try { shared = extras.decodeShare(sharedParam); } catch (e) { shared = null; }
    if (!shared || !shared.blocks.length) { shared = null; sharedBad = true; }
  }

  function shareModal(test) {
    const link = window.location.origin + window.location.pathname + '#/tests?shared=' + extras.encodeShare(test);
    const m = app.openModal(
      '<div class="modal-head"><h2 id="modal-title">Ссылка на тест</h2><button type="button" class="icon-btn" data-close aria-label="Закрыть">✕</button></div>' +
      '<div class="modal-body">' +
        '<p class="hint">Ссылка содержит сам тест (слова и блоки). Откройте её в этом браузере или отправьте другу.</p>' +
        '<div class="field"><label for="share-link">Ссылка</label><input class="input" id="share-link" readonly value="' + app.esc(link) + '"></div>' +
        '<p class="error-text" id="share-err" hidden></p>' +
      '</div>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-secondary" data-close>Закрыть</button>' +
        '<button type="button" class="btn btn-primary" id="share-copy">Скопировать</button>' +
      '</div>', { wide: true }
    );
    m.modal.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => m.close()));
    const input = m.modal.querySelector('#share-link');
    const err = m.modal.querySelector('#share-err');
    m.modal.querySelector('#share-copy').addEventListener('click', () => {
      const done = () => { app.toast('Ссылка скопирована'); m.close(); };
      const fail = () => {
        try { input.focus(); input.select(); input.setSelectionRange(0, 99999); } catch (e) { /* игнорируем */ }
        err.textContent = 'Не удалось скопировать автоматически. Выделите ссылку и скопируйте вручную (Ctrl+C).';
        err.hidden = false;
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(done).catch(fail);
      } else fail();
    });
  }

  function importModal() {
    const m = app.openModal(
      '<div class="modal-head"><h2 id="modal-title">Импорт теста из JSON</h2><button type="button" class="icon-btn" data-close aria-label="Закрыть">✕</button></div>' +
      '<div class="modal-body">' +
        '<div class="field"><label for="timp-file">Файл теста (.json)</label><input class="input" id="timp-file" type="file" accept=".json,application/json"></div>' +
        '<div class="field"><label for="timp-text">…или вставьте JSON текстом</label><textarea class="textarea" id="timp-text" spellcheck="false" placeholder=\'{"schemaVersion":1,"kind":"lingotest","test":{...}}\'></textarea></div>' +
        '<p class="error-text" id="timp-err" hidden></p>' +
      '</div>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-secondary" data-close>Отмена</button>' +
        '<button type="button" class="btn btn-primary" id="timp-ok">Импортировать</button>' +
      '</div>', { wide: true }
    );
    const textEl = m.modal.querySelector('#timp-text');
    const errEl = m.modal.querySelector('#timp-err');
    m.modal.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => m.close()));
    m.modal.querySelector('#timp-file').addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { textEl.value = String(reader.result || ''); };
      reader.onerror = () => { errEl.textContent = 'Не удалось прочитать файл.'; errEl.hidden = false; };
      reader.readAsText(file);
    });
    m.modal.querySelector('#timp-ok').addEventListener('click', () => {
      const text = textEl.value.trim();
      if (!text) { errEl.textContent = 'Выберите файл или вставьте JSON.'; errEl.hidden = false; return; }
      try {
        const t = extras.importTest(text);
        m.close();
        app.toast('Тест «' + t.title + '» добавлен');
        render();
      } catch (e) {
        errEl.textContent = 'Не удалось прочитать тест. Проверьте, что это JSON теста LingoCards.';
        errEl.hidden = false;
      }
    });
  }

  function blockCard(tpl) {
    const qn = testQuestionCount(tpl.create());
    return '<article class="card stack test-card">' +
      '<div class="row-between" style="align-items:flex-start">' +
        '<div class="grow">' +
          '<div class="row" style="gap:8px"><span class="test-ico" aria-hidden="true">' + tpl.icon + '</span><h2 class="wrap-anywhere" style="margin:0">' + app.esc(tpl.title) + '</h2></div>' +
          '<p class="muted small" style="margin-top:4px">' + app.esc(tpl.desc) + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="row"><span class="chip chip-accent">Блоков: ' + ((tpl.create().blocks || []).length) + '</span><span class="chip">Вопросов: ' + qn + '</span></div>' +
      '<div class="row"><button type="button" class="btn btn-primary btn-sm" data-tpl="' + app.esc(tpl.id) + '">Создать из шаблона</button></div>' +
    '</article>';
  }

  function render() {
    const tests = extras.tests();
    const templates = extras.templates();
    const attempts = extras.data.attempts.slice(0, 5);

    const sharedHtml = shared
      ? '<section class="card stack" style="border-color:var(--accent)">' +
          '<div class="row-between"><span class="chip chip-accent">Тест по ссылке</span></div>' +
          '<h2 class="wrap-anywhere" style="margin:0">' + app.esc(shared.title) + '</h2>' +
          (shared.description ? '<p class="muted small">' + app.esc(shared.description) + '</p>' : '') +
          '<p class="small">Блоков: ' + shared.blocks.length + ' · вопросов: ' + testQuestionCount(shared) + '</p>' +
          '<p class="muted small wrap-anywhere">' + app.esc(testBlocksSummary(shared)) + '</p>' +
          '<div class="row">' +
            '<button type="button" class="btn btn-primary" id="shared-add">Добавить в мои тесты</button>' +
            '<button type="button" class="btn btn-secondary" id="shared-run">Добавить и пройти</button>' +
            '<button type="button" class="btn btn-ghost" id="shared-hide">Скрыть</button>' +
          '</div>' +
        '</section>'
      : (sharedBad ? '<section class="card"><p class="error-text">Ссылка на тест повреждена или устарела.</p><button type="button" class="btn btn-secondary btn-sm" id="shared-hide">Скрыть</button></section>' : '');

    const testsHtml = tests.length
      ? tests.map(t => {
          const qn = testQuestionCount(t);
          const att = extras.attemptsFor(t.id);
          const best = att.length ? Math.max.apply(null, att.map(a => a.pct || 0)) : null;
          return '<article class="card stack test-card">' +
            '<div class="grow">' +
              '<h2 class="wrap-anywhere" style="margin:0">' + app.esc(t.title) + '</h2>' +
              (t.description ? '<p class="muted small" style="margin-top:4px">' + app.esc(t.description) + '</p>' : '') +
              '<p class="small" style="margin-top:6px">Блоков: ' + t.blocks.length + ' · вопросов: ' + qn +
                (best !== null ? ' · лучший результат: ' + best + '%' : ' · ещё не пройден') + '</p>' +
              '<p class="muted small wrap-anywhere">' + app.esc(testBlocksSummary(t)) + '</p>' +
            '</div>' +
            '<div class="row">' +
              '<button type="button" class="btn btn-primary btn-sm" data-run="' + app.esc(t.id) + '"' + (qn ? '' : ' disabled') + '>▶ Пройти</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-edit="' + app.esc(t.id) + '">✏️ Изменить</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-export="' + app.esc(t.id) + '">📤 JSON</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-share="' + app.esc(t.id) + '">🔗 Ссылка</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-del="' + app.esc(t.id) + '">🗑 Удалить</button>' +
            '</div>' +
          '</article>';
        }).join('')
      : '<div class="empty"><div class="empty-emoji">🧩</div><div class="empty-title">Тестов пока нет</div>' +
        '<p class="small">Соберите свой тест из 10 типов заданий или возьмите готовый шаблон.</p>' +
        '<button type="button" class="btn btn-primary" id="test-new">Создать тест</button></div>';

    const attemptsHtml = attempts.length
      ? '<section class="card stack">' +
          '<h2>Последние результаты</h2>' +
          attempts.map(a =>
            '<a class="attempt-row" href="#/test-result/' + encodeURIComponent(a.id) + '">' +
              '<span class="grow"><span class="bold wrap-anywhere">' + app.esc(a.testTitle) + '</span>' +
              '<span class="muted small" style="display:block">' + app.fmtDateTime(a.finishedAt) + ' · ' + a.correct + ' из ' + a.total + '</span></span>' +
              '<span class="chip ' + ((a.pct || 0) >= 75 ? 'chip-learned' : ((a.pct || 0) >= 60 ? 'chip-progress' : 'chip-danger')) + '">' + (a.pct || 0) + '%</span>' +
            '</a>'
          ).join('') +
        '</section>'
      : '';

    root.innerHTML =
      '<div class="page-head">' +
        '<h1>Тесты</h1>' +
        '<p class="page-sub">Конструктор тестов: 10 типов заданий, свои слова, время, шаблоны и ссылки для друзей.</p>' +
      '</div>' +
      '<div class="stack" style="max-width:820px">' +
        '<div class="row">' +
          '<button type="button" class="btn btn-primary" id="test-new">＋ Создать тест</button>' +
          '<button type="button" class="btn btn-secondary" id="test-import">📥 Импорт JSON</button>' +
        '</div>' +
        sharedHtml +
        '<div class="section-head" style="margin-top:4px"><h2>Мои тесты</h2><span class="muted small">' + tests.length + ' шт.</span></div>' +
        '<div class="stack" style="gap:12px">' + testsHtml + '</div>' +
        (templates.length ? '<div class="section-head"><h2>Готовые шаблоны</h2></div><div class="grid-sets">' + templates.map(blockCard).join('') + '</div>' : '') +
        attemptsHtml +
      '</div>';
  }

  function onClick(e) {
    const t = e.target.closest('button');
    if (!t || t.disabled) return;
    if (t.id === 'test-new') { router.navigate('/test-edit'); return; }
    if (t.id === 'test-import') { importModal(); return; }
    if (t.id === 'shared-add' || t.id === 'shared-run') {
      if (!shared) return;
      const saved = extras.saveTest(shared);
      if (sharedParam) {
        try { history.replaceState(null, '', '#/tests'); state.route = router.currentRoute(); } catch (e2) { /* игнорируем */ }
      }
      app.toast('Тест добавлен в «Мои тесты»');
      if (t.id === 'shared-run' && saved) router.navigate('/test-run/' + encodeURIComponent(saved.id));
      else render();
      return;
    }
    if (t.id === 'shared-hide') {
      try { history.replaceState(null, '', '#/tests'); state.route = router.currentRoute(); } catch (e2) { /* игнорируем */ }
      shared = null; sharedBad = false;
      render();
      return;
    }
    const tplId = t.getAttribute('data-tpl');
    if (tplId) {
      const tpl = extras.templates().find(x => x.id === tplId);
      if (!tpl) return;
      const created = tpl.create();
      const saved = extras.saveTest(created);
      if (saved) router.navigate('/test-edit/' + encodeURIComponent(saved.id));
      return;
    }
    const runId = t.getAttribute('data-run');
    if (runId) { router.navigate('/test-run/' + encodeURIComponent(runId)); return; }
    const editId = t.getAttribute('data-edit');
    if (editId) { router.navigate('/test-edit/' + encodeURIComponent(editId)); return; }
    const expId = t.getAttribute('data-export');
    if (expId) { const test = extras.getTest(expId); if (test) { extras.exportTest(test); app.toast('Файл теста скачан'); } return; }
    const shId = t.getAttribute('data-share');
    if (shId) { const test = extras.getTest(shId); if (test) shareModal(test); return; }
    const delId = t.getAttribute('data-del');
    if (delId) {
      const test = extras.getTest(delId);
      if (!test) return;
      app.confirm({ title: 'Удалить тест?', text: '«' + test.title + '» и его блоки будут удалены. Результаты прохождений останутся в истории.', okText: 'Удалить', danger: true }).then(ok => {
        if (!ok) return;
        extras.deleteTest(delId);
        app.toast('Тест удалён');
        render();
      });
    }
  }

  root.addEventListener('click', onClick);
  render();
  return () => root.removeEventListener('click', onClick);
}

function renderTestResult(root, route) {
  const attempt = extras.getAttempt(route.params.attemptId);
  if (!attempt) {
    root.innerHTML = '<div class="empty"><div class="empty-emoji">🔍</div><div class="empty-title">Результат не найден</div><a class="btn btn-primary" href="#/tests">К тестам</a></div>';
    return;
  }
  const pct = attempt.pct || 0;
  const grade = srs.grade(pct / 100);
  const emoji = pct >= 90 ? '🏆' : (pct >= 75 ? '🎉' : (pct >= 60 ? '👍' : '💪'));
  const test = extras.getTest(attempt.testId);
  const errors = attempt.errors || [];

  const blocksHtml = (attempt.blocks || []).map(b =>
    '<div class="row-between res-block-row">' +
      '<span class="grow"><span aria-hidden="true">' + testTypes.icon(b.type) + '</span> ' + app.esc(testTypes.title(b.type)) +
        (b.timeUp ? ' <span class="chip chip-danger">время вышло</span>' : '') + '</span>' +
      '<span class="bold">' + b.correct + ' / ' + b.total + '</span>' +
    '</div>'
  ).join('');

  const errorsHtml = errors.length
    ? '<section class="card stack">' +
        '<h2>Разбор ошибок</h2>' +
        '<div class="result-list">' +
          errors.map(er =>
            '<div class="result-row is-wrong">' +
              '<span class="result-mark" aria-hidden="true">✗</span>' +
              '<div class="grow">' +
                '<div class="result-word wrap-anywhere">' + app.esc(er.term) + (er.translation ? ' <span class="muted" style="font-weight:500">— ' + app.esc(er.translation) + '</span>' : '') + '</div>' +
                '<div class="result-detail wrap-anywhere">' + app.esc(testTypes.icon(er.type) + ' ' + testTypes.title(er.type)) + ' · ваш ответ: <span class="bad-text">' + app.esc(er.given || '—') + '</span> · верно: <span class="good-text">' + app.esc(er.expected || er.term) + '</span></div>' +
              '</div>' +
            '</div>'
          ).join('') +
        '</div>' +
      '</section>'
    : '<section class="card"><p class="bold" style="color:var(--success)">✓ Ошибок нет — отличный результат!</p></section>';

  root.innerHTML =
    '<div class="stack" style="max-width:680px;margin:0 auto">' +
      '<section class="card result-hero">' +
        '<div class="result-emoji" aria-hidden="true">' + emoji + '</div>' +
        '<h1 class="wrap-anywhere" style="font-size:var(--fs-xl)">' + app.esc(attempt.testTitle) + '</h1>' +
        '<div class="result-score">' + attempt.correct + ' из ' + attempt.total + '</div>' +
        '<div class="result-meta">Верных ответов: ' + pct + '% · ' + app.fmtDateTime(attempt.finishedAt) + '</div>' +
        '<div class="result-grade">' + app.esc(i18n.t('grade.' + grade)) + '</div>' +
        '<div class="row" style="justify-content:center;margin-top:12px">' +
          (test ? '<button type="button" class="btn btn-primary" id="tr-again">Пройти ещё раз</button>' : '') +
          '<a class="btn btn-secondary" href="#/tests">К тестам</a>' +
        '</div>' +
      '</section>' +
      (blocksHtml ? '<section class="card stack"><h2>По блокам</h2>' + blocksHtml + '</section>' : '') +
      errorsHtml +
    '</div>';

  const again = root.querySelector('#tr-again');
  if (again) again.addEventListener('click', () => router.navigate('/test-run/' + encodeURIComponent(attempt.testId)));
}
