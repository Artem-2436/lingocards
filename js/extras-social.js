// LingoCards: социальные функции — RPC с токеном, материалы «Сохранить себе», счётчик непрочитанных.
const social = (() => {
  const reg = new Map();
  let regSeq = 0;
  let unread = 0;
  let groupsCache = [];
  const unreadListeners = new Set();
  const SAVABLE = ['test', 'block', 'set', 'dictation', 'card'];

  const KIND_META = {
    dictation: { icon: '🎧', label: 'Диктант' },
    set: { icon: '🗂️', label: 'Набор' },
    test: { icon: '🧩', label: 'Тест' },
    block: { icon: '🧱', label: 'Блок теста' },
    result: { icon: '📊', label: 'Результат' },
    idea: { icon: '💡', label: 'Идея' },
    card: { icon: '🃏', label: 'Карточка' }
  };
  const ERR = {
    unauthorized: 'Нужно войти в аккаунт.',
    network: 'Нет связи с сервером. Проверьте интернет.',
    http: 'Сервер временно недоступен. Попробуйте позже.',
    not_found: 'Не найдено.',
    self: 'Это ваш собственный логин.',
    forbidden: 'Нет прав на это действие.',
    not_member: 'Вы не участник этой группы.',
    bad_title: 'Укажите заголовок.',
    bad_body: 'Пустое сообщение.',
    bad_name: 'Название группы — от 2 символов.',
    empty: 'Пустое сообщение.'
  };
  function errText(code) { return ERR[code] || ('Не удалось: ' + (code || 'ошибка')); }
  function esc(v) { return app.esc(v); }

  function token() { return (typeof cloud !== 'undefined' && cloud.token) ? cloud.token() : ''; }
  function isGuest() { return !token(); }

  // Вызов RPC с токеном. Бизнес-ошибка (ok:false) превращается в Error с кодом.
  async function call(name, args) {
    if (!token()) { const e = new Error('unauthorized'); e.code = 'unauthorized'; throw e; }
    let res;
    try {
      res = await cloud.rpc(name, Object.assign({ p_token: token() }, args || {}));
    } catch (e) {
      const err = new Error('network'); err.code = (e && e.code) || 'network'; throw err;
    }
    if (!res) { const e = new Error('http'); e.code = 'http'; throw e; }
    if (res.ok === false) {
      const code = res.error || 'error';
      const e = new Error(code); e.code = code; e.data = res; throw e;
    }
    return res;
  }

  function kindMeta(kind) { return KIND_META[kind] || { icon: '📎', label: 'Материал' }; }

  function when(ts) {
    const t = typeof ts === 'number' ? ts : Date.parse(ts || '');
    if (!t) return '';
    const diff = Date.now() - t;
    if (diff < 0) return app.fmtDateTime(t);
    if (diff < 60000) return 'только что';
    if (diff < 3600000) return Math.floor(diff / 60000) + ' мин назад';
    if (diff < 86400000) return Math.floor(diff / 3600000) + ' ч назад';
    if (diff < 7 * 86400000) return Math.floor(diff / 86400000) + ' дн назад';
    return app.fmtDateTime(t);
  }

  /* ---------- Материалы: упаковка и сохранение себе ---------- */
  function testData(t) {
    return { title: t.title, description: t.description || '', sourceSetId: t.sourceSetId || '', blocks: JSON.parse(JSON.stringify(t.blocks || [])) };
  }
  function setData(s) {
    return {
      title: s.title, description: s.description || '',
      words: (s.words || []).map(w => ({ term: w.term, translation: w.translation, transcription: w.transcription || '', example: w.example || '' }))
    };
  }
  function dictationData(s) {
    return { title: 'Диктант: ' + s.title, description: s.description || '', sourceSetId: s.id, words: setData(s).words };
  }

  function materialOptions(kind) {
    const out = [];
    if (kind === 'test') {
      extras.tests().forEach(t => out.push({ value: 'test:' + t.id, label: t.title + ' · блоков: ' + (t.blocks || []).length, title: t.title, kind: 'test', data: testData(t) }));
    } else if (kind === 'block') {
      extras.tests().forEach(t => (t.blocks || []).forEach((b, i) => {
        const bt = testTypes.title(b.type);
        out.push({
          value: 'block:' + t.id + ':' + b.id,
          label: t.title + ' · ' + (i + 1) + '. ' + bt,
          title: t.title + ' · ' + bt, kind: 'block',
          data: { title: t.title + ' · ' + bt, block: JSON.parse(JSON.stringify(b)) }
        });
      }));
    } else if (kind === 'set') {
      app.allSets().forEach(s => out.push({ value: 'set:' + s.id, label: s.title + ' · ' + app.wordsLabel(s.words.length), title: s.title, kind: 'set', data: setData(s) }));
    } else if (kind === 'dictation') {
      app.allSets().forEach(s => out.push({ value: 'dict:' + s.id, label: s.title + ' · ' + app.wordsLabel(s.words.length), title: 'Диктант: ' + s.title, kind: 'dictation', data: dictationData(s) }));
    } else if (kind === 'result') {
      (extras.data.attempts || []).slice(0, 8).forEach(a => out.push({
        value: 'att:' + a.id,
        label: 'Тест: ' + a.testTitle + ' — ' + a.correct + ' из ' + a.total + ' (' + (a.pct || 0) + '%)',
        title: 'Результат теста: ' + a.testTitle, kind: 'result',
        data: { title: a.testTitle, type: 'test', correct: a.correct, total: a.total, pct: a.pct || 0, date: a.finishedAt }
      }));
      (state.stats.sessions || []).slice(0, 8).forEach(s => {
        const set = app.getSet(s.setId);
        const total = s.total || (s.terms || []).length;
        const correct = (typeof s.correct === 'number') ? s.correct : (s.answers || []).filter(x => x.correct).length;
        const pct = total ? Math.round(correct / total * 100) : 0;
        const ttl = app.modeName(s.mode) + (set ? ' · ' + set.title : '');
        out.push({
          value: 'ses:' + s.id,
          label: 'Тренировка: ' + ttl + ' — ' + correct + ' из ' + total,
          title: 'Результат: ' + ttl, kind: 'result',
          data: { title: ttl, type: 'session', mode: s.mode, correct, total, pct, date: s.finishedAt }
        });
      });
    }
    return out;
  }

  function materialInfo(kind, d) {
    const data = d || {};
    if (kind === 'test') return 'Блоков: ' + ((data.blocks || []).length);
    if (kind === 'block') return (data.block && typeof testTypes !== 'undefined' && testTypes.has(data.block.type)) ? testTypes.title(data.block.type) : '';
    if (kind === 'set' || kind === 'dictation') return app.wordsLabel((data.words || []).length);
    if (kind === 'result') return (data.correct != null && data.total != null) ? (data.correct + ' из ' + data.total + ' (' + (data.pct || 0) + '%)') : '';
    if (kind === 'card') return data.term ? (data.term + ' — ' + (data.translation || '')) : '';
    return '';
  }

  // Зарегистрировать материал и получить HTML-карточку с кнопкой «Сохранить себе»
  function attachHtml(kind, title, data) {
    const meta = kindMeta(kind);
    const d = data || {};
    regSeq += 1;
    const id = 'm' + regSeq;
    reg.set(id, { kind, title: title || meta.label, data: d });
    const info = materialInfo(kind, d);
    const savable = SAVABLE.indexOf(kind) !== -1;
    return '<div class="mat-card" data-mat-card="' + id + '">' +
      '<div class="mat-head">' +
        '<span class="mat-ico" aria-hidden="true">' + meta.icon + '</span>' +
        '<div class="grow">' +
          '<div class="bold wrap-anywhere">' + esc(title || meta.label) + '</div>' +
          '<div class="muted small wrap-anywhere">' + esc(meta.label) + (info ? ' · ' + esc(info) : '') + '</div>' +
        '</div>' +
      '</div>' +
      (savable ? '<div class="mat-actions"><button type="button" class="btn btn-primary btn-sm" data-mat="' + id + '">Сохранить себе</button></div>' : '') +
    '</div>';
  }

  function pushSet(set) {
    state.sets.push(set);
    storage.saveSets(state.sets);
  }

  // Сохранить материал из ленты или чата в свою библиотеку (через общее сохранение и ling_sync)
  function saveMaterial(kind, title, data) {
    const d = data || {};
    try {
      if (kind === 'test') {
        const t = extras.cleanTest({ title: d.title || title || 'Тест из чата', description: d.description || '', sourceSetId: d.sourceSetId || '', blocks: d.blocks || [] }, { keepId: false });
        if (!t || !t.blocks.length) return { ok: false, msg: 'В тесте нет блоков' };
        const saved = extras.saveTest(t);
        if (!saved) return { ok: false, msg: 'Не удалось сохранить тест' };
        return { ok: true, msg: 'Тест «' + saved.title + '» добавлен в «Мои тесты»', href: '#/test-run/' + encodeURIComponent(saved.id), label: 'Открыть тест' };
      }
      if (kind === 'block') {
        const raw = d.block || d;
        const b = extras.cleanBlock(raw);
        if (!b || !b.words.length) return { ok: false, msg: 'В блоке нет слов' };
        const t = extras.cleanTest({ title: d.title || title || 'Блок из чата', description: '', blocks: [b] }, { keepId: false });
        if (!t || !t.blocks.length) return { ok: false, msg: 'Не удалось сохранить блок' };
        const saved = extras.saveTest(t);
        if (!saved) return { ok: false, msg: 'Не удалось сохранить тест' };
        return { ok: true, msg: 'Блок сохранён как тест «' + saved.title + '»', href: '#/test-run/' + encodeURIComponent(saved.id), label: 'Открыть тест' };
      }
      if (kind === 'set' || kind === 'dictation') {
        const words = Array.isArray(d.words) ? d.words : [];
        if (!words.length) return { ok: false, msg: 'В наборе нет слов' };
        const set = model.createSet({ title: d.title || title || 'Сохранённый набор', description: d.description || (kind === 'dictation' ? 'Диктант на слух из ленты или чата' : ''), words });
        if (!set || !set.words.length) return { ok: false, msg: 'Не удалось сохранить набор' };
        pushSet(set);
        const ttl = Array.from(new Set(set.words.map(w => w.term)));
        return { ok: true, msg: 'Набор «' + set.title + '» добавлен в «Мои наборы»', href: (kind === 'dictation' && ttl.length ? '#/train/' + encodeURIComponent(set.id) + '/listen' : '#/set/' + encodeURIComponent(set.id)), label: kind === 'dictation' ? 'Пройти диктант' : 'Открыть набор' };
      }
      if (kind === 'card') {
        const w = model.createWord({ term: d.term, translation: d.translation, transcription: d.transcription || '', example: d.example || '' });
        if (!w) return { ok: false, msg: 'Карточка повреждена' };
        let set = state.sets.find(s => s.title === 'Сохранённые карточки');
        if (!set) {
          set = model.createSet({ title: 'Сохранённые карточки', description: 'Карточки, сохранённые из ленты и чатов' });
          state.sets.push(set);
        }
        if (!set.words.some(x => x.term.toLowerCase() === w.term.toLowerCase())) set.words.push(w);
        set.updatedAt = Date.now();
        storage.saveSets(state.sets);
        return { ok: true, msg: 'Карточка добавлена в набор «Сохранённые карточки»', href: '#/set/' + encodeURIComponent(set.id), label: 'Открыть набор' };
      }
    } catch (e) {
      return { ok: false, msg: 'Не удалось сохранить материал' };
    }
    return { ok: false, msg: 'Этот материал нельзя сохранить' };
  }

  /* ---------- Непрочитанные сообщения ---------- */
  function setUnread(n) {
    const v = Math.max(0, Number(n) || 0);
    if (v === unread) return;
    unread = v;
    unreadListeners.forEach(fn => { try { fn(unread); } catch (e) { /* игнорируем */ } });
  }
  function refreshUnread() {
    if (isGuest()) { setUnread(0); return Promise.resolve(0); }
    return call('ling_chats', {}).then(res => {
      const chats = Array.isArray(res.chats) ? res.chats : [];
      const total = chats.reduce((n, c) => n + (Number(c.unread) || 0), 0);
      setUnread(total);
      return total;
    }).catch(() => unread);
  }
  function onUnread(fn) { unreadListeners.add(fn); return () => unreadListeners.delete(fn); }
  function getUnread() { return unread; }

  function cacheGroups(list) { groupsCache = Array.isArray(list) ? list : []; }
  function getGroups() { return groupsCache; }

  function gateHtml(text) {
    return '<div class="empty gate"><div class="empty-emoji" aria-hidden="true">🔐</div>' +
      '<div class="empty-title">Нужно войти в аккаунт</div>' +
      '<p class="small">' + esc(text || 'Этот раздел доступен после входа.') + '</p>' +
      '<a class="btn btn-primary" href="#/profile">Войти или зарегистрироваться</a></div>';
  }

  function init() {
    // Глобальная обработка кнопок «Сохранить себе»
    document.addEventListener('click', e => {
      const btn = e.target.closest && e.target.closest('[data-mat]');
      if (!btn) return;
      const mat = reg.get(btn.getAttribute('data-mat'));
      if (!mat) return;
      const res = saveMaterial(mat.kind, mat.title, mat.data);
      app.toast(res.msg, res.ok ? 2800 : 3500);
      if (res.ok && res.href) {
        const a = document.createElement('a');
        a.className = 'btn btn-primary btn-sm';
        a.href = res.href;
        a.textContent = res.label || 'Открыть';
        btn.parentNode.replaceChild(a, btn);
      }
    });
    if (typeof cloud !== 'undefined' && cloud.onChange) {
      cloud.onChange(s => {
        if (s.token) refreshUnread(); else setUnread(0);
      });
    }
  }

  return {
    call, isGuest, token, errText, kindMeta, when, materialInfo, materialOptions,
    attachHtml, saveMaterial, gateHtml, setUnread, getUnread, refreshUnread, onUnread,
    cacheGroups, getGroups, init
  };
})();
