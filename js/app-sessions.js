// Сессии тренировок: сборка, ответы, завершение, выход, удаление набора.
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
  const customTerms = (mode !== 'timed' && mode !== 'pairs' && Array.isArray(o.terms) && o.terms.length) ? o.terms : null;
  const allowed = new Set(words.map(w => w.term));
  let terms = [];
  if (customTerms) {
    const seen = new Set();
    terms = customTerms.filter(tm => {
      if (!allowed.has(tm) || seen.has(tm)) return false;
      seen.add(tm);
      return true;
    });
    if (shuffle) terms = srs.shuffle(terms);
  } else if (mode === 'review') {
    // Повторение по коробкам Лейтнера: сначала просроченные, потом новые, потом остальные
    const nowTs = Date.now();
    const due = [], fresh = [], notLearned = [];
    words.forEach(w => {
      const r = srs.get(state.progress, setId, w.term);
      if (r.lastSeenAt && !r.learned && (r.dueAt || 0) <= nowTs) due.push(w);
      else if (!r.lastSeenAt) fresh.push(w);
      else if (!r.learned) notLearned.push(w);
    });
    let list = due.concat(fresh);
    if (!list.length) list = notLearned.length ? notLearned : words.slice();
    if (shuffle) list = srs.shuffle(list);
    terms = list.slice(0, limit).map(w => w.term);
  } else if (mode === 'mistakes') {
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
    scope: customTerms ? 'custom' : (o.assignmentId ? 'asg:' + o.assignmentId : (o.groupId ? 'group:' + o.groupId : 'all')),
    terms, index: 0, answers: [], correct: 0, total: terms.length,
    startedAt: now, finishedAt: 0, listenOnly: false, timeUp: false,
    data: {}
  };
  if (o.assignmentId) session.assignmentId = String(o.assignmentId);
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
  const qp = [];
  if (opts && opts.groupId) qp.push('group=' + encodeURIComponent(opts.groupId));
  if (opts && opts.assignmentId) qp.push('a=' + encodeURIComponent(opts.assignmentId));
  const query = qp.length ? ('?' + qp.join('&')) : '';
  router.navigate('/train/' + encodeURIComponent(setId) + '/' + encodeURIComponent(mode) + query);
}

function ensureSession(setId, mode, opts) {
  const scope = (opts && opts.scope === 'custom') ? 'custom' : ((opts && opts.assignmentId) ? 'asg:' + opts.assignmentId : ((opts && opts.groupId) ? 'group:' + opts.groupId : 'all'));
  const match = s => s && s.setId === setId && s.mode === mode && (s.scope === scope || (s.scope === 'custom' && scope === 'all'));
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
    if (!isCorrect && typeof extras !== 'undefined' && getSet(setId)) extras.setCard(setId, term, 'difficult', true);
  }
  if (typeof extras !== 'undefined') {
    extras.addDaily('answers', 1);
    if (isCorrect) extras.addDaily('correct', 1);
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
  if (typeof extras !== 'undefined') {
    extras.addDaily('sessions', 1);
    extras.checkAchievements();
  }
  if (session.assignmentId && typeof classApi !== 'undefined' && classApi.submitTraining) {
    classApi.submitTraining(session);
  }
  router.navigate('/result/' + encodeURIComponent(id));
}

function exitSession() {
  const session = state.session;
  const back = session ? '/set/' + encodeURIComponent(session.setId) : '/';
  confirmDialog({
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
  if (typeof cloud !== 'undefined' && cloud.queueDelete) cloud.queueDelete('sets', setId);
  const prefix = setId + '::';
  Object.keys(state.progress).forEach(k => { if (k.indexOf(prefix) === 0) delete state.progress[k]; });
  storage.saveProgress(state.progress);
  storage.flushProgress();
  if (state.current && state.current.setId === setId) { state.current = null; storage.saveCurrent(null); }
  if (state.session && state.session.setId === setId) state.session = null;
}


