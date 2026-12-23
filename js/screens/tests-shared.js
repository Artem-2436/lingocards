// Экран «Тест по ссылке» для маршрута #/test-shared/<код>: данные теста зашиты в ссылку.
const screenTestShared = {
  render(root, route) {
    const code = route.params.code || '';
    let shared = null;
    try { shared = extras.decodeShare(code); } catch (e) { shared = null; }
    if (!shared || !shared.blocks || !shared.blocks.length) {
      root.innerHTML = '<div class="empty"><div class="empty-emoji">🔗</div><div class="empty-title">Ссылка на тест повреждена или устарела</div>' +
        '<p class="small">Попросите автора отправить ссылку ещё раз.</p><a class="btn btn-primary" href="#/tests">К тестам</a></div>';
      return;
    }
    const qn = testQuestionCount(shared);
    root.innerHTML =
      '<div class="page-head"><h1>Тест по ссылке</h1><p class="page-sub">Такой тест можно сохранить себе и пройти в любое время.</p></div>' +
      '<section class="card stack" style="max-width:720px;border-color:var(--accent)">' +
        '<div class="row-between"><span class="chip chip-accent">🧩 Тест по ссылке</span><span class="muted small">Блоков: ' + shared.blocks.length + ' · вопросов: ' + qn + '</span></div>' +
        '<h2 class="wrap-anywhere" style="margin:0">' + app.esc(shared.title) + '</h2>' +
        (shared.description ? '<p class="muted small wrap-anywhere">' + app.esc(shared.description) + '</p>' : '') +
        '<p class="muted small wrap-anywhere">' + app.esc(testBlocksSummary(shared)) + '</p>' +
        '<div class="row">' +
          '<button type="button" class="btn btn-primary" id="ts-run">Сохранить и пройти</button>' +
          '<button type="button" class="btn btn-secondary" id="ts-save">Сохранить себе</button>' +
          '<a class="btn btn-ghost" href="#/tests">К тестам</a>' +
        '</div>' +
      '</section>';
    root.querySelector('#ts-save').addEventListener('click', () => {
      const saved = extras.saveTest(shared);
      if (!saved) { app.toast('Не удалось сохранить тест'); return; }
      app.toast('Тест «' + saved.title + '» добавлен в «Мои тесты»');
      router.navigate('/tests');
    });
    root.querySelector('#ts-run').addEventListener('click', () => {
      const saved = extras.saveTest(shared);
      if (!saved) { app.toast('Не удалось сохранить тест'); return; }
      app.toast('Тест добавлен в «Мои тесты»');
      router.navigate('/test-run/' + encodeURIComponent(saved.id));
    });
  }
};

// Встраиваем маршрут в общий экран тестов, не меняя его список и результаты
(function () {
  if (typeof screenTests === 'undefined') return;
  const origRender = screenTests.render;
  screenTests.render = function (root, route) {
    if (route.name === 'test-shared') return screenTestShared.render(root, route);
    return origRender.call(screenTests, root, route);
  };
})();
