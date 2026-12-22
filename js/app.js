// Ядро приложения: состояние, экшены, рендер экранов, общие UI-хелперы.
const app = (() => {
  const THEME_MEDIA = (window.matchMedia) ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let currentCleanup = null;
  let lastPath = null;
  let toastTimer = null;
  let bannerVisible = false;

  /* ---------- Вспомогательные функции ---------- */
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function plural(n, one, few, many) {
    const a = Math.abs(n) % 100;
    const b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }
  function wordsLabel(n) { return n + ' ' + plural(n, 'слово', 'слова', 'слов'); }

  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtDate(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear();
  }
  function fmtDateTime(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear() + ', ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtClock(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(total / 60) + ':' + pad2(total % 60);
  }
  function fmtElapsed(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    if (total < 60) return total + ' с';
    return Math.floor(total / 60) + ' мин ' + pad2(total % 60) + ' с';
  }

  function modeName(mode) { return i18n.t('mode.' + mode); }

  /* ---------- Тосты и плашка ---------- */
  function toast(msg, ms) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2500);
  }
  function showBanner(msg) {
    const b = document.getElementById('save-banner');
    const t = document.getElementById('save-banner-text');
    if (!b || !t) return;
    t.textContent = msg || i18n.t('msg.saveError');
    b.hidden = false;
    bannerVisible = true;
  }
  function hideBanner() {
    const b = document.getElementById('save-banner');
    if (b) b.hidden = true;
    bannerVisible = false;
  }

  /* ---------- Озвучка ---------- */
  function speak(text, force) {
    if (force) state.settings.speechEnabled = true;
    if (!speech.canSpeak()) {
      toast(i18n.t('msg.noSpeech'));
      return false;
    }
    if (!state.settings.speechEnabled) {
      toast('Озвучка выключена в настройках');
      return false;
    }
    return speech.speak(text);
  }

  /* ---------- Тема и настройки ---------- */
  function resolvedTheme() {
    const t = state.settings.theme;
    if (t === 'dark') return 'dark';
    if (t === 'light') return 'light';
    return (THEME_MEDIA && THEME_MEDIA.matches) ? 'dark' : 'light';
  }
  function applyTheme() {
    const theme = resolvedTheme();
    document.documentElement.setAttribute('data-theme', theme);
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.textContent = theme === 'dark' ? '☀️' : '🌙';
      btn.setAttribute('aria-label', theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему');
      btn.title = theme === 'dark' ? 'Светлая тема' : 'Тёмная тема';
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0F1220' : '#5B5BF5');
  }
  function toggleTheme() {
    const next = resolvedTheme() === 'dark' ? 'light' : 'dark';
    setSetting('theme', next);
  }
  function applySettings() {
    speech.setEnabled(state.settings.speechEnabled !== false);
    speech.setRate(state.settings.rate);
    applyTheme();
  }
  function setSetting(key, value) {
    state.settings[key] = value;
    if (key === 'speechEnabled') speech.setEnabled(!!value);
    if (key === 'rate') speech.setRate(value);
    if (key === 'theme') applyTheme();
    storage.saveSettings(state.settings);
  }

  /* ---------- Доступ к наборам и прогрессу ---------- */
  function allSets() { return state.builtinSets.concat(state.sets); }
  function getSet(id) { return allSets().find(s => s.id === id) || null; }
  function getProgress(setId, term) { return srs.get(state.progress, setId, term); }
  function wordStatus(setId, term) { return srs.status(getProgress(setId, term)); }
  function statusLabel(st) { return i18n.t('status.' + st); }
  function setInfo(setId, words) {
    const set = getSet(setId);
    const list = words || (set ? set.words : []);
    let learned = 0, inProgress = 0, fresh = 0;
    list.forEach(w => {
      const st = wordStatus(setId, w.term);
      if (st === 'learned') learned++;
      else if (st === 'progress') inProgress++;
      else fresh++;
    });
    return { total: list.length, learned, inProgress, fresh };
  }
  function resolveSetWords(set, groupId) {
    if (groupId && set.groups) {
      const g = set.groups.find(x => x.id === groupId);
      if (g) return g.words;
    }
    return set.words;
  }
  // Общий пул переводов для дистракторов (все слова всех наборов)
  function allWordsPool() {
    const pool = [];
    allSets().forEach(s => s.words.forEach(w => pool.push(w)));
    return pool;
  }

  /* ---------- Сессии ---------- */
  function buildSession(setId, mode, opts) {
    const set = getSet(setId);
    if (!set) return null;
    const o = opts || {};
    // Убираем повторы term: прогресс хранится по ключу setId::term
    const seenTerms = new Set();
    const words = resolveSetWords(set, o.groupId).filter(w => {
      const k = w.term.toLowerCase();
      if (seenTerms.has(k)) return false;
      seenTerms.add(k);
      return true;
    });
    const sizeSetting = Number(state.settings.sessionSize) || 0; // 10 | 20 | 0 (все)
    const limit = sizeSetting > 0 ? sizeSetting : words.length;
    const shuffle = state.settings.shuffle !== false;
    let terms = [];
    if (mode === 'mistakes') {
      terms = srs.weakTerms(words, state.progress, setId).map(w => w.term);
      if (shuffle) terms = srs.shuffle(terms);
    } else if (mode === 'timed') {
      terms = srs.shuffle(words.map(w => w.term)).slice(0, Math.min(20, words.length));
    } else if (mode === 'pairs') {
      const picked = srs.pickSession(words, state.progress, setId, words.length, { shuffle });
      let n = Math.min(picked.length, limit);
      if (n > 6) n = Math.ceil(n / 6) * 6; // раунды по 6 пар
      n = Math.min(picked.length, Math.max(6, n));
      terms = picked.slice(0, n).map(w => w.term);
    } else {
      terms = srs.pickSession(words, state.progress, setId, limit, { shuffle }).map(w => w.term);
    }
    const now = Date.now();
    const session = {
      id: model.uid('s'),
      setId, mode,
      scope: o.groupId ? 'group:' + o.groupId : 'all',
      terms, index: 0, answers: [], correct: 0, total: terms.length,
      startedAt: now, finishedAt: 0, listenOnly: false, timeUp: false,
      data: {}
    };
    if (mode === 'timed') {
      session.timeLimit = 5 * 60 * 1000;
      session.deadline = now + session.timeLimit;
    }
    return session;
  }

  function startSession(setId, mode, opts) {
    const s = buildSession(setId, mode, opts);
    if (!s) { toast('Набор не найден'); return; }
    state.session = s;
    if (s.terms.length) {
      state.current = s;
      storage.saveCurrent(s);
    }
    const query = (opts && opts.groupId) ? ('?group=' + encodeURIComponent(opts.groupId)) : '';
    router.navigate('/train/' + encodeURIComponent(setId) + '/' + encodeURIComponent(mode) + query);
  }

  function ensureSession(setId, mode, opts) {
    const scope = (opts && opts.groupId) ? 'group:' + opts.groupId : 'all';
    const match = s => s && s.setId === setId && s.mode === mode && s.scope === scope;
    if (match(state.session)) return state.session;
    if (match(state.current)) {
      state.session = state.current;
      return state.session;
    }
    const s = buildSession(setId, mode, opts);
    state.session = s;
    if (s && s.terms.length) {
      state.current = s;
      storage.saveCurrent(s);
    }
    return s;
  }

  // Записать ответ: прогресс (если не отключён) + ответ сессии + сохранение
  function recordAnswer(setId, term, given, correct, opts) {
    const o = opts || {};
    const now = Date.now();
    const isCorrect = !!correct;
    if (o.progress !== false) {
      srs.answer(state.progress, setId, term, isCorrect, now);
      storage.saveProgress(state.progress);
    }
    const session = state.session;
    if (session && session.setId === setId) {
      if (o.session !== false) {
        session.answers.push({ term, given: given == null ? '' : String(given), correct: isCorrect, at: now });
      }
      session.correct = session.answers.filter(a => a.correct).length;
      state.current = session;
      storage.saveCurrent(session);
    }
  }

  function finishSession(opts) {
    const o = opts || {};
    const session = state.session;
    if (!session) return;
    session.finishedAt = Date.now();
    if (o.timeUp) session.timeUp = true;
    session.total = session.terms.length;
    session.correct = session.answers.filter(a => a.correct).length;
    session.accuracy = session.total ? session.correct / session.total : 0;
    if (session.mode === 'timed') session.grade = srs.grade(session.accuracy);
    state.stats.sessions.unshift(session);
    state.stats.sessions = state.stats.sessions.slice(0, storage.MAX_SESSIONS);
    state.stats.totalSessions = (state.stats.totalSessions || 0) + 1;
    state.stats.lastTrainingAt = session.finishedAt;
    storage.saveStats(state.stats);
    storage.flushProgress();
    state.current = null;
    storage.saveCurrent(null);
    const id = session.id;
    state.session = null;
    router.navigate('/result/' + encodeURIComponent(id));
  }

  function exitSession() {
    const session = state.session;
    const back = session ? '/set/' + encodeURIComponent(session.setId) : '/';
    confirm({
      title: 'Выйти из тренировки?',
      text: 'Ответы уже сохранены в прогресс. Текущая сессия не попадёт в результаты.',
      okText: 'Выйти',
      cancelText: 'Остаться',
      danger: true
    }).then(ok => {
      if (!ok) return;
      storage.flushProgress();
      state.current = null;
      storage.saveCurrent(null);
      state.session = null;
      router.navigate(back);
    });
  }

  function discardCurrent() {
    state.current = null;
    storage.saveCurrent(null);
    renderRoute(state.route);
  }

  function deleteSet(setId) {
    state.sets = state.sets.filter(s => s.id !== setId);
    storage.saveSets(state.sets);
    const prefix = setId + '::';
    Object.keys(state.progress).forEach(k => { if (k.indexOf(prefix) === 0) delete state.progress[k]; });
    storage.saveProgress(state.progress);
    storage.flushProgress();
    if (state.current && state.current.setId === setId) { state.current = null; storage.saveCurrent(null); }
    if (state.session && state.session.setId === setId) state.session = null;
  }

  /* ---------- Модальные окна ---------- */
  function openModal(html, opts) {
    const o = opts || {};
    const root = document.getElementById('modal-root');
    const prevFocus = document.activeElement;
    root.innerHTML = '<div class="modal-backdrop"><div class="modal ' + (o.wide ? 'modal-wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">' + html + '</div></div>';
    const backdrop = root.firstElementChild;
    const modal = backdrop.querySelector('.modal');
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey, true);
      root.innerHTML = '';
      if (prevFocus && typeof prevFocus.focus === 'function') {
        try { prevFocus.focus(); } catch (e) { /* игнорируем */ }
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (o.onEsc) o.onEsc(); else close();
        return;
      }
      if (e.key === 'Tab') {
        const nodes = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        const list = Array.prototype.filter.call(nodes, el => !el.disabled && el.offsetParent !== null);
        if (!list.length) return;
        const first = list[0], last = list[list.length - 1];
        if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    }
    document.addEventListener('keydown', onKey, true);
    backdrop.addEventListener('mousedown', e => {
      if (e.target === backdrop) { if (o.onEsc) o.onEsc(); else close(); }
    });
    setTimeout(() => {
      const target = modal.querySelector('[data-autofocus]') || modal.querySelector('button, input, textarea, select') || modal;
      try { target.focus(); } catch (e) { /* игнорируем */ }
    }, 20);
    return { modal, close };
  }

  function confirm(opts) {
    return new Promise(resolve => {
      const o = Object.assign({ title: 'Подтвердите действие', text: '', okText: 'ОК', cancelText: 'Отмена', danger: false, inputWord: '' }, opts);
      let done = false;
      const needWord = !!o.inputWord;
      const m = openModal(
        '<div class="modal-head"><h2 id="modal-title">' + esc(o.title) + '</h2></div>' +
        '<div class="modal-body">' +
          (o.text ? '<p class="wrap-anywhere">' + esc(o.text) + '</p>' : '') +
          (needWord
            ? '<div class="field"><label for="confirm-word-input">Введите слово «' + esc(o.inputWord) + '», чтобы подтвердить</label>' +
              '<input class="input" id="confirm-word-input" data-autofocus autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></div>'
            : '') +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-secondary" data-cancel>' + esc(o.cancelText) + '</button>' +
          '<button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-ok ' + (needWord ? 'disabled' : 'data-autofocus') + '>' + esc(o.okText) + '</button>' +
        '</div>',
        { onEsc: () => finish(false) }
      );
      function finish(val) {
        if (done) return;
        done = true;
        m.close();
        resolve(val);
      }
      const okBtn = m.modal.querySelector('[data-ok]');
      const cancelBtn = m.modal.querySelector('[data-cancel]');
      const wordInput = m.modal.querySelector('#confirm-word-input');
      cancelBtn.addEventListener('click', () => finish(false));
      okBtn.addEventListener('click', () => finish(true));
      if (wordInput) {
        wordInput.addEventListener('input', () => {
          okBtn.disabled = wordInput.value.trim().toLowerCase() !== o.inputWord.toLowerCase();
        });
        wordInput.addEventListener('keydown', e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (!okBtn.disabled) finish(true);
          }
        });
      }
    });
  }

  // Диалог создания/переименования набора
  function promptSet(opts) {
    const o = Object.assign({ title: 'Новый набор', okText: 'Создать', titleValue: '', descValue: '' }, opts);
    return new Promise(resolve => {
      let done = false;
      const m = openModal(
        '<div class="modal-head"><h2 id="modal-title">' + esc(o.title) + '</h2></div>' +
        '<div class="modal-body">' +
          '<div class="field"><label for="ps-title">Название (до 60 символов)</label>' +
          '<input class="input" id="ps-title" data-autofocus maxlength="60" autocomplete="off" value="' + esc(o.titleValue) + '" placeholder="Например, Диктант 23 декабря"></div>' +
          '<div class="field"><label for="ps-desc">Описание (необязательно)</label>' +
          '<textarea class="textarea" id="ps-desc" maxlength="200" placeholder="Коротко о наборе">' + esc(o.descValue) + '</textarea></div>' +
          '<p class="error-text" id="ps-error" hidden></p>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-secondary" data-cancel>Отмена</button>' +
          '<button type="button" class="btn btn-primary" data-ok>' + esc(o.okText) + '</button>' +
        '</div>',
        { onEsc: () => finish(null) }
      );
      function finish(val) {
        if (done) return;
        done = true;
        m.close();
        resolve(val);
      }
      const titleEl = m.modal.querySelector('#ps-title');
      const descEl = m.modal.querySelector('#ps-desc');
      const errEl = m.modal.querySelector('#ps-error');
      function submit() {
        const title = titleEl.value.trim().slice(0, 60);
        if (!title) {
          errEl.textContent = 'Укажите название набора';
          errEl.hidden = false;
          titleEl.focus();
          return;
        }
        finish({ title, description: descEl.value.trim().slice(0, 200) });
      }
      m.modal.querySelector('[data-cancel]').addEventListener('click', () => finish(null));
      m.modal.querySelector('[data-ok]').addEventListener('click', submit);
      titleEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    });
  }

  /* ---------- Импорт списка слов (вставка текста) ---------- */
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

  /* ---------- Навигация и рендер ---------- */
  function updateNav(route) {
    let active = '';
    if (route.name === 'home' || route.name === 'set' || route.name === 'train' || route.name === 'result') active = 'home';
    else if (route.name === 'stats') active = 'stats';
    else if (route.name === 'settings') active = 'settings';
    document.querySelectorAll('[data-nav]').forEach(el => {
      if (el.getAttribute('data-nav') === active) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
  }

  let lastRenderedKey = null;

  function renderRoute(route) {
    state.route = route;
    if (currentCleanup) {
      try { currentCleanup(); } catch (e) { /* игнорируем */ }
      currentCleanup = null;
    }
    updateNav(route);
    const main = document.getElementById('main');
    const map = {
      home: typeof screenHome !== 'undefined' ? screenHome : null,
      set: typeof screenSet !== 'undefined' ? screenSet : null,
      train: typeof screenTrain !== 'undefined' ? screenTrain : null,
      result: typeof screenResult !== 'undefined' ? screenResult : null,
      stats: typeof screenStats !== 'undefined' ? screenStats : null,
      settings: typeof screenSettings !== 'undefined' ? screenSettings : null
    };
    const screen = map[route.name];
    main.innerHTML = '';
    if (!screen) {
      main.innerHTML = '<div class="empty"><div class="empty-emoji">🧭</div><div class="empty-title">Страница не найдена</div>' +
        '<a class="btn btn-primary" href="#/">На главную</a></div>';
    } else {
      const wrapper = document.createElement('div');
      wrapper.className = 'screen-enter';
      main.appendChild(wrapper);
      const cleanup = screen.render(wrapper, route);
      if (typeof cleanup === 'function') currentCleanup = cleanup;
    }
    const key = route.path + JSON.stringify(route.query);
    if (key !== lastRenderedKey) {
      lastRenderedKey = key;
      window.scrollTo(0, 0);
    }
  }

  function refresh() { renderRoute(state.route); }

  /* ---------- Инициализация ---------- */
  function init() {
    // Встроенные наборы
    const builtinRaw = Array.isArray(window.BUILTIN_SETS) ? window.BUILTIN_SETS : [];
    state.builtinSets = builtinRaw.map(model.normalizeBuiltin);

    storage.setErrorHandler(() => showBanner(i18n.t('msg.saveError')));
    const loaded = storage.loadAll();
    state.sets = loaded.sets;
    state.progress = loaded.progress;
    state.stats = loaded.stats;
    state.settings = Object.assign({}, storage.DEFAULT_SETTINGS, loaded.settings);
    state.current = loaded.current;
    if (loaded.current && loaded.current.deadline && loaded.current.mode === 'timed' && loaded.current.deadline <= Date.now()) {
      // Просроченная сессия на время не восстанавливается
      state.current = null;
    }
    if (!loaded.ok) {
      showBanner('Часть данных повреждена и не загружена. Сделайте экспорт данных.');
    }
    applySettings();

    // Кнопка пропуска к содержанию (не ломает хеш-роутинг)
    const skip = document.getElementById('skip-link');
    if (skip) {
      skip.addEventListener('click', e => {
        e.preventDefault();
        const main = document.getElementById('main');
        if (main) main.focus();
      });
    }
    // Переключатель темы
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
    if (THEME_MEDIA) {
      const onScheme = () => { if (state.settings.theme === 'system') applyTheme(); };
      if (typeof THEME_MEDIA.addEventListener === 'function') THEME_MEDIA.addEventListener('change', onScheme);
      else if (typeof THEME_MEDIA.addListener === 'function') THEME_MEDIA.addListener(onScheme);
    }
    // Отложенная запись прогресса при уходе со страницы
    window.addEventListener('pagehide', () => storage.flushProgress());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') storage.flushProgress();
    });

    router.start(route => renderRoute(route));
    renderRoute(router.currentRoute());
  }

  return {
    init, esc, plural, wordsLabel, fmtDate, fmtDateTime, fmtClock, fmtElapsed, modeName,
    toast, showBanner, hideBanner, speak, applyTheme, toggleTheme, applySettings, setSetting, resolvedTheme,
    allSets, getSet, getProgress, wordStatus, statusLabel, setInfo, resolveSetWords, allWordsPool,
    startSession, ensureSession, recordAnswer, finishSession, exitSession, discardCurrent, deleteSet,
    confirm, promptSet, openModal, openImportModal, openJsonImportModal, openJsonTextModal, applyImport,
    renderRoute, refresh
  };
})();

document.addEventListener('DOMContentLoaded', () => app.init());
