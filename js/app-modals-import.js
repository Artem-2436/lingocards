// Импорт: список слов из текста, импорт/экспорт JSON.
function openImportModal(opts) {
  const o = opts || {};
  const fixedSet = o.setId ? getSet(o.setId) : null;
  const userSets = state.sets;
  let items = [];
  let errors = [];
  let parsedOnce = false;

  const targetHtml = fixedSet
    ? '<p class="hint">Слова будут добавлены в набор «' + esc(fixedSet.title) + '».</p>'
    : '<div class="field"><span class="field-label">Куда добавить</span>' +
      '<div class="segmented" role="group" aria-label="Куда добавить слова">' +
        '<button type="button" class="is-active" data-target="new">В новый набор</button>' +
        '<button type="button" data-target="existing" ' + (userSets.length ? '' : 'disabled') + '>В существующий набор</button>' +
      '</div>' +
      '<div id="imp-new" class="field"><label for="imp-new-title">Название нового набора</label>' +
      '<input class="input" id="imp-new-title" maxlength="60" value="Мой список" autocomplete="off"></div>' +
      '<div id="imp-existing" class="field" hidden><label for="imp-existing-id">Выберите набор</label>' +
      '<select class="select" id="imp-existing-id">' +
        userSets.map(s => '<option value="' + esc(s.id) + '">' + esc(s.title) + ' (' + s.words.length + ')</option>').join('') +
      '</select></div>' +
      '</div>';

  const m = openModal(
    '<div class="modal-head"><h2 id="modal-title">Импортировать список</h2>' +
    '<button type="button" class="icon-btn" data-close aria-label="Закрыть">✕</button></div>' +
    '<div class="modal-body">' +
      '<div class="field"><label for="imp-text">Вставить список</label>' +
      '<textarea class="textarea" id="imp-text" placeholder="teacher - учитель&#10;homework - домашняя работа&#10;mistake: ошибка&#10;to write - писать - I write a letter every day." spellcheck="false"></textarea>' +
      '<span class="hint">Одна строка — одна пара: слово — перевод — пример. Разделитель: - – — : ;</span></div>' +
      '<div class="row"><button type="button" class="btn btn-secondary" id="imp-parse">Разобрать</button>' +
      '<span class="hint" id="imp-status"></span></div>' +
      '<div id="imp-result" class="stack"></div>' +
      targetHtml +
    '</div>' +
    '<div class="modal-actions">' +
      '<button type="button" class="btn btn-secondary" data-close>Отмена</button>' +
      '<button type="button" class="btn btn-primary" id="imp-add" disabled>Добавить слова</button>' +
    '</div>',
    { wide: true, onEsc: () => m.close() }
  );

  const modal = m.modal;
  const textEl = modal.querySelector('#imp-text');
  const resultEl = modal.querySelector('#imp-result');
  const statusEl = modal.querySelector('#imp-status');
  const addBtn = modal.querySelector('#imp-add');
  let target = 'new';

  // Выбранный набор-цель (для предупреждения о дубликатах)
  function targetSet() {
    if (fixedSet) return fixedSet;
    if (target === 'existing') {
      const sel = modal.querySelector('#imp-existing-id');
      return sel ? getSet(sel.value) : null;
    }
    return null;
  }

  function renderPreview() {
    const ts = targetSet();
    const existing = ts ? new Set(ts.words.map(w => w.term.toLowerCase())) : new Set();
    const dupCount = items.filter(it => existing.has(it.term.toLowerCase())).length;
    let html = '';
    if (errors.length) {
      html += '<div class="import-errors"><strong>Не удалось разобрать:</strong><ul>' +
        errors.map(e => '<li>Строка ' + e.line + ': ' + esc(e.text) + '</li>').join('') + '</ul></div>';
    }
    if (parsedOnce && !items.length && !errors.length) {
      html += '<p class="hint">Вставьте хотя бы одну строку вида «слово - перевод».</p>';
    }
    if (items.length) {
      if (dupCount) html += '<p class="hint">Совпадения с набором: ' + dupCount + ' ' + plural(dupCount, 'слово', 'слова', 'слов') + '. Дубликаты разрешены.</p>';
      html += '<div class="import-preview">' + items.map((it, i) =>
        '<div class="import-row"><div class="import-row-text"><b>' + esc(it.term) + '</b> | ' + esc(it.translation) +
        (it.example ? ' | <span class="muted">' + esc(it.example) + '</span>' : '') + '</div>' +
        '<button type="button" class="icon-btn" data-remove="' + i + '" aria-label="Убрать строку ' + esc(it.term) + '">✕</button></div>'
      ).join('') + '</div>';
    }
    resultEl.innerHTML = html;
    addBtn.textContent = items.length ? ('Добавить ' + wordsLabel(items.length)) : 'Добавить слова';
    addBtn.disabled = items.length === 0;
    statusEl.textContent = parsedOnce ? ('Распознано: ' + wordsLabel(items.length) + (errors.length ? ', ошибок: ' + errors.length : '')) : '';
  }

  resultEl.addEventListener('click', e => {
    const btn = e.target.closest('[data-remove]');
    if (!btn) return;
    const idx = Number(btn.getAttribute('data-remove'));
    items.splice(idx, 1);
    renderPreview();
  });

  modal.querySelector('#imp-parse').addEventListener('click', () => {
    const res = importParse.parseWordList(textEl.value);
    items = res.items;
    errors = res.errors;
    parsedOnce = true;
    renderPreview();
  });

  if (!fixedSet) {
    modal.querySelectorAll('[data-target]').forEach(btn => {
      btn.addEventListener('click', () => {
        target = btn.getAttribute('data-target');
        modal.querySelectorAll('[data-target]').forEach(b => b.classList.toggle('is-active', b === btn));
        modal.querySelector('#imp-new').hidden = target !== 'new';
        modal.querySelector('#imp-existing').hidden = target !== 'existing';
        renderPreview();
      });
    });
    modal.querySelector('#imp-existing-id').addEventListener('change', renderPreview);
  }

  modal.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => m.close()));

  addBtn.addEventListener('click', () => {
    if (!items.length) return;
    let set;
    if (fixedSet) {
      set = fixedSet;
    } else if (target === 'existing') {
      set = getSet(modal.querySelector('#imp-existing-id').value);
      if (!set) { toast('Набор не найден'); return; }
    } else {
      const title = (modal.querySelector('#imp-new-title').value || '').trim().slice(0, 60) || 'Мой список';
      set = model.createSet({ title });
      state.sets.push(set);
    }
    const now = Date.now();
    let added = 0;
    items.forEach(it => {
      const w = model.createWord({ term: it.term, translation: it.translation, example: it.example || '' });
      if (w) { w.createdAt = now; set.words.push(w); added++; }
    });
    set.updatedAt = now;
    storage.saveSets(state.sets);
    m.close();
    toast('Добавлено: ' + wordsLabel(added));
    if (typeof o.onDone === 'function') o.onDone(set.id);
    else if (fixedSet) renderRoute(state.route);
    else router.navigate('/set/' + encodeURIComponent(set.id));
  });
}

/* ---------- Импорт JSON (экспорт/бэкап) ---------- */
function applyImport(parsed, mode) {
  const replace = mode === 'replace';
  if (parsed.sets) {
    if (replace) {
      state.sets = parsed.sets.map(s => Object.assign({}, s, { isBuiltin: false }));
    } else {
      const map = new Map(state.sets.map(s => [s.id, s]));
      parsed.sets.forEach(s => {
        const ex = map.get(s.id);
        if (!ex) map.set(s.id, s);
        else if ((s.updatedAt || 0) > (ex.updatedAt || 0)) Object.assign(ex, s);
      });
      state.sets = Array.from(map.values());
    }
    storage.saveSets(state.sets);
  }
  if (parsed.progress) {
    if (replace) {
      state.progress = parsed.progress;
    } else {
      Object.keys(parsed.progress).forEach(k => {
        const cur = state.progress[k];
        const nr = parsed.progress[k];
        if (!cur || (nr.lastSeenAt || 0) >= (cur.lastSeenAt || 0)) state.progress[k] = nr;
      });
    }
    storage.saveProgress(state.progress);
    storage.flushProgress();
  }
  if (parsed.stats) {
    if (replace) {
      state.stats = parsed.stats;
    } else {
      const ids = new Set(state.stats.sessions.map(s => s.id));
      parsed.stats.sessions.forEach(s => { if (!ids.has(s.id)) state.stats.sessions.push(s); });
      state.stats.sessions.sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0));
      state.stats.sessions = state.stats.sessions.slice(0, storage.MAX_SESSIONS);
      state.stats.totalSessions = Math.max(state.stats.totalSessions || 0, parsed.stats.totalSessions || 0);
      state.stats.lastTrainingAt = Math.max(state.stats.lastTrainingAt || 0, parsed.stats.lastTrainingAt || 0);
    }
    storage.saveStats(state.stats);
  }
  if (parsed.settings) {
    state.settings = Object.assign({}, state.settings, parsed.settings);
    applySettings();
    storage.saveSettings(state.settings);
  }
  if (parsed.extras && typeof extras !== 'undefined') extras.applyImport(parsed.extras, replace);
  state.current = null;
  storage.saveCurrent(null);
  state.session = null;
}

function openJsonImportModal(text) {
  let parsed;
  try {
    parsed = storage.importJson(text);
  } catch (e) {
    toast(i18n.t('msg.badImport'), 3500);
    return;
  }
  const setsCount = parsed.sets ? parsed.sets.length : 0;
  const wordsCount = parsed.sets ? parsed.sets.reduce((n, s) => n + s.words.length, 0) : 0;
  const progCount = parsed.progress ? Object.keys(parsed.progress).length : 0;
  let found = [];
  if (parsed.sets) found.push('Найдено ' + setsCount + ' ' + plural(setsCount, 'набор', 'набора', 'наборов') + ', ' + wordsLabel(wordsCount));
  if (parsed.progress) found.push('Прогресс: ' + wordsLabel(progCount));
  if (parsed.stats) found.push('История сессий: ' + parsed.stats.sessions.length);
  if (parsed.settings) found.push('Настройки');
  let done = false;
  const m = openModal(
    '<div class="modal-head"><h2 id="modal-title">Импорт данных</h2></div>' +
    '<div class="modal-body">' +
      '<p class="bold">' + esc(found.join(' · ')) + '</p>' +
      '<div class="field"><span class="field-label">Режим импорта</span>' +
      '<div class="segmented" role="group" aria-label="Режим импорта">' +
        '<button type="button" data-mode="replace" class="is-active">Заменить</button>' +
        '<button type="button" data-mode="merge">Объединить</button>' +
      '</div>' +
      '<span class="hint" id="imp-mode-hint">Заменить: текущие пользовательские наборы и прогресс будут заменены данными из файла. Встроенный набор останется.</span></div>' +
    '</div>' +
    '<div class="modal-actions">' +
      '<button type="button" class="btn btn-secondary" data-cancel>Отмена</button>' +
      '<button type="button" class="btn btn-primary" data-ok data-autofocus>Импортировать</button>' +
    '</div>',
    { onEsc: () => finish(false) }
  );
  let mode = 'replace';
  m.modal.querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      mode = btn.getAttribute('data-mode');
      m.modal.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('is-active', b === btn));
      m.modal.querySelector('#imp-mode-hint').textContent = mode === 'replace'
        ? 'Заменить: текущие пользовательские наборы и прогресс будут заменены данными из файла. Встроенный набор останется.'
        : 'Объединить: наборы и прогресс из файла добавятся к текущим. При совпадении останется более свежая версия (по updatedAt / lastSeenAt).';
    });
  });
  function finish(ok) {
    if (done) return;
    done = true;
    m.close();
    if (!ok) return;
    applyImport(parsed, mode);
    toast('Импорт завершён');
    renderRoute(state.route);
  }
  m.modal.querySelector('[data-cancel]').addEventListener('click', () => finish(false));
  m.modal.querySelector('[data-ok]').addEventListener('click', () => finish(true));
}

// Небольшая форма для вставки JSON текстом (из настроек)
function openJsonTextModal() {
  const m = openModal(
    '<div class="modal-head"><h2 id="modal-title">Импорт из текста JSON</h2>' +
    '<button type="button" class="icon-btn" data-close aria-label="Закрыть">✕</button></div>' +
    '<div class="modal-body">' +
      '<div class="field"><label for="json-text">Вставьте содержимое файла экспорта</label>' +
      '<textarea class="textarea" id="json-text" data-autofocus spellcheck="false" placeholder=\'{"schemaVersion": 1, "sets": [...]}\'></textarea></div>' +
    '</div>' +
    '<div class="modal-actions">' +
      '<button type="button" class="btn btn-secondary" data-close>Отмена</button>' +
      '<button type="button" class="btn btn-primary" id="json-check">Проверить</button>' +
    '</div>'
  );
  m.modal.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => m.close()));
  m.modal.querySelector('#json-check').addEventListener('click', () => {
    const text = m.modal.querySelector('#json-text').value.trim();
    if (!text) { toast(i18n.t('msg.badImport'), 3500); return; }
    m.close();
    setTimeout(() => openJsonImportModal(text), 0);
  });
}


