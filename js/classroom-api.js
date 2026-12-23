// Режим учителя (XCO-17): вызовы RPC классов, открытие заданий учеником, отправка результатов.
const classApi = (() => {
  const KIND = {
    test: { icon: '🧩', label: 'Тест' },
    set: { icon: '🗂️', label: 'Набор слов' },
    dictation: { icon: '🎧', label: 'Диктант' },
    cards: { icon: '🃏', label: 'Карточки' }
  };
  const ERR = {
    unauthorized: 'Нужно войти в аккаунт.',
    bad_name: 'Название — от 2 символов.',
    bad_code: 'Введите код приглашения.',
    not_found: 'Класс или задание не найдено.',
    forbidden: 'Нет прав на это действие.',
    own_room: 'Это ваша собственная комната: вы её учитель.',
    bad_kind: 'Такой тип задания не поддерживается.',
    bad_title: 'Укажите название задания.',
    bad_data: 'Материал задания слишком большой или повреждён.',
    network: 'Нет связи с сервером. Проверьте интернет.'
  };
  function esc(v) { return app.esc(v); }
  function errText(code) { return ERR[code] || (typeof social !== 'undefined' ? social.errText(code) : ('Не удалось: ' + (code || 'ошибка'))); }
  function call(name, args) { return social.call(name, args); }
  function myId() { const s = (typeof cloud !== 'undefined' && cloud.getState) ? cloud.getState() : null; return (s && s.profile && s.profile.id) || ''; }
  function kindMeta(k) { return KIND[k] || { icon: '📎', label: 'Задание' }; }
  function joinLink(code) { return location.origin + location.pathname + '#/class/join/' + encodeURIComponent(code); }

  /* ---------- Комнаты ---------- */
  function list() { return call('ling_classrooms', {}); }
  function create(name) { return call('ling_classroom_create', { p_name: name }); }
  function rename(id, name) { return call('ling_classroom_rename', { p_classroom_id: id, p_name: name }); }
  function remove(id) { return call('ling_classroom_delete', { p_classroom_id: id }); }
  function join(code) { return call('ling_classroom_join', { p_code: code }); }
  function get(id) { return call('ling_classroom_get', { p_classroom_id: id }); }
  function removeMember(id, uid) { return call('ling_classroom_remove_member', { p_classroom_id: id, p_user_id: uid }); }

  /* ---------- Задания ---------- */
  function addAssignment(cid, payload) {
    return call('ling_assignment_add', {
      p_classroom_id: cid, p_kind: payload.kind, p_title: payload.title,
      p_description: payload.description || '', p_data: payload.data || {}
    });
  }
  function deleteAssignment(aid) { return call('ling_assignment_delete', { p_assignment_id: aid }); }
  function results(aid) { return call('ling_assignment_results', { p_assignment_id: aid }); }
  function detail(aid, uid) { return call('ling_assignment_detail', { p_assignment_id: aid, p_user_id: uid }); }

  /* ---------- Материалы для задания ---------- */
  function testData(t) {
    return { title: t.title, description: t.description || '', sourceSetId: t.sourceSetId || '', blocks: JSON.parse(JSON.stringify(t.blocks || [])) };
  }
  function setData(s) {
    return {
      title: s.title, description: s.description || '',
      words: (s.words || []).map(w => ({ term: w.term, translation: w.translation, transcription: w.transcription || '', example: w.example || '' }))
    };
  }
  function sourceOptions(kind) {
    if (kind === 'test') {
      return extras.tests().map(t => ({
        id: t.id, label: t.title + ' · блоков: ' + (t.blocks || []).length, title: t.title,
        data: testData(t)
      }));
    }
    return app.allSets().map(s => ({
      id: s.id, label: s.title + ' · ' + app.wordsLabel((s.words || []).length),
      title: (kind === 'dictation' ? 'Диктант: ' : '') + s.title,
      data: setData(s)
    }));
  }
  function buildData(kind, src) {
    const d = JSON.parse(JSON.stringify((src && src.data) || {}));
    if (kind === 'dictation' && !d.title) d.title = 'Диктант: ' + ((src && src.title) || '');
    return d;
  }

  // Ученик открывает задание: материал сохраняется в его библиотеку и запускается как обычно.
  function openAssignment(a, classroomName) {
    if (!a) return { ok: false, msg: 'Задание не найдено' };
    const kind = a.kind;
    const d = (a.data && typeof a.data === 'object') ? a.data : {};
    const title = a.title || d.title || 'Задание класса';
    if (kind === 'test') {
      const t = extras.cleanTest({
        title: d.title || title, description: d.description || a.description || '',
        sourceSetId: d.sourceSetId || '', blocks: d.blocks || []
      }, { keepId: false });
      if (!t || !t.blocks.length) return { ok: false, msg: 'В задании нет блоков теста' };
      const saved = extras.saveTest(t);
      if (!saved) return { ok: false, msg: 'Не удалось сохранить тест' };
      router.navigate('/test-run/' + encodeURIComponent(saved.id) + '?a=' + encodeURIComponent(a.id));
      return { ok: true };
    }
    const words = Array.isArray(d.words) ? d.words : [];
    if (!words.length) return { ok: false, msg: 'В задании нет слов' };
    let set = state.sets.find(s => s.sourceAssignmentId === a.id);
    if (set) {
      set.title = d.title || title;
      set.description = d.description || a.description || '';
      set.words = model.createSet({ title: set.title, words }).words;
      set.updatedAt = Date.now();
    } else {
      set = model.createSet({
        title: d.title || title,
        description: d.description || a.description || ('Задание класса' + (classroomName ? ': ' + classroomName : '')),
        words
      });
      if (!set || !set.words.length) return { ok: false, msg: 'Не удалось сохранить набор' };
      set.sourceAssignmentId = a.id;
      state.sets.push(set);
    }
    storage.saveSets(state.sets);
    const mode = kind === 'cards' ? 'flashcards' : (kind === 'dictation' ? 'dictation' : 'choice');
    router.navigate('/train/' + encodeURIComponent(set.id) + '/' + mode + '?a=' + encodeURIComponent(a.id));
    return { ok: true };
  }

  /* ---------- Отправка результатов учителю ---------- */
  function submit(assignmentId, payload) {
    if (!assignmentId || typeof social === 'undefined' || social.isGuest()) return Promise.resolve(null);
    return call('ling_assignment_submit', { p_assignment_id: assignmentId, p_result: payload })
      .then(res => {
        app.toast('Результат отправлен учителю: ' + (res.pct || 0) + '%');
        return res;
      })
      .catch(err => {
        app.toast('Не удалось отправить результат учителю: ' + errText(err.code || 'http'), 3500);
        return null;
      });
  }
  function submitTest(assignmentId, attempt) {
    if (!assignmentId || !attempt) return Promise.resolve(null);
    const answers = (attempt.answers || []).map(a => ({
      q: (a.term ? a.term : '') + (a.translation ? ' — ' + a.translation : ''),
      given: a.given, expected: a.expected || '', correct: !!a.correct, term: a.term || ''
    }));
    return submit(assignmentId, {
      score: Number(attempt.correct) || 0, total: Number(attempt.total) || 0,
      details: { kind: 'test', answers }
    });
  }
  function submitTraining(session) {
    if (!session || !session.assignmentId) return Promise.resolve(null);
    const set = app.getSet(session.setId);
    const map = new Map((set ? set.words : []).map(w => [w.term, w]));
    const answers = (session.answers || []).map(a => {
      const w = map.get(a.term);
      return {
        q: a.term + (w && w.translation ? ' — ' + w.translation : ''),
        given: a.given, expected: w ? w.translation : '', correct: !!a.correct, term: a.term
      };
    });
    return submit(session.assignmentId, {
      score: answers.filter(a => a.correct).length,
      total: Number(session.total) || answers.length,
      details: { kind: 'training', mode: session.mode, answers }
    });
  }

  return {
    esc, errText, myId, kindMeta, joinLink, sourceOptions, buildData,
    list, create, rename, remove, join, get, removeMember,
    addAssignment, deleteAssignment, results, detail,
    openAssignment, submit, submitTest, submitTraining
  };
})();
